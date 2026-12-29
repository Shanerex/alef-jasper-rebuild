# ALEF Rebuild

Lead-generating rebuild of the ALEF Architectural & Cadding Services site, a GCC rebar detailing and structural
drafting consultancy. Portfolio and capacity story to qualified RFQs; centerpiece is an AI RFQ concierge.
Local demo via Docker Compose today; may become the primary production site.

Not: e-commerce, a public CAD viewer, or a quoting engine. Stores no payments. Never sends confidential uploads to a
free model tier that trains on data.

## Stack
- web: Next.js 15 + TypeScript + Tailwind + shadcn/ui (`web/`)
- api + worker: Java 21 target, Spring Boot 3.4 + Spring AI, Maven wrapper (`api/`); worker = `worker` profile
- Postgres (Flyway), Qdrant, Redis (streams, rate limits, admin sessions), Ollama (llama3.2, nomic-embed-text)

## Run and test
- `make infra-up` (datastores + Ollama), `make pull-models`, `make up` (full stack: web :3000, api :8080)
- Test: `(cd api && ./mvnw -q test) && (cd web && npx tsc --noEmit)`. No lint gate yet (see `docs/TODO.md`).
- Prod build gate for web is `docker compose build web` (local Node 18.12 can't run `next build`).
- Env vars: see `docker-compose.yml`. Admin login is seeded once from `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` (BCrypt).

## Read before you work
- Structural change: `docs/knowledge/architecture.md` (human-only; propose changes in `specs/<id>/plan.md`).
- Any UI work: `docs/knowledge/DESIGN_SYSTEM.md` (Dark Prestige: navy, gold, Cormorant headings, sharp corners).
  Admin console uses its own token theme (DEC-026), not the marketing system.
- Past decisions and pitfalls: grep `docs/knowledge/decisions/` and `learnings/` by tag or legacy id (e.g. `DEC-028`).
- Known gaps: `docs/TODO.md`. Legacy specs 001-014 (v2 playbook format) in `specs/0NN-*`, reference only.

## Hard invariants
1. Doc comment on every function: intent, the decision it encodes, gotchas. Never paraphrase the signature.
2. Coverage is risk-based (DEC-006): heavy on RFQ capture, agent tool contract, event consumer, auth. No padding.
3. Never assume an external schema (API response, payload, DB). If not derivable from code, stop and ask.
4. Confidential uploads go to a paid or private model only (DEC-005).
5. Model provider is swappable via Spring AI config; never hard-wire one.
6. Chat never blocks on email or embedding; side effects go through Redis Streams to the worker (DEC-004).
7. Tool calls decide what is saved: the model gathers, `capture_rfq` validates and persists.
8. LLM hardening: rate limit, max-token cap, prompt-injection resistance, fall back to the plain RFQ form on quota.
9. `lead.created` consumer needs retry + dead-letter; a real enquiry is never lost.
10. Public forms: honeypot + rate limit. Secrets in env, never the repo.
11. SEO, performance and accessibility budgets are correctness on marketing pages.
12. Versioning is per-deploy, not per-feature: tag releases on deploy.
13. Fixed gotchas to keep: admin security chain stays scoped to `/api/admin/**` (DEC-029); render uploaded URLs via
    `resolveUploadUrl()` (PITFALL-011); client components never call public SSR clients (PITFALL-010).

## Workflow (rx)
- New work: `/rx:feature ALEF-NNN` (next free number; `--quick` for small changes), then `/rx:next` until done.
- Specs live in `specs/<id>/`; file formats and caps are in the rx-spec skill. `/rx:status` shows progress.
- Base branch `main`. CLAUDE.md, `docs/knowledge/` (except new decision/learning files) and `.rx/` change only in a human PR.
