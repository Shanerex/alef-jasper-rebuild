import Link from "next/link";
import type { ProjectCard as ProjectCardData } from "@/lib/cms";
import { SIZES_CARD } from "@/lib/photo";
import { Photo } from "./photo";
import styles from "./project-card.module.css";

/**
 * One project in a grid: photo (with its credit and rendering label), name, and sector and
 * location. Used on the home page and the projects page.
 * `position` is the card's place in the grid: the first card is the page's likely largest image (it loads
 * eagerly with high priority, which keeps LCP low), and cards after the first row queue behind it.
 * Decisions: the name is the link, stretched over the whole card with a pseudo-element, so the
 * photo caption stays plain text outside any link; a project whose photo was removed shows no
 * picture rather than a broken one.
 */
export function ProjectCard({ project, position = 0 }: { project: ProjectCardData; position?: number }) {
  return (
    <article className={styles.card}>
      {project.photo ? <Photo photo={project.photo} sizes={SIZES_CARD} variant="card" priority={position === 0} lowPriority={position > 2} /> : null}
      <h3 className={styles.title}>
        <Link href={`/projects/${project.slug}`}>{project.name}</Link>
      </h3>
      <p className={styles.meta}>
        {project.sector} &middot; {project.location}
      </p>
    </article>
  );
}
