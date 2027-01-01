import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/site/photo";
import { QuoteBand } from "@/components/site/quote-band";
import { ProjectCard } from "@/components/site/project-card";
import { getHome } from "@/lib/cms";
import { SIZES_HERO } from "@/lib/photo";
import styles from "./home.module.css";

export const metadata: Metadata = {
  title: { absolute: "ALEF and Jasper: rebar detailing and engineering drawings" },
  description:
    "Rebar detailing and engineering drawings for Gulf contractors. See past projects, our services and our offices, and request a quote.",
};

/**
 * Home page (R-5): the hero (heading, text and, when staff set one, a photo) and the featured
 * projects in the order staff set in /admin. Reads the homepage global through `getHome`.
 * Decisions: a hero with no photo shows its copy alone on the navy panel (A-2); the hero photo
 * is the first image on the page, so it loads eagerly with high priority (it is the LCP
 * candidate); the featured section is left out when staff picked no projects.
 */
export default async function HomePage() {
  const home = await getHome();
  return (
    <>
      <section className={`aj-hero aj-dark ${home.image ? "" : styles.solo}`}>
        <div className={`aj-hero-copy ${styles.heroCopy}`}>
          <p className="aj-label">ALEF and Jasper</p>
          <h1>{home.heading}</h1>
          {home.text ? <p>{home.text}</p> : null}
          <div className="aj-actions">
            <Link className="aj-button" href="/projects">
              View projects
            </Link>
            <Link className="aj-button aj-outline" href="/services">
              Our services
            </Link>
          </div>
        </div>
        {home.image ? <Photo photo={home.image} sizes={SIZES_HERO} variant="fill" priority /> : null}
      </section>

      {home.featured.length > 0 ? (
        <section className="aj-container aj-section" aria-labelledby="featured">
          <div className={styles.sectionHead}>
            <div className="aj-stack">
              <p className="aj-label">Selected work</p>
              <h2 id="featured">Featured projects</h2>
            </div>
            <Link className="aj-button aj-outline" href="/projects">
              All projects
            </Link>
          </div>
          <div className="aj-grid" data-cards>
            {home.featured.map((project, position) => (
              <ProjectCard key={project.slug} project={project} position={home.image ? position + 1 : position} />
            ))}
          </div>
        </section>
      ) : null}

      <QuoteBand />
    </>
  );
}
