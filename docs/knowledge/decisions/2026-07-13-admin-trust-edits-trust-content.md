tags: [admin, data, trust]
DEC-025: Admin trust editing operates on `trust_content` directly; derived facts edited via Projects (2026-07-13)
- Context: F12-AC12/AC14 name "marquee project count" and "client/contractor names" as trust content the admin edits, but DEC-014 makes those derived live from the `project` table.
- Decision: The admin edits `trust_content` rows directly (stats/software/standards). Derived facts (marquee count, client/contractor names) are shown read-only on the Trust editor with an "edited via Projects" note; they change through Projects CRUD, never as trust fields.
- Why: Making the derived facts editable trust fields would reintroduce the exact drift DEC-014's single-source-of-truth rule prevents. Reconciles the ACs with DEC-014 without a redundant editable copy. The human accepted this interpretation at the architecture gate.
- Consequences: No schema change to `trust_content`; the Trust editor carries a read-only derived section. Rejected: a redundant editable copy in `trust_content` (drift).
