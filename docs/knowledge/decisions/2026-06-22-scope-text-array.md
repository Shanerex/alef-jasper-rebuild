tags: [data]
DEC-010: scope stored as TEXT[], not a join table (2026-06-22)
- Context: A project can have multiple scopes (rebar, BBS, GA, MEP, QS, as-built). Need to store the multi-valued list.
- Decision: Postgres TEXT[] column on the project table.
- Why: Small, fixed value list, never independently queried/filtered today. ~38 rows makes a join table over-engineering. Migration path: GIN index or join table if scope becomes a filter dimension.
- Consequences: Simple schema. Scope filtering (if ever needed) requires a migration to add a GIN index.
