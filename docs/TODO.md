# TODO: known gaps, not bugs

Moved from CLAUDE.md when the repo adopted rx (2026-12-30). Feature branches may edit this file.

- Decide whether enquiries should also go to a Google Sheet or CRM (today: saved in `/admin` and emailed).
- No retention limit on `enquiries`: rows, including names, emails and messages, are kept until staff delete them. Decide a period and add a deletion job.
- Before public deploy, revisit marquee project-name clearance (cleared for local demo only, DEC-008).
- Build gate: `(cd web && npm run build)` against a migrated, seeded database (there is no `web` container any more; ALEF-016).
- Set up ESLint for `web/`: no config exists, so `next lint` (deprecated) stops at an interactive prompt. Migrate to the ESLint CLI (`npx @next/codemod@canary next-lint-to-eslint-cli .`), then set `lint_cmd` in `.rx/config.yml` (human PR).
- Office map links are not checked for http(s) (ALEF-016 review, S-6). React blocks `javascript:` links, so this is hardening only.

## For ALEF-018 (the host)

- Set `CLIENT_IP_HEADER` to the one header the host overwrites with the visitor's address, and test a spoofed value on the real host. Unset, every visitor shares 5 enquiries an hour and real enquiries get refused.
- Set `CRON_SECRET` and `SITE_URL`, plus `RESEND_API_KEY`, `MAIL_FROM` and `ENQUIRY_TO` (see `.env.example`).
- Add a Vercel Schedule in `vercel.json` that calls `GET /api/enquiry-emails/retry` every 15 minutes (`requestMethod: GET`; path targets default to POST).
- Confirm how a Schedules request authenticates and whether it can send `Authorization: Bearer <CRON_SECRET>`. Until confirmed, new enquiries are the only automatic retry trigger on the host.
- Set the Payload `serverURL` and CSRF allowlist (the request-origin warning in the logs), and the DNS for the sender domain.
- Add a host rate limit on `POST /api/users/forgot-password`, required before the site is public (ALEF-017 review, S-10): a flood drops real staff resets, and anyone who knows a staff address can spend the Resend quota that enquiry notices share.
