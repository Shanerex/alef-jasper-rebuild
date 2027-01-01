# web

The site and its CMS in one app: Next.js 16, TypeScript and Payload CMS 3. Staff edit content at `/admin`.
The public pages read everything from the CMS and are static: saving in `/admin` refreshes every page, and each one
is rebuilt on its next visit. Only the old enquiry form on `/contact` still talks to the Spring API, until ALEF-017.

## Before you start

- **Node 24.22.3 or newer** (`engines` in `package.json`). On a machine whose default Node is older, put a Node 24
  first on `PATH` for every command in this file, for example on macOS with Homebrew:

  ```bash
  export PATH=/opt/homebrew/opt/node@24/bin:$PATH
  node -v   # v24.x
  ```
- Docker, for Postgres.
- **The port rule:** the `db` container publishes Postgres on host port `DB_PORT` (default 5432). If another project
  already uses 5432, pick a free port, set `DB_PORT` for compose, and use the same port in `DATABASE_URL` and
  `TEST_DATABASE_URL`. Never stop another project's database to free the port.

## First run

From the repo root, then `web/`:

```bash
DB_PORT=5433 docker compose up -d db     # omit DB_PORT if 5432 is free
cd web
cp ../.env.example .env                  # then edit: see below
npm ci
npm run migrate                          # creates the alef_cms database and its tables
npm run seed                             # staff user, then content if docs/content/ is present
npm run dev                              # site and /admin on http://localhost:3000
```

The web app runs on your machine with Node, not in Docker: Docker runs only Postgres (and the old stack below).

Edit `web/.env` after copying it:

- `DATABASE_URL` and `TEST_DATABASE_URL`: set the port to your `DB_PORT`.
- `PAYLOAD_SECRET`: any long random string.
- `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`: the first staff account. Log in at `/admin` with them.

`.env` is ignored by git. Never put a real secret in `.env.example`.

## Content

Seed content lives in `docs/content/` (ignored; the company book, its photos and the extracted files are not in this
repo). Without it the seed creates only the staff user. With it:

- `npm run content:check` validates the files and lists photos that have no credit. The seed runs the same checks.
- `npm run seed` loads everything in one transaction, and only when the CMS holds no content. Running it again, or
  after staff have edited anything, does nothing.
- To reload from scratch, empty the CMS first: `npx payload migrate:fresh` (it asks for confirmation, so run it by
  hand, never from a script), then `npm run seed`.

## Build order

`npm run build` reads the CMS while it builds the static pages, so it needs a reachable, migrated and seeded database.

- **Fresh database:** `npm run migrate`, `npm run seed`, `npm run build`. The seed makes the photo sizes itself.
- **Existing database** (photos saved before ALEF-016): `npm run migrate`, then `npm run media:refresh`, then
  `npm run build`. `media:refresh` gives each old photo its three sizes (`card`, `large`, `hero`) and strips its
  GPS and other metadata, also on a photo that already has sizes but whose file still carries metadata. It never
  changes alt text, credit or the rendering mark, and is safe to run again. It keeps a copy of each original in the
  system temp folder (never in `web/media/`) until the row is saved, or restored if saving fails; if the restore fails
  too, it keeps the copy and prints its path. Until it has run, a page falls back to the original file.
- **After a seed or any script**, pages are not refreshed (the refresh works only inside the running app). Rebuild, or
  save anything in `/admin`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with the site and `/admin` |
| `npm test` | Vitest. Needs `db` up; drops and rebuilds `alef_cms_test` (the name must end in `_test`) |
| `npx tsc --noEmit` | Type check |
| `npm run build` | Production build. Needs the migrated, seeded database |
| `npm run media:refresh` | Give photos saved before ALEF-016 their sizes and strip their metadata (see Build order) |
| `npm run test:e2e` | Playwright on a production build at port 3100 with its own invented data. First time: `npx playwright install chromium`. Uses the `_test` database, so never run it at the same time as `npm test` |
| `npm run test:budgets` | Builds and measures every page with Lighthouse and axe against the budgets in `specs/ALEF-016/plan.md`. Uses the real database (`BUDGETS_DB=test` for the invented one); prints where the report is saved |
| `npm run migrate` | Apply committed migrations |
| `npm run migrate:create -- <name>` | Generate a migration after changing a collection |
| `npm run generate:types` / `generate:importmap` | Regenerate `src/payload-types.ts` / the admin import map |

Schema changes ship only as committed migrations (`push` is off). After changing a collection, run
`migrate:create`, `generate:types` and commit all three results.

## The old enquiry form

The form on `/contact` is the only part of the public site that still uses Spring (until ALEF-017). To try it locally,
start its backend from the repo root:

```bash
DB_PORT=5433 docker compose up -d db redis api   # omit DB_PORT if 5432 is free; the api needs Redis for its rate limit
```

The browser posts to `/legacy-api/leads` on the site itself, and `next.config.ts` forwards that to
`http://localhost:8080/api/leads` (Spring refuses the browser's direct cross-origin post). Without the `api` container
the form shows its "something went wrong" message; the rest of the site does not need it. Stop it again with
`docker compose stop redis api`.

## The old stack

`make up` starts the whole Docker stack (`db`, `api`, `worker`, `redis`, `qdrant`, `ollama`); there is no web container.
Run the web app with `npm run dev` or `npm run build && npm start`. `make infra-up` starts only the datastores and
Ollama. Use `DB_PORT=5433 make up` if 5432 is taken. ALEF-017 deletes the old stack.
