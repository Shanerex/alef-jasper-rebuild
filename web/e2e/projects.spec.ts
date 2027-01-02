import { type Page, expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";

/** The cards of the open page grouped into rows by their top edge, each with its title's top edge and whether it has a credit line. */
async function cardRows(page: Page) {
  return page.evaluate(() => {
    const byRow = new Map<number, { title: number; credit: boolean; x: number; width: number }[]>();
    for (const card of Array.from(document.querySelectorAll("[data-cards] article"))) {
      const top = Math.round(card.getBoundingClientRect().top);
      const box = card.getBoundingClientRect();
      const title = Math.round((card.querySelector("h3") as HTMLElement).getBoundingClientRect().top);
      byRow.set(top, [...(byRow.get(top) ?? []), { title, credit: Boolean(card.querySelector("[data-credit]")), x: box.x, width: box.width }]);
    }
    return Array.from(byRow.values());
  });
}

test.describe("projects page", () => {
  test("lists every project in staff order with photo, sector and location (R-8)", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.locator("h1")).toHaveText("Projects");
    const cards = page.locator("[data-cards] article");
    await expect(cards).toHaveCount(8);
    expect(await cards.locator("h3").first().textContent()).toBe("Invented Tower Project");
    await expect(cards.first()).toContainText("Aviation, Inventedville, Exampleland");
    await expect(cards.first().locator("img")).toHaveAttribute("alt", "An invented tower picture");
    await expect(cards.first().locator("h3 a")).toHaveAttribute("href", "/projects/invented-tower");
  });

  test("shows rows of two then three cards, repeating, with a shorter last row (R-8, AC-6)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/projects");
    const rows = await cardRows(page);
    // Eight projects: 2, 3, 2, then the last one alone.
    expect(rows.map((r) => r.length)).toEqual([2, 3, 2, 1]);
    // Two large cards are about half the content width, three smaller ones a third.
    expect(rows[0][0].width).toBeGreaterThan(rows[1][0].width * 1.3);
    expect(rows[0][0].width).toBeGreaterThan(560);
    expect(rows[1][0].width).toBeLessThan(400);
  });

  test("shows two cards per row on a tablet and one on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/projects");
    expect((await cardRows(page)).map((r) => r.length)).toEqual([2, 2, 2, 2]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/projects");
    expect((await cardRows(page)).every((r) => r.length === 1)).toBe(true);
  });

  test("links to the register (R-4)", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.locator("main a[href='/register']")).toHaveCount(1);
  });

  test("uses sized images and shows the credit or the Rendering label below the name, only where a photo has one (AC-10)", async ({ page }) => {
    await page.goto("/projects");
    const imgs = page.locator("[data-cards] img");
    for (const img of await imgs.all()) {
      expect(await img.getAttribute("srcset")).toMatch(/-\d+x\d+\.webp \d+w/);
      expect(await img.getAttribute("src")).not.toMatch(/tower\.jpg|hall\.jpg/);
      expect(await img.getAttribute("width")).toBeTruthy();
    }
    const card = (name: string) => page.locator("[data-cards] article", { hasText: name });
    await expect(card("Invented Hall Project").locator("[data-credit='below']")).toContainText("Rendering");
    await expect(card("Invented Hotel Project").locator("[data-credit='below']")).toContainText("Rendering");
    await expect(card("Invented Tower Project").locator("[data-credit]")).toHaveCount(0);
    await expect(card("Invented Plant Project").locator("[data-credit]")).toHaveCount(0);
    await expect(card("Invented Hotel Project").locator("[data-credit]")).not.toContainText("Example Studio");
    await expect(card("Invented Mall Project").locator("[data-credit]")).toHaveText("Example Studio");
    await expect(page.getByText("Rendering")).toHaveCount(2);
    // No tab on the photo itself and no caption inside the photo's figure.
    await expect(page.locator("[data-cards] figure figcaption")).toHaveCount(0);
    // Below the name and the facts, in that order.
    const order = await card("Invented Hall Project").evaluate((el) => {
      const y = (sel: string) => (el.querySelector(sel) as HTMLElement).getBoundingClientRect().top;
      return [y("figure"), y("h3"), y("h3 + p"), y("[data-credit]")];
    });
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test("titles in one row line up whether or not a card has a credit or rendering line (AC-6)", async ({ page }) => {
    for (const width of [1440, 768, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/projects");
      const rows = await cardRows(page);
      // The test data must actually mix cards with and without a credit line in some row.
      expect(rows.some((row) => row.some((c) => c.credit) && row.some((c) => !c.credit)), `at ${width}`).toBe(true);
      for (const row of rows) expect(new Set(row.map((c) => c.title)).size, `at ${width}: ${JSON.stringify(row)}`).toBe(1);
    }
  });

  test("on a phone a credit sits under the name and leaves no needless gap before the title", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/projects");
    const gaps = await page.evaluate(() =>
      Array.from(document.querySelectorAll("[data-cards] article")).map((card) => {
        const figure = card.querySelector("figure") as HTMLElement;
        const meta = card.querySelector("h3 + p") as HTMLElement;
        const credit = card.querySelector("[data-credit]");
        return {
          toTitle: (card.querySelector("h3") as HTMLElement).getBoundingClientRect().top - figure.getBoundingClientRect().bottom,
          creditGap: credit ? credit.getBoundingClientRect().top - meta.getBoundingClientRect().bottom : 0,
        };
      }),
    );
    for (const g of gaps) {
      expect(g.toTitle).toBeLessThanOrEqual(16);
      expect(g.creditGap).toBeLessThanOrEqual(8);
    }
  });

  test("has no layout problems at any of the eight sizes (AC-15)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/projects")).toEqual([]);
  });
});
