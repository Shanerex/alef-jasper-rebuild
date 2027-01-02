tags: [design, css, testing]
Spacing uses only 8, 16, 24, 32, 48, 64 and 96px, and type uses eight roles whose sizes step at 48rem and 64rem. The tokens live in `web/src/styles/site.css` (ALEF-019).
`web/tests/css-scale.test.ts` rejects any other value in site CSS, so the scale cannot drift one file at a time. Real exceptions are listed in `web/tests/css-scale.ts`.
Body text is 18px from 48rem, not 64rem: pages zoomed in on a large screen use the tablet sizes, and 16px failed the ALEF-016 check that text doubles in size.
