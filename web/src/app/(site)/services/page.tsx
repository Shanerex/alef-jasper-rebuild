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
 * Services page (R-13): every service from the CMS in staff order (`order`) as a ruled row,
 * the title on the left and the text on the right from 64rem, stacked below; no outlined boxes.
 * Reads `services` through `getServices`, so a service staff add is a new row on the next visit;
 * a title is the only h2 in its row, under the page's one h1.
 */
export default async function ServicesPage() {
  const services = await getServices();
  return (
    <>
      <PageIntro title="Services" lead="Detailing and drawing services for contractors, prepared to the project's own standards." />
      <section className="aj-container aj-section" aria-label="Services">
        <div className="aj-rows" data-rows="">
          {services.map((service) => (
            <article key={service.title} className={styles.row}>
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
