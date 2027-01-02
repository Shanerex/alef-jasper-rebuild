import type { Photo as PhotoData } from "@/lib/cms";
import { imageAttributes } from "@/lib/photo";
import styles from "./light.module.css";

/**
 * Ambient light (R-16): a blurred copy of a photo behind a navy part of the page, as if the photo
 * lit the room. It is decoration only: `aria-hidden`, empty alt text, lazy, CSS only.
 *
 * Decisions: it takes the same `sizes` as the photo it copies, so the browser picks the same file
 * and fetches it once. The box clips its own blur. The box is drawn only where the browser can
 * mask it (`@supports (mask-image)`), because without the mask the copy would be far too bright
 * behind text; the mask, at most 20% behind text, is what the contrast rule rests on (AC-16). The
 * page part that uses it sets the box's size and its own mask through `className`.
 * Gotcha: it must sit inside a positioned parent, and it does not count as a photo in the
 * photo-visibility tests (AC-3, AC-4, AC-10).
 */
export function Light({ photo, sizes, className }: { photo: PhotoData; sizes: string; className?: string }) {
  const attrs = imageAttributes(photo, sizes);
  return (
    <div className={[styles.light, className].filter(Boolean).join(" ")} aria-hidden="true" data-light="">
      {/* eslint-disable-next-line @next/next/no-img-element -- plain img with Payload's sizes, by design (plan) */}
      <img alt="" {...attrs} loading="lazy" decoding="async" />
    </div>
  );
}
