import { revalidatePath } from "next/cache.js";
import { after } from "next/server.js";
import type { CollectionConfig, GlobalConfig, PayloadRequest } from "payload";

/**
 * How long after a save the second refresh runs, in milliseconds.
 *
 * Evidence: QA's stress run of the stale-page bug saw 6 of 16 stale pages with no pause between
 * a visit and a save, and 0 of 16 with a 3 second pause, so a page build that started before a
 * save had finished within 3 seconds. Measured on the e2e server with a local database (12 runs),
 * a rebuild of `/` took 23 to 161 ms and a save 44 to 99 ms. 3 seconds is QA's pause, about 20
 * times the slowest rebuild seen, and the cheapest delay the evidence supports. It does not cover
 * a build still running when the delay ends (a slow remote database, a cold start); that page
 * stays old until the next save, as before.
 */
export const SECOND_REFRESH_DELAY_MS = 3000;

/** The message Next throws when a cache call runs outside a request (the seed, vitest, the `payload` command line). */
const OUTSIDE_NEXT = "static generation store missing";

/** The message `after` throws when called outside a request, which is the same situation seen from `after`. */
const AFTER_OUTSIDE_REQUEST = "outside a request scope";

/**
 * Marks every public page out of date, so each is rebuilt on its next visit (R-2), and does it
 * again a few seconds later (ALEF-019 AC-4).
 *
 * Decisions: one `revalidatePath("/", "layout")` covers everything a save can change: a new or
 * renamed project address, a deleted page, a photo or office shared by several pages, and the
 * header and footer (plan: option A). Next runs it after the request handler finishes, so after
 * Payload commits. That is not enough alone: Next stamps a rebuilt page with the time its build
 * ENDED and counts it as fresh if that is later than the refresh. A build that read the old
 * content before the save, or between this hook and Payload's commit, and ended after the
 * refresh, is therefore kept as "fresh" and shown until the next save. The second refresh is
 * stamped later, so it marks such a page out of date too. The save response is not delayed: the
 * second refresh is scheduled with `after`, which Next runs once the response is sent and, on
 * Vercel, keeps alive through `waitUntil` (a bare `setTimeout` would be dropped there). `after`
 * works in route handlers and server functions, where Payload runs these hooks.
 * What it does not cover: a build still running when the delay ends (see
 * `SECOND_REFRESH_DELAY_MS`), and a function stopped before the delay ends (`after` is best
 * effort and stops at the route's maximum duration). Between the save and the second refresh a
 * visitor can still be served an old page once.
 * Gotchas: outside a Next request Next throws "static generation store missing"; that one error
 * is expected and ignored, no second refresh is scheduled and no timer is created, so a seed or
 * script exits normally. Any other error is logged. A failed refresh, first or second, must
 * never fail the staff member's save. Each save schedules its own second refresh; several saves
 * close together just refresh several times, which is cheap. `next/cache.js` and
 * `next/server.js` are imported with their extensions because those tools load the config
 * outside Next's bundler.
 */
export function refreshPublicPages({ req }: { req: PayloadRequest }): void {
  try {
    revalidatePath("/", "layout");
  } catch (error) {
    if (errorMessage(error).includes(OUTSIDE_NEXT)) return;
    req.payload.logger.error({ err: error }, "Could not refresh the public pages after a save");
  }
  try {
    after(() => refreshAgainLater(req));
  } catch (error) {
    if (errorMessage(error).includes(AFTER_OUTSIDE_REQUEST)) return;
    req.payload.logger.error({ err: error }, "Could not schedule the second refresh of the public pages after a save");
  }
}

/**
 * The work `after` runs: waits `SECOND_REFRESH_DELAY_MS`, then refreshes every public page again.
 * Decision: it never throws, because Next would only print the error and the save is long done;
 * a failure is logged like any other refresh failure. The timer exists only once Next runs this,
 * so nothing outside a Next request ever creates one.
 */
async function refreshAgainLater(req: PayloadRequest): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, SECOND_REFRESH_DELAY_MS));
  try {
    revalidatePath("/", "layout");
  } catch (error) {
    req.payload.logger.error({ err: error }, "Could not run the second refresh of the public pages after a save");
  }
}

/** The text of a thrown value, whatever it is. Used only to recognise Next's two "no request" errors. */
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Hooks for a content collection: refresh after a change and after a delete. `users` and
 * `enquiries` never get these, as they are staff-only and appear on no public page.
 * Each hook returns the saved document unchanged, which Payload's `afterChange` expects.
 */
export const refreshCollectionHooks: NonNullable<CollectionConfig["hooks"]> = {
  afterChange: [
    ({ doc, req }) => {
      refreshPublicPages({ req });
      return doc;
    },
  ],
  afterDelete: [
    ({ doc, req }) => {
      refreshPublicPages({ req });
      return doc;
    },
  ],
};

/** Hooks for a global: refresh after a change (a global cannot be deleted). */
export const refreshGlobalHooks: NonNullable<GlobalConfig["hooks"]> = {
  afterChange: [
    ({ doc, req }) => {
      refreshPublicPages({ req });
      return doc;
    },
  ],
};
