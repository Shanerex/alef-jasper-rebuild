import type { Metadata } from "next";
import { PageIntro } from "@/components/site/page-intro";
import { QuoteBand } from "@/components/site/quote-band";
import { getAbout } from "@/lib/cms";
import { parseHistory } from "@/lib/history";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "About us",
  description: "About ALEF and Jasper: company facts, our history and the clients we have worked for.",
};

/**
 * About page (R-14): the company history as a dated timeline beside the company facts, then the
 * client name list. Reads the `company` and `clients` globals through `getAbout`.
 * Decisions: the history is plain text that staff type, so `parseHistory` reads it: a paragraph
 * whose first line is a heading and whose last line ends in a dated parenthesis becomes a timeline
 * entry, and anything else stays an ordinary paragraph, so nothing staff wrote is ever lost or
 * rewritten. Sections with nothing to show are left out (A-2): no history, no timeline.
 */
export default async function AboutPage() {
  const about = await getAbout();
  const blocks = parseHistory(about.history);
  return (
    <>
      <PageIntro title="About us" lead="Who we are, and who we have worked for." />
      {blocks.length > 0 || about.facts.length > 0 ? (
        <section className="aj-container aj-section" aria-label="Company">
          <div className={styles.layout}>
            {blocks.length > 0 ? (
              <div className={`${styles.history} aj-group`}>
                <h2>Our history</h2>
                {blocks.map((block, i) =>
                  block.kind === "timeline" ? (
                    <ol key={i} className={styles.timeline} data-timeline="">
                      {block.entries.map((entry) => (
                        <li key={`${entry.date}-${entry.heading}`} className={`${styles.entry} aj-reveal`}>
                          <p className={styles.date}>{entry.date}</p>
                          <div>
                            <h3>{entry.heading}</h3>
                            {entry.body ? <p>{entry.body}</p> : null}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p key={i} className={styles.text}>
                      {block.text}
                    </p>
                  ),
                )}
              </div>
            ) : null}
            {about.facts.length > 0 ? (
              <dl className={`${styles.facts} aj-rows`}>
                {about.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </section>
      ) : null}
      {about.clients.length > 0 ? (
        <section className="aj-ivory" aria-label="Clients">
          <div className="aj-container aj-section">
            <h2 className={styles.clientsHead}>Clients</h2>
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
