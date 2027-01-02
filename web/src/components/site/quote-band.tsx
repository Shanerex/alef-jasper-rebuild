import Link from "next/link";
import styles from "./quote-band.module.css";

/**
 * The closing "Request a quote" band shared by the home, services and projects pages (R-2): a
 * compact deep-blue band with a heading, one sentence and the button to /contact. One component
 * so the wording and the button cannot drift apart between pages.
 * Decisions: the band is flat, with no light, because ambient light comes only from photos (R-16);
 * its button is the solid one, as the header's is outlined (R-1).
 */
export function QuoteBand() {
  return (
    <section className="aj-dark aj-blue">
      <div className={`aj-container ${styles.band}`}>
        <div>
          <h2>Need drawings for your next project?</h2>
          <p>Tell us about the scope and the timeline, and we will come back to you with a quote.</p>
        </div>
        <Link className="aj-button" href="/contact">
          Request a quote
        </Link>
      </div>
    </section>
  );
}
