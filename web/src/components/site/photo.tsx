import type { Photo as PhotoData } from "@/lib/cms";
import { imageAttributes } from "@/lib/photo";
import styles from "./photo.module.css";

/**
 * A project, team or hero photo as a `<figure>`, with its caption (R-11, invariant 9).
 *
 * Decisions: the caption exists only when there is something to say: the label "Rendering" for
 * a photo staff marked as a rendering, and the credit text exactly as stored. A photo with no
 * credit gets no credit line and no placeholder (the human chose this for the 24 uncredited
 * photos; ALEF-018 settles them before deploy). Images are plain `<img>` with `srcset`, lazy
 * unless `priority` marks the first image on the page (the LCP candidate; `lowPriority` marks the
 * later photos of a long list so they queue behind it), and always have
 * alt text because the CMS requires it. Cropped variants use CSS `object-fit`, never a new file,
 * so staff always see the whole photo in /admin.
 */
export function Photo({
  photo,
  sizes,
  priority = false,
  lowPriority = false,
  variant = "natural",
  className,
}: {
  photo: PhotoData;
  sizes: string;
  priority?: boolean;
  /** For photos further down a long list: still lazy, and fetched after the first photos so they do not slow them. */
  lowPriority?: boolean;
  /** `natural` keeps the photo's shape; `card` (4:3) and `portrait` (4:5) crop so rows line up; `fill` fills the hero column. */
  variant?: "natural" | "card" | "portrait" | "fill";
  className?: string;
}) {
  const attrs = imageAttributes(photo, sizes);
  const caption = photo.isRendering || photo.credit;
  return (
    <figure className={[styles.figure, variant !== "natural" && styles[variant], className].filter(Boolean).join(" ")}>
      {/* eslint-disable-next-line @next/next/no-img-element -- plain img with Payload's sizes, by design (plan) */}
      <img
        className={styles.image}
        alt={photo.alt}
        {...attrs}
        {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const, ...(lowPriority ? { fetchPriority: "low" as const } : {}) })}
        decoding="async"
      />
      {caption ? (
        <figcaption className={styles.caption}>
          {photo.isRendering ? <span className={styles.rendering}>Rendering</span> : null}
          {photo.credit ? <span>{photo.credit}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
