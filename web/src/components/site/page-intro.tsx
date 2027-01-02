/**
 * The top of an inner page (R-2): the page's one `h1` on the left and an optional lead on the
 * right (stacked on a phone and tablet), on an ivory band. Every inner page uses it so each has
 * exactly one h1 (AC-16) and the same spacing at every size; the band's rules live in `site.css`
 * (`.aj-intro`) because the 404 and every inner page share them.
 * Decisions: there is no label above the title any more (R-2: no decorative uppercase labels).
 * Gotcha: pass the title as the only h1 of the page; sections below use h2.
 */
export function PageIntro({ title, lead }: { title: string; lead?: string | null }) {
  return (
    <section className="aj-ivory aj-intro">
      <div className="aj-container aj-intro-in">
        <h1>{title}</h1>
        {lead ? <p className="aj-lead">{lead}</p> : null}
      </div>
    </section>
  );
}
