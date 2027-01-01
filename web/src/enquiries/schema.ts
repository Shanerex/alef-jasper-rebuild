import { z } from "zod";
import { LIMITS } from "./limits";

export { LIMITS };

/** Bodies larger than this get 413 before any parsing (plan: Form and validation). */
export const MAX_BODY_BYTES = 32 * 1024;

/** Control characters Postgres text or a mail header cannot hold. Line breaks and tabs are allowed only in the message. */
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const CONTROL_NO_BREAKS = /[\u0000-\u001F\u007F]/;

/**
 * Builds the rule for one text field: trimmed, within its limit, free of control characters.
 * `allowBreaks` is true only for the message. Decision: messages are plain text with no markup
 * stripping, because they are stored and mailed as text and React escapes them on display.
 */
function text(limit: number, label: string, allowBreaks = false) {
  return z
    .string({ error: `Please enter your ${label}.` })
    .trim()
    .max(limit, `Please keep this under ${limit} characters.`)
    .refine((v) => !(allowBreaks ? CONTROL : CONTROL_NO_BREAKS).test(v), "Please remove unusual characters.");
}

/** An optional field: a missing value, null or blank text all become `undefined` so no empty string is stored. */
function optional(limit: number, label: string) {
  return z
    .union([text(limit, label), z.null()])
    .optional()
    .transform((v) => (v ? v : undefined));
}

/**
 * The rules for a quote-form submission (R-1, R-2). `website` is the honeypot: it is allowed
 * here only so the route can see it; the route discards the submission when it is non-empty.
 * Unknown keys are dropped, so a visitor cannot smuggle `status` or email state into a row.
 * The email check is zod's own; it is stricter than the browser's and accepts what mail servers do.
 */
export const enquirySchema = z.object({
  name: text(LIMITS.name, "name").min(1, "Please enter your name."),
  email: text(LIMITS.email, "email address").pipe(z.email("Please enter a valid email address.")),
  message: text(LIMITS.message, "message", true).min(1, "Please tell us how we can help."),
  phone: optional(LIMITS.phone, "phone number"),
  company: optional(LIMITS.company, "company"),
  projectType: optional(LIMITS.projectType, "project type"),
  website: z.string().optional().catch(undefined),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;

/** Field messages by field name, or the first message for `form` when the body is not an object. */
export type FieldErrors = Record<string, string>;

/**
 * Validates a parsed JSON body. Returns the clean values, or one message per field (the first
 * failing rule of each) for the form to show next to the input. Never throws.
 */
export function validateEnquiry(body: unknown): { ok: true; value: EnquiryInput } | { ok: false; errors: FieldErrors } {
  const result = enquirySchema.safeParse(body);
  if (result.success) return { ok: true, value: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = typeof issue.path[0] === "string" ? issue.path[0] : "form";
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}
