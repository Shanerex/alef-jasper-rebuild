---
status: final
---
# Plan: ALEF-016

## Approach
- One static page tree under `web/src/app/(site)/`, read through one module (`src/lib/cms.ts`) that calls Payload's Local API. Any content save marks every public page out of date; each page rebuilds on its next visit (R-2).
- Every page is built for phone, tablet, desktop and TV-size screens from the start (R-18).
- The old pages, their components, Tailwind and the `web` container are deleted. The enquiry form keeps its fields and behaviour and takes the new styles (R-15).
- Photos are cleaned and resized on upload; pages use plain `<img srcset>` with Payload's sizes, not Next's image optimizer (R-12).

## For the gate
Decided by the human: logos supplied, form restyled now, Docker only for Postgres, responsive design, wider content with bigger cards on large screens. Still to approve at g2:
1. Refresh every page on any save (option A below).
2. Three dev-only dependencies: Playwright, axe, Lighthouse (Tests).
3. The numeric budgets, which have no baseline yet (Budgets).
4. `npm run media:refresh` rewrites the photo files already in `web/media/` (Photos).
5. The edits under "Architecture changes", which a human applies, including the 1200px rule in `DESIGN_SYSTEM.md` line 45.
6. The form posts through a Next rewrite, because by its code Spring refuses it from the browser today (Enquiry form).
7. Two limits of scaling on 4K screens: soft full-width photos, and weaker browser zoom (Responsive layout, large screens).

## Options considered
- **A (chosen): refresh every page on any save, and restyle the old form now.** About 30 pages may rebuild after an edit, each on its next visit. No page can be missed, and Tailwind cannot leak because it is gone.
- B: a map from each collection to its pages, and the form kept on scoped Tailwind. Fewer rebuilds, but a gap in the map shows staff a stale page, and the old gold labels and hidden focus fail AC-13 and AC-14.
- C: move projects and the register to their own spec. Not needed: the plan and tasks fit the caps.

## Design

### Rendering and refresh (checked in installed Next 16.5.3 and Payload 3.97.0)
- Pages use no request-time API, so `next build` prerenders them. `/projects/[slug]` uses `generateStaticParams`; `dynamicParams` stays on, so a new project works without a rebuild.
- `src/cms/refresh.ts`: `afterChange` and `afterDelete` on register-entries, projects, team, offices, services and media, and `afterChange` on all four globals, call `revalidatePath("/", "layout")`. `users` has no hook.
- That one call covers slug changes (old address becomes 404, new one renders), deletes, shared photos and offices, header and footer globals, and a new project whose address was cached as a 404.
- Next applies the refresh after the request handler finishes, so after Payload's commit. The next visit waits for the fresh page; it is not served the old one.
- Outside a Next request (seed, vitest, `payload` CLI) `revalidatePath` throws "static generation store missing". The hook ignores exactly that error; any other is logged and never fails the save. So after a seed or script, rebuild or save anything in `/admin` (documented in `web/README.md`). Import `next/cache.js` with the extension, because these tools load the config outside Next's bundler.

### Reads (`src/lib/cms.ts`)
- One function per page need. Each names its collection, sets `overrideAccess: true` explicitly, and uses `select`/`populate` for only the fields shown (R-16): never `recipients`, and never owner or contractor on project detail. Team filters `active`. `pagination: false`; sort by `order`, then name (register by number).
- Links that no longer resolve are dropped. An unsaved global gives a fallback h1, so an empty CMS still builds.

### Routes and components
- The `(marketing)` group goes; pages sit directly in `(site)/`: home, services, projects, projects/[slug], register, team, offices, about, contact. `/contact` shows the form, the phone and a link to `/offices`, which replaces the old map and cards.
- `(site)/[...missing]/page.tsx` calls `notFound()` and `(site)/not-found.tsx` renders it with header and footer. Two root layouts rule out a plain root `not-found`, and `global-not-found` is experimental. This route renders per request.
- `components/site/`: `header`, `footer`, `mobile-menu` (client; native `<dialog>` with `showModal`, which gives Esc, focus containment and focus return), `photo` ("Rendering" and the credit in a `figcaption`, nothing for a missing credit), `register-search` (client; gets all rows as props and renders the table, so they are in the server HTML, AC-5; its input is `type="text"`, because the stylesheet does not style `search`).
- Noindex: `robots` in the `(site)` layout metadata, plus an `X-Robots-Tag: noindex` header on every path in `next.config.ts`, which also covers photo files.

### Responsive layout (R-18, AC-21)
- The stylesheet's two breakpoints are reused: phone below 48rem, tablet 48 to 64rem (also a phone in landscape), desktop from 64rem. CSS modules prefix selectors with `:global(.aj)`, or the stylesheet's rules outrank them. No `overflow-x: hidden` on the page: it would hide faults.
- Desktop: cards three per row (services, projects, featured, team, offices); hero copy and photo side by side; project detail has the photo on 8 columns and facts on 4; about has history beside facts, and contact has the form beside the phone. Tablet: cards two per row, everything else stacked. Phone: one column, full-width buttons. The footer follows the same 3, 2, 1 columns.
- Large screens, in `site.css`: `html { font-size: calc(100% + max(0px, 0.625vw - 10px, 0.9375vw - 16px)) }` and `body.aj { --aj-max: max(75rem, min(125vw - 800px, 83.3333vw)) }`. Both start at exactly 1600px with no jump, and nothing changes below it. At 1920px the root is 18px and content 1600px; above that both are proportional (3840px: 36px and 3200px), so content fills 83%. Body text goes from 18px at 1440 to 20px at 1920. The hero's start padding is computed from `--aj-max`, so it stays aligned; the 65ch paragraph limit stays. Breakpoints do not move, as media queries ignore the root size.
- Zoom (WCAG 1.4.4): the formula adds to `100%`, so a larger browser default text size always makes text larger, and zooming in narrows the viewport until scaling switches off. By calculation, body text doubles by 250% zoom at 1920px, but at 3840px only by 500%, and the largest headings reach about 1.6 times there. That is the price of proportional scaling; a 4K TV set to 200% display scaling reports 1920px and avoids it. T-8 tests both with narrower viewports and a 24px default.
- Header: the inline nav starts at 64rem. By estimate it needs about 650px; 1024 leaves 942px, but 768 leaves only 706px, too tight for larger text or a fallback font. Below 64rem a 48px menu button opens the four links and the quote button. The nav sits in a wrapper that hides it, and the dialog does not use `.aj-nav`, so the stylesheet's phone rule for `.aj-nav` never applies. The menu scrolls inside itself (landscape is 390px tall) and closes when the width reaches 64rem, or the page would stay blocked after a rotation. The header is not sticky.
- Register: a normal four-column table from 48rem. Below it, CSS stacks each row and shows the field name from `data-label` before each value. Changing `display` can remove table semantics in some browsers, so the table carries explicit roles (`table`, `rowgroup`, `row`, `columnheader`, `cell`), and the heading row is visually hidden, not removed.
- Image `sizes`: cards `(min-width: 100rem) 26.5vw, (min-width: 82rem) 379px, (min-width: 64rem) 30vw, (min-width: 48rem) 45vw, calc(100vw - 2.5rem)`; hero `(min-width: 64rem) 54vw, 100vw`; project detail `(min-width: 100rem) 55vw, (min-width: 82rem) 790px, (min-width: 64rem) 61vw, 92vw`. A card is 509px wide at 1920 and 1018px at 3840, within the originals (1268 to 1600px wide). Accepted limit: the hero and project detail photos are about 2100px wide at 3840 and will look soft there, because files are never enlarged.
- Long text: `overflow-wrap: break-word` on the body, `min-width: 0` on flex and grid children, and `anywhere` in the stacked register. Names, emails and phone numbers wrap; nothing is cut with an ellipsis. Menu links, buttons and fields are at least 44px tall, and field text is 16px so iOS does not zoom.

### Logos and fonts
- The human supplied `~/Downloads/alef-logo.jpeg` (290x219) and `jasper-logo.jpeg` (339x350). They are committed unaltered to `web/public/brand/` and shown on white only, with width and height attributes and alt text: 48px high from 48rem (64x48 and 46x48), and 40px on phones, as the stylesheet sets. They are small rasters: never show them above half their pixel size. They scale with the root to 54px at 1920 and 108px at 3840, just inside ALEF's limit of 109px, so `max-height: 109px` caps both. Larger files can replace them later.
- `next/font/google` downloads fonts at build and serves them from our origin, so the Google `<link>` goes. Libre Baskerville 400 is preloaded; Inter is not, so Windows visitors with Segoe UI skip it. `body.aj` in `site.css` overrides `--aj-display` and `--aj-sans`, local fonts first; `alef-jasper.css` is not edited.

### Enquiry form
- Same fields, checks, honeypot and messages; only class names change. To use it locally: `docker compose up -d db redis api`. Compose makes `api` wait only for `db`, but its rate limit needs Redis.
- Spring allows cross-origin calls only on `/api/admin/**` (`AdminSecurityConfig`), and `WEB_ORIGIN` affects nothing else. So by the code the browser's JSON post from :3000 to :8080 `/api/leads` fails its preflight. `api/` is frozen, so `next.config.ts` rewrites `/legacy-api/leads` to `http://localhost:8080/api/leads` and `leads.ts` posts there. ALEF-017 deletes both. T-26 proves it with a real submission.

### Old code and Docker
- Deleted: every file in `src/components/` except `contact/contact-form.tsx`; `lib/api` and `lib/types` except the lead files; `lib/content`, `lib/utils.ts`, `globals.css`, the Tailwind and PostCSS configs, `public/img/projects/`, `tests/smoke.test.ts`; the `web` compose service, `web/Dockerfile` and `web/.dockerignore`. In `next.config.ts`: the `api` image pattern, and `output: "standalone"`, which only the container used and `next start` does not support.
- Dependencies removed: three `@radix-ui` packages, `class-variance-authority`, `clsx`, `lucide-react`, `tailwind-merge`, `tailwindcss`, `postcss`, `autoprefixer`.
- Waits for ALEF-017: the form, `leads.ts`, `types/lead.ts`, the rewrite, and the untouched `api`, `worker`, redis, qdrant and ollama services.

### Photos
- Sizes, all WebP quality 75, `fit: inside`, never enlarged: `card` 768 (covers a 2x phone and a 2x desktop card), `large` 1280, `hero` 1920 px wide. Small originals still get all three. Needs one migration, `media_sizes` (size columns on `media`), plus regenerated types; no other schema change.
- A `beforeOperation` hook re-encodes the upload with sharp (upright, at most 2400px wide, same format), which drops EXIF, GPS and colour profile before Payload stores anything. It runs only for staff or Local API calls, so an anonymous request cannot trigger image work. An unreadable image is refused with 400.
- Payload's `resizeOptions` is not enough: `/admin` sends crop data even for a focal-point edit, and Payload then stores an uncropped file unchanged, GPS included. `pasteURL: false` closes the server-side fetch path that skips the hook.
- Existing files: `npm run media:refresh` re-saves each photo that has no sizes. It changes files only, never alt, credit or the rendering mark. It keeps a copy of each original until the row is saved and restores it on error. Safe to run again. Until then a page falls back to the original file.
- `npm run build` now needs a reachable, migrated and seeded database. Order on an existing database: migrate, `media:refresh`, build. A fresh seed creates the sizes itself.

### Budgets and tests (R-17)
`npm run test:budgets` measures `next build` + `next start` with the real seeded database, on every route and one unknown URL. Lighthouse uses its default mobile throttling, median of 3 runs. Results go in `review.md` by route, with no project names.
| Area | Budget | Tool |
|---|---|---|
| Performance | score >= 90, LCP <= 2.5 s, CLS <= 0.1, TBT <= 200 ms; first load compressed: JS <= 200 KB, total <= 1 MB | Lighthouse |
| Accessibility | score >= 95; 0 axe WCAG 2.2 A/AA violations at 375, 768 and 1280px | Lighthouse, axe |
| SEO | score 100; 0 duplicate titles, 0 missing descriptions, exactly 1 h1; skips `is-crawlable`, which noindex fails by design (the unknown URL also skips `http-status-code`) | Lighthouse, Playwright |

- Vitest: GPS stripping, sizes, `media:refresh`, refresh hooks, reads and their field limits, register padding and filter, and one source scan for AC-1, AC-15 and AC-16.
- Playwright (`npm run test:e2e`) builds and starts on port 3100 with the test database and invented fixtures, plus invented very long names and emails. Spring is absent. It shares that database with vitest, so never run both at once. Not part of `test_cmd`.
- AC-21 check, one helper run at all eight sizes: no sideways page scroll, nothing outside the viewport or cut off inside its box, no overlapping controls, 44px targets below 64rem; at 1920 and 3840px also content at least 80% wide, three cards per row and body text larger than at 1440. It cannot judge looks, so a person also views screenshots of every route; they go to the system temp folder, never the repo.
- New dev dependencies: `@playwright/test` (touch, keyboard, no-JS, viewport and edit-refresh checks need a browser), `@axe-core/playwright` (WCAG checks), `lighthouse` (budgets). No new runtime dependency.

## Architecture changes
A human approves and applies these. The first four are for `docs/knowledge/architecture.md`. `CLAUDE.md` needs no edit: it already describes running the app on the host.
- Constraint 2: add "The web app runs on Node on the host; Docker runs only Postgres, plus the retired stack until ALEF-017."
- Constraint 3: "Any content save refreshes all public pages. A production build needs a migrated, seeded database."
- Data model: `media` gains generated sizes `card`, `large`, `hero`; metadata is stripped on upload.
- Transition: after ALEF-016 the old stack serves only the enquiry form.
- `docs/knowledge/DESIGN_SYSTEM.md` line 45: "Content is at most 1200px wide on a 12-column grid, on screens up to 1600px. It then grows to 1600px wide on a 1920px screen, with text one eighth larger; above that the whole page scales in proportion. 16–32px gaps, 48–96px between sections (both scale with the text)."

## Risks
- JS weight and LCP have no baseline: T-11 measures the first page. If a budget is missed, report it; do not loosen it silently.
- ALEF-018 must migrate and seed Neon before its first build.
