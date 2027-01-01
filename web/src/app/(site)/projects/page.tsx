import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/page-intro";
import { ProjectCard } from "@/components/site/project-card";
import { QuoteBand } from "@/components/site/quote-band";
import { getProjects } from "@/lib/cms";

export const metadata: Metadata = {
  title: "Projects",
  description: "Selected ALEF and Jasper projects across the Gulf, with sector, location and photos.",
};

/**
 * Projects page (R-6): every project in staff order with its photo, sector and location, three
 * across on a desktop, two on a tablet and one on a phone, and a link to the full register
 * (R-4: /register is linked from here as well as the footer). Reads `projects` through
 * `getProjects`. Photos show their credit and rendering label only where they have them.
 */
export default async function ProjectsPage() {
  const projects = await getProjects();
  return (
    <>
      <PageIntro label="Our work" title="Projects" lead="A selection of the work we have detailed, with the sector and the place of each project." />
      <section className="aj-container aj-section" aria-label="Projects">
        <div className="aj-grid" data-cards>
          {projects.map((project, position) => (
            <ProjectCard key={project.slug} project={project} position={position} />
          ))}
        </div>
        <p style={{ marginBlockStart: "2.5rem" }}>
          Looking for a particular job? See the <Link href="/register">full project register</Link>.
        </p>
      </section>
      <QuoteBand />
    </>
  );
}
