import type { ReactNode } from "react";
import type { Photo as PhotoData } from "@/lib/cms";
import { SIZES_HERO, SIZES_PROJECT_HERO } from "@/lib/photo";
import { Light } from "./light";
import { Photo } from "./photo";
import styles from "./hero.module.css";

/**
 * The full-bleed photo hero of the home page and of a project page (R-3, R-9).
 *
 * Decisions: the photo fills the whole hero and the text sits on it at the lower left over a navy
 * shade that is 82% under the text and fades out around it, which is what keeps white and gold text
 * at 4.5:1 over any photo (AC-16). The `home` variant takes the screen under the header, carries
 * the intro text and the buttons, and on a phone puts the photo on top, melting into navy that is
 * lit by the photo (`Light`); the light fades to plain navy partway down the text and its box is
 * smaller than the photo's, so it can never become the largest paint on the page (plan: Risks).
 * The `project` variant is 10rem shorter than the screen so the facts band shows on the first
 * screen, has only the name, and no light (the facts band has its own). With no photo the hero
 * is the navy panel alone: no image, no light, no error (A-2). The hero grows when the text needs
 * more height and never clips it: there are no fixed heights on text.
 * Gotcha: `children` (the buttons) belong inside the text block, after the intro.
 */
export function Hero({
  variant,
  heading,
  text,
  photo,
  children,
}: {
  variant: "home" | "project";
  heading: string;
  text?: string | null;
  photo: PhotoData | null;
  children?: ReactNode;
}) {
  const sizes = variant === "home" ? SIZES_HERO : SIZES_PROJECT_HERO;
  return (
    <section className={["aj-dark", styles.hero, styles[variant], photo ? "" : styles.solo].filter(Boolean).join(" ")} data-hero={variant}>
      {photo && variant === "home" ? <Light photo={photo} sizes={sizes} className={styles.light} /> : null}
      {photo ? <Photo photo={photo} sizes={sizes} variant="cover" credit="tab" priority className={styles.figure} /> : null}
      <div className={styles.copy} data-on-photo="">
        <div className="aj-container">
          <h1>{heading}</h1>
          {text ? <p className="aj-lead">{text}</p> : null}
          {children}
        </div>
      </div>
    </section>
  );
}
