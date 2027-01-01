---
status: final
---
# Tasks: ALEF-016

## Tasks
Write the test first where a task names one. "e2e" means Playwright. T-8 to T-19 each build their phone, tablet, desktop and large-screen layout as part of the task, and are done only when the AC-21 helper from T-7 passes at all eight sizes.

- [x] T-1 (AC-10, AC-11): Media tests (GPS JPEG made with sharp, focal-point edit, rotated photo, small photo, anonymous upload), then the cleaning hook, three sizes, `pasteURL: false`, `media_sizes` migration and types
- [x] T-2 (AC-10, AC-11): `media:refresh` command with tests: old rows get sizes and lose GPS, text fields unchanged, second run does nothing, original restored on error
- [x] T-3 (AC-2): `src/cms/refresh.ts` with tests: called on change and delete for every content collection and on change for every global, not for users; outside Next a save still succeeds
- [x] T-4 (AC-2, AC-3, AC-16): `src/lib/cms.ts` with tests: order, active members only, no recipients, no owner or contractor on project detail, empty CMS
- [x] T-5 (AC-3, AC-4): `src/lib/register.ts` with tests: 3-digit padding, dash for blanks, filter on all four fields
- [x] T-6 (AC-7, AC-8, AC-11): `photo` component and its srcset helper with the plan's `sizes` values, with helper tests (sizes, duplicate widths, fallback without sizes)
- [x] T-7 (AC-20, AC-21): Playwright setup: dev dependencies, config, test database seeded from fixtures plus long invented text, build and start on port 3100, `test:e2e` script, AC-21 helper, test output ignored by git; drop `output: "standalone"`
- [x] T-8 (AC-9, AC-17, AC-21): `(site)` layout with stylesheet, `site.css` with the large-screen scaling, fonts, noindex metadata and header; copy the two supplied logos to `web/public/brand/`; site header with both logos and the inline nav from 64rem; footer; old marketing layout removed; e2e for header and footer content, and for scaling: unchanged at 1440px, no jump across 1600px, the plan's sizes at 1920 and 3840px, logos within their cap, and the plan's zoom and 24px-default results
- [x] T-9 (AC-6, AC-17, AC-21): Mobile menu below 64rem, with e2e for touch, keyboard, Esc and focus at 375px, the same links at 320 and 768px, scrolling in landscape, and closing when the width reaches 1024px
- [x] T-10 (AC-9, AC-12, AC-21): Catch-all route and 404 page, with e2e for status, noindex, header, footer and home link
- [x] T-11 (AC-1, AC-2, AC-13, AC-21): Home page with and without a hero image, featured projects in staff order; first check of JS weight and LCP against the budgets
- [x] T-12 (AC-1, AC-13, AC-21): Services page
- [x] T-13 (AC-1, AC-7, AC-8, AC-18, AC-21): Projects page, with a link to `/register`
- [x] T-14 (AC-1, AC-7, AC-8, AC-12, AC-21): Project detail with `generateStaticParams`; e2e that an unknown slug gives the 404 page
- [x] T-15 (AC-3, AC-4, AC-5, AC-21): Register page and search, stacked rows with labels below 48rem; e2e for filter, clear, no results, JavaScript off, and at 320px all four labelled fields visible with the table roles still present
- [x] T-16 (AC-1, AC-2, AC-13, AC-21): Team page
- [x] T-17 (AC-1, AC-13, AC-21): Offices page
- [x] T-18 (AC-1, AC-13, AC-21): About page
- [x] T-19 (AC-13, AC-15, AC-19, AC-21): Contact page; old form restyled with fields and behaviour unchanged; `/legacy-api/leads` rewrite; e2e (request intercepted) for the posted payload and the success, validation, rate-limit and server-error states
- [x] T-20 (AC-1, AC-15, AC-16): Source-scan test, then delete the old components, API clients, Tailwind files, placeholder images and unused dependencies listed in the plan
- [x] T-21 (AC-1, AC-9, AC-13, AC-18, AC-21): e2e over every route: status 200, served from cache, noindex, one h1, alt text, sized images, reachable by links from home; then the AC-21 helper on every route and the 404 page at 320, 375, 768, 1024, 1440, 1920 and 3840px and 844x390
- [x] T-22 (AC-2): e2e on the running build: edit a service, project slug, office, hero and team member through the API; the next load shows each, and the old slug gives 404
- [x] T-23 (AC-20): Remove the `web` service from `docker-compose.yml`, `web/Dockerfile` and `web/.dockerignore`; fix the compose header and Makefile comments; `docker compose config` passes and the other services are unchanged
- [x] T-24 (AC-13, AC-14): `test:budgets` script: Lighthouse, and axe at 375, 768 and 1280px, on every route and an unknown URL, failing outside any budget in the plan
- [x] T-25 (AC-19, AC-20): Docs. `web/README.md`: build order, `media:refresh`, new scripts, starting `db redis api` for the form, `make up` lines. `README.md`: `make up` step and ports table. `docs/TODO.md`: build gate line, and the `force-dynamic` and 60-second lines this spec settles. `docs/roadmap.md`: 016 status; in ALEF-017 drop the Tailwind/shadcn and S-5 clean-up as done here
- [x] T-26 (AC-3, AC-14, AC-19, AC-20): Run on the real database: migrate, `media:refresh`, tests, types, build and budgets; submit the form once in a browser with `db redis api` up and check the saved lead; record results without real names
- [x] T-27 (AC-21): On the real database, run the AC-21 helper, then screenshot every route and the 404 page at 375, 768, 1440 and 1920px and 844x390, the projects page and one project detail also at 3840px, plus the open menu, into the system temp folder; look at each, fix what breaks, and give the folder path to the human for g3
