import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/contact/contact-form";
import { PageIntro } from "@/components/site/page-intro";
import { getSiteChrome } from "@/lib/cms";
import styles from "./contact.module.css";

export const metadata: Metadata = {
  title: "Contact",
  description: "Send ALEF and Jasper an enquiry about your project, or call us. Find our offices and contact details.",
};

/**
 * Contact page: the old enquiry form, restyled, beside the public phone number and a link to
 * the offices (which replaces the old map and office cards). The page itself is static and
 * server-rendered; only the form is a client component, and it is the one place the public site
 * still talks to Spring, through the `/legacy-api/leads` rewrite, until ALEF-017 (R-1, R-15).
 */
export default async function ContactPage() {
  const chrome = await getSiteChrome();
  const dial = chrome.phone?.replace(/[^\d+]/g, "");
  return (
    <>
      <PageIntro label="Get in touch" title="Contact" lead="Send an enquiry about your project, or call us." />
      <section className="aj-container aj-section" aria-label="Enquiry">
        <div className={styles.layout}>
          <div className={styles.form}>
            <h2>Tell us about your project</h2>
            <div style={{ marginBlockStart: "1.5rem" }}>
              <ContactForm />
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
