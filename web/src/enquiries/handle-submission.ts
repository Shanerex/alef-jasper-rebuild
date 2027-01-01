import type { Payload } from "payload";
import { clientKey } from "./client-ip";
import { deliverEnquiry, sweep } from "./deliver";
import { describeError } from "./safe-error";
import { MAX_BODY_BYTES, validateEnquiry } from "./schema";
import { submitEnquiry } from "./submit";

/** What the handler needs from its host: the Payload instance, a way to run work after the response, and the environment. */
export type SubmissionDeps = {
  payload: Payload;
  /** Runs `work` once the response has been sent (Next's `after`). Failures are logged, never shown to the visitor. */
  schedule: (work: () => Promise<void>) => void;
  env?: Record<string, string | undefined>;
};

/** Every answer is JSON and uncacheable: a cached 201 would hide a later failure. */
function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/**
 * Reads the request body as bytes but gives up past `MAX_BODY_BYTES`, so a huge body never fills
 * memory: a declared size over the cap is refused without reading, and a stream is cancelled the
 * moment it passes the cap. Returns null when it is too large. Bytes, not text, so a multipart
 * body is not altered before it is parsed. Shared with the password-reset endpoint (S-11).
 */
export async function readLimitedBytes(request: Request): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/** The same read as text, for the JSON enquiry form. Returns null when the body is too large. */
export async function readLimited(request: Request): Promise<string | null> {
  const bytes = await readLimitedBytes(request);
  return bytes === null ? null : new TextDecoder().decode(bytes);
}

/**
 * Handles one quote-form submission from start to finish (R-1 to R-6, R-12). Order matters:
 * size limit (413), JSON parse (400), honeypot (201 with no row and no work, and no id is ever
 * returned, so a bot learns nothing), validation (400 with a message per field), then count and
 * save in one transaction (429 with Retry-After, or saved). Only after the row is saved does it
 * answer 201, and the emails are scheduled to run after the response: the visitor sees success
 * once the enquiry is saved even if every email fails, because the row records the failure and
 * the sweep retries it (invariant 4). The same scheduled work then runs a sweep, so an earlier
 * failure is retried by the next visitor even on a quiet schedule.
 * Gotcha: a save failure answers 500, and nothing was emailed, so the visitor may retry safely.
 * Failures are logged through `describeError` (error names and codes only), never the error
 * object, because the driver's error holds the visitor's values (S-3).
 */
export async function handleSubmission(request: Request, deps: SubmissionDeps): Promise<Response> {
  const { payload, schedule, env = process.env } = deps;
  const text = await readLimited(request);
  if (text === null) return json({ status: "too_large" }, 413);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ status: "invalid", errors: { form: "Please check the form and try again." } }, 400);
  }

  const honeypot = body && typeof body === "object" ? (body as Record<string, unknown>).website : undefined;
  if (typeof honeypot === "string" && honeypot.trim() !== "") return json({ status: "received" }, 201);

  const checked = validateEnquiry(body);
  if (!checked.ok) return json({ status: "invalid", errors: checked.errors }, 400);

  try {
    const { website: _website, ...input } = checked.value;
    const saved = await submitEnquiry(payload, input, clientKey(request.headers, env));
    if (!saved.ok) return json({ status: "rate_limited" }, 429, { "Retry-After": String(saved.retryAfterSeconds) });
    schedule(async () => {
      try {
        await deliverEnquiry(payload, saved.id);
        await sweep(payload);
      } catch (error) {
        payload.logger.error({ msg: "Sending enquiry emails failed; the sweep will retry.", ...describeError(error) });
      }
    });
    return json({ status: "received" }, 201);
  } catch (error) {
    payload.logger.error({ msg: "Saving an enquiry failed.", ...describeError(error) });
    return json({ status: "error" }, 500);
  }
}
