# web

The site and its CMS in one app: Next.js 16, TypeScript and Payload CMS 3. Staff edit content at `/admin`.
The public pages read everything from the CMS and are static: saving in `/admin` refreshes every page, and each one
is rebuilt on its next visit. Visitors send enquiries with the "Request a quote" form on `/contact`; they are saved in the database and emailed to staff.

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

The web app runs on your machine with Node, not in Docker: Docker runs only Postgres.

Edit `web/.env` after copying it:

- `DATABASE_URL` and `TEST_DATABASE_URL`: set the port to your `DB_PORT`.
- `PAYLOAD_SECRET`: any long random string.
- `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`: the first staff account. Log in at `/admin` with them.
- Email needs nothing locally: with no `RESEND_API_KEY` every email is logged to the terminal. Under `npm run dev` (and in tests) the log includes the body, so you can copy a password-reset link from it. Anywhere else, including `npm run email:retry`, `npm start` and a host, only the recipient and subject are logged, because `NODE_ENV` is not `development` or `test` and the body holds what visitors typed. Until a key is set, a reset link is therefore only visible under `npm run dev`.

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
| `npm run email:retry` | Run one retry sweep for enquiry emails that failed, and print the counts. With no key it logs no email bodies |
| `npm run migrate` | Apply committed migrations |
| `npm run migrate:create -- <name>` | Generate a migration after changing a collection |
| `npm run generate:types` / `generate:importmap` | Regenerate `src/payload-types.ts` / the admin import map |

Schema changes ship only as committed migrations (`push` is off). After changing a collection, run
`migrate:create`, `generate:types` and commit all three results.

## Enquiries and email

- The form on `/contact` posts JSON to `/contact/submit`. A valid enquiry is saved first, then two emails go out after the response: a notice to `ENQUIRY_TO` and a confirmation to the visitor. The confirmation never repeats what the visitor typed.
- Staff read enquiries in `/admin` under Enquiries: they can set a status and notes and delete a row. Everything else is read-only.
- Each row records the state of its two emails. A failed email is retried: after every new enquiry, by `npm run email:retry`, and by `GET /api/enquiry-emails/retry` with `Authorization: Bearer <CRON_SECRET>`, which the host's scheduler calls (ALEF-018). After 10 attempts a row stays `failed` for staff to see.
- Password-reset requests always answer the same success message, whether or not the address is a staff account and whether or not the email went out. The whole reset (token, email) runs after the response, one at a time per server process, with at most 50 waiting; a request that does not fit gets the same answer but is dropped, logged as "Password reset line is full", and can be asked again. If the email fails, look for "Password reset email could not be sent" in the server log (it holds the error, never the link) and ask again after 15 seconds.
- Database queries wait at most 5 seconds for a free connection (`connectionTimeoutMillis` in `payload.config.ts`); an enquiry that cannot get one answers 500 with the form's phone and email fallback, never a false success.
- The limit is 5 enquiries an hour per visitor, counted by a keyed hash of the address. Locally `CLIENT_IP_HEADER` is unset, so all visitors share one limit: after 5 enquiries, wait an hour or empty the `enquiries` table.
- With no `RESEND_API_KEY`, emails are logged (recipient and subject; the body only under `npm run dev`) and rows show `logged`. With a key, `MAIL_FROM` and `ENQUIRY_TO` are required, and tests force the key empty so they never send real email.
