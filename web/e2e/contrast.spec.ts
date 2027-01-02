import { expect, test } from "@playwright/test";
import { CONTRAST_SIZES, contrastProblems, useWhitePhotos } from "./helpers/contrast";

/**
 * AC-16: every line of text on or beside a photo or its light keeps 4.5:1 over a pure white
 * photo. Each page is opened at six sizes with every photo answered by a white picture, and
 * the rendered pixels are measured (axe cannot judge text over images). Motion is reduced so the
 * page is measured finished.
 */
test.use({ reducedMotion: "reduce" });

/** The pages measured. Tasks add their own: the home index in every state, and project pages. */
const PAGES: { name: string; url: string }[] = [
  { name: "home", url: "/" },
  { name: "project with a summary", url: "/projects/invented-tower" },
  { name: "project that is a credited rendering", url: "/projects/invented-hall" },
  { name: "project with the long credit", url: "/projects/invented-airport" },
];

/**
 * The home project index is measured in every state it can be in (ALEF-019 T-8): at rest, with
 * each item hovered, and with each item focused by keyboard, on the three hover-capable sizes
 * where the light shows; the other sizes are the stack, which the loop below measures at rest.
 */
test("home index: text reads over a pure white photo with each item hovered and focused (AC-16)", async ({ page }) => {
  await useWhitePhotos(page);
  const sizes = CONTRAST_SIZES.filter((s) => s.width >= 1024 && s.height >= 768);
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.goto("/");
    const links = page.locator("[data-index] li h3 a");
    const count = await links.count();
    for (let n = 0; n < count; n++) {
      const box = (await links.nth(n).boundingBox())!;
      await page.mouse.move(box.x + 10, box.y + box.height / 2);
      await page.waitForTimeout(150);
      expect(await contrastProblems(page), `hover ${n} at ${size.width}x${size.height}`).toEqual([]);
    }
    await page.mouse.move(2, 2);
    const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    for (let n = 0; n < count; n++) {
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        if ((await page.evaluate(() => document.activeElement?.getAttribute("href"))) === hrefs[n]) break;
      }
      await page.waitForTimeout(150);
      expect(await contrastProblems(page), `focus ${n} at ${size.width}x${size.height}`).toEqual([]);
    }
  }
});

for (const { name, url } of PAGES) {
  test(`${name}: text reads over a pure white photo at every size (AC-16)`, async ({ page }) => {
    await useWhitePhotos(page);
    for (const size of CONTRAST_SIZES) {
      await page.setViewportSize(size);
      await page.goto(url);
      expect(await contrastProblems(page), `${name} at ${size.width}x${size.height}`).toEqual([]);
    }
  });
}
