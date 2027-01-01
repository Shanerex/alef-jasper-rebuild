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
