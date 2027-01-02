import Link from "next/link";
import type { ProjectCard as ProjectCardData } from "@/lib/cms";
import { SIZES_CARD, SIZES_CARD_LARGE } from "@/lib/photo";
import { Photo, PhotoCredit } from "./photo";
import styles from "./project-card.module.css";

/**
 * One project on /projects (R-8): photo, name, sector and place, then the credit line, so the
 * names of cards in a row line up whether or not a card has a credit.
 * `position` is the card's place in the grid: the first card is the page's likely largest image (it
 * loads eagerly with high priority, which keeps LCP low), and cards after the first row queue
 * behind it. `large` marks the wider cards (two per row, 6 of 12 columns); it only picks the
 * `sizes` hint, because the page's grid decides the widths.
 * Decisions: the name is the link, stretched over the whole card with a pseudo-element, so the
 * credit stays plain text outside any link; the photo itself shows no caption (`credit="none"`)
 * because the credit is drawn below the name; a project whose photo was removed shows no picture
 * rather than a broken one.
 */
export function ProjectCard({ project, position = 0, large = false }: { project: ProjectCardData; position?: number; large?: boolean }) {
  return (
    <article className={styles.card}>
      {project.photo ? (
        <Photo photo={project.photo} sizes={large ? SIZES_CARD_LARGE : SIZES_CARD} variant="card" credit="none" priority={position === 0} lowPriority={position > 2} />
      ) : null}
      <h3 className={styles.title}>
        <Link href={`/projects/${project.slug}`}>{project.name}</Link>
      </h3>
      <p className={styles.meta}>
        {project.sector}, {project.location}
      </p>
      {project.photo ? <PhotoCredit photo={project.photo} className={styles.credit} /> : null}
    </article>
  );
}
