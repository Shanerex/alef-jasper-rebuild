import type { CSSProperties } from "react";
import Link from "next/link";
import type { ProjectCard } from "@/lib/cms";
import { SIZES_INDEX } from "@/lib/photo";
import { allProjectsLabel } from "@/lib/statement";
import { Light } from "./light";
import { Photo } from "./photo";
import styles from "./project-index.module.css";

/**
 * The home project index (R-4, R-5): a navy section that lists the featured projects in staff
 * order (name, then sector and place, each a link) and, beside the list, one large photo whose
 * light washes the section. Below the list is the link to all projects, with their count.
 *
 * Decisions: option A of the plan. Every item holds its own photo and its own light, and CSS
 * `:has()` picks the active one (hovered item, else the item with keyboard focus, else the first),
 * so exactly one photo is active for any number of projects and no script is needed (invariant 11).
 * The interactive layout applies only to hover-capable screens from 64rem wide whose browser
 * supports `:has()`; every other visitor gets a stack that shows every photo, with no light. In
 * the interactive layout each `li` is `display: contents` so its photo can sit in the list's grid
 * and stay in view (sticky) beside the rows; the roles are written out because some browsers drop
 * list semantics from `display: contents`. Zero featured projects leave the section out.
 * Gotcha: `--count` is the number of rows, the one inline style here: the grid needs it to let the
 * photo span every row.
 */
export function ProjectIndex({ projects, total }: { projects: ProjectCard[]; total: number }) {
  if (projects.length === 0) return null;
  return (
    <section className={`aj-dark ${styles.index}`} aria-labelledby="featured" data-index="">
      <div className={`aj-container ${styles.in}`}>
        <h2 id="featured" className={styles.head}>
          Featured projects
        </h2>
        <ol className={styles.list} role="list" style={{ "--count": projects.length } as CSSProperties}>
          {projects.map((project) => (
            <li key={project.slug} className={styles.item} role="listitem">
              {project.photo ? <Light photo={project.photo} sizes={SIZES_INDEX} className={styles.light} /> : null}
              <div className={styles.row}>
                <h3>
                  <Link href={`/projects/${project.slug}`}>{project.name}</Link>
                </h3>
                <p>
                  {project.sector}, {project.location}
                </p>
              </div>
              {project.photo ? <Photo photo={project.photo} sizes={SIZES_INDEX} credit="tab" lowPriority className={styles.figure} /> : null}
            </li>
          ))}
        </ol>
        <p className={styles.all}>
          <Link href="/projects">{allProjectsLabel(total)}</Link>
        </p>
      </div>
    </section>
  );
}
