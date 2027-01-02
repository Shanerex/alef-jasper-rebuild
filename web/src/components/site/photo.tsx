import type { Photo as PhotoData } from "@/lib/cms";
import { imageAttributes } from "@/lib/photo";
import styles from "./photo.module.css";

/** Where a photo's credit goes: a navy tab on the photo, a line below it, or nowhere (another part of the page shows it). */
export type CreditPlacement = "tab" | "below" | "none";

/**
 * The words that belong to a photo: the label "Rendering" for a photo staff marked as a rendering,
 * then the credit text exactly as stored. Null when there is nothing to say (no caption, no
 * placeholder), which the human chose for the 24 uncredited photos (ALEF-018 settles them before deploy).
 */
function captionParts(photo: PhotoData): { rendering: boolean; credit: string | null } | null {
  return photo.isRendering || photo.credit ? { rendering: photo.isRendering, credit: photo.credit } : null;
}

/** The label and credit as spans, shared by the tab and the line below so the wording cannot differ. */
function CaptionText({ photo }: { photo: PhotoData }) {
  const caption = captionParts(photo);
  if (!caption) return null;
  return (
    <>
      {caption.rendering ? <span className={styles.rendering}>Rendering</span> : null}
      {caption.credit ? <span>{caption.credit}</span> : null}
    </>
  );
}

/**
 * A project, team or hero photo as a `<figure>` (R-12, invariant 9).
 *
 * Decisions: the credit appears in one of three places (`credit`): a solid navy tab on the photo
 * (hero, project index, next project), a line below it, or `none` when the page shows it elsewhere
 * (project cards, via `PhotoCredit`). Every credit element carries `data-credit` with its
 * placement, so tests and pages can tell them apart. The tab is marked `data-on-photo`, which the
 * layout check uses to allow text over an image. A photo with no credit gets no element and no
 * placeholder. Images are plain `<img>` with `srcset`, lazy unless `priority` marks the first
 * image on the page (the LCP candidate; `lowPriority` queues later photos behind it), and always
 * have alt text because the CMS requires it. Cropped variants use CSS `object-fit`, never a new
 * file, so staff always see the whole photo in /admin.
 * Gotcha: the tab is positioned by the part of the page that uses it (it sits on the figure's
 * bottom edge by default); a figure with a tab is `position: relative`.
 */
export function Photo({
  photo,
  sizes,
  priority = false,
  lowPriority = false,
  variant = "natural",
  credit = "below",
  className,
}: {
  photo: PhotoData;
  sizes: string;
  priority?: boolean;
  /** For photos further down a long list: still lazy, and fetched after the first photos so they do not slow them. */
  lowPriority?: boolean;
  /** `natural` keeps the photo's shape; `card` (4:3) and `portrait` (4:5) crop so rows line up; `cover` fills its parent. */
  variant?: "natural" | "card" | "portrait" | "cover";
  credit?: CreditPlacement;
  className?: string;
}) {
  const attrs = imageAttributes(photo, sizes);
  const hasCaption = credit !== "none" && captionParts(photo) !== null;
  return (
    <figure className={[styles.figure, variant !== "natural" && styles[variant], credit === "tab" && styles.withTab, className].filter(Boolean).join(" ")}>
      {/* eslint-disable-next-line @next/next/no-img-element -- plain img with Payload's sizes, by design (plan) */}
      <img
        className={styles.image}
        alt={photo.alt}
        {...attrs}
        {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const, ...(lowPriority ? { fetchPriority: "low" as const } : {}) })}
        decoding="async"
      />
      {hasCaption ? (
        <figcaption className={credit === "tab" ? styles.tab : styles.caption} data-credit={credit} {...(credit === "tab" ? { "data-on-photo": "" } : {})}>
          <CaptionText photo={photo} />
        </figcaption>
      ) : null}
    </figure>
  );
}

/**
 * The credit as a line of its own, for a project card (R-8): below the name and place, so the
 * titles of cards in one row line up whether or not a card has a credit. It is a paragraph, not a
 * figcaption, because it sits outside the photo's figure. Returns nothing for an uncredited photo.
 */
export function PhotoCredit({ photo, className }: { photo: PhotoData; className?: string }) {
  if (!captionParts(photo)) return null;
  return (
    <p className={[styles.caption, className].filter(Boolean).join(" ")} data-credit="below">
      <CaptionText photo={photo} />
    </p>
  );
}
