import type { Metadata } from "next";
import { PageIntro } from "@/components/site/page-intro";
import { QuoteBand } from "@/components/site/quote-band";
import { getAbout } from "@/lib/cms";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "About us",
  description: "About ALEF and Jasper: company facts, our history and the clients we have worked for.",
};

/**
 * About page (R-10): company history beside the company facts, then the client name list.
 * Reads the `company` and `clients` globals through `getAbout`. History is plain text, so a
 * blank line starts a new paragraph. Sections with nothing to show are left out (A-2).
 */
export default async function AboutPage() {
  const about = await getAbout();
  const paragraphs = (about.history ?? "").split(/\n\s*\n/).filter((p) => p.trim());
  return (
    <>
      <PageIntro label="Company" title="About us" lead="Who we are, and who we have worked for." />
      {paragraphs.length > 0 || about.facts.length > 0 ? (
        <section className="aj-container aj-section" aria-label="Company">
          <div className={styles.layout}>
            {paragraphs.length > 0 ? (
              <div className={`${styles.history} aj-stack`}>
                <h2>Our history</h2>
                {paragraphs.map((text) => (
                  <p key={text}>{text}</p>
                ))}
              </div>
            ) : null}
            {about.facts.length > 0 ? (
              <div className={styles.facts}>
                <dl>
                  {about.facts.map((fact) => (
                    <div key={fact.label}>
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
      {about.clients.length > 0 ? (
        <section className="aj-ivory" aria-label="Clients">
          <div className="aj-container aj-section">
            <h2 style={{ marginBlockEnd: "1.5rem" }}>Clients</h2>
            <ul className={styles.clients}>
              {about.clients.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
      <QuoteBand />
    </>
  );
}
