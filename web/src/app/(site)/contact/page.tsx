import type { Metadata } from "next";
import Link from "next/link";
import { QuoteForm } from "@/components/contact/quote-form";
import { PageIntro } from "@/components/site/page-intro";
import { getSiteChrome } from "@/lib/cms";
import styles from "./contact.module.css";

export const metadata: Metadata = {
  title: "Contact",
  description: "Request a quote from ALEF and Jasper for your project, or call us. Find our offices and contact details.",
};

/**
 * Contact page: the "Request a quote" form beside the public phone number and a link to the
 * offices. The page itself is static and server-rendered; only the form is a client component,
 * and it posts to `/contact/submit` on this site (R-1). The page never reads enquiries (R-7).
 */
export default async function ContactPage() {
  const chrome = await getSiteChrome();
  const dial = chrome.phone?.replace(/[^\d+]/g, "");
  return (
    <>
      <PageIntro label="Get in touch" title="Contact" lead="Request a quote for your project, or call us." />
      <section className="aj-container aj-section" aria-label="Enquiry">
        <div className={styles.layout}>
          <div className={styles.form}>
            <h2>Request a quote</h2>
            <div style={{ marginBlockStart: "1.5rem" }}>
              <QuoteForm />
            </div>
          </div>
          <aside className={styles.aside} aria-label="Other ways to reach us">
            {chrome.phone ? (
              <>
                <p className="aj-label">Call us</p>
                <a href={`tel:${dial}`}>{chrome.phone}</a>
              </>
            ) : null}
            <p className="aj-label">Visit us</p>
            <Link href="/offices">See our offices and addresses</Link>
          </aside>
        </div>
      </section>
    </>
  );
}
