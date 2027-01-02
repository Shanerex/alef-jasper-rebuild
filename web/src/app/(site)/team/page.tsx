import type { Metadata } from "next";
import { PageIntro } from "@/components/site/page-intro";
import { Photo, PhotoCredit } from "@/components/site/photo";
import { QuoteBand } from "@/components/site/quote-band";
import { getTeam } from "@/lib/cms";
import { SIZES_PORTRAIT } from "@/lib/photo";
import styles from "./team.module.css";

export const metadata: Metadata = {
  title: "Our team",
  description: "The people at ALEF and Jasper who prepare your rebar detailing and engineering drawings.",
};

/**
 * Team page (R-15): active members only, in staff order, four to a row on a desktop, three on a
 * tablet and two on a phone, each with a small portrait on white, name, job title, department
 * (when set) and office, then the portrait's credit and "Rendering" mark when staff set them
 * (R-12, invariant 9). The credit sits below the details, not on the portrait, so the names of a
 * row stay level whether or not a member's portrait has one. Reads `team` through `getTeam`, which filters out inactive
 * members in the query, so hiding someone in /admin removes them on the next visit (AC-2).
 */
export default async function TeamPage() {
  const team = await getTeam();
  return (
    <>
      <PageIntro title="Our team" lead="The people who prepare your drawings, and the office each one works from." />
      <section className="aj-container aj-section" aria-label="Team">
        <div className="aj-grid" data-cards="4">
          {team.map((member, position) => (
            <article key={`${member.name}-${member.title}`} className={styles.card}>
              {member.photo ? <Photo photo={member.photo} sizes={SIZES_PORTRAIT} variant="portrait" credit="none" priority={position === 0} lowPriority={position > 3} /> : null}
              <h2>{member.name}</h2>
              <p className={styles.role}>{member.title}</p>
              {member.department ? <p className={styles.meta}>{member.department}</p> : null}
              {member.office ? <p className={styles.meta}>{member.office}</p> : null}
              {member.photo ? <PhotoCredit photo={member.photo} /> : null}
            </article>
          ))}
        </div>
      </section>
      <QuoteBand />
    </>
  );
}
