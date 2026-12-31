---
status: final
---
# Tasks: ALEF-015

## Tasks
Prepare `web/` (every command runs with Node 24 first on PATH and a free `DB_PORT`, see plan)
- [x] T-1 (AC-20, AC-23): Rename the compose service to `db` with alias `postgres` and host port `${DB_PORT:-5432}`; update `Makefile`, README and `.env.example`; the old stack starts on a non-default port and its pages return 200.
- [x] T-2 (AC-21, AC-23): Upgrade to Next 16.5.3 and Node 24 (`engines`, `Dockerfile`), set `"type": "module"`, drop the `lint` script, add vitest with one smoke test; old pages still return 200.
- [x] T-3 (AC-19): Delete the old admin: `app/admin/`, `components/admin/`, `lib/api/admin-*.ts`, `lib/types/admin.ts`, `middleware.ts`; `tsc` passes.
- [x] T-4 (AC-18, AC-23): Move the root layout, `globals.css` and `(marketing)/` under `app/(site)/` with `git mv`, contents unchanged; add `web/.dockerignore`; ignore `web/media/`; URLs still return 200.

Content extraction (output and script stay in the ignored `docs/content/`)
- [x] T-5 (AC-16, AC-21): Write `content-schema.ts` and `content:check`, tested with invented fixtures: bad shape, broken reference, missing file, missing credit.
- [x] T-6 (AC-2, AC-3): Extract the text files from the book: register, projects with register numbers (ranges expanded), team, offices, services, clients, company, homepage, site settings.
- [x] T-7 (AC-16, AC-17): Extract photos and `media.json`; copy credits and rendering marks only where the book prints them; `content:check` passes with the AC-2 counts.

Payload
- [x] T-8 (AC-11, AC-19, AC-20, AC-24): Install Payload 3.97.0 (exact); add the config, `access.ts`, `users` with its first migration, the `(payload)` route group and env vars in `.env.example`; `/admin` serves Payload, `/api/graphql` returns 404 for GET and POST, and the Docker image builds with no database reachable.
- [x] T-9 (AC-4, AC-15): Add the six content collections and the four globals; generate types and the import map.
- [x] T-10 (AC-12, AC-14, AC-15): Create the content migration and the test database setup, neither needing a prompt answered; test unique `number`, `alt` required, and deleting a referenced photo; a second migrate applies nothing.
- [x] T-11 (AC-7, AC-8, AC-11): Test anonymous access: reads and writes on every collection and global, with `media` read as the only exception, and `/api/graphql` returning 404.
- [x] T-12 (AC-9, AC-10): Test `users`: anonymous read and first-user creation rejected, lockout after failed logins, login works again after expiry.
- [x] T-13 (AC-4): Test that a logged-in staff user can create, edit and delete in each collection and save each global through the API.

Seed
- [x] T-14 (AC-6, AC-24): Seed the staff user from env; test no content directory, an existing user left alone, and missing env vars.
- [x] T-15 (AC-5, AC-16, AC-17): Load content in one transaction, only when no content exists; test repeat run, an edited global left alone, the missing-credit report, and a failed run that leaves no rows, removes its own files and keeps files already there.
- [x] T-16 (AC-1, AC-2, AC-3, AC-13, AC-18): Migrate and seed `alef_cms` from the real content; compare counts, `git status`, and the schema and row counts of `alef` before and after.

Finish
- [x] T-17 (AC-20, AC-23): Set the compose `web` env; `make up` builds and starts the old stack and its pages return 200.
- [x] T-18 (AC-4, AC-24): Rewrite `web/README.md` with the first-run steps, the Node 24 PATH note and the port rule; follow them on a clean checkout and walk through AC-4 in the browser.
- [x] T-19 (AC-21, AC-22): Run the full test command and `npm run build` against the seeded database.
