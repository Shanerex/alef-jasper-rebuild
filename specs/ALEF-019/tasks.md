---
status: final
---
# Tasks: ALEF-019

Each task updates the specs it breaks on purpose (plan, Tests) and ends with `npm test`, `npx tsc --noEmit` and its own e2e specs passing.
Never run `test:e2e` and `test:budgets` at the same time.

## Tasks
- [x] T-1 (AC-20): Before any change, take "before" screenshots of every page at 390, 768, 1440 and 1920px and run `test:budgets` for a baseline. Keep the images in the ignored `docs/content/`.
- [x] T-2 (AC-17, AC-21): Token layer and shared classes in `site.css`; `tests/css-scale.ts` scan with its `NOT_YET` list. The zoom check in `chrome.spec.ts` passes unchanged.
- [x] T-3 (AC-15, AC-16): `checkLayout` on-photo and row-pattern rules, reduced motion in `problemsAtAllSizes`, good and bad cases in `layout-helper.spec.ts`.
- [x] T-4 (AC-16): `e2e/helpers/contrast.ts` with a self-test that passes a shaded sample and fails an unshaded one.
- [x] T-5 (AC-16, AC-18): Shared parts: sticky header with outlined button, page heading, quote band, footer, menu. Tab and Shift+Tab never leave focus under the header.
- [x] T-6 (AC-1, AC-2, AC-10, AC-16): Credit placements in `photo.tsx`, `light.tsx`, `hero.tsx` and the home hero. Tests: buttons, first screen at 1440x900 and 390x844, no photo, contrast, LCP element.
- [x] T-7 (AC-5, AC-8, AC-9, AC-12): `getCounts`, `getNextProject`, `parseHistory`, statement text and `showsRegisterList`, with unit tests including empty, zero, one and wrap cases.
- [x] T-8 (AC-3, AC-4, AC-10, AC-16): `project-index.tsx` on the home page with `project-index.spec.ts` and contrast in every state.
- [x] T-9 (AC-7, AC-8, AC-9, AC-10, AC-16): Project page: hero, lit facts band, summary, register list, next project; dataset additions; contrast; an early budget run.
- [x] T-10 (AC-5, AC-11): Home statement and services list; /services as ruled rows, including a service added through the staff API.
- [x] T-11 (AC-6, AC-10): /projects rows of 2 then 3, names aligned in each row, credits below names.
- [x] T-12 (AC-12): /about timeline beside the facts, clients below; dated paragraphs in the dataset.
- [x] T-13 (AC-13, AC-18): /team, /offices, /contact, /register and the 404 on the new heading, spacing and grid; behaviour unchanged.
- [x] T-14 (AC-21): Empty the `NOT_YET` list; add `e2e/type-scale.spec.ts` for every route at 390, 768 and 1440px.
- [x] T-15 (AC-14): Opening sequence, scroll reveals and index transitions; reduced-motion tests (nothing animates, no text below full opacity, index still switches).
- [x] T-16 (AC-15, AC-16, AC-17, AC-19): Full run of all five gates; record budget figures per page; if a budget is missed, cut in the R-16 order.
- [x] T-17 (AC-20): "After" screenshots at the four widths beside the "before" set, and a keyboard-only pass, recorded in review.md (images stay in `docs/content/`).
