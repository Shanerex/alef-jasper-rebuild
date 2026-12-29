tags: [trust, data]
DEC-013: Trust editorial facts stored in a narrow trust_content key/value table (2026-06-24)
- Context: F5-AC1/AC3 require displaying stats (years in business, staff count, steel capacity) and capability badges (software, standards) that aren't derivable from existing tables. F012 (Admin Content Management) will need to edit this content.
- Decision: New `trust_content` key/value table in Postgres (Flyway V4 schema, V5 seed), not static JSON in `web/`.
- Why: `ARCHITECTURE.md` names `api` as the content-read service. JSON in `web` would force a redeploy to fix a stat and split content ownership. A key/value shape lets F012 add/edit/retire items without a per-field migration.
- Consequences: One small new table. F012 gets a ready-made write target. Exact seed values are demo content (DEC-008).
