import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { staffApi } from "./helpers/staff";

test.describe("about page", () => {
  test("shows the facts, the history in paragraphs and every client name (R-10)", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator("h1")).toHaveText("About us");
    const facts = page.locator("main dl");
    await expect(facts).toContainText("Founded");
    await expect(facts).toContainText("1999");
    await expect(facts).toContainText("Three, in two countries");
    const history = page.locator("main p", { hasText: "invented" });
    expect(await page.getByText("A second invented paragraph").count()).toBe(1);
    expect(await history.count()).toBeGreaterThanOrEqual(3);
    const clients = page.locator("main ul li");
    await expect(clients).toHaveCount(30);
    await expect(clients.first()).toHaveText("Invented Client 1");
  });

  test("keeps a single line break in the history visible, as a line of its own (Q-2)", async ({ page }) => {
    await page.goto("/about");
    const paragraph = page.locator("main p", { hasText: "Invented Section Title" });
    await expect(paragraph).toHaveCount(1);
    // Count the distinct lines the browser draws for the paragraph. Without the break it is one short line.
    const lines = await paragraph.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top))).size;
    });
    expect(lines).toBe(2);
    // The title line is not guessed to be a heading.
    await expect(page.locator("main :is(h2, h3, h4)", { hasText: "Invented Section Title" })).toHaveCount(0);
  });

  test("shows the three dated paragraphs as a timeline, and the other paragraphs as plain text in their place (R-14, AC-12)", async ({ page }) => {
    await page.goto("/about");
    const entries = page.locator("[data-timeline] li");
    await expect(entries).toHaveCount(3);
    expect(await entries.locator("p").first().textContent()).toBe("1999");
    expect(await entries.evaluateAll((els) => els.map((e) => [e.querySelector("p")!.textContent, e.querySelector("h3")!.textContent]))).toEqual([
      ["1999", "Invented Beginning"],
      ["2008", "Invented Growth"],
      ["2024", "Invented Today"],
    ]);
    await expect(entries.first()).toContainText("The invented company opened its first invented office.");
    await expect(entries.first()).not.toContainText("(1999)");
    // The plain paragraphs come before the timeline, in the written order, and nothing is lost.
    const text = await page.locator("main").innerText();
    for (const part of ["An invented history of the company.", "A second invented paragraph", "A third invented paragraph.", "Invented Section Title"]) {
      expect(text, part).toContain(part);
    }
    expect(text.indexOf("A third invented paragraph.")).toBeLessThan(text.indexOf("Invented Beginning"));
  });

  test("renders a paragraph without a date as plain text, and no timeline for an empty history (AC-12)", async ({ page, request }) => {
    const before = await staffApi(request, "GET", "/api/globals/company?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/company", { history: "Heading\nBody without a date in brackets\n\nOne line (1990)\n\nFounded\nThe first office opened. (1999)" });
      await page.goto("/about");
      await expect(page.locator("[data-timeline] li")).toHaveCount(1);
      await expect(page.locator("main p", { hasText: "Body without a date in brackets" })).toHaveCount(1);
      await expect(page.locator("main p", { hasText: "One line (1990)" })).toHaveCount(1);
      await staffApi(request, "POST", "/api/globals/company", { history: " " });
      await page.goto("/about");
      await expect(page.locator("[data-timeline]")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Our history" })).toHaveCount(0);
      await expect(page.locator("main dl")).toContainText("Founded");
    } finally {
      await staffApi(request, "POST", "/api/globals/company", { history: before.history });
    }
  });

  test("puts history beside the facts on a desktop and stacks them on a tablet", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/about");
    const h = await page.locator("main h2", { hasText: "Our history" }).boundingBox();
    const f = await page.locator("main dl").boundingBox();
    expect(f!.x).toBeGreaterThan(h!.x + 400);
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto("/about");
    const fT = await page.locator("main dl").boundingBox();
    const hT = await page.locator("main h2", { hasText: "Our history" }).boundingBox();
    expect(fT!.y).toBeGreaterThan(hT!.y);
    expect(Math.abs(fT!.x - hT!.x)).toBeLessThan(40);
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/about")).toEqual([]);
  });
});
