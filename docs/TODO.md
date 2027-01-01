# TODO: known gaps, not bugs

Moved from CLAUDE.md when the repo adopted rx (2026-12-30). Feature branches may edit this file.

- Decide lead delivery target (email only vs email plus Google Sheet/CRM).
- Seed remaining ~23 projects (15 of ~38 seeded in V2).
- Before public deploy, revisit marquee project-name clearance (cleared for local demo only, DEC-008).
- Team photo assets not yet uploaded; `TeamMemberCard` shows an initials fallback (photo = NULL in seed).
- Lead delivery (email notification on `lead.created`) not implemented, deferred (DEC-018).
- `sample` table (feature 012) ships empty, no V13 seed; feature 004's public read path and demo content are future work.
- Orphaned uploads (uploaded then never saved to a record, or replaced) are not garbage-collected; accepted for v1.
- `kb.changed` has no consumer yet (feature 001 unbuilt); events accumulate harmlessly on the Redis Stream.
- Build gate: `(cd web && npm run build)` against a migrated, seeded database (there is no `web` container any more; ALEF-016).
- `worker` container fails under `docker compose up --build`: `AdminSecurityConfig` has no profile/web-application guard, so it loads in the `worker` profile's non-web context and crashes resolving `MvcRequestMatcher` (DEC-032, PITFALL-009). Must be fixed before feature 001 needs the worker.
- Set up ESLint for `web/`: no config exists, so `next lint` (deprecated) stops at an interactive prompt. Migrate to the ESLint CLI (`npx @next/codemod@canary next-lint-to-eslint-cli .`), then set `lint_cmd` in `.rx/config.yml` (human PR).
- Upgrade `spring-boot-starter-parent` 3.4.1 to 3.5.x (PaddleUp is on 3.5.16), then drop the `byte-buddy.version` override in `api/pom.xml`.
- Office map links are not checked for http(s) (ALEF-016 review, S-6). React blocks `javascript:` links, so this is hardening only.
