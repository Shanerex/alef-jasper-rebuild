import type { Photo } from "./cms";

/**
 * `sizes` values for the three places a photo appears (plan: Responsive layout). They tell the
 * browser how wide the image will be at each breakpoint so it picks the smallest file that
 * is sharp: a card is 509px wide at 1920 and 1018px at 3840, within the originals.
 * The breakpoints are in rem, so they move with the text size like the layout does.
 */
export const SIZES_CARD =
  "(min-width: 100rem) 26.5vw, (min-width: 82rem) 379px, (min-width: 64rem) 30vw, (min-width: 48rem) 45vw, calc(100vw - 2.5rem)";
export const SIZES_HERO = "(min-width: 64rem) 54vw, 100vw";
export const SIZES_DETAIL = "(min-width: 100rem) 55vw, (min-width: 82rem) 790px, (min-width: 64rem) 61vw, 92vw";

export type ImageAttributes = {
  src: string;
  srcSet?: string;
  sizes?: string;
  width?: number;
  height?: number;
};

/**
 * Builds the attributes of a plain `<img>` for a photo (R-12, AC-11): a `srcset` of the files
 * Payload made, `sizes`, and the original's width and height so the browser reserves the space
 * and the page does not jump (CLS).
 *
 * Decisions: no Next image optimizer, so nothing is resized at request time. A small photo has
 * the same width in all three sizes, and the same file name, so each width is listed once.
 * `src` is the `large` file (the best for a browser that ignores srcset). Gotcha: a photo saved
 * before `media:refresh` has no sizes, so it falls back to the original file with no srcset.
 */
export function imageAttributes(photo: Photo, sizes: string): ImageAttributes {
  const size = { width: photo.width ?? undefined, height: photo.height ?? undefined };
  const byWidth = new Map<number, string>();
  for (const s of photo.sizes) if (!byWidth.has(s.width)) byWidth.set(s.width, s.url);
  if (byWidth.size === 0) return { src: photo.url, ...size };
  const ordered = [...byWidth.entries()].sort((a, b) => a[0] - b[0]);
  const large = photo.sizes.find((s) => s.name === "large") ?? photo.sizes[photo.sizes.length - 1];
  return {
    src: large.url,
    srcSet: ordered.map(([width, url]) => `${url} ${width}w`).join(", "),
    sizes,
    ...size,
  };
}
