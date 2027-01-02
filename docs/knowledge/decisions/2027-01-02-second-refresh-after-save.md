tags: [payload, nextjs, caching, rendering]
Each content save refreshes the public pages at once and again 3 seconds later through `after()` in `web/src/cms/refresh.ts` (ALEF-019). Adds to `2027-01-01-refresh-every-page-on-save`.
Why: a page that was already being built during the save could stay old until the next save (see the learning `2027-01-02-page-built-during-save-stays-old`).
Limit: a build longer than 3 seconds, or a function stopped first, is not covered; saving again fixes it. Not yet tried on a deployment.
