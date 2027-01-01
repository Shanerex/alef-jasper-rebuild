# ALEF Rebuild

Spec-driven rebuild of the **ALEF Architectural & Cadding Services** site — a GCC rebar detailing and structural drafting consultancy. Modern lead-generating site with an AI RFQ concierge. Runs entirely locally at zero cost via Docker Compose.

Built with the **rx** spec-driven workflow for Claude Code: human gates on requirements, plan and result; agents draft, build and review in between.

---

## Stack

| Layer | Technology |
|-------|-----------|
| Web app and CMS | Next.js · TypeScript · Payload CMS (one app in `web/`), plain CSS with CSS modules |
| API | Spring Boot 4 · Spring AI |
| Worker | Same Spring codebase, `worker` profile |
| Database | PostgreSQL 16 |
| Vector store | Qdrant |
| Cache / streams | Redis 7 |
| Local LLM | Ollama (`llama3.2` + `nomic-embed-text`) |

---

## Repo layout

```
.
├─ CLAUDE.md                          project context + invariants (read first)
├─ docker-compose.yml                 local Docker stack (Postgres and the old Spring stack)
├─ Makefile                           infra-up / up / down / logs / pull-models
├─ .env.example                       deploy-only secrets (no secrets needed for local demo)
├─ docs/
│   ├─ TODO.md                        known gaps (not bugs)
│   └─ knowledge/
│       ├─ architecture.md            system constraints + module map, human-only (rx guard)
│       ├─ DESIGN_SYSTEM.md           visual direction (Dark Prestige)
│       ├─ decisions/                 one file per decision, `tags:` first line
│       └─ learnings/                 one file per pitfall/learning, `tags:` first line
├─ .rx/
│   ├─ config.yml                     rx config: test_cmd, source_globs, base_branch
│   └─ scripts/                       rx gate scripts (copied by /rx:init)
├─ specs/
│   ├─ ALEF-NNN/                      rx features: state · requirements · plan · tasks · review
│   └─ NNN-feature/                   legacy (001–014, v2 playbook format, read-only)
└─ web/   api/   infra/               scaffolded by the Dev role per feature
```

---

## Features

See [docs/roadmap.md](docs/roadmap.md) for the spec order and what each spec covers. Run `/rx:status --all` for live feature status. Legacy feature specs 001–014 live under `specs/0NN-*`.

---

## Running locally

### 1 — Start the database (all the web app needs)

```bash
docker compose up -d db          # Postgres; add DB_PORT=5433 if another project holds 5432
```

Then run the web app on your machine with Node: see [web/README.md](web/README.md) (`npm run migrate`, `npm run seed`,
`npm run dev`).

### 2 — The old stack (until ALEF-017 removes it)

Only the old enquiry form on `/contact` still needs it:

```bash
docker compose up -d db redis api   # the form's backend
make infra-up      # db (Postgres) · qdrant · redis · ollama
make pull-models   # pulls llama3.2 and nomic-embed-text into Ollama
make up            # docker compose up --build: db, api, worker, redis, qdrant, ollama (no web container)
```

### 3 — Ports

| Service | Port |
|---------|------|
| web (Next.js + CMS), run with `npm run dev` in `web/`, not in Docker | 3000 |
| api (Spring Boot) | 8080 |
| db (Postgres) | 5432, or `DB_PORT` if another project holds 5432 |
| qdrant | 6333 |
| redis | 6379 |
| ollama | 11434 |

---

## Environment variables

No secrets are needed for the local demo. These apply only at the deploy rung:

| Variable | Purpose |
|----------|---------|
| `ANTHROPIC_API_KEY` / `GROQ_API_KEY` / `GEMINI_API_KEY` | LLM provider swap (pick one) |
| `RESEND_API_KEY` | Lead notification email via the worker |

Copy `.env.example` and fill in only what you need.

---

## Workflow (rx)

Start Claude Code in this directory:

```
/rx:feature ALEF-015   # new feature on branch feature/ALEF-015 (add --quick for a small change)
/rx:next               # advance one phase; stops at each human gate (G1 requirements, G2 plan, G3 accept)
/rx:status             # active feature phase, gates, task progress
```

- Each developer runs `/rx:init` once per clone to install the git pre-commit gate.
- `CLAUDE.md`, `docs/knowledge/` (except new decision/learning files) and `.rx/` change only in their own human PR to `main`.
