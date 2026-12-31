---
status: final
---
# Requirements: ALEF-015

## Problem
ALEF staff cannot edit site content; every change needs a developer. Payload CMS inside `web/` gives staff an admin at `/admin` and gives ALEF-016 (public site) and ALEF-017 (enquiries, removal of old stack) a content base. Developers also need a one-command local run that replaces `make up` for the CMS.

## Requirements
- R-1: Payload 3 runs inside `web/` with the admin at `/admin` and its API in a `(payload)` route group, separate from the old pages.
- R-2: Collections `register-entries`, `projects`, `team`, `offices`, `services`, `media` exist per the architecture data model.
- R-3: Globals `homepage`, `company`, `clients` and `site-settings` exist per the architecture data model.
- R-4: `projects` link to many `register-entries`; `register-entries.number` is unique; `owner` and `contractor` are optional.
- R-5: `media` requires `alt`, stores optional `credit` and `isRendering`, and writes to local disk in development.
- R-6: `users` is a staff-only collection with one role; login lockout is on.
- R-7: Anonymous requests cannot read or write any content collection or global through the API, except that `media` is publicly readable.
- R-8: Anonymous requests cannot read, create or modify `users`, and cannot create a first user once a staff user exists.
- R-9: GraphQL is disabled.
- R-10: Postgres schema ships as committed Payload migrations; no schema push.
- R-11: Migrations and the seed never alter the old Spring app's tables or its Flyway history in the shared Postgres server; how is for the plan.
- R-12: The old Spring-backed admin at `web/src/app/admin/` is removed so Payload owns `/admin`.
- R-13: A seed command creates the first staff user from env vars and loads content from the structured files in the ignored `docs/content/`, extracted from the company book.
- R-14: The seed is repeatable without duplicating rows, and without `docs/content/` it creates the staff user only.
- R-15: The seed never invents a photo credit: it reports every media row with no credit, and sets `isRendering` only where the book marks a rendering.
- R-16: Seed content, the company book and photos are never committed.
- R-17: `docker compose up db` starts Postgres and `npm run dev` serves `/admin` on :3000 with no external accounts; `make up` keeps working.
- R-18: Old public pages are not edited and keep working when the old stack is running.
- R-19: `.env.example` lists every new env var.

## Acceptance criteria
- AC-1: On an empty Postgres, running migrations then the seed command with `docs/content/` present exits 0.
- AC-2: After AC-1 row counts are register-entries 144, projects 20, team 11, offices 3, services 6, and the `clients` global lists 51 names.
- AC-3: After AC-1 every project links to at least one register entry, and the `company` global has history text.
- AC-4: The seeded staff user logs in at `/admin` and creates, edits and deletes one document in each collection of R-2, and edits and saves each global of R-3.
- AC-5: Re-running the seed leaves all row counts unchanged (R-14).
- AC-6: With `docs/content/` absent, the seed exits 0 and only the staff user exists.
- AC-7: A test shows an anonymous `GET` on each collection of R-2 except `media`, and on each global, returns 401 or 403 with no data (R-7).
- AC-8: A test shows an anonymous `GET` on `media` returns 200, and anonymous `POST`, `PATCH` and `DELETE` on every collection of R-2 return 401 or 403.
- AC-9: A test shows an anonymous `GET` on `users` returns 401 or 403 and an anonymous first-user `POST` is rejected (R-8).
- AC-10: A test shows repeated failed logins lock the account and the correct password is then refused until the lock expires (R-6).
- AC-11: A request to `/api/graphql` returns 404 (R-9).
- AC-12: A second `payload migrate` applies nothing and `payload migrate:status` shows no pending migration (R-10).
- AC-13: After migrate and seed, Spring tables and the Flyway history table have identical row counts and schema to before (R-11).
- AC-14: Two `register-entries` with the same `number` cannot both be saved (R-4).
- AC-15: A `media` upload without `alt` is rejected (R-5).
- AC-16: The seed output lists exactly the media rows whose `credit` is empty, and no media row has a credit absent from the extracted files (R-15).
- AC-17: Every media row the book marks as a rendering has `isRendering` true; all others false.
- AC-18: `git status` after seeding shows no new tracked or unignored files (R-16).
- AC-19: `web/src/app/admin/` no longer exists and `/admin` serves the Payload login page (R-12).
- AC-20: `docker compose up db` starts Postgres, which accepts connections; `make up` still starts the old stack (R-17).
- AC-21: `(cd web && npm test && npx tsc --noEmit)` exits 0.
- AC-22: `(cd web && npm run build)` exits 0 against the migrated, seeded database.
- AC-23: With the old stack running, each old public page returns HTTP 200 (R-18).
- AC-24: Every env var read by the new code appears in `.env.example` (R-19).

## Out of scope
- Public page changes and revalidation hooks (ALEF-016). Until then no screen edits the Spring data the old pages show.
- `enquiries` collection, form, email, rate limit, retry; deleting `api/`, Redis, Qdrant, Ollama (ALEF-017).
- Deploy, Neon, Vercel Blob adapter, hosted first-user seeding (ALEF-018).
- Licence, chamber and lead-time records in the book; the data model has no place for them.
