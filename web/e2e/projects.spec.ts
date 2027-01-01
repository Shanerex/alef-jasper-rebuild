import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";

test.describe("projects page", () => {
  test("lists every project in staff order with photo, sector and location (R-6)", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.locator("h1")).toHaveText("Projects");
    const cards = page.locator("[data-cards] article");
    await expect(cards).toHaveCount(8);
    expect(await cards.locator("h3").first().textContent()).toBe("Invented Tower Project");
    await expect(cards.first()).toContainText("Aviation");
    await expect(cards.first()).toContainText("Inventedville, Exampleland");
    await expect(cards.first().locator("img")).toHaveAttribute("alt", "An invented tower picture");
    await expect(cards.first().locator("h3 a")).toHaveAttribute("href", "/projects/invented-tower");
  });

  test("links to the register (R-4)", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.locator("main a[href='/register']")).toHaveCount(1);
  });

  test("uses sized images and shows credits and renderings correctly (AC-7, AC-8, AC-11)", async ({ page }) => {
    await page.goto("/projects");
    const imgs = page.locator("[data-cards] img");
    for (const img of await imgs.all()) {
      expect(await img.getAttribute("srcset")).toMatch(/-\d+x\d+\.webp \d+w/);
      expect(await img.getAttribute("src")).not.toMatch(/tower\.jpg|hall\.jpg/);
      expect(await img.getAttribute("width")).toBeTruthy();
    }
    const card = (name: string) => page.locator("[data-cards] article", { hasText: name });
    await expect(card("Invented Hall Project").locator("figcaption")).toContainText("Rendering");
    await expect(card("Invented Hotel Project").locator("figcaption")).toContainText("Rendering");
    await expect(card("Invented Tower Project").locator("figcaption")).toHaveCount(0);
    await expect(card("Invented Plant Project").locator("figcaption")).toHaveCount(0);
    await expect(card("Invented Hotel Project").locator("figcaption")).not.toContainText("Example Studio");
    await expect(card("Invented Mall Project").locator("figcaption")).toHaveText("Example Studio");
    await expect(page.getByText("Rendering")).toHaveCount(2);
  });

  test("titles in one row line up whether or not a card has a credit or rendering line (Q-4)", async ({ page }) => {
    for (const { path, width } of [
      { path: "/projects", width: 1440 },
      { path: "/projects", width: 768 },
      { path: "/projects", width: 1920 },
      { path: "/", width: 1440 },
    ]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const rows = await page.evaluate(() => {
        const byRow = new Map<number, { title: number; caption: boolean }[]>();
        for (const card of Array.from(document.querySelectorAll("[data-cards] article"))) {
          const top = Math.round(card.getBoundingClientRect().top);
          const title = Math.round((card.querySelector("h3") as HTMLElement).getBoundingClientRect().top);
          byRow.set(top, [...(byRow.get(top) ?? []), { title, caption: Boolean(card.querySelector("figcaption")) }]);
        }
        return Array.from(byRow.values());
      });
      // The test data must actually mix cards with and without a caption in some row.
      expect(rows.some((row) => row.some((c) => c.caption) && row.some((c) => !c.caption)), `${path} at ${width}`).toBe(true);
      for (const row of rows) expect(new Set(row.map((c) => c.title)).size, `${path} at ${width}: ${JSON.stringify(row)}`).toBe(1);
    }
  });

  test("on a phone a credit stays under its photo and leaves no needless gap before the title (Q-4)", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/projects");
    const gaps = await page.evaluate(() =>
      Array.from(document.querySelectorAll("[data-cards] article")).map((card) => {
        const figure = card.querySelector("figure") as HTMLElement;
        const image = figure.querySelector("img") as HTMLElement;
        const caption = figure.querySelector("figcaption");
        return {
          toTitle: (card.querySelector("h3") as HTMLElement).getBoundingClientRect().top - figure.getBoundingClientRect().bottom,
          captionGap: caption ? caption.getBoundingClientRect().top - image.getBoundingClientRect().bottom : 0,
        };
      }),
    );
    for (const g of gaps) {
      expect(g.toTitle).toBeLessThanOrEqual(16);
      expect(g.captionGap).toBeLessThanOrEqual(12);
    }
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/projects")).toEqual([]);
  });
});
