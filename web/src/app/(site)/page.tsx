import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { Hero } from "@/components/site/hero";
import { QuoteBand } from "@/components/site/quote-band";
import { ProjectIndex } from "@/components/site/project-index";
import { getCounts, getHome, getServices } from "@/lib/cms";
import { statementClauses } from "@/lib/statement";
import styles from "./home.module.css";

export const metadata: Metadata = {
  title: { absolute: "ALEF and Jasper: rebar detailing and engineering drawings" },
  description:
    "Rebar detailing and engineering drawings for Gulf contractors. See past projects, our services and our offices, and request a quote.",
};

/**
 * Home page (R-3): the full-bleed hero (heading, text, the quote button and, when staff set one,
 * a photo) and the project index: the featured projects in the order staff set in /admin. Reads
 * the homepage global through `getHome` and the project count through `getCounts`.
 * Decisions: a hero with no photo shows its copy alone on the navy panel (A-2); the hero photo
 * is the first image on the page, so it loads eagerly with high priority (it is the LCP
 * candidate); the featured section is left out when staff picked no projects.
 */
export default async function HomePage() {
  const [home, counts, services] = await Promise.all([getHome(), getCounts(), getServices()]);
  const clauses = statementClauses(counts);
  return (
    <>
      <Hero variant="home" heading={home.heading} text={home.text} photo={home.image}>
        <div className="aj-actions">
          <Link className="aj-button" href="/contact">
            Request a quote
          </Link>
          <Link className="aj-button aj-outline" href="/projects">
            View projects
          </Link>
        </div>
      </Hero>

      <ProjectIndex projects={home.featured} total={counts.projects} />

      {clauses.length > 0 ? (
        <section className="aj-ivory" aria-label="In numbers" data-statement="">
          <div className="aj-container aj-section">
            <p className={`${styles.statement} aj-reveal`}>
              {clauses.map((clause) => (
                <Fragment key={clause.href}>
                  <Link href={clause.href}>{clause.link}</Link>
                  {clause.rest}{" "}
                </Fragment>
              ))}
            </p>
          </div>
        </section>
      ) : null}

      {services.length > 0 ? (
        <section className={`aj-container aj-section aj-split ${styles.services}`} aria-labelledby="what-we-prepare" data-services="">
          <div className="aj-group">
            <h2 id="what-we-prepare">What we prepare</h2>
            <p>Drawings and schedules that your site team and your fabricator can work from.</p>
            <Link className="aj-button aj-outline" href="/services">
              Our services
            </Link>
          </div>
          <ul className="aj-rows">
            {services.map((service) => (
              <li key={service.title}>
                <h3>
                  <Link href="/services">{service.title}</Link>
                </h3>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <QuoteBand />
    </>
  );
}
