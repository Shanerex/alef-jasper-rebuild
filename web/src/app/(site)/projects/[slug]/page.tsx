import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro } from "@/components/site/page-intro";
import { Photo } from "@/components/site/photo";
import { QuoteBand } from "@/components/site/quote-band";
import { getProject, getProjectSlugs } from "@/lib/cms";
import { SIZES_DETAIL } from "@/lib/photo";
import { padNumber } from "@/lib/register";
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
 * Project detail (R-7): name, sector, location, the summary when there is one, the photo with
 * its credit and rendering label, and each linked register entry as padded number and name.
 * Owner and contractor are never shown here and never read (`getProject` does not select them).
 * An unknown address calls `notFound()`, which answers 404 with the styled 404 page (AC-12).
 */
export default async function ProjectPage({ params }: Props) {
  const project = await getProject((await params).slug);
  if (!project) notFound();
  return (
    <>
      <PageIntro label={project.sector} title={project.name} lead={project.location} />
      <section className="aj-container aj-section" aria-label="Project details">
        <div className={styles.layout}>
          {project.photo ? (
            <div className={styles.photo}>
              <Photo photo={project.photo} sizes={SIZES_DETAIL} priority />
            </div>
          ) : null}
          <div className={`${styles.facts} aj-stack`}>
            <dl>
              <div>
                <dt>Sector</dt>
                <dd>{project.sector}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{project.location}</dd>
              </div>
            </dl>
            {project.summary ? <p>{project.summary}</p> : null}
            {project.entries.length > 0 ? (
              <div>
                <h2 style={{ fontSize: "1.25rem" }}>Register entries</h2>
                <ul className={styles.entries}>
                  {project.entries.map((entry) => (
                    <li key={entry.number}>
                      <span className={styles.num}>{padNumber(entry.number)}</span>
                      <span>{entry.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p>
              <Link href="/projects">All projects</Link>
            </p>
          </div>
        </div>
      </section>
      <QuoteBand />
    </>
  );
}
