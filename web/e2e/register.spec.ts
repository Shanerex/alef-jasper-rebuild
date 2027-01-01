import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";

test.describe("register page", () => {
  test("lists every entry with padded numbers and dashes for blanks (AC-3)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/register");
    await expect(page.locator("h1")).toHaveText("Project register");
    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(144);
    const first = await rows.nth(0).locator("td").allTextContents();
    // Entry 1: index 0, so no owner (index % 4 == 0) and no contractor (index % 5 == 0).
    expect(first).toEqual(["001", "Invented Project 001", "\u2014", "\u2014"]);
    expect(await rows.nth(6).locator("td").first().textContent()).toBe("007");
    expect(await rows.nth(143).locator("td").first().textContent()).toBe("144");
    const second = await rows.nth(1).locator("td").allTextContents();
    expect(second).toEqual(["002", "Invented Project 002", "Invented Owner 2", "Invented Contractor 2"]);
    await expect(page.locator("main a[href='/register']")).toHaveCount(0);
  });

  test("narrows the rows as you type on all four fields, and clearing restores them (AC-4)", async ({ page }) => {
    await page.goto("/register");
    const box = page.getByLabel("Search the register");
    const rows = page.locator("tbody tr");
    await box.fill("007");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("Invented Project 007");
    // A word from the owner and contractor columns finds rows that only those columns hold.
    await box.fill("extraordinarily");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText("005");
    await expect(rows.nth(1)).toContainText("007");
    await box.fill("Invented Contractor 2");
    expect(await rows.count()).toBeGreaterThan(5);
    await box.fill("contractor 2 owner 2");
    await expect(rows.first()).toContainText("002");
    await box.fill("project 010");
    await expect(rows).toHaveCount(1);
    await expect(page.getByRole("status")).toHaveText("Showing 1 of 144 entries");
    await page.getByRole("button", { name: "Clear" }).click();
    await expect(rows).toHaveCount(144);
    await expect(box).toBeFocused();
    await expect(box).toHaveValue("");
    await expect(page.getByRole("button", { name: "Clear" })).toHaveCount(0);
  });

  test("says so when nothing matches, and Enter does not reload the page", async ({ page }) => {
    await page.goto("/register");
    const box = page.getByLabel("Search the register");
    await box.fill("zzzzzz");
    await box.press("Enter");
    await expect(page.locator("tbody tr")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText("No entries match your search.");
    expect(page.url()).toMatch(/\/register$/);
  });

  test("still lists every entry with all four columns without JavaScript (AC-5)", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto("/register");
    await expect(page.locator("tbody tr")).toHaveCount(144);
    await expect(page.locator("thead th")).toHaveText(["Number", "Project", "Owner", "Contractor"]);
    expect(await page.locator("tbody tr").nth(0).locator("td").count()).toBe(4);
    await context.close();
  });

  test("at 320px shows all four labelled fields of an entry, with no sideways scroll and the table roles intact", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/register");
    const row = page.locator("tbody tr").nth(1);
    await expect(row).toBeVisible();
    const labels = await row.locator("td").evaluateAll((cells) => cells.map((c) => getComputedStyle(c, "::before").content));
    expect(labels).toEqual(['"Number"', '"Project"', '"Owner"', '"Contractor"']);
    for (const cell of await row.locator("td").all()) {
      const box = await cell.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(320.5);
      await expect(cell).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await expect(page.getByRole("table")).toHaveCount(1);
    await expect(page.getByRole("row")).toHaveCount(145);
    await expect(page.getByRole("columnheader")).toHaveCount(4);
    await expect(page.getByRole("cell")).toHaveCount(144 * 4);
  });

  test("wraps a very long name without a sideways scroll on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/register");
    await page.getByLabel("Search the register").fill("Extraordinarily");
    await expect(page.locator("tbody tr")).not.toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/register")).toEqual([]);
  });
});
