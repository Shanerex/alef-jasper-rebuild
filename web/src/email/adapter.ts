import { resendAdapter } from "@payloadcms/email-resend";
import type { EmailAdapter } from "payload";
import { deferrable } from "./deferred";

/** Name the log adapter reports; delivery code reads it to record `logged` instead of `sent`. */
export const LOG_ADAPTER_NAME = "log";

/** Sender and notice recipient as configured, or the placeholders used only when no key is set. */
export type MailSettings = { from: string; to: string };

/**
 * Reads the two addresses every enquiry email uses. Decision: the notice recipient is the
 * `ENQUIRY_TO` variable, not the Site settings list (R-9), so a misconfigured admin edit can
 * never redirect enquiries. With no Resend key the placeholders keep local runs working; with a
 * key `buildEmailAdapter` has already refused to start without both, so they are never used live.
 * Gotcha: a `.invalid` address cannot be delivered anywhere, by design.
 */
export function mailSettings(env: Record<string, string | undefined> = process.env): MailSettings {
  return {
    from: env.MAIL_FROM || "ALEF website <site@localhost.invalid>",
    to: env.ENQUIRY_TO || "enquiries@localhost.invalid",
  };
}

/**
 * Builds the one Payload email adapter for the whole app: enquiry notices, confirmations and
 * staff password resets all go through it (R-9, R-13). With `RESEND_API_KEY` it sends through
 * Resend and demands `MAIL_FROM` and `ENQUIRY_TO` at start-up, so a half-configured host fails
 * loudly instead of losing mail. Without a key it logs the recipient and subject, and the body
 * too only when `NODE_ENV` is `development` or `test`, so a reset link works locally; an unset or
 * other value counts as production (S-4), because a script such as `npm run email:retry` sets none
 * and the body holds visitor input. The log adapter never throws, and delivery records such rows
 * as `logged`. The result is wrapped by `deferrable` so the password-reset endpoint can send
 * after its response; every other caller gets the adapter's own behaviour, errors included.
 */
export function buildEmailAdapter(env: Record<string, string | undefined> = process.env): EmailAdapter {
  return deferrable(buildBaseAdapter(env));
}

/** The Resend or log adapter before the reset-path wrapper; see `buildEmailAdapter`. */
function buildBaseAdapter(env: Record<string, string | undefined>): EmailAdapter {
  const apiKey = env.RESEND_API_KEY;
  if (apiKey) {
    const missing = ["MAIL_FROM", "ENQUIRY_TO"].filter((name) => !env[name]);
    if (missing.length) throw new Error(`${missing.join(" and ")} must be set when RESEND_API_KEY is set. See .env.example.`);
    const from = mailSettings(env).from;
    const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
    return resendAdapter({
      apiKey,
      defaultFromAddress: match ? match[2] : from,
      defaultFromName: match && match[1] ? match[1] : "ALEF",
    });
  }
  return ({ payload }) => ({
    name: LOG_ADAPTER_NAME,
    defaultFromAddress: mailSettings(env).from,
    defaultFromName: "ALEF",
    sendEmail: async (message) => {
      const to = Array.isArray(message.to) ? message.to.map(String).join(", ") : String(message.to ?? "");
      const entry: Record<string, unknown> = { msg: `Email not sent (no RESEND_API_KEY). To: '${to}', Subject: '${message.subject}'` };
      if (env.NODE_ENV === "development" || env.NODE_ENV === "test") entry.body = String(message.text ?? message.html ?? "");
      payload.logger.info(entry);
      return { logged: true };
    },
  });
}
