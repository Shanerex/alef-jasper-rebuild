tags: [data, web]
DEC-019: Office locations stored in an `office` table, not a frontend constant (2026-07-01)
- Context: The Contact page (F11-AC7) must show both offices (Dubai ALEF + India Jasper) with multi-valued phones and address lines. 012 will edit office details (a phone changes, a PO box moves).
- Decision: A small `office` table (`TEXT[]` phones/address-lines, `map_query` for a keyless embed) served by `GET /api/offices`, mirroring the `trust_content` pattern. Two rows (dubai, india), `office_key` as the stable machine-readable identity.
- Why: `ARCHITECTURE.md` names `api` as the content-read service; a frontend constant would force a redeploy to fix a phone number and split content ownership — the same argument as DEC-013 for `trust_content`. The reason for a table is editability and content-ownership, not row count. Arrays model the variable cardinality (two phones for Dubai) without nullable second-column sprawl.
- Consequences: Flyway V8 schema, V9 seed (two rows). 012 edits phone/address without a migration. `mapQuery` keeps the zero-account constraint (no API key).
- Options considered (dev log): static TS constant rejected; phones and addresses change without a release cycle.
