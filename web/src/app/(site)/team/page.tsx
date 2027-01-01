import type { Metadata } from "next";
import { PageIntro } from "@/components/site/page-intro";
import { Photo } from "@/components/site/photo";
import { QuoteBand } from "@/components/site/quote-band";
import { getTeam } from "@/lib/cms";
import { SIZES_CARD } from "@/lib/photo";
import styles from "./team.module.css";

export const metadata: Metadata = {
  title: "Our team",
  description: "The people at ALEF and Jasper who prepare your rebar detailing and engineering drawings.",
};

/**
 * Team page (R-9): active members only, in staff order, each with portrait, name, job title,
 * department (when set) and office. Reads `team` through `getTeam`, which filters out inactive
 * members in the query, so hiding someone in /admin removes them on the next visit (AC-2).
 */
export default async function TeamPage() {
  const team = await getTeam();
  return (
    <>
      <PageIntro label="People" title="Our team" lead="The people who prepare your drawings, and the office each one works from." />
      <section className="aj-container aj-section" aria-label="Team">
        <div className="aj-grid" data-cards>
          {team.map((member, position) => (
            <article key={`${member.name}-${member.title}`} className={styles.card}>
              {member.photo ? <Photo photo={member.photo} sizes={SIZES_CARD} variant="portrait" priority={position === 0} lowPriority={position > 2} /> : null}
              <h2>{member.name}</h2>
              <p className={styles.role}>{member.title}</p>
              {member.department ? <p className={styles.meta}>{member.department}</p> : null}
              {member.office ? <p className={styles.meta}>{member.office}</p> : null}
            </article>
          ))}
        </div>
      </section>
      <QuoteBand />
    </>
  );
}
