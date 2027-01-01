import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { findId, staffApi } from "./helpers/staff";

test.describe("offices page", () => {
  test("shows every office with address, phones, email, contact and map link (R-9)", async ({ page }) => {
    await page.goto("/offices");
    await expect(page.locator("h1")).toHaveText("Offices");
    const cards = page.locator("[data-cards] article");
    await expect(cards).toHaveCount(3);
    const head = cards.nth(0);
    await expect(head.locator("h2")).toHaveText("Invented Head Office");
    await expect(head).toContainText("1 Example Street");
    await expect(head).toContainText("Inventedville, Exampleland");
    await expect(head).toContainText("Contact: Invented Person");
    await expect(head.locator("a[href='tel:+00000000001']")).toHaveText("+000 0 000 0001");
    await expect(head.locator("a[href='tel:+00000000002']")).toHaveText("+000 0 000 0002");
    await expect(head.locator("a[href='mailto:hello@example.invalid']")).toBeVisible();
    await expect(head.getByRole("link", { name: "View on map" })).toHaveAttribute("href", "https://example.invalid/map?q=1");
    await expect(head.getByRole("link", { name: "View on map" })).toHaveAttribute("rel", /noopener/);
  });

  test("leaves out what an office does not have", async ({ page }) => {
    await page.goto("/offices");
    const third = page.locator("[data-cards] article").nth(2);
    await expect(third.locator("a[href^='tel:']")).toHaveCount(0);
    await expect(third.locator("a[href^='mailto:']")).toHaveCount(0);
    const second = page.locator("[data-cards] article").nth(1);
    await expect(second).not.toContainText("Contact:");
  });

  test("follows an office edit in /admin (AC-2)", async ({ page, request }) => {
    const id = await findId(request, "offices", "name", "Invented Third Office");
    try {
      await staffApi(request, "PATCH", `/api/offices/${id}`, { name: "Invented Renamed Office" });
      await page.goto("/offices");
      await expect(page.locator("[data-cards] h2").nth(2)).toHaveText("Invented Renamed Office");
    } finally {
      await staffApi(request, "PATCH", `/api/offices/${id}`, { name: "Invented Third Office" });
    }
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/offices")).toEqual([]);
  });
});
