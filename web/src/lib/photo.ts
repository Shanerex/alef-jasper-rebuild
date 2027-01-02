import type { Photo } from "./cms";

/**
 * `sizes` values for the places a photo appears (ALEF-016 plan: Responsive layout, ALEF-019 plan: Components). They tell the
 * browser how wide the image will be at each breakpoint so it picks the smallest file that
 * is sharp: a card is 509px wide at 1920 and 1018px at 3840, within the originals.
 * The breakpoints are in rem, so they move with the text size like the layout does.
 */
export const SIZES_CARD =
  "(min-width: 100rem) 26.5vw, (min-width: 82rem) 379px, (min-width: 64rem) 30vw, (min-width: 48rem) 45vw, calc(100vw - 2.5rem)";
/** The full-bleed hero on the home page: the photo is as wide as the screen at every size. */
export const SIZES_HERO = "100vw";
/**
 * The project hero: as wide as the screen. On a phone the photo is taller than wide, so 150vw would
 * be sharper, but that made the browser fetch the 1280px file (151 KB for the first project) and
 * missed the 2.5 s LCP budget (2.6 to 3.0 s); at 100vw it fetches the 768px file (71 KB). This is
 * the third cut of the R-16 order ("phone hero photo size"), recorded in review.md.
 */
export const SIZES_PROJECT_HERO = "100vw";
/** A home index photo: columns 6 to 12 of 12 (58% of the screen) beside the list from 64rem, two across on a tablet, full width on a phone. */
export const SIZES_INDEX = "(min-width: 64rem) 58vw, (min-width: 48rem) 45vw, calc(100vw - 2rem)";
/** A large card on /projects: 6 of 12 columns from 64rem. */
export const SIZES_CARD_LARGE = "(min-width: 100rem) 40vw, (min-width: 82rem) 590px, (min-width: 64rem) 46vw, (min-width: 48rem) 45vw, calc(100vw - 2rem)";
/** Half the screen: the next-project photo beside its text from 64rem. */
export const SIZES_HALF = "(min-width: 64rem) 50vw, 100vw";
/** A team portrait: four across from 64rem, three on a tablet, two on a phone. */
export const SIZES_PORTRAIT = "(min-width: 100rem) 20vw, (min-width: 64rem) 23vw, (min-width: 48rem) 30vw, 45vw";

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
