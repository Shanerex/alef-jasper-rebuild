import { revalidatePath } from "next/cache.js";
import type { CollectionConfig, GlobalConfig, PayloadRequest } from "payload";

/**
 * Marks every public page out of date, so each is rebuilt on its next visit (R-2).
 *
 * Decisions: one `revalidatePath("/", "layout")` covers everything a save can change: a new or
 * renamed project address, a deleted page, a photo or office shared by several pages, and the
 * header and footer (plan: option A). Next runs it after the request handler finishes, so after
 * Payload commits; the next visitor waits for the fresh page and is never served the old one.
 * Gotchas: outside a Next request (the seed, vitest, the `payload` command line) Next throws
 * "static generation store missing"; that one error is expected and ignored, and any other is
 * logged. A failed refresh must never fail the staff member's save. `next/cache.js` is imported
 * with its extension because those tools load the config outside Next's bundler.
 */
export function refreshPublicPages({ req }: { req: PayloadRequest }): void {
  try {
    revalidatePath("/", "layout");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes("static generation store missing")) {
      req.payload.logger.error({ err: error }, "Could not refresh the public pages after a save");
    }
  }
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
