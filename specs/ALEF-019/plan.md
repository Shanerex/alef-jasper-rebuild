---
status: final
---
# Plan: ALEF-019

## Approach
- A token layer in `site.css` carries the R-2 grid and type scale. Every page's CSS moves onto it, and a source scan keeps it there.
- Four new server components build the landmark look: hero, light, project index, next project. CSS only; no client code, schema, package or image size changes (R-1, R-16).
- Text logic (history, counts sentence, register-list rule) lives in small pure functions with unit tests. Two new reads go in `cms.ts` (R-18).
- Test helpers come before the pages that need them, so every task ends with a working site and passing tests.
- Visual reference: `docs/content/mockups/ALEF-019/` (git-ignored; cite by path, never copy its content).

## Options considered
- A (chosen): each index list item holds its own photo and light, and CSS `:has()` picks the active one. Works for any number of projects with no script.
- B: one shared photo frame driven by `nth-child` rules. Less markup, but it needs one rule per project, so it breaks at some count (R-5).
- C: a small client component for the index. Easiest to test, but breaks invariant 11 and R-5.

## Design

### Tokens (`web/src/styles/site.css`; AC-21)
- On `html`: `--bar` (5rem, the full header height including its 1px rule), `scroll-padding-top`, and the existing root growth.
- On `body.aj`: `--s-8` to `--s-96` (rem); `--aj-gutter`, `--aj-gap` and `--aj-section` redefined in steps at 48rem and 64rem; `--pad` (edge to content).
- Type tokens are size/line-height pairs used as `font: 400 var(--t-page) var(--aj-display)`: `--t-hero`, `--t-page`, `--t-section`, `--t-sub`, `--t-lead`, `--t-body`, `--t-ui`, `--t-small`, `--t-quote` (section size, held at 40/48 from 64rem), `--t-company`, `--t-phone`.
- `--t-body` and `--t-lead` take their only step at 48rem (R-2), which keeps the ALEF-016 zoom check in `chrome.spec.ts` valid without changing it.
- `body.aj ...` rules outrank `alef-jasper.css` for h1 to h3, buttons, nav, labels, inputs, captions and table cells.
- Shared classes, because several pages use them: `.aj-lead`, `.aj-split` (5 and 6 of 12 columns), `.aj-rows` (ruled rows), `.aj-reveal`.
- CSS modules keep `:global(.aj) .x` and use tokens only. Inline `style` attributes and every `aj-label` go, including those in `mobile-menu.tsx` and `quote-form.tsx` (class change only, same text and behaviour).

### Components (`web/src/components/site/`)
- `light.tsx` (new): `aria-hidden` box with the photo again, `alt=""`, lazy. It uses the same `sizes` as the photo beside it, so the browser reuses one file.
  The box itself clips the blur, and it is drawn only inside `@supports (mask-image: ...)`, because without the mask the light would be too bright behind text.
- `hero.tsx` (new, home and project): section > figure + text block. Shade and light values follow the mockup's contrast rule (navy 82% under text; light at most 20% behind text).
  Home on a phone: the light fades to plain navy partway down the text, so its box stays smaller than the photo's. Project variant: 10rem shorter than the screen, no buttons, no light in the hero.
  No photo: plain navy, no light. `svh` has a `vh` fallback. No fixed heights on text.
- `project-index.tsx` (new): `ol` of items, each with light, name row, photo. The interactive layout applies only under `(hover: hover) and (min-width: 64rem)` and `@supports selector(:has(a))`; everything else gets the stack (R-5).
  Order of rules: item hovered; else item with `:focus-visible`; else the first. The photo is sticky beside the list, so it stays in view when there are many projects.
- `next-project.tsx` (new): text and photo, the name link covers the block.
- `photo.tsx`: `credit="tab" | "below" | "none"`, plus an exported `PhotoCredit` for the line under the name on cards. All carry `data-credit`. "Rendering" loses its uppercase style.
- `project-card.tsx`: photo, name, sector and place, credit, on a 4-row subgrid. `/projects` spans: children 5n+1 and 5n+2 take 6 columns, the rest 4; two per row on tablet, one on a phone.
- `page-intro.tsx`: drops `label`; title left, lead right. `header`: sticky from 30rem screen height, outlined quote button on every page. `quote-band` and `footer`: as in R-2; the copyright line stays the last child of the container.

### Pages (`web/src/app/(site)/`)
- `page.tsx`: hero, index, statement, services list, quote band.
- `projects/[slug]`: hero, facts band with light, summary, "On our register", next project, quote band.
- `services` and home services: `.aj-rows`. `about`: timeline beside facts, clients below. `team`: 4, 3 and 2 per row, names at lead size (larger than body text at every width). `offices`: stays 3 per row.
- `contact`, `register`, `[...missing]` and the 404: new heading and spacing only.

### Data and pure functions
- `cms.ts` `getCounts()`: `payload.count` on `register-entries`, `offices` and `projects`; length of `names` from the `clients` global.
- `cms.ts` `getNextProject(slug)`: picks from `getProjects()`, so its order can never differ from /projects; wraps; null with fewer than two projects.
- `lib/history.ts` `parseHistory(text)`: returns runs of `{ timeline entries }` or `{ text }` in the original order. An entry needs at least two lines and a final parenthesis that contains a digit; anything else stays plain text. Handles `\r\n`.
- `lib/statement.ts`: the sentence parts (link text, rest, href) for each non-zero count, and the "all projects" link label. Words for one to nine. With one office the place names are left out.
- `lib/register.ts` `showsRegisterList(project)`: the R-10 rule; names compared without case or extra spaces.
- `lib/photo.ts` `sizes`: home hero `100vw`; project hero `(min-width: 48rem) 100vw, 150vw`; also index, large card, small card, half screen, portrait.

### Motion (AC-14)
- Inside `prefers-reduced-motion: no-preference`: hero photo scale settle and text rise (transform only), plus scroll reveals inside `@supports (animation-timeline: view())`. Index transitions are off under reduced motion.

### Tests
- White-photo contrast (AC-16): `e2e/helpers/contrast.ts` answers every `/api/media/file/**` request with a generated pure white image (`page.route`, so no CMS change), makes text transparent, takes a screenshot, and compares each text line's computed colour with every pixel behind it, using `sharp`. Minimum 4.5:1.
  Runs on home (each index item hovered and focused) and project pages at 390, 768, 1024, 1440, 1920 and 844x390. A self-test proves it fails white text with no shade.
- Scale scan (AC-21): `tests/css-scale.ts` and its test check every margin, padding, gap, font, font-size and line-height in our CSS. It allows only tokens, `0`, `auto`, and two named exemptions: the visually hidden `-1px` and the hero shade's `--fade`. Files not moved yet sit in a `NOT_YET` list that must end empty.
  `e2e/type-scale.spec.ts` checks rendered size and line-height pairs on every route at 390, 768 and 1440.
- One photo active (AC-3, AC-4): `e2e/project-index.spec.ts` counts photos and lights that are really visible for hover, focus, hover plus focus, and neither; a touch context at 1440; and 0, 1, 4 and 9 featured projects set through the staff API and put back (the ninth is created and deleted by the test).
- `checkLayout` changes: (1) text or a control may overlap an image only when it sits in `[data-on-photo]` and the image is inside that element's own parent; text over text or controls is still reported. (2) `data-cards="2 3"` or `"4"` gives the expected rows (default 3), and every row is checked, not just the first. (3) `problemsAtAllSizes` uses reduced motion, so it measures the finished page. The cut-off rule does not change. `layout-helper.spec.ts` gains good and bad cases for (1) and (2).
- `routes.spec.ts`: empty alt only inside `aria-hidden`; Tab and Shift+Tab never leave focus under the header. A phone test (412x823, 1.75x) asserts the LCP element is not the light.
- Tests that change on purpose (A-1): `home.spec` (hero, cards), `project-detail.spec` (two-thirds photo, single figure), `projects.spec` (captions, rows), `services.spec` (cards per row), `edit-refresh.spec` (selectors), `photo.test` (sizes strings), `source-scan.test` (+4 component files; client list unchanged). `chrome.spec` keeps its zoom check as it is.
- `e2e/dataset.ts`: adds three dated history paragraphs, one project whose single entry has its own name, and one whose single entry is named differently. All invented.

## Architecture changes
none

## Risks
- The light becomes the LCP element on a phone: its box is kept smaller than the photo's box, and the LCP test guards it.
- LCP on project pages (a sharper phone photo): measured early in T-9; if missed, cut in the R-16 order.
- Real hero text is longer than the test text and may push the phone button below 844px: check with the local database in T-6.
- A very long photo credit could reach the hero text: the overlap check still reports text over text; the dataset has such a credit.
- Blur cost on weak devices: static layers only, and none on a phone except the hero and the facts band.
- DESIGN_SYSTEM.md will disagree with the site until the human's PR (out of scope here).
