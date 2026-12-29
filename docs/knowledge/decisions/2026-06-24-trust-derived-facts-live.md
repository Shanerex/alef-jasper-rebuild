tags: [trust, data]
DEC-014: Project-derived trust facts computed live, never stored in trust_content (2026-06-24)
- Context: Marquee project count, client names, and contractor names are already in the `project` table (F003).
- Decision: Derive them at read time (`count(*) WHERE featurable = TRUE`, `DISTINCT client`, `DISTINCT main_contractor`) rather than duplicating into `trust_content`.
- Why: Prevents trust copy drifting from the portfolio; single source of truth. No redundant write path.
- Consequences: Trust Layer stats auto-update when projects are added/edited. No admin override for these specific values (correct — they should match reality).
