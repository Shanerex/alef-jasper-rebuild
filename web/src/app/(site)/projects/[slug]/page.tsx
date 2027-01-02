import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/site/hero";
import { Light } from "@/components/site/light";
import { NextProject } from "@/components/site/next-project";
import { QuoteBand } from "@/components/site/quote-band";
import { getNextProject, getProject, getProjectSlugs } from "@/lib/cms";
import { SIZES_PROJECT_HERO } from "@/lib/photo";
import { padNumber, showsRegisterList } from "@/lib/register";
import styles from "./detail.module.css";

type Props = { params: Promise<{ slug: string }> };

/**
 * Builds the address of every project at build time. `dynamicParams` stays on (its default), so
 * a project staff add later is rendered on its first visit without a rebuild (R-2).
 */
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return (await getProjectSlugs()).map((slug) => ({ slug }));
}

/** Title and description from the project itself: its name, and its summary or a line built from sector and place. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await getProject((await params).slug);
  if (!project) return { title: "Project not found" };
  return {
    title: project.name,
    description: project.summary?.slice(0, 200) || `${project.sector} project in ${project.location}, detailed by ALEF and Jasper.`,
  };
}

/**
 * Project detail (R-9, R-10, R-11): the photo full-bleed with the name as the page's h1, then a
 * navy facts band (sector, place, register numbers padded to three digits) lit by the same photo,
 * the summary when there is one, the "On our register" list when it adds something, a link to the
 * next project and the quote band.
 * Decisions: without a photo the hero and the facts band are plain navy (no light); owner and
 * contractor are never shown and never read (`getProject` does not select them); the register list
 * is left out when it would only repeat the project's own name (`showsRegisterList`). An unknown
 * address calls `notFound()`, which answers 404 with the styled 404 page (AC-12 of ALEF-016).
 */
export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();
  const next = await getNextProject(slug);
  const numbers = project.entries.map((entry) => padNumber(entry.number)).join(", ");
  return (
    <>
      <Hero variant="project" heading={project.name} photo={project.photo} />
      <section className={`aj-dark ${styles.facts}`} aria-label="Project facts" data-facts="">
        {project.photo ? <Light photo={project.photo} sizes={SIZES_PROJECT_HERO} className={styles.light} /> : null}
        <dl className="aj-container">
          <div>
            <dt>Sector</dt>
            <dd>{project.sector}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{project.location}</dd>
          </div>
          {project.entries.length > 0 ? (
            <div>
              <dt>{project.entries.length === 1 ? "Register number" : "Register numbers"}</dt>
              <dd>{numbers}</dd>
            </div>
          ) : null}
        </dl>
      </section>
      {project.summary ? (
        <section className="aj-container aj-section" aria-label="Summary">
          <p className={`aj-lead ${styles.summary}`}>{project.summary}</p>
        </section>
      ) : null}
      {showsRegisterList(project) ? (
        <section className="aj-container aj-section aj-split" aria-labelledby="on-register">
          <div className="aj-group">
            <h2 id="on-register">On our register</h2>
            <p>
              <Link href="/register">See the full register</Link>
            </p>
          </div>
          <ul className={`aj-rows ${styles.entries}`}>
            {project.entries.map((entry) => (
              <li key={entry.number}>
                <span className={styles.num}>{padNumber(entry.number)}</span>
                <span>{entry.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {next ? <NextProject project={next} /> : null}
      <QuoteBand />
    </>
  );
}
