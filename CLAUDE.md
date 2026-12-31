# ALEF Rebuild

Marketing site for ALEF Architectural & Cadding Services (Dubai) and Jasper International Engineering Consultants
(India), a rebar detailing and engineering drawings business serving Gulf contractors. Visitors see the work and request
a quote; ALEF staff edit the content themselves. Free-tier demo today; may become the primary production site.

Not: e-commerce, a client portal, a CAD viewer or a quoting engine. No AI features. No file uploads from visitors.

## Stack
- One app in `web/`: Next.js 16 + TypeScript + Payload CMS 3 (admin at `/admin`), Node 24
- Postgres (Payload migrations). Media on Vercel Blob when deployed, local disk in development. Email through Resend.
- Styling: `alef-jasper.css` plus CSS modules. No Tailwind.
- Transition: `api/` (Spring Boot), Redis, Qdrant and Ollama are frozen and are deleted in ALEF-017. Do not extend them.

## Run and test
- Node 24 first on `PATH` for every `web/` command (macOS: `export PATH=/opt/homebrew/opt/node@24/bin:$PATH`).
- First run: `docker compose up -d db`, copy `.env.example` to `web/.env` and fill it in, then in `web/`: `npm ci`,
  `npm run migrate`, `npm run seed`. If port 5432 is taken, set `DB_PORT` (see `web/README.md`).
- Daily: `docker compose up -d db`, then `cd web && npm run dev` (site and `/admin` on :3000).
- Test: `(cd web && npm test && npx tsc --noEmit)`. No lint gate yet (see `docs/TODO.md`).
- Build gate: `(cd web && npm run build)` against a migrated, seeded database.
- Env vars: see `.env.example`.

## Read before you work
- Structural change: `docs/knowledge/architecture.md` (human-only; propose changes in `specs/<id>/plan.md`).
- Any UI work: `docs/knowledge/DESIGN_SYSTEM.md`.
- Past decisions and pitfalls: grep `docs/knowledge/decisions/` and `learnings/` by tag or legacy id (e.g. `DEC-008`).
  Entries tagged for Spring, Redis, Qdrant, Ollama or the old admin describe the retired backend.
- Known gaps: `docs/TODO.md`. Legacy specs 001-014 (v2 playbook format) in `specs/0NN-*`, reference only.

## Hard invariants
1. Doc comment on every function: intent, the decision it encodes, gotchas. Never paraphrase the signature.
2. Coverage is risk-based (DEC-006): heavy on the enquiry flow and access control. No padding.
3. Never assume an external schema (API response, payload, DB). If not derivable from code, stop and ask.
4. A real enquiry is never lost: save it before emailing, record email failures, and retry them.
5. `enquiries` and `users` are staff-only. Payload's Local API skips access rules by default, so public pages never
   query those two collections.
6. Public form: honeypot + rate limit. Never echo visitor input in the confirmation email.
7. Schema changes ship as committed Payload migrations; no schema push against a shared database.
8. This repo is public. Secrets, the company book, its photos and seed content stay out of it (`docs/content/`, ignored).
9. Every third-party photo carries its credit. Nothing is indexable until launch is approved (DEC-008).
10. SEO, performance and accessibility budgets are correctness on public pages.
11. Public pages are server components; client code only for the mobile menu, register search and quote form.
12. Versioning is per-deploy, not per-feature: tag releases on deploy.

## Workflow (rx)
- New work: `/rx:feature ALEF-NNN` (next free number; `--quick` for small changes), then `/rx:next` until done.
- Specs live in `specs/<id>/`; their order, and what, why and how for each, is in `docs/roadmap.md`. File formats and
  caps are in the rx-spec skill. `/rx:status` shows progress.
- Base branch `main`. CLAUDE.md, `docs/knowledge/` (except new decision/learning files) and `.rx/` change only in a human PR.
