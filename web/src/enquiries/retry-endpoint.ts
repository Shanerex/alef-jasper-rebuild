import { createHash, timingSafeEqual } from "node:crypto";
import type { Endpoint } from "payload";
import { sweep } from "./deliver";

/**
 * Tells whether an `Authorization` header carries the right `CRON_SECRET`. Both sides are hashed
 * first so the comparison takes the same time whatever the lengths, and an unset or empty secret
 * never matches, so a host without the variable refuses everything instead of accepting a blank.
 */
export function isAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header ?? ""), digest(`Bearer ${secret}`));
}

/**
 * `GET /api/enquiry-emails/retry`: the URL a host scheduler calls every 15 minutes to run the
 * retry sweep (R-11). 401 without the right bearer secret. The answer holds counts only, never a
 * name or an address, so a leaked response or log line exposes nothing. It is GET because the
 * host's schedule calls GET (plan: Retry). Gotcha: the host may send its own authentication
 * scheme, which ALEF-018 must confirm; until then only new enquiries trigger a sweep on the host.
 */
export const retryEndpoint: Endpoint = {
  path: "/enquiry-emails/retry",
  method: "get",
  handler: async (req) => {
    if (!isAuthorized(req.headers.get("authorization"), process.env.CRON_SECRET)) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    return Response.json(await sweep(req.payload));
  },
};
