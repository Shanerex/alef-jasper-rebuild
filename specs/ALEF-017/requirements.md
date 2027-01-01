---
status: final
---
# Requirements: ALEF-017

## Problem
Visitors (Gulf contractors) cannot yet request a quote on the new Payload site, and no enquiry may be lost. The old
form is the last thing needing Spring, so the old stack (`api/`, worker, Redis, Qdrant, Ollama, `alef` database) can
only go once it is replaced. ALEF staff read enquiries, get the notice email and reset passwords by email.

## Requirements
- R-1: The site has a "Request a quote" form: name, email, message required; phone, company, project type optional; lengths set by the plan.
- R-2: Submissions are validated on the server; invalid input is rejected with a message and nothing is saved.
- R-3: A submission with the honeypot filled is discarded without telling the sender.
- R-4: A visitor gets 5 accepted submissions an hour, counted in Postgres by a keyed hash of the IP, never the raw IP.
- R-5: The visitor's address comes from a trusted hop, not a header the visitor can set (016 review S-1).
- R-6: A valid enquiry is saved to `enquiries` before any email is sent.
- R-7: Only staff can read, list or change `enquiries`; public pages and the public API never expose it.
- R-8: Staff can set a status (new, handled), write notes and delete; they cannot edit submitted fields or email state.
- R-9: A notice email goes to `ENQUIRY_TO` from `MAIL_FROM` via Resend (its test sender until DNS exists); with no key it is logged.
- R-10: A confirmation email goes to the visitor and never repeats anything the visitor typed.
- R-11: A failed email is recorded on the enquiry and retried; the plan chooses the trigger, which must work on the ALEF-018 host.
- R-12: The visitor sees success once the enquiry is saved, even if an email failed.
- R-13: Staff password-reset emails go through the same Resend path.
- R-14: The `/legacy-api/leads` rewrite is removed.
- R-15: Before the `alef` database is deleted, its leads are exported to a local file outside the repo (personal data, public repo); no import. Deletion is irreversible, so it runs only after the export is checked.
- R-16: Last, after R-1 to R-13 pass their tests, `api/`, the worker, Redis, Qdrant, Ollama and the `alef` database are deleted, with their compose services and env vars.
- R-17: `README.md` and `docs/TODO.md` drop the old-stack lines; TODO records the gap of no enquiry retention limit.
- R-18: The whole app runs locally with only Docker Postgres and Node.

## Acceptance criteria
- AC-1: Valid input is saved and the visitor gets a success response (R-1, R-6, R-12).
- AC-2: A missing required field, a malformed email and an over-length value are each rejected with no row created (R-1, R-2).
- AC-3: A submission with the honeypot filled creates no row and sends no email (R-3).
- AC-4: The 6th submission in an hour from one visitor is refused, the first 5 accepted; no raw IP is stored (R-4).
- AC-5: A spoofed client-address header does not change the rate-limit key (R-5).
- AC-6: With the email sender forced to fail, the row exists and is marked failed (R-6, R-11).
- AC-7: A failed email is retried through the plan's trigger and marked sent after a later success (R-11).
- AC-8: Anonymous read or list of `enquiries` via Local API with access enforced, REST and GraphQL is denied; staff succeeds (R-7).
- AC-9: No public page or route queries `enquiries` or `users` (R-7).
- AC-10: Staff can set status and notes and delete; an attempt to change a submitted field or email state is refused (R-8).
- AC-11: The confirmation email body contains none of the visitor's values, tested with a unique marker in every field (R-10).
- AC-12: The notice goes to `ENQUIRY_TO` from `MAIL_FROM`; with no Resend key both emails are logged and submission succeeds (R-9).
- AC-13: A staff password-reset request sends one email through the Resend path (R-13).
- AC-14: A request to `/legacy-api/leads` returns 404 (R-14).
- AC-15: The export file exists outside the repo and its row count equals the old leads table, checked before the deletion step (R-15).
- AC-16: After R-16, no `api/` directory, worker, Redis, Qdrant or Ollama service, or `alef` database remains in the repo, compose or env files (R-16).
- AC-17: On a clean checkout the documented commands run the site on Docker Postgres and Node only, and `npm test`, `npx tsc --noEmit`, `npm run build` pass (R-18).
- AC-18: `README.md` and `docs/TODO.md` have no old-stack lines, and TODO lists the retention gap (R-17).

## Out of scope
- File uploads, client portal, quoting engine, AI features, importing old leads.
- Blob adapter, Neon, password gate, release tagging and DNS or `alef-jasper.com` email (ALEF-018).
- Staff workflow beyond status, notes and delete (assignment, replies, CRM export); retention or auto-delete.

## Assumptions
- Who was derived from the roadmap, not stated; the retry trigger is left to the plan; success shows once saved (R-12).
