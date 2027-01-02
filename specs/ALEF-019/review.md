---
status: final
---
# Review: ALEF-019

## Build evidence (dev, T-16 and T-17)
- Gates, run one after another on the final tree (after fix loop 1): `npm test` 39 files, 314 tests passed; `npx tsc --noEmit` clean; `npm run build` (real DB, own dist folder `.next-e2e`) completed (exit code not captured; QA's build on the test database exited 0); `npm run test:e2e` 277 passed, 0 failed (2.2m); `npm run test:budgets` 12 of 12 pages pass (`/` 100 / 1.74s / 555.9KB, `/projects` 99 / 1.97s, project pages 2.11s, 1.73s, 1.73s; a11y 98-100, axe 0). Before the fix loop: 297 tests, 275 e2e.
- Budgets (real local DB, mobile Lighthouse, median of 3; perf / LCP / CLS / TBT / JS / total; a11y 98-100, SEO 100, axe 0 at 375, 768, 1280):
  `/` 100 / 1.73s / 0 / 0ms / 145.0KB / 555.9KB; `/about` 100 / 0.81s / 327.7KB; `/contact` 100 / 0.65s / 319.2KB; `/offices` 100 / 0.80s / 326.2KB;
  `/projects` 99 / 2.03s / 711.8KB; `/register` 100 / 0.81s / 331.2KB; `/services` 100 / 0.79s / 325.8KB; `/team` 100 / 1.13s / 656.1KB;
  project pages (3 of 20) 99 / 2.19s / 447.3KB, 100 / 1.73s / 390.5KB, 100 / 1.73s / 422.5KB; 404 100 / 0.60s / 440.7KB. Every CLS is 0.000, every TBT 12ms or less, JS 142.5-146.6KB.
- Baseline before the work (T-1): `/` LCP 0.65s / 540.7KB; `/projects` 2.03s / 757.0KB; project pages LCP 1.52-1.82s / 424-456KB; `/team` 539.5KB.
- Budget cut (R-16 order): the first T-9 run missed LCP on the first project page (2.56s; 2.4-3.0s over 5 runs). Removing the project facts light changed nothing (2.56s), so it stays. The third cut was taken: `SIZES_PROJECT_HERO` phone size 150vw to 100vw (file 151KB to 71KB). Result 2.19s, 1.73s, 1.73s. Index light and phone hero light kept: home LCP 1.73s.
- Screenshots (ignored folder): before `docs/content/screenshots/ALEF-019/before/`, after `docs/content/screenshots/ALEF-019/after/`. 12 pages (home, services, projects, 3 project pages, register, team, offices, about, contact, 404) at 390, 768, 1440, 1920px, each as `<page>-<width>.png` (full page) and `-first.png` (first screen). Mockups for comparison: `docs/content/mockups/ALEF-019/screenshots/`.
- Keyboard-only pass (real Tab presses, real DB, 1440x900 and 390x844 on /, /projects, /about, /contact, /register, /team): every focusable element reached, every one has a 3px outline, none ends under the sticky header. The one extra stop that lacks a ring is the Next.js dev-tools button, which exists only in `next dev`. Mobile menu: opens with Enter, Tab stays inside through 8 presses, Esc closes and returns focus to the button. Home index: focusing item 0 to 3 shows photos 0 to 3. Contact form order: name, email, phone, company, project type, message, send.
- Checked that the contrast test can fail: with the hero shade at 30% it reports the h1 at 1.94:1 and the lead at 1.46:1; restored to 82%.

## Fix loop 1 (QA AC-4 / AC-19, Security SEC-1 and SEC-2)
- Stale home page (AC-4): reproduced before fixing, with `e2e/refresh-race.spec.ts` (save, visit, second save 0-130 ms later, poll 8s): 4 of 48 rounds stayed old, stored value right; 3 of 4 runs failed. Cause as QA found: Next stamps a rebuilt page with the time its build ended. Fix in `src/cms/refresh.ts`: a second `revalidatePath` 3s later through `after()` (route handler and server action; Vercel keeps it alive; save response not delayed; failure logged; outside Next no timer). Delay: QA's 3s pause, about 20x the slowest `/` rebuild measured (23-161 ms, 12 runs). Not covered: a build longer than 3s, or a function stopped first. After: 0 of 84 rounds stale. `project-index` 600 ms waits removed (poll up to 8s kept); "0, 1, 4 and 9 featured" repeated 20 times: 20 passed. Tests: `tests/refresh-second.test.ts` (9), `refresh-outside-next.test.ts`.
- SEC-1: the team page shows `PhotoCredit` under the member details; `tests/team-page.test.ts` (5) and an e2e test with a credited rendering portrait (invented data) that also checks the names stay level.
- SEC-2: `history.ts` matches `\(([^()]*)\)\s*$` and tests for a digit apart; `history.test.ts` has 200k-character inputs of 8 shapes (old pattern: 116 s on the first; now under 500 ms) and unchanged results for all earlier cases.

## Differences from the plan (for reviewers)
- `SIZES_PROJECT_HERO` is `100vw`, not `(min-width: 48rem) 100vw, 150vw` (budget cut above).
- `parseHistory` also accepts the date at the end of the heading line ("Heading (2012)" then text), because the company's own text is written that way; "Heading, text (1999)" (AC-12) still works. Without it the real About page would show no timeline.
- `showsRegisterList` is false for a project with no register entries, even with a summary (nothing to list).
- The index keeps hidden photos clipped to a 1px sliver, not to nothing, so the browser still lazy-loads them; fully clipped photos never loaded and the first hover showed an empty box.
- `tests/css-scale.ts` has a third exemption, the root size growth from 1600px, and the register table's visually hidden `-1px` margin; `NOT_YET` reached empty as each file moved, not only at T-14. A `--pad-vw` token was added for the next-project text.
- `checkLayout` also ignores content scrolled under a sticky header and compares wrapped inline links line by line; both have good and bad cases in `layout-helper.spec.ts`.
- `e2e/project-detail.spec.ts` cannot test "no photo" end to end (a project's photo is required and the column is NOT NULL), so `tests/project-page.test.ts` renders the page with a photo-less project.
- Not done by dev: DESIGN_SYSTEM.md (human PR), `.rx/`, schema or packages.

## QA
Round 2. Round 1 failed on AC-4/AC-19.
- Gates on the final tree, one after another: `npm test` 39 files, 314 passed; `npx tsc --noEmit` clean; production build into `.next-e2e` (test database) exit 0; `npm run test:e2e` 277 passed, 0 failed (exit 0). Budgets not rerun (no reason found).
- AC-4, AC-19, T-8, T-16 (pass): stale-home race is mitigated. Read `src/cms/refresh.ts`: the second `revalidatePath` runs in `after()` after the response, so the save is not delayed; every failure is caught and logged, never thrown; outside Next both errors are swallowed with no timer; the doc comment matches (it names the uncovered cases). Nine unit tests in `refresh-second.test.ts` cover these.
- Repeats on the fixed tree: "0, 1, 4 and 9 featured" 12/12 (plus 1 in the full run); `refresh-race.spec.ts` 12/12 (12 saves each). Builder's "20 of 20" not repeated.
- Honesty of the checks (non-blocking): in a scratch copy with only the `after()` call removed (copy deleted), the index test failed 1 of 20 ("1 featured", got 0, 8s poll), so it is a real guard. The race spec passed 24 of 24 there (288 rounds), so it did not reproduce the old bug here (builder: 3 of 4 failed); it is timing luck, not a reliable regression test. The 8s poll (3s delay plus rebuild) accepts a page that is old for up to 8s by design, and fails if it stays old.
- Residual risk, AC-4: the fix is a 3s delay, so a build longer than 3s (cold start, remote Neon) or a function stopped first still leaves an old page until the next save; visitors may see the old page for a few seconds after any save (the user chose this approach; the two uncovered cases were reported to them afterwards). No `maxDuration` or `vercel.json` is set, so the 3s relies on the plan default, which is far above 3s; not verified on a deployment.
- AC-10, AC-13, T-13 (pass): `team/page.tsx` shows `PhotoCredit` under the details with `credit="none"` on the photo; `team-page.test.ts` (5) and the e2e test check credit, "Rendering" and level names. AC-12, T-12 (pass): `history.ts` pattern and `trailingDate` give the same results; `history.test.ts` keeps all earlier cases and adds 200k-character inputs.
- AC-1, AC-2, AC-3, AC-5 to AC-9, AC-11, AC-14 to AC-18, AC-20, AC-21 (pass, unchanged from round one): each still has a named passing test in the 277 e2e and 314 unit tests; AC-20 screenshots and keyboard pass remain read-only or builder claims.
- Nothing else changed by accident: package.json, migrations, collections, payload config, `alef-jasper.css` and `(payload)` routes have no diff against main; the other changed files are ALEF-019 scope (only `tsconfig.tsbuildinfo` is a tracked build artefact that tsc rewrites).

## Security
Round 2. Round 1 failed on SEC-1.
- SEC-1 (was major, blocking): fixed. `web/src/app/(site)/team/page.tsx:36` renders `PhotoCredit` under the member details; `web/tests/team-page.test.ts` covers credit, rendering mark and neither (read, not run).
- SEC-2 (was minor): fixed. `web/src/lib/history.ts:13` and the split, replace and trim steps grow about linearly on 17 hostile shapes (all under 60 ms at 800k characters; own timing script).
- Second refresh, `web/src/cms/refresh.ts:60`: no findings. Hooks sit only on six content collections and four globals, whose writes need a staff login; the quote form and logins write `enquiries`/`users`, which have none, so visitors cannot trigger it or hold a function open. Saves in one request wait in parallel (about 3s in all), errors log only the error, and it runs after the response, so it cannot fail a save.
- Clean, rechecked: no `enquiries`/`users` in public reads, three client files, no package, schema or noindex change; added lines hold only invented data, with no secrets, emails or phones and no value new to the repo from `docs/content/*.json` (the PDF was not compared). First-round checks of escaping and the quote form still hold.

## Verdict
pass: QA and Security, after fix loop 1. No blocking items.
