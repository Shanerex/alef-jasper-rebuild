# ALEF Rebuild

Spec-driven rebuild of the **ALEF Architectural & Cadding Services** site — a GCC rebar detailing and structural drafting consultancy. Visitors see the work and request a quote; ALEF staff edit the content themselves in `/admin`. Runs entirely locally at zero cost: Docker Postgres and Node.

Built with the **rx** spec-driven workflow for Claude Code: human gates on requirements, plan and result; agents draft, build and review in between.

---

## Stack

| Layer | Technology |
|-------|-----------|
| Web app and CMS | Next.js · TypeScript · Payload CMS (one app in `web/`), plain CSS with CSS modules |
| Database | PostgreSQL 16 (Docker) |
| Email | Resend (logged locally when no key is set) |

---

## Repo layout

```
.
├─ CLAUDE.md                          project context + invariants (read first)
├─ docker-compose.yml                 local Docker stack: Postgres only
├─ Makefile                           db / down / logs
├─ .env.example                       every environment variable, with notes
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
└─ web/   infra/                      the app; infra/pgdata is the local database (ignored)
```

---

## Features

See [docs/roadmap.md](docs/roadmap.md) for the spec order and what each spec covers. Run `/rx:status --all` for live feature status. Legacy feature specs 001–014 live under `specs/0NN-*`.

---

## Running locally

Only Docker (for Postgres) and Node 24 are needed.

```bash
docker compose up -d db          # Postgres; add DB_PORT=5433 if another project holds 5432
cd web
cp ../.env.example .env          # then edit it: see web/README.md
npm ci
npm run migrate                  # creates the tables
npm run seed                     # staff user, then content if docs/content/ is present
npm run dev                      # site and /admin on http://localhost:3000
```

Full steps, the port rule, content and the test commands: [web/README.md](web/README.md).

### Ports

| Service | Port |
|---------|------|
| web (Next.js + CMS), run with `npm run dev` in `web/`, not in Docker | 3000 |
| db (Postgres) | 5432, or `DB_PORT` if another project holds 5432 |

---

## Environment variables

The local demo needs only the database and `PAYLOAD_SECRET`. Email and host settings apply when deployed:

| Variable | Purpose |
|----------|---------|
| `RESEND_API_KEY` | Sends enquiry and password-reset emails. Unset: they are only logged |
| `MAIL_FROM`, `ENQUIRY_TO` | Sender and the inbox for new-enquiry notices. Required when the key is set |
| `SITE_URL` | Host used in staff password-reset links (default `http://localhost:3000`) |
| `CLIENT_IP_HEADER` | The one header the host sets to the visitor's address, for the enquiry rate limit |
| `CRON_SECRET` | Protects `GET /api/enquiry-emails/retry`, which retries failed emails |

`.env.example` lists every variable with notes. Copy it to `web/.env` and fill in only what you need.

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
