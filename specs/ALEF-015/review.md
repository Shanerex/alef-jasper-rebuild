---
status: final
---
# Review: ALEF-015

## QA
Ran: `(cd web && npm test && npx tsc --noEmit)` = 8 files, 50 tests pass, tsc clean (Node 24.24.0). `npm run build` exit 0. `next start` curls, `migrate:status`, `seed`, `content:check`, `docker compose config`, SQL counts on `alef_cms`, pdftotext of the book.
- AC-1 pass: both migrations Ran; seeded `alef_cms` is complete. A from-empty re-run was not repeated (would reset `alef_cms`); the seed test loads fixtures through the same code.
- AC-2 pass with spec correction: counts 144/20/11/3/6 confirmed in SQL; `clients` global has 51 rows. The book prints 51 (26 on p.10, 25 on p.11). Spec says 50: correction awaiting the human, not a code defect.
- AC-3 pass: 0 projects lack a register link (24 links); `company.history` has 1300 characters.
- AC-4 pass at API level: staff.test creates, edits, deletes in each collection and saves each global. The browser walk-through was not re-done by me.
- AC-5 pass: seed.test repeat run; real `npm run seed` printed `skipped-has-content`, counts unchanged.
- AC-6 pass: seed.test "no content directory" (staff user only).
- AC-7, AC-8 pass: access.test covers the 5 private collections and 4 globals (list, read, write, delete = 401/403, data unchanged) and media (read 200, writes refused). `next start`: `/api/users` 403, `/api/globals/company` 403, `/api/media` 200.
- AC-9 pass: users.test (anon read, write and first-register refused, one user remains).
- AC-10 pass: users.test locks after 5 bad logins, refuses the right password, works after lock expiry (lock moved in SQL, not waited out).
- AC-11 pass: test and live curl: GET and POST `/api/graphql` = 404.
- AC-12 pass: migrations.test plus live `migrate:status` (both Ran) and `npm run migrate` applied nothing.
- AC-13 not independently provable: the "before" state is the developer's dump only. A fresh `pg_dump` of `alef` equals that dump (differs only in the restrict token), flyway history has 13 rows, no payload tables in `alef`.
- AC-14, AC-15 pass: collections.test (duplicate number 400, missing alt 400, SVG refused, in-use photo/office delete refused).
- AC-16 pass: 24 rows have no credit, listed by `content:check`; the 8 stored credits all appear in the book next to "Photo" or "Architectural rendering".
- AC-16/17 open question for the human: captions on pp.27, 29, 30, 34, 36 sit in the same bottom-line slot as the printed "Photo / ..." credits (pp.28, 33), but no "Photo" word marks them as credits and they differ from the register owners. Leaving credit empty obeys R-15; the human must say if they are credits (invariant 9 needs them before launch).
- AC-17 pass: 6 renderings (pp.1, 24, 26, 38, 39, 41) match the book's "rendering" marks exactly; the other 26 are false.
- AC-18 pass: `docs/content/*` and `web/media/` are ignored; no content, pdf or image tracked; no book text found in committed code or tests.
- AC-19 pass: `web/src/app/admin/` and `middleware.ts` gone; live `/admin` 200 with "Login - Payload".
- AC-20 partly verified: `db` is up on 5433 and `docker compose config` is valid; `make up` was not re-run.
- AC-21, AC-22 pass: as above.
- AC-23 not re-verified: needs the Spring stack. The (site) files are pure renames (0 changed lines against HEAD); `/` returned 200 on `next start`.
- AC-24 pass: every env var read by new code (`DATABASE_URL`, `PAYLOAD_SECRET`, `SEED_ADMIN_*`, `TEST_DATABASE_URL`, `CONTENT_DIR`, `MEDIA_DIR`) is in `.env.example`.
- T-16 is now ticked in tasks.md. Non-blocking: tracked `web/tsconfig.tsbuildinfo` is modified (build noise); `/projects/[slug]` builds as dynamic.

## Security
No blocker or major findings. Line numbers refer to the working tree.
- S-1 minor (R-6) `web/src/cms/collections/users.ts:15`: no password rule is set, so Payload's 3-character minimum applies to staff accounts and to the seeded one (`web/src/seed/index.ts:53`). Require at least 12 characters before deploy.
- S-2 minor (R-7) `web/src/cms/collections/media.ts:21`: files are stored as uploaded (no resize or format option, so sharp never runs), and EXIF data, including GPS, is served publicly. Strip metadata on upload before staff use it with phone photos.
- S-3 minor (R-7) `web/src/cms/collections/media.ts:20`: anonymous `GET /api/media` lists every row and file, including photos of inactive team members, unused uploads and photos with no credit. This matches R-7; tell staff, and settle the uncredited photos before launch (invariant 9).
- S-4 minor `web/src/payload.config.ts:40`: `serverURL` and `csrf` are empty and auth cookies are not `Secure` (`users.ts:15`). Fine on localhost (`SameSite=Lax`); set all three in ALEF-018, and `serverURL` before email is added, or reset links have no host.
- S-5 minor (R-17) `docker-compose.yml:16`: the fallback `PAYLOAD_SECRET` is public, and the container is published on all interfaces while using the same `alef_cms` database as local development. Forging a login also needs a live session id. Bind port 3000 to 127.0.0.1, or use `${PAYLOAD_SECRET:?}`.
- S-6 minor (R-8) `web/src/payload.config.ts:41`: between migrate and seed, anyone who can reach the app can register the first user. Allowed by R-8; ALEF-018 must seed before exposing the site.
- S-7 minor (R-16) `web/tests/fixtures/content/team.json:15`: the "invented" department label equals a value in the ignored content files. It is generic and identifies nobody; replace it with a made-up one.
- S-8 minor `web/package-lock.json:951,5599,8090`: Payload brings in flagged `esbuild` 0.18 (moderate, no fix), `dompurify` and `js-yaml` (high). They sit in migration tooling, the admin code editor (no field uses it) and type generation, so no exposed path was found. Run `npm audit fix` without moving the Payload pins.

Checked, no finding:
- Access (AC-7 to AC-9, AC-11): every collection and global names its rules. Anonymous GETs through the real handler returned 403 for `users`, `team`, `clients`, counts and Payload's internal collections, and 404 for GraphQL. First-user, unlock and reset code read: first-user refuses once a user exists, unlock is staff-only, reset does not reveal which emails exist. Lockout (AC-10) read in config and tests, not run.
- Uploads: SVG and HTML are refused by content and extension; file serving rejects path traversal.
- Secrets: `web/.env` is ignored, its secret and password appear in no file to be committed, and the image excludes `.env*` and `media`. All new env vars are in `.env.example` (AC-24).
- Seed and migrations: the test setup drops only a database named `*_test`; seed cleanup deletes only its own run's files; no Payload tables in `alef` (AC-13 row counts are QA's to confirm).
- Book text: names, clients, phones, emails and 4-word phrases compared with every file to be committed; only S-7 and generic words matched. Images in fixtures are 70-byte placeholders.
- `npm audit`: 14 advisories, against 18 on main; the critical one left (`cross-spawn`, Windows, via eslint) was already there.
- Out of scope, already on main: some staff names, a phone number, an email and project or client names in `api/` seed SQL and tests, `web/src/components/`, `docs/design-reference/` and specs 011 and 012.

## Verdict
pass. Blocking items: none.
- Decided by the human (2026-12-31): AC-2 corrected to 51 client names; the five captions under AC-16/17 are not photo credits, so those photos stay uncredited and must be settled before launch (invariant 9).
- Not independently re-verified: AC-13 "before" state, AC-20 `make up`, AC-23 old pages and the AC-4 browser walk rest on the developer's own checks.
