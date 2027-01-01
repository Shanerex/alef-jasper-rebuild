import { after } from "next/server";
import { APIError, type Endpoint, headersWithCors } from "payload";
import { withDeferredMail } from "../email/deferred";
import { readLimitedBytes } from "../enquiries/handle-submission";
import { describeError } from "../enquiries/safe-error";
import { resetQueue } from "./reset-queue";

/** The longest email address the reset endpoint queues (RFC 5321 path limit; the enquiry form uses the same). */
const MAX_EMAIL_LENGTH = 254;

/**
 * Cuts anything that could be a reset token out of text bound for the log (S-8). A token is 40
 * hex characters, so after undoing URL encoding (repeatedly, for double encoding) and escaped
 * slashes, every run of 32 or more hex characters is replaced, in any case, and any `/reset/`
 * link is replaced whole. The text is returned decoded, which is fine for a log line.
 */
export function redactSecrets(text: string): string {
  let plain = text.replace(/\\\//g, "/");
  for (let i = 0; i < 3; i++) {
    try {
      const decoded = decodeURIComponent(plain);
      if (decoded === plain) break;
      plain = decoded;
    } catch {
      break;
    }
  }
  return plain.replace(/\S*\/reset\/\S*/gi, "[link removed]").replace(/[0-9a-f]{32,}/gi, "[token removed]");
}

/**
 * Describes a failed reset send for the log: the error's name and status, and its message with
 * links and anything token-shaped cut out (`redactSecrets`) and at most 300 characters. Never the email body, the token or the link,
 * so the log is safe to share with whoever runs the host.
 */
function describeSendFailure(error: unknown): Record<string, unknown> {
  const e = error as { name?: string; status?: number; statusCode?: number; message?: string };
  return {
    errorName: e?.name,
    status: e?.statusCode ?? e?.status,
    reason: redactSecrets(String(e?.message ?? error)).slice(0, 300),
  };
}

/**
 * Turns the already-capped request bytes into the request's data object, whichever of the two
 * shapes the caller used: JSON, or multipart with one `_payload` field holding JSON, as the admin
 * form posts it. Anything that cannot be parsed, or has no `_payload`, is a plain 400; the error
 * says nothing about any account. Parsing uses the platform's own `Response.formData()`, which
 * works on the bytes already in memory, so the size cap has been applied before it runs.
 */
async function parseResetBody(bytes: Uint8Array, contentType: string): Promise<unknown> {
  try {
    if (/^multipart\/form-data/i.test(contentType)) {
      const form = await new Response(bytes as BodyInit, { headers: { "content-type": contentType } }).formData();
      const payloadField = form.get("_payload");
      return typeof payloadField === "string" ? JSON.parse(payloadField) : {};
    }
    return bytes.byteLength ? JSON.parse(new TextDecoder().decode(bytes)) : {};
  } catch {
    throw new APIError("Invalid request body.", 400);
  }
}

/**
 * `POST /api/users/forgot-password`, replacing Payload's own handler for the same path (custom
 * endpoints match first). It answers at once with the same 200 `{ message }` for every address,
 * and only then does the work, so nothing a caller can measure or read depends on whether the
 * address is a staff account: not the provider's refusal (S-1), not a slow send (S-2), not the
 * token's database writes (S-6).
 *
 * The work is Payload's own reset operation (so the token, its expiry and the 15-second limit
 * between emails are unchanged), run through `resetQueue`: one at a time per process, at most 50
 * waiting (S-7). Without the line, about 30 simultaneous requests hold all 10 pool connections
 * while each waits for another, and the enquiry form freezes with them. A request that does not
 * fit the line still gets the same 200; it is logged as a dropped request, without the address,
 * and the person can ask again. The email itself is sent after the operation, not inside the
 * line, so a slow provider never holds up the next reset; a failure is logged as an error name,
 * status and redacted reason, never the body, token or link. Each accepted request registers
 * `after()` for its own job and its own email only, so a serverless function stays alive just
 * long enough and a refused request leaves nothing behind (S-9: registering the whole line held
 * about 30 KB per request and a sustained flood ran the server out of memory). Outside a request
 * (tests, scripts) the line runs alone.
 * Input is capped before it is read or queued (S-11): a body over 32 KB is cut off unread, and an
 * address over 254 characters is not queued or logged; both get the same 200 as any request.
 * Both body shapes Payload accepts are read: JSON, and the admin form's multipart with one field
 * `_payload` holding the JSON (Payload UI posts that; parsing it here keeps `/admin/forgot`
 * working). The cap is applied to the raw bytes first, then the already-capped bytes are parsed;
 * file parts are ignored. A malformed body or a missing `_payload` answers a plain 400, which
 * depends on nothing about any account.
 * Gotcha: a missing or blank email still answers 400 as Payload does; that depends on nothing
 * about any account. Reset requests dropped or lost because the process ends are not retried.
 */
export const forgotPasswordEndpoint: Endpoint = {
  path: "/forgot-password",
  method: "post",
  handler: async (req) => {
    const answer = () => Response.json({ message: req.t("general:success") }, { status: 200, headers: headersWithCors({ headers: new Headers(), req }) });
    const { payload } = req;

    // Read the body only up to the cap; a larger one is not read further and gets the ordinary answer.
    const bytes = await readLimitedBytes(req as unknown as Request);
    if (bytes === null) return answer();
    const body = await parseResetBody(bytes, req.headers.get("content-type") ?? "");
    const email = body && typeof body === "object" && typeof (body as { email?: unknown }).email === "string" ? (body as { email: string }).email : "";
    if (!email.trim()) throw new APIError("Missing email.", 400);
    if (email.length > MAX_EMAIL_LENGTH) return answer(); // not queued, not logged

    // Settles when this request's own job and its own emails are done (or the job was given up on).
    let settle: () => void = () => undefined;
    const finished = new Promise<void>((resolve) => (settle = resolve));
    const sends: Promise<unknown>[] = [];
    const accepted = resetQueue.enqueue(
      async () => {
        try {
          await withDeferredMail(
            {
              schedule: (work) => {
                const sending = work();
                sends.push(sending);
                resetQueue.background(sending);
              },
              onError: (error) => payload.logger.error({ msg: "Password reset email could not be sent; the person can ask again.", ...describeSendFailure(error) }),
            },
            () => payload.forgotPassword({ collection: "users", data: { email } }),
          );
        } catch (error) {
          payload.logger.error({ msg: "A password reset request could not be processed.", ...describeError(error) });
        } finally {
          // The line moves on now; only this request's own sends are waited for, outside the line.
          void Promise.allSettled(sends).then(settle);
        }
      },
      (error) => {
        payload.logger.error({ msg: "A password reset request took too long and was given up on.", ...describeError(error) });
        settle();
      },
    );
    if (!accepted) {
      payload.logger.warn({ msg: "Password reset line is full; a request was dropped and the person can ask again." });
    } else {
      try {
        after(() => finished);
      } catch {
        /* outside a request, as in tests and scripts: the line runs on its own */
      }
    }
    return answer();
  },
};
