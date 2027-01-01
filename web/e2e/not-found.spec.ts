import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";

test.describe("404 page (AC-12)", () => {
  for (const url of ["/no-such-page", "/deep/unknown/path", "/services/extra"]) {
    test(`${url} answers 404 with the header, footer, noindex and a link home`, async ({ page, request }) => {
      const res = await request.get(url);
      expect(res.status()).toBe(404);
      expect(res.headers()["x-robots-tag"]).toContain("noindex");
      await page.goto(url);
      await expect(page.locator("h1")).toHaveText("Page not found");
      // Next adds its own noindex tag to a 404 page next to ours; every robots tag must say noindex.
      const robots = await page.locator("meta[name='robots']").evaluateAll((els) => els.map((e) => e.getAttribute("content")));
      expect(robots.length).toBeGreaterThan(0);
      for (const content of robots) expect(content).toMatch(/noindex/);
      await expect(page.locator("header .aj-brand")).toBeVisible();
      await expect(page.locator("footer")).toContainText("Jasper International Engineering Consultants");
      await page.getByRole("link", { name: "Back to the home page" }).click();
      await page.waitForURL("/");
    });
  }

  test("the header's quote button and logo still work from the 404 page", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/no-such-page");
    await expect(page.locator("header nav[aria-label='Main'] a.aj-button")).toHaveAttribute("href", "/contact");
    await expect(page.locator("header a[href='/']")).toHaveCount(1);
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/no-such-page")).toEqual([]);
  });
});
