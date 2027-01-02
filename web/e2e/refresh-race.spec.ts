import { expect, test } from "@playwright/test";
import { staffApi } from "./helpers/staff";

/** Waits `ms` milliseconds. */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * How long a visitor may be served the old page after a save: the second refresh runs 3 seconds
 * after the save (`SECOND_REFRESH_DELAY_MS` in src/cms/refresh.ts), plus a margin for the rebuild.
 */
const SETTLE_MS = 8000;

/**
 * Regression check for the stale-page race (ALEF-019 QA, AC-4; the mechanism is from ALEF-016).
 *
 * A page that was rebuilt after a save is stored with the time its build ENDED. A visit whose
 * build started before the next save but ended after it was therefore stored as newer than that
 * save, and the old page stayed until the next save. Each round here saves, visits at once (the
 * visit rebuilds the page from the saved content), then saves again a few milliseconds later
 * (the save lands while that build runs), and finally looks at the page for up to SETTLE_MS.
 * Without the second refresh a share of the rounds never shows the last save (about 1 in 3 in
 * the run that found the bug); with it every round must.
 */
test("a save that lands while a visitor's page is being built still shows on the page (AC-4)", async ({ request }) => {
  test.setTimeout(240_000);
  const before = await staffApi(request, "GET", "/api/globals/homepage?depth=0");
  const offsets = [0, 5, 10, 15, 20, 30, 40, 50, 60, 80, 100, 130];
  const stale: string[] = [];
  try {
    for (const [round, offset] of offsets.entries()) {
      await staffApi(request, "POST", "/api/globals/homepage", { heroHeading: `Invented race heading ${round} a` });
      // Not awaited: this visit rebuilds the page from the first save while the second save runs.
      const visit = request.get("/").then((res) => res.text());
      await sleep(offset);
      const wanted = `Invented race heading ${round} b`;
      await staffApi(request, "POST", "/api/globals/homepage", { heroHeading: wanted });
      await visit;
      const deadline = Date.now() + SETTLE_MS;
      let shown = false;
      while (!shown && Date.now() < deadline) {
        shown = (await (await request.get("/")).text()).includes(wanted);
        if (!shown) await sleep(250);
      }
      if (!shown) {
        // The save itself is fine: the stored value is the new one, so it is the page that is old.
        const stored = (await staffApi(request, "GET", "/api/globals/homepage?depth=0")).heroHeading;
        stale.push(`round ${round} (save ${offset}ms after the visit began; stored heading is ${stored === wanted ? "the new one" : "WRONG: " + stored})`);
      }
    }
    expect(stale, "rounds where the page still showed the old heading after the settle time").toEqual([]);
  } finally {
    await staffApi(request, "POST", "/api/globals/homepage", { heroHeading: before.heroHeading });
  }
});
