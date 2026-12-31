import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CollectionConfig } from "payload";
import { anyone, isStaff } from "../access";

/**
 * Uploaded photos. Read is the one public operation in the whole CMS (the
 * public pages show these files); everything else is staff-only.
 * Decisions: no SVG, because files are served from our origin and an SVG can
 * carry script; `alt` is required (accessibility is correctness, invariant
 * 10); `credit` is optional but never invented (invariant 9) and
 * `isRendering` marks architectural renderings so pages can label them.
 * No image sizes yet: ALEF-016 adds the ones the layouts need.
 * Files go to `web/media/` in development (`MEDIA_DIR` overrides it, which the
 * tests use to keep uploads out of the working tree); a blob adapter comes with deploy.
 */
export const Media: CollectionConfig = {
  slug: "media",
  admin: { useAsTitle: "alt" },
  access: { read: anyone, create: isStaff, update: isStaff, delete: isStaff },
  upload: {
    staticDir: process.env.MEDIA_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../media"),
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  },
  fields: [
    { name: "alt", type: "text", required: true },
    { name: "credit", type: "text" },
    { name: "isRendering", type: "checkbox", defaultValue: false },
  ],
};
