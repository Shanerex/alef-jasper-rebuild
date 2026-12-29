tags: [data]
DEC-009: Sector/status validated in app layer, not Postgres ENUM/CHECK (2026-06-22)
- Context: sector and status are constrained sets that the frontend needs to display as filter options.
- Decision: Store as TEXT in Postgres, validate in the Spring app layer, and serve the vocabulary via `GET /api/projects/filters`.
- Why: Postgres ENUM requires a migration to extend; CHECK constraint duplicates the app's validation. A single source of truth (app + filters endpoint) avoids drift. Feature 012 can extend sectors without a DB migration.
- Consequences: The DB does not enforce the vocabulary — the app layer must. Filter values are always discoverable via the API.
