# web

The site and its CMS in one app: Next.js 16, TypeScript and Payload CMS 3. Staff edit content at `/admin`.
The old public pages still read from the Spring API until ALEF-016 moves them to the CMS.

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

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with the site and `/admin` |
| `npm test` | Vitest. Needs `db` up; drops and rebuilds `alef_cms_test` (the name must end in `_test`) |
| `npx tsc --noEmit` | Type check |
| `npm run build` | Production build. Needs the migrated, seeded database |
| `npm run migrate` | Apply committed migrations |
| `npm run migrate:create -- <name>` | Generate a migration after changing a collection |
| `npm run generate:types` / `generate:importmap` | Regenerate `src/payload-types.ts` / the admin import map |

Schema changes ship only as committed migrations (`push` is off). After changing a collection, run
`migrate:create`, `generate:types` and commit all three results.

## The old stack

`make up` still builds and starts the old Spring stack and the old pages (`DB_PORT=5433 make up` if 5432 is taken).
The `/admin` of that container needs the CMS database, so use `npm run dev` for the CMS.
