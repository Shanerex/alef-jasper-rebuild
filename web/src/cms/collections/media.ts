import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CollectionConfig } from "payload";
import { anyone, isStaff } from "../access";
import { cleanUpload } from "../media-clean";
import { refreshCollectionHooks } from "../refresh";

/**
 * Uploaded photos. Read is the one public operation in the whole CMS (the
 * public pages show these files); everything else is staff-only.
 * Decisions: no SVG, because files are served from our origin and an SVG can
 * carry script; `alt` is required (accessibility is correctness, invariant
 * 10); `credit` is optional but never invented (invariant 9) and
 * `isRendering` marks architectural renderings so pages can label them.
 * Every upload is cleaned first (`cleanUpload`: upright, at most 2400px wide, no EXIF or GPS), then
 * three WebP sizes are made, never enlarged: `card` 768, `large` 1280 and `hero` 1920px wide
 * (ALEF-016 plan: Photos). `pasteURL: false` closes the fetch-from-URL path, which would skip
 * the cleaning hook.
 * Files go to `web/media/` in development (`MEDIA_DIR` overrides it, which the
 * tests use to keep uploads out of the working tree); a blob adapter comes with deploy.
 */
export const Media: CollectionConfig = {
  slug: "media",
  admin: { useAsTitle: "alt" },
  access: { read: anyone, create: isStaff, update: isStaff, delete: isStaff },
  hooks: { ...refreshCollectionHooks, beforeOperation: [cleanUpload] },
  upload: {
    staticDir: process.env.MEDIA_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../media"),
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    pasteURL: false,
    imageSizes: [
      { name: "card", width: 768, fit: "inside", withoutEnlargement: true, formatOptions: { format: "webp", options: { quality: 75 } } },
      { name: "large", width: 1280, fit: "inside", withoutEnlargement: true, formatOptions: { format: "webp", options: { quality: 75 } } },
      { name: "hero", width: 1920, fit: "inside", withoutEnlargement: true, formatOptions: { format: "webp", options: { quality: 75 } } },
    ],
  },
  fields: [
    { name: "alt", type: "text", required: true },
    { name: "credit", type: "text" },
    { name: "isRendering", type: "checkbox", defaultValue: false },
  ],
};
