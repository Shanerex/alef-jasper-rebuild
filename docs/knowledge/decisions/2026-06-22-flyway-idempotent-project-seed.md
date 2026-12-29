tags: [data, infra]
DEC-012: Flyway migration plus idempotent SQL seed for project data (2026-06-22)
- Context: The ~38 projects need to be in Postgres for the local demo on a fresh `docker compose up`.
- Decision: Flyway versioned migration for the schema DDL, plus a separate idempotent SQL seed (`INSERT ... ON CONFLICT (slug) DO NOTHING`) for the hand-curated project data.
- Why: Idiomatic Spring Boot migration discipline, reproducible on a fresh volume, transactional, reused by 012. Alternative rejected: JSON fixture loaded at startup (bespoke loader, outside migration history).
- Consequences: Flyway is a project dependency from day one. Seed data never collides with admin-created rows.
