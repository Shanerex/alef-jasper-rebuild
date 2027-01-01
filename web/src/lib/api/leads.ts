import type { LeadPayload, LeadResponse } from "@/lib/types/lead";

/**
 * Where the old enquiry form posts. The address is on our own origin: `next.config.ts` rewrites
 * `/legacy-api/leads` to the Spring API's `/api/leads`, because by Spring's own code it refuses
 * a cross-origin post from the browser (CORS is open only on `/api/admin/**`). ALEF-017
 * deletes this file, the rewrite and the Spring API together.
 */
const LEADS_URL = "/legacy-api/leads";

/**
 * Submits a contact form lead (architecture 3.4, feature 011) to the old Spring API through the
 * rewrite above.
 *
 * No cache: this is a mutation, not a read.
 *
 * Throws an error carrying the HTTP status code as a number property on the
 * thrown object so the ContactForm can distinguish:
 *   - 400 -> validation error (mark fields)
 *   - 429 -> rate limit (show retry copy)
 *   - 5xx / network -> server error (show retry copy with email fallback)
 *
 * The caller (ContactForm) catches and maps the status to the error state.
 */
export async function submitLead(payload: LeadPayload): Promise<LeadResponse> {
  const res = await fetch(LEADS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (!res.ok) {
    const err = new Error(`Lead submission failed: ${res.status}`) as Error & {
      status: number;
    };
    err.status = res.status;
    throw err;
  }

  return res.json();
}
