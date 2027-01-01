import Link from "next/link";
import styles from "./quote-band.module.css";

/**
 * The closing "Request a quote" band shared by the home, services and projects pages: a heading,
 * one sentence and the button to /contact (the old Enquire Now button, A-4). One component so
 * the wording and the button cannot drift apart between pages.
 */
export function QuoteBand() {
  return (
    <section className="aj-ivory">
      <div className={`aj-container aj-section ${styles.band}`}>
        <h2>Need drawings for your next project?</h2>
        <p>Tell us about the scope and the timeline, and we will come back to you with a quote.</p>
        <Link className="aj-button" href="/contact">
          Request a quote
        </Link>
      </div>
    </section>
  );
}
