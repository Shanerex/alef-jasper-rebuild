import type { Metadata } from "next";
import { PageIntro } from "@/components/site/page-intro";
import { QuoteBand } from "@/components/site/quote-band";
import { getOffices } from "@/lib/cms";
import styles from "./offices.module.css";

export const metadata: Metadata = {
  title: "Offices",
  description: "Where to find ALEF and Jasper: address, phone numbers, email and contact person for each office.",
};

/**
 * Offices page (R-9): every office in staff order with company, role, address, phone numbers,
 * email, contact person and a map link. Reads `offices` through `getOffices`. Optional fields
 * are left out, not shown blank (A-2). Phone numbers and emails are real links, so a phone can
 * dial and a laptop can write. The map link is a plain link to the address, not an embed, so
 * the page loads no third-party script.
 */
export default async function OfficesPage() {
  const offices = await getOffices();
  return (
    <>
      <PageIntro label="Find us" title="Offices" lead="Our offices, with the address and the numbers to call." />
      <section className="aj-container aj-section" aria-label="Offices">
        <div className="aj-grid" data-cards>
          {offices.map((office) => (
            <article key={office.name} className={styles.card}>
              <h2>{office.name}</h2>
              <p className={styles.company}>
                {office.company} &middot; {office.role}
              </p>
              <p className={styles.address}>{office.address}</p>
              {office.contact ? <p>Contact: {office.contact}</p> : null}
              {office.phones.length > 0 || office.email ? (
                <div className={styles.contactList}>
                  {office.phones.map((phone) => (
                    <a key={phone} href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
                      {phone}
                    </a>
                  ))}
                  {office.email ? <a href={`mailto:${office.email}`}>{office.email}</a> : null}
                </div>
              ) : null}
              <a className={`aj-button aj-outline ${styles.map}`} href={office.mapUrl} target="_blank" rel="noopener noreferrer">
                View on map
              </a>
            </article>
          ))}
        </div>
      </section>
      <QuoteBand />
    </>
  );
}
