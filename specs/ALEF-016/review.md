---
status: final
---
# Review: ALEF-016

## QA
Ran by rx:qa: `npm test` 106/106, `tsc --noEmit` clean, e2e 141/141, and `test:budgets` with BUDGETS_ALL_PROJECTS=1 on the real local database (29 pages: 8 routes, 20 project pages, the 404).
- AC-1, AC-3 to AC-5, AC-7 to AC-13, AC-15 to AC-18, AC-20 pass: covered by e2e, vitest and the source scan, which were read as well as run. The Tab sweep for AC-13 runs at 1440px only; the phone menu has its own test.
- AC-2 pass: service, project slug, office, hero and team edits through the API show on the next load. Not driven through the /admin screens.
- AC-6 pass: the test taps, tabs, presses Esc and checks where focus goes, so it fails if the claim is false.
- AC-14 pass, no misses. Worst of all 29 pages: LCP 1.89 s (budget 2.5), JS 145 KB (200), total 757 KB (1 MB), accessibility 98 (95), SEO 100, axe 0 violations. The developer's earlier run had one LCP of 2.04 s, also within budget. Lighthouse is simulated, not a real phone.
- AC-19 pass with a limit: e2e intercepts the request. The one real submission was the developer's and was not repeated.
- AC-21 pass: the helper is green at all eight sizes on test data, and was on the real data in T-27. rx:qa viewed 22 screenshots, the orchestrator 7 more (team, offices, about, services, home, projects). No clipping, overlap or sideways scroll.
- One photo is blank in the T-27 projects screenshot at 1920px. Screenshot timing, not a fault: in six live loads at four widths every photo loaded.
- `/admin` with `inlineCss`: the login page is 700 KB (106 KB compressed), styled and free of console errors. Accepted for staff-only pages. The screens behind the login were not opened.

Minor, not blocking:
- Q-1: AVIF uploads are refused although `media.ts` allows them, because sharp reports the format as `heif`.
- Q-2: on /about, each history section's title line runs into its paragraph, because single line breaks are not kept.
- Q-3: the footer divider and copyright line span only about half of the content width on wide screens.
- Q-4: a card with a credit or rendering line has its title lower than a neighbour without one.
- Q-5: the footer shows both company names twice: once from the code, once from the staff-edited footer text.
- Q-6: four featured projects leave one alone in the second row on desktop. Content choice: staff can feature three or six.

Not verified: register at 3840px, and 320 and 1024px by eye; a real phone or TV.

## Security
No blocker or major findings. `npm audit`: 13 advisories, 14 on main, nothing new.
- S-1 minor `web/next.config.ts:30`: the `/legacy-api/leads` rewrite passes on a visitor's own `X-Forwarded-For`, so the old rate limit can be avoided (invariant 6), and forwards staff CMS cookies to Spring. Fine locally; never deploy it. ALEF-017 removes it and must take the address from a trusted hop.
- S-2 minor `web/src/seed/media-refresh.ts:33`: an old photo edited or duplicated before `media:refresh` gets sizes but keeps its original bytes, GPS included, and is then skipped.
- S-3 minor `web/src/seed/media-refresh.ts:60-65`: if restoring the backup fails, the backup is still deleted and the original is lost.
- S-4 minor `web/src/seed/media-refresh.ts:43`: the backup sits in the public media folder, so a killed run leaves an uncleaned copy there. None is there now.
- S-5 minor `web/src/app/(site)/projects/[slug]/page.tsx:18`: by Next's code each unknown slug's 404 is saved to disk without a limit. Not reproduced. Decide in ALEF-018.
- S-6 minor `web/src/app/(site)/offices/page.tsx:44`: `mapUrl` has no http(s) check. React blocks `javascript:` links.
- S-7 minor `web/src/app/(site)/services/page.tsx:9`: repeats a generic 63-character phrase from the private seed content (invariant 8). No names.

Checked, no finding: field limits on public reads, `enquiries` and `users` never read, anonymous and URL uploads, noindex header on every path, secrets and private names in files to be committed, logo metadata.
Not verified: image bombs and very large images, git history, text inside the book PDF.

## Fixed after the review
The human asked for these before g3: S-2, S-3, S-4, S-7, Q-1, Q-2, Q-3, Q-4. S-7 is a rewording; the rest have a test.
- Re-run by the orchestrator: `npm test` 112/112, `tsc --noEmit` clean, e2e 145/145. Screenshots of /about and /projects viewed at 1920px, and /projects at 375px.
- Re-run by rx:dev: budgets on 12 sampled pages, no misses (worst LCP 1.96 s); `media:refresh` on the real data found 32 clean photos and changed none.
- HEIC refusal (Q-1) was tested with a changed codec tag only, because no real HEIC file could be made.
- The fixes themselves were not sent back to rx:qa or rx:security.

Open: S-1 (ALEF-017), S-5 (ALEF-018), S-6 (hardening), Q-5 and Q-6 (content, staff can change both in /admin).

## Verdict
pass. Blocking items: none.
