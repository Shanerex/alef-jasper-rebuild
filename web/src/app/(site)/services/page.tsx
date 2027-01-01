import type { Metadata } from "next";
import { PageIntro } from "@/components/site/page-intro";
import { QuoteBand } from "@/components/site/quote-band";
import { getServices } from "@/lib/cms";
import styles from "./services.module.css";

export const metadata: Metadata = {
  title: "Services",
  description: "Services from ALEF and Jasper: reinforcement detailing, steel bending lists and drawings for structures, prepared for contractors.",
};

/**
 * Services page (R-6): every service from the CMS in staff order (`order`), as a card grid
 * that is three across on a desktop, two on a tablet and one on a phone. Reads `services`
 * through `getServices`; a title is the only h2 on each card, under the page's one h1.
 */
export default async function ServicesPage() {
  const services = await getServices();
  return (
    <>
      <PageIntro label="What we do" title="Services" lead="Detailing and drawing services for contractors, prepared to the project's own standards." />
      <section className="aj-container aj-section" aria-label="Services">
        <div className="aj-grid" data-cards>
          {services.map((service) => (
            <article key={service.title} className={styles.card}>
              <h2>{service.title}</h2>
              <p>{service.description}</p>
            </article>
          ))}
        </div>
      </section>
      <QuoteBand />
    </>
  );
}
