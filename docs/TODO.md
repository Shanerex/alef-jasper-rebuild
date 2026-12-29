# TODO: known gaps, not bugs

Moved from CLAUDE.md when the repo adopted rx (2026-12-30). Feature branches may edit this file.

- Decide lead delivery target (email only vs email plus Google Sheet/CRM).
- Seed remaining ~23 projects (15 of ~38 seeded in V2).
- Before public deploy, revisit marquee project-name clearance (cleared for local demo only, DEC-008).
- On deploy: switch portfolio and marketing pages from `force-dynamic` to ISR (`revalidate=60`) if the API is available at build time (PITFALL-007).
- Team photo assets not yet uploaded; `TeamMemberCard` shows an initials fallback (photo = NULL in seed).
- Lead delivery (email notification on `lead.created`) not implemented, deferred (DEC-018).
- `sample` table (feature 012) ships empty, no V13 seed; feature 004's public read path and demo content are future work.
- Orphaned uploads (uploaded then never saved to a record, or replaced) are not garbage-collected; accepted for v1.
- `kb.changed` has no consumer yet (feature 001 unbuilt); events accumulate harmlessly on the Redis Stream.
- Local Node (18.12.0) can't run `next build`; `docker compose build web` is the production build gate.
- `worker` container fails under `docker compose up --build`: `AdminSecurityConfig` has no profile/web-application guard, so it loads in the `worker` profile's non-web context and crashes resolving `MvcRequestMatcher` (DEC-032, PITFALL-009). Must be fixed before feature 001 needs the worker.
- Admin content changes (project/team/trust) take up to 60s to show on the public site: `next: { revalidate: 60 }`, no on-demand invalidation in admin write paths. A real UX gap (e.g. urgently hiding a team member).
- Set up ESLint for `web/`: no config exists, so `next lint` (deprecated) stops at an interactive prompt. Migrate to the ESLint CLI (`npx @next/codemod@canary next-lint-to-eslint-cli .`), then set `lint_cmd` in `.rx/config.yml` (human PR).
- Upgrade `spring-boot-starter-parent` 3.4.1 to 3.5.x (PaddleUp is on 3.5.16), then drop the `byte-buddy.version` override in `api/pom.xml`.
