/**
 * The top of an inner page: a small label, the page's one `h1` and an optional lead paragraph,
 * on an ivory band. Every inner page uses it so each has exactly one h1 (AC-13) and the same
 * spacing at every screen size (the base stylesheet's container and section padding scale
 * with the screen). Gotcha: pass the title as the only h1 of the page; sections below use h2.
 */
export function PageIntro({ label, title, lead }: { label?: string; title: string; lead?: string | null }) {
  return (
    <section className="aj-ivory">
      <div className="aj-container aj-section aj-stack">
        {label ? <p className="aj-label">{label}</p> : null}
        <h1>{title}</h1>
        {lead ? <p>{lead}</p> : null}
      </div>
    </section>
  );
}
