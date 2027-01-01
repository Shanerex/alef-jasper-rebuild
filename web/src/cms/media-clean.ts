import { APIError, type CollectionBeforeOperationHook } from "payload";
import sharp, { type Sharp } from "sharp";

/** Longest side the stored original may have. Larger uploads are scaled down to this width. */
export const MAX_ORIGINAL_WIDTH = 2400;

/** Formats the cleaner re-encodes in their own format, with the quality it uses for each. */
const ENCODERS = {
  jpeg: (s: Sharp) => s.jpeg({ quality: 90 }),
  png: (s: Sharp) => s.png(),
  webp: (s: Sharp) => s.webp({ quality: 90 }),
  avif: (s: Sharp) => s.avif({ quality: 70 }),
} as const;

const MIME: Record<keyof typeof ENCODERS, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

/**
 * Says which of the four allowed formats an image is, or `undefined` when it is none of them.
 *
 * Decisions: sharp reports AVIF as `heif`, the same name it gives HEIC, so `heif` alone cannot
 * be trusted; it counts as AVIF only when the picture inside is AV1-coded, which is what AVIF
 * means. An HEIC (HEVC inside) stays refused: `media.ts` does not allow it and the bundled
 * sharp cannot decode it. Gotcha: the other formats are named by sharp exactly as our encoder
 * table names them.
 */
function allowedKind(meta: { format?: string; compression?: string }): keyof typeof ENCODERS | undefined {
  if (meta.format === "heif") return meta.compression === "av1" ? "avif" : undefined;
  return meta.format && meta.format in ENCODERS ? (meta.format as keyof typeof ENCODERS) : undefined;
}

/**
 * Re-encodes one image so it is upright, at most 2400px wide and carries no metadata.
 *
 * Decisions: sharp drops EXIF (GPS, camera, time), XMP and the colour profile unless told to
 * keep them, so simply re-encoding is the cleaning step; `rotate()` applies the EXIF
 * orientation first, or the photo would lie on its side once the tag is gone; the format is
 * kept so a PNG stays a PNG and an AVIF stays an AVIF. Gotcha: a file that sharp cannot decode,
 * or whose format is not one of the four allowed image types, is refused with a 400 rather
 * than stored unchecked.
 */
export async function cleanImage(input: Buffer): Promise<{ data: Buffer; mimetype: string }> {
  let kind: keyof typeof ENCODERS | undefined;
  try {
    kind = allowedKind(await sharp(input).metadata());
  } catch {
    throw new APIError("The file is not a readable image.", 400);
  }
  if (!kind) throw new APIError("The file is not a supported image type.", 400);
  try {
    const resized = sharp(input).rotate().resize({ width: MAX_ORIGINAL_WIDTH, withoutEnlargement: true });
    const data = await ENCODERS[kind](resized).toBuffer();
    return { data, mimetype: MIME[kind] };
  } catch {
    throw new APIError("The image could not be processed.", 400);
  }
}

/**
 * `beforeOperation` hook for `media`: swaps the uploaded bytes for the cleaned image before
 * Payload stores anything, so the original and every generated size come from clean pixels.
 *
 * Decisions: it runs before Payload's access check, so it does image work only for a signed-in
 * user or a Local API call (`overrideAccess`); an anonymous request then reaches the access
 * rule and is refused without any sharp work (plan: Photos). Payload's own `resizeOptions`
 * is not used: /admin sends crop data even for a focal-point edit, and Payload then stores
 * an uncropped file unchanged, GPS included. Gotcha: when no file is sent (a plain field or
 * focal-point edit) there is nothing to clean here; the stored file was cleaned when it was
 * uploaded (or by `media:refresh`).
 */
export const cleanUpload: CollectionBeforeOperationHook = async ({ args, operation, overrideAccess, req }) => {
  if (operation !== "create" && operation !== "update") return args;
  const file = req.file;
  if (!file || !(overrideAccess || req.user)) return args;
  const { data, mimetype } = await cleanImage(file.data);
  req.file = { ...file, data, mimetype, size: data.length };
  return args;
};
