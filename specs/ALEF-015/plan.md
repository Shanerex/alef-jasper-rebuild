---
status: final
---
# Plan: ALEF-015

## Approach
Clear the way first: upgrade `web/` to Next 16, delete the old admin (R-12) and move the root layout into a route group (R-18).
Then add Payload in `(payload)` (R-1) with one file per collection and global, one shared access module (R-7, R-8), and committed migrations (R-10).
Payload gets its own database on the existing Postgres server, so it never touches Spring's tables (R-11).
Book content becomes JSON and photos in the ignored `docs/content/`; a checker validates it and a seed loads it (R-13 to R-16).

## Options considered
1. **Separate database `alef_cms` on the same server (chosen by the human).** Full isolation from Flyway; resetting it cannot hurt `alef`; ALEF-017 just drops `alef`. Cost: two databases during the transition.
2. Separate schema inside `alef`. One database, but `schemaName` is marked experimental in the adapter, and a wrong setting lands next to Spring's tables.
3. Second Postgres container. Strongest isolation, but a second port and volume, and it strays from "one database".

## Design
### Versions and scripts (`web/package.json`)
- Next 16.5.3 (from 15.5.19; the Payload peer range is `>=16.4.5 <17`). `eslint-config-next` moves with it.
- Payload packages pinned to exactly 3.97.0, no `^`, always installed with an explicit version: `payload`, `@payloadcms/next`, `@payloadcms/db-postgres`.
- Also `graphql` ^16.8.1 (a peer of `@payloadcms/next`, needed although GraphQL is off), `sharp`, `zod`; dev: `vitest`, `pg`. No rich text editor.
- Node 24: `engines.node` is `^24.22.3`. On this Mac it is Homebrew `node@24`, not the default, so every project command runs with `/opt/homebrew/opt/node@24/bin` first on PATH. The README says so.
- `"type": "module"`. Scripts: `test`, `migrate`, `migrate:create`, `seed`, `content:check`, `generate:types`, `generate:importmap`. Drop `lint` (`next lint` does not work in Next 16; `docs/TODO.md` tracks the replacement).

### Routes
- `git mv` `app/layout.tsx` and `app/globals.css` to `app/(site)/`, and `app/(marketing)/` to `app/(site)/(marketing)/`. File contents and URLs do not change (all imports use `@/`).
- `app/(payload)/`: `layout.tsx`, `admin/[[...segments]]/page.tsx` and `not-found.tsx`, `admin/importMap.js`, `api/[...slug]/route.ts`. No GraphQL route files, plus `graphQL.disable` (R-9). If the catch-all does not return 404 for `/api/graphql`, add an explicit 404 route.
- Delete `app/admin/`, `components/admin/`, `lib/api/admin-*.ts`, `lib/types/admin.ts`, `middleware.ts` (it guards only `/admin` and would redirect Payload's login). Nothing else imports them.
- `next.config.ts`: wrap in `withPayload`; keep `standalone` and `images`. `tsconfig.json`: add the `@payload-config` path.

### CMS code (`web/src/cms/`, config in `web/src/payload.config.ts`)
- `access.ts`: `isStaff` (any logged-in user), `anyone`. Every collection and global sets all operations explicitly; `anyone` is used only for `media` read.
- `collections/`: `users`, `register-entries`, `projects`, `team`, `offices`, `services`, `media`. `globals/`: `homepage`, `company`, `clients`, `site-settings`.
- `users`: `maxLoginAttempts` 5, `lockTime` 600000 ms, set explicitly although they are the defaults (R-6).
- `register-entries.number`: integer, unique. The book prints leading zeros; the CMS stores the integer and ALEF-016 formats it.
- `projects.registerEntries`: has-many relationship. `projects.sector`: text, so a new sector needs no migration (DEC-009).
- `team.office`: relationship to `offices`; `active` defaults to true (DEC-020). `offices.phones`: array. `photo` is required on `projects` and `team`.
- `media`: JPEG, PNG, WebP and AVIF only (no SVG, since files are public); `staticDir` is `web/media/`. No image sizes; ALEF-016 adds them.
- Globals: `homepage` = heroHeading, heroText, heroImage?, featuredProjects[]. `company` = facts[] {label, value}, history (plain text). `clients` = names[]. `site-settings` = recipients[], phone, footerText.
- Config throws if `PAYLOAD_SECRET` or `DATABASE_URL` is missing. Adapter: `push: false`, migrations in `web/src/migrations/`. The adapter creates a missing database on connect.
- Committed generated files: `payload-types.ts`, `importMap.js`, migrations.

### Content files (`docs/content/`, all ignored)
- `register.json` [{number, name, owner|null, contractor|null}]
- `projects.json` [{slug, name, sector, location, summary|null, order, registerNumbers[], photo}]; printed ranges are expanded to single numbers.
- `team.json` [{name, title, office, department|null, photo, order, active}]
- `offices.json` [{name, company, role, address, phones[], email|null, contact|null, mapUrl, order}]; `mapUrl` is a map search link built from the address.
- `services.json` [{title, description, order}]; `clients.json` [name]; `company.json`, `homepage.json`, `site-settings.json` mirror the globals.
- `media.json` [{key, file, alt, credit|null, isRendering, page}], files in `media/`. `photo`, `heroImage` use `key`; `team.office` uses the office name; `featuredProjects` uses slugs. `page` is the book page, for checking credits and rendering marks; it is not stored in the CMS.

### Extraction and seed (`web/src/seed/`)
- Extraction is one-off (`pdftotext -layout`, `pdfimages -list`). Its script stays uncommitted in `docs/content/`, because parsing rules would leak book text (invariant 8). Only the checker is committed.
- `content-schema.ts`: zod schemas. `check.ts` (`content:check`): shapes, cross-references, files present, expected counts (AC-2), rows with no credit. It prints keys and numbers, never fixes data.
- `index.ts` (`seed`): creates the staff user from env if `users` is empty; never resets a password. Missing env vars: exit non-zero.
- Content loads only when every content collection is empty and no global has been saved; otherwise all content is skipped with a message (R-14), so staff edits are never overwritten.
- All rows are written in one transaction. Files on disk are not covered by it, so each run stores its photos under names carrying a random run id. On failure the seed rolls back, then deletes only files in `web/media/` with that run id. A killed run can leave unused files, which are harmless.
- Output: counts and every media row with an empty credit (AC-16).

### Local run
- `docker-compose.yml`: rename service `postgres` to `db` with network alias `postgres` and the same volume. Update `depends_on`, `Makefile` `infra-up` and README references.
- Host port is `"${DB_PORT:-5432}:5432"`, because another project may hold 5432. Containers still talk on 5432, so Spring's JDBC URL does not change.
- Compose reads `DB_PORT` from the shell or the root `.env`; Next and the Payload CLI read `web/.env`. The port in `DATABASE_URL` and `TEST_DATABASE_URL` must match `DB_PORT`; `.env.example` and the README say so.
- `web` service gets `DATABASE_URL` (host `db`, port 5432) and a dev-only `PAYLOAD_SECRET`. The supported way to use `/admin` is `npm run dev`; the container has no media volume.
- `Dockerfile`: a Node 24 image that meets `engines`, `npm ci` without the `npm install` fallback (it could move the pins), placeholder env in the build stage only.
- New `web/.dockerignore`: `node_modules`, `.next`, `.env*`, `media` (today `COPY . .` would bake secrets and photos into the image). `.gitignore`: add `web/media/`.
- `.env.example`: `DB_PORT`, `DATABASE_URL`, `TEST_DATABASE_URL`, `PAYLOAD_SECRET`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`; secrets left blank.
- First run: `docker compose up db`, copy env, `npm run migrate`, `npm run seed`, `npm run dev`. To reload content: `payload migrate:fresh` (asks for confirmation, so for people only), then `seed`.

### Tests (`web/tests/`, vitest, needs `db` up)
- Global setup drops `alef_cms_test` with `pg`, lets the adapter create it, and runs the committed migrations through `payload.db.migrate()`. It never calls `migrate:fresh`, so no prompt can hang it. It refuses any database name not ending in `_test`. Files run serially.
- Requests go through `handleEndpoints({ config, request })` from `payload`, so real access rules apply (the Local API skips them).
- Seed tests use invented fixtures in `web/tests/fixtures/content/` and a temporary media directory.

## Architecture changes
1. Transition: "Until ALEF-017, the Postgres server holds two databases: `alef` (Spring) and `alef_cms` (Payload). ALEF-017 drops `alef`."
2. Data model, globals: `homepage (heroHeading, heroText, heroImage?, featuredProjects[]), company (facts[], history), clients (names[]), site settings (recipients[], phone, footerText)`.
3. Not architecture, but also human-only: `CLAUDE.md` should drop "Until ALEF-015 lands: `make up`" and add the migrate and seed steps and the Node 24 PATH note.

## Risks
- Next 16 upgrade breaks an old page: done first and alone, checked by AC-23 before Payload is added.
- `next build` may need a database once Payload is in, which would break `make up`: T-8 builds the Docker image with no database reachable.
- `migrate` can prompt if the database was ever changed by schema push: `push: false` everywhere, and T-10 runs it with no terminal attached.
- With no top-level root layout, unmatched URLs show Next's plain 404 instead of the dark-themed one: accepted until ALEF-016.
- Wrong port reaches another project's Postgres: use a free `DB_PORT` and never stop that project's container. This repo's own old `postgres` container is removed once with `docker compose down --remove-orphans`; its data is in the bind mount and stays.
- Deleting a photo or office still in use may fail on a database constraint: T-10 checks what staff see.
