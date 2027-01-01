---
status: final
---
# Tasks: ALEF-017

## Tasks
Form, email and access (paths under `web/`):
- [x] T-1 (AC-12): Add `@payloadcms/email-resend` pinned at 3.97.0; read its installed types and source for the send and error shape, and stop and ask if they do not settle it. Force `RESEND_API_KEY` empty in the vitest and e2e settings.
- [x] T-2 (AC-12): `email/adapter.ts` with the Resend and log modes, wired into `payload.config.ts`; test start-up checks and that no key means logged.
- [x] T-3 (AC-8, AC-10): `enquiries` collection, `nobody` access rule, committed migration and regenerated types; the migrations test passes.
- [x] T-4 (AC-8): Access tests: anonymous read and list denied by Local API with access enforced, REST and GraphQL; staff read succeeds; nobody can create over HTTP.
- [x] T-5 (AC-10): Staff tests: status, notes and delete work; changes to each submitted, email-state and ipHash field leave the row unchanged, singly and in bulk.
- [x] T-6 (AC-2): `enquiries/schema.ts` with tests for required fields, malformed email, each length limit and control characters.
- [x] T-7 (AC-4, AC-5): `enquiries/client-ip.ts` with tests: header unset, set, missing, spoofed, listed and IPv6; the output is never the raw address.
- [x] T-8 (AC-1, AC-4): `enquiries/submit.ts`: lock, count, save; tests: 6th refused, 8 at once give exactly 5 rows, allowed again after an hour, no raw IP in any column.
- [x] T-9 (AC-11, AC-12): `enquiries/emails.ts`; tests with a unique marker in every field: none in the confirmation subject or body, all in the notice, right from and to.
- [x] T-10 (AC-6, AC-7): `enquiries/deliver.ts`: claim, send, back-off, sweep; tests: failure marked failed, later success marked sent, two sweeps at once send once, expired lease retried, stops at 10.
- [x] T-11 (AC-7): Retry endpoint and `npm run email:retry`; tests: missing, wrong and unset secret refused, right secret sweeps and returns counts only.
- [x] T-12 (AC-1, AC-2, AC-3, AC-6): `contact/submit/route.ts` with `after()`, which also runs the sweep; tests for 201, 400, 413 and 429, honeypot gives 201 with no row or email, success when the sender fails.
- [x] T-13 (AC-1, AC-9, AC-14): `quote-form.tsx` with optional free-text project type and server field errors, and contact page text; remove the old form, its client and types, and the rewrite; update the source scan.
- [x] T-14 (AC-13): Password-reset email for `users` with a `SITE_URL` link; test that one request sends one email through the adapter with a full link.
- [x] T-23 (AC-12): Label Site settings `recipients` "not used" in the admin, with a description pointing to `ENQUIRY_TO`; test that a notice ignores the list, and that no migration is needed.
- [x] T-15 (AC-1, AC-3, AC-14): Update e2e: a real submission is saved, error states, honeypot, layout at all sizes, GET and POST on `/legacy-api/leads`.

Gate: T-16 to T-22 start only when T-1 to T-15 and T-23 are ticked and `npm test`, `npx tsc --noEmit`, `npm run build` and e2e pass.
- [x] T-16 (AC-15): Stop `api` and `worker`; export `lead` to the file outside the repo, as in the plan. If the table is missing, stop and ask.
- [x] T-17 (AC-15): Check the file: count equal and no differing rows; record the counts and path (no personal data) in `state.md`'s log or the PR text.
- [x] T-18 (AC-16): Remove `api/`, `infra/README.md`, the old compose services, volume and alias, Makefile targets and env vars; a test asserts compose has only `db` and none of these remain.
- [x] T-19 (AC-18): Rewrite `README.md`, `web/README.md` and `.env.example`; clean `docs/TODO.md`, adding the retention gap and an ALEF-018 list: set and spoof-test `CLIENT_IP_HEADER`; set `CRON_SECRET` and `SITE_URL`; add the 15-minute Vercel Schedule (GET); confirm how a Schedules request authenticates.
- [x] T-20 (AC-16): STOP for the human: show the T-17 counts and file path; say the drop cannot be undone and that old admin edits and upload records are lost for good, as only leads were exported; wait for a typed yes. Agents never answer this themselves.
- [x] T-21 (AC-16): After that yes: record `alef_cms` row counts, drop `alef`, and show that `alef` is gone and the counts are unchanged.
- [x] T-22 (AC-17): In a fresh checkout with an empty database, follow the README word for word with only Docker Postgres and Node; tests, type check and build pass.
