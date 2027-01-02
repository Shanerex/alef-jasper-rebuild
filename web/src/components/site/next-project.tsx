import Link from "next/link";
import type { ProjectCard } from "@/lib/cms";
import { SIZES_HALF } from "@/lib/photo";
import { Photo } from "./photo";
import styles from "./next-project.module.css";

/**
 * The link at the end of a project page to the next project (R-11): the words "Next project",
 * its name, sector and place, and its photo with the credit in a navy tab. The whole block is one
 * target: the name's link is stretched over it with a pseudo-element, so the credit tab stays
 * plain text outside any link in the markup.
 * Decisions: a project with no photo shows its text alone (A-4). The page decides whether there
 * is a next project at all (none with fewer than two projects); this component always shows the
 * one it is given.
 */
export function NextProject({ project }: { project: ProjectCard }) {
  return (
    <section className={`aj-ivory ${styles.next}`} aria-labelledby="next-project" data-next-project="">
      <div className={styles.copy}>
        <p className={styles.label}>Next project</p>
        <h2 id="next-project">
          <Link href={`/projects/${project.slug}`}>{project.name}</Link>
        </h2>
        <p>
          {project.sector}, {project.location}
        </p>
      </div>
      {project.photo ? <Photo photo={project.photo} sizes={SIZES_HALF} credit="tab" lowPriority className={styles.figure} /> : null}
    </section>
  );
}
