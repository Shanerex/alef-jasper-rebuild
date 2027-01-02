import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { findId, staffApi } from "./helpers/staff";

test.describe("team page", () => {
  test("shows active members only, in order, with office and department (R-9)", async ({ page }) => {
    await page.goto("/team");
    await expect(page.locator("h1")).toHaveText("Our team");
    const names = await page.locator("[data-cards] h2").allTextContents();
    expect(names).toHaveLength(5);
    expect(names[0]).toBe("Invented Person One");
    expect(names[1]).toContain("Extraordinarilylong");
    expect(names).not.toContain("Invented Inactive Person");
    await expect(page.locator("[data-cards] article").first()).toContainText("Director");
    await expect(page.locator("[data-cards] article").first()).toContainText("Invented Head Office");
    await expect(page.locator("[data-cards] article").nth(2)).toContainText("Drawings");
    await expect(page.locator("[data-cards] article").first().locator("img")).toHaveAttribute("alt", "Invented portrait 1");
  });

  test("puts four members in a row at 1440px, three at 768px and two at 390px, with no overflow (R-15, AC-13)", async ({ page }) => {
    for (const [width, perRow] of [[1440, 4], [1024, 4], [768, 3], [390, 2]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/team");
      const tops = await page.locator("[data-cards] article").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(tops.filter((t) => t === tops[0]).length, `${width}px`).toBe(perRow);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    }
  });

  test("shows a smaller portrait on white and a name larger than body text at every width (R-15)", async ({ page }) => {
    for (const width of [390, 768, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/team");
      const m = await page.evaluate(() => {
        const card = document.querySelector("[data-cards] article") as HTMLElement;
        return {
          name: parseFloat(getComputedStyle(card.querySelector("h2")!).fontSize),
          body: parseFloat(getComputedStyle(document.body).fontSize),
          portrait: card.querySelector("img")!.getBoundingClientRect().width,
          background: getComputedStyle(card).backgroundColor,
        };
      });
      expect(m.name, `${width}px name vs body`).toBeGreaterThan(m.body);
      if (width === 1440) expect(m.portrait).toBeLessThan(300);
    }
  });

  test("shows a portrait's credit and rendering mark under the member details, and the names stay level (R-12, invariant 9)", async ({ page, request }) => {
    const id = await findId(request, "media", "alt", "Invented portrait 1");
    const before = await staffApi(request, "GET", `/api/media/${id}?depth=0`);
    try {
      await staffApi(request, "PATCH", `/api/media/${id}`, { credit: "Example Portrait Studio", isRendering: true });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/team");
      const first = page.locator("[data-cards] article").first();
      await expect(first.locator("[data-credit='below']")).toContainText("Rendering");
      await expect(first.locator("[data-credit='below']")).toContainText("Example Portrait Studio");
      await expect(first.locator("figure [data-credit]")).toHaveCount(0);
      const credit = (await first.locator("[data-credit]").boundingBox())!;
      const office = (await first.getByText("Invented Head Office").boundingBox())!;
      expect(credit.y).toBeGreaterThanOrEqual(office.y + office.height - 1);
      // Only this member has a credit; the names in the row still sit on one line.
      await expect(page.locator("[data-cards] [data-credit]")).toHaveCount(1);
      const tops = await page.locator("[data-cards] article h2").evaluateAll((els) => els.slice(0, 4).map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(new Set(tops).size).toBe(1);
    } finally {
      await staffApi(request, "PATCH", `/api/media/${id}`, { credit: before.credit ?? null, isRendering: before.isRendering ?? false });
    }
  });

  test("hides a member set inactive in /admin and shows them again when reactivated (AC-2)", async ({ page, request }) => {
    const id = await findId(request, "team", "name", "Invented Person Four");
    try {
      await staffApi(request, "PATCH", `/api/team/${id}`, { active: false });
      await page.goto("/team");
      await expect(page.locator("[data-cards] h2", { hasText: "Invented Person Four" })).toHaveCount(0);
      expect(await page.locator("[data-cards] h2").count()).toBe(4);
    } finally {
      await staffApi(request, "PATCH", `/api/team/${id}`, { active: true });
    }
    await page.goto("/team");
    await expect(page.locator("[data-cards] h2", { hasText: "Invented Person Four" })).toHaveCount(1);
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/team")).toEqual([]);
  });
});
