---
status: final
---
# Plan: ALEF-017

## Approach
The form posts JSON to a Next route, which validates, checks the honeypot, then counts and saves in one transaction. Both
emails go out after the response. Each enquiry row carries the state of its two emails, so the row is the retry queue: a
sweep sends whatever is due. The form, email and access work (T-1 to T-15, T-23) is finished and tested before any
removal. The old leads are exported, checked and confirmed by a human in separate steps before `alef` is dropped.

## Options considered
Retry trigger (R-11):
- A (chosen by the human): email state on the enquiry, and one sweep with three triggers: each new enquiry, a secret-protected URL the host's scheduler calls every 15 minutes, and `npm run email:retry` locally. No new tables; we own about one file of claim and back-off logic.
- B: Payload's jobs queue. Retries are built in, but it adds job tables, still needs an outside call to its run URL (its types say `autoRun` is not for serverless hosts like Vercel), and the state is still copied to the enquiry for staff.
- C: retry only when a new enquiry arrives. No scheduler or secret, but on a quiet site a failed notice waits indefinitely.

## Design

### Files (under `web/src/`)
- `enquiries/schema.ts` zod rules and lengths; `enquiries/client-ip.ts` address and hash; `enquiries/submit.ts` count and save; `enquiries/emails.ts` the two messages; `enquiries/deliver.ts` claim, send, sweep; `enquiries/retry-cli.ts`.
- `cms/collections/enquiries.ts`; `cms/access.ts` gains `nobody`; `email/adapter.ts`; `payload.config.ts` gains the collection, the adapter and the retry endpoint.
- `app/(site)/contact/submit/route.ts` (POST). Not `/api/enquiries`: that path is Payload's own REST route.
- `components/contact/quote-form.tsx` replaces `contact-form.tsx`; `lib/api/leads.ts` and `lib/types/lead.ts` go.
- The files in `app/(site)` and `components` never name the collection, so the source scan for AC-9 stays strict.

### Form and validation (R-1, R-2, R-3)
- Lengths after trimming: name 200, email 254, phone 50, company 200, projectType 200 (optional free text), message 5000. Form inputs use the same limits. Except for email and the new projectType, these are the old form's limits.
- Control characters are rejected, except line breaks and tabs in the message (Postgres text cannot hold NUL). Bodies over 32 KB get 413.
- Answers: 201 `{status:"received"}`, 400 with messages per field, 429 with `Retry-After`, 500 with the phone and email fallback. A filled honeypot gets the same 201 and no id is ever returned.

### Visitor address and rate limit (R-4, R-5)
- Next fills `x-forwarded-for` from the socket only when the header is absent (`base-server.js`), so locally a visitor can set it. Code never reads it by default.
- `CLIENT_IP_HEADER` names the one header the host overwrites. Unset (local): every request shares one key and all address headers are ignored. Set: the right-most value is used, and IPv6 is cut to its /64. Set but missing on a request: the shared key, and an error is logged.
- Key: HMAC-SHA256 of the address with `PAYLOAD_SECRET` and a fixed label. Only the hash is stored.
- Concurrency: `beginTransaction`, `pg_advisory_xact_lock` on the hash, count that hash's rows from the last hour, `payload.create` with the same `transactionID`, commit. Submissions from one visitor queue up, so exactly 5 pass. Refused and honeypot requests are not counted.

### `enquiries` collection and migration (R-6, R-7, R-8)
- Submitted: name, email, message, phone, company, projectType. Staff: status (new, handled; default new), notes. System: ipHash (indexed), and for each of `notice` and `confirmation`: State (pending, sending, sent, failed, logged), Attempts, NextAttemptAt, Error.
- Access: read, update and delete `isStaff`; create `nobody` over HTTP, as rows come only from the form. `graphQL: false` on top of the global switch.
- Submitted and system fields have field-level `update: nobody`; ipHash also `read: nobody`. Payload then drops a staff change and keeps the saved value (`beforeValidate/promise.js`): the request answers 200 and the value does not change, which counts as refused for AC-10. The admin shows these fields read-only.
- Ships as `migrate:create -- enquiries` (`.ts`, `.json`, `index.ts`) plus regenerated types. It only adds a table and enums.

### Emails (R-9 to R-13)
- One Payload email adapter for everything. With `RESEND_API_KEY`: `@payloadcms/email-resend`, pinned at 3.97.0 to match Payload, and `MAIL_FROM` and `ENQUIRY_TO` are then required at start-up. Without: log recipient and subject, plus the body outside production, so a reset link works locally.
- The notice is plain text with a fixed subject and the visitor as reply-to. The confirmation builder takes no arguments, so it cannot repeat input.
- Site settings `recipients` stays but is labelled "not used" in the admin, with a description pointing to `ENQUIRY_TO`. Label only: no schema change or migration.
- Payload builds the reset link from `serverURL`, which is unset, so the emailed link would have no host. `users` gets `generateEmailHTML` using `SITE_URL` (default `http://localhost:3000`). `serverURL` and `csrf` stay with ALEF-018.
- Sending: Next's `after()` runs once the response is sent. Its docs call it best-effort, which is safe here because the row is already `pending` and the sweep picks it up.

### Retry without duplicates (R-11)
- Due: state pending, sending or failed, fewer than 10 attempts, and NextAttemptAt has passed.
- Claim: `payload.db.updateOne` with `atomic: true`, matching id and the attempt count just read; it sets sending, attempts + 1 and a 15-minute lease. Only one worker can win. The result is written only if the attempt count is still its own.
- Failure: store the error (500 characters), then wait 10 minutes, doubling up to 24 hours. After 10 attempts it stays failed and visible to staff. Each send times out after 10 seconds.
- Limit: if the process dies after Resend accepts but before the row says sent, that email goes twice. A rare duplicate is accepted over a lost notice.
- Trigger URL: `GET /api/enquiry-emails/retry` with `Authorization: Bearer <CRON_SECRET>`, compared in constant time; 401 otherwise, and always when the secret is unset. It returns counts only, at most 20 rows a run.
- Host schedule, added in ALEF-018: a static Vercel Schedule in `vercel.json` every 15 minutes, with `requestMethod: GET` (path targets default to POST). Per Vercel's docs (vercel.com/docs/schedules.md, checked 2027-01-01) the Hobby plan allows this, with 1 to 15 minutes of start jitter; Cron Jobs there are limited to once a day.
- **Not confirmed:** how a Schedules request authenticates, and so whether it can send our bearer secret. ALEF-018 must confirm this. Until then the URL refuses it, and new enquiries are the only automatic trigger on the host.

### Export and removal (R-14 to R-18)
- Source: table `lead` in `alef` (`V10__create_lead.sql`; no later migration changes it): id, created_at, source, name, email, phone, company, message.
- Export with `api` and `worker` stopped: `psql \copy` of all columns, ordered by id, to `~/alef-exports/leads-<date>.csv` (folder mode 700). Messages contain line breaks, so `wc -l` is wrong: the check loads the CSV into a temp table, then compares the count and `EXCEPT` both ways.
- Leads only, no full dump (human's decision): old admin edits and upload records in `alef` are lost for good. T-20 says so before asking.
- The drop names `alef` exactly, connects to the `postgres` database, and runs only after the human's typed yes. Row counts in `alef_cms` are compared before and after. The `alef` Postgres role stays: it owns `alef_cms`.
- Compose keeps only `db` (`POSTGRES_DB: alef_cms`, no `postgres` alias). `api/`, `infra/README.md`, the Makefile's old targets, and the LLM and `API_BASE_URL` variables go. `infra/pgdata` is the live database and is never touched.

## Architecture changes
For the human to approve and apply to `docs/knowledge/architecture.md` in a PR of their own:
- Data model: `enquiries { name, email, message, phone?, company?, projectType?, status, notes?, ipHash, notice*, confirmation* (State, Attempts, NextAttemptAt, Error) }`. `scope`, `project`, `submissionDate` and `emailStatus` go; `createdAt` is the date.
- Site settings: mark `recipients[]` as not used; notices go to `ENQUIRY_TO`.
- Email component: add "failed emails are retried by a sweep: on each new enquiry and every 15 minutes from the host's scheduler".
- Delete the "Transition" section. `CLAUDE.md` has matching lines (Stack, Read before you work) for the same PR.

## Risks
- `CLIENT_IP_HEADER` forgotten on the host: all visitors share 5 an hour and real enquiries are refused. T-19 puts it on the ALEF-018 list in `docs/TODO.md`.
- A header the host does not overwrite would let visitors dodge the limit. ALEF-018 must test a spoofed value on the real host.
- Test runs could send real email from `web/.env`. Vitest and e2e settings force `RESEND_API_KEY` empty.
- The form can send confirmations to a stranger's address: limited to 5 an hour, with fixed text.
- Next may answer a POST to an unknown path with 405, not 404 (AC-14). T-13 and T-15 cover GET and POST; report back if so.
- The plan covers only the local Docker `alef` database. Any other copy must be exported separately before it is deleted.
- Size: two loosely linked halves. If build stalls, T-16 to T-22 can move to their own spec unchanged.
