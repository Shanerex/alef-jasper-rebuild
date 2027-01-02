import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/page-intro";
import { ProjectCard } from "@/components/site/project-card";
import { QuoteBand } from "@/components/site/quote-band";
import { getProjects } from "@/lib/cms";
import styles from "./projects.module.css";

export const metadata: Metadata = {
  title: "Projects",
  description: "Selected ALEF and Jasper projects across the Gulf, with sector, location and photos.",
};

/**
 * Projects page (R-8): every project in staff order with its photo, name, sector and location,
 * in rows of two large cards then three smaller ones on a desktop, two across on a tablet and
 * one on a phone, and a link to the full register (/register is linked from here as well as the
 * footer). Reads `projects` through `getProjects`. The credit and rendering label show below each
 * name, only where a photo has them. With a number of projects that is not a multiple of five the
 * last row is shorter (A-4).
 */
export default async function ProjectsPage() {
  const projects = await getProjects();
  return (
    <>
      <PageIntro title="Projects" lead="A selection of the work we have detailed, with the sector and the place of each project." />
      <section className="aj-container aj-section" aria-label="Projects">
        <div className="aj-grid" data-cards="2 3">
          {projects.map((project, position) => (
            <ProjectCard key={project.slug} project={project} position={position} large={position % 5 < 2} />
          ))}
        </div>
        <p className={styles.register}>
          Looking for a particular job? See the <Link href="/register">full project register</Link>.
        </p>
      </section>
      <QuoteBand />
    </>
  );
}
