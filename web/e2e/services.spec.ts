import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { findId, staffApi } from "./helpers/staff";

test.describe("services page", () => {
  test("lists every service in staff order under one h1 (R-6)", async ({ page }) => {
    await page.goto("/services");
    await expect(page.locator("h1")).toHaveText("Services");
    const titles = await page.locator("[data-cards] h2").allTextContents();
    expect(titles).toHaveLength(5);
    expect(titles[0]).toBe("Invented Service One");
    expect(titles[1]).toContain("Invented Service Extraordinarilylong");
    expect(titles.slice(2)).toEqual(["Invented Service Three", "Invented Service Four", "Invented Service Five"]);
    await expect(page.locator("main a.aj-button", { hasText: "Request a quote" })).toHaveAttribute("href", "/contact");
    await expect(page).toHaveTitle("Services | ALEF and Jasper");
  });

  test("puts cards three, two and one per row on desktop, tablet and phone", async ({ page }) => {
    for (const [width, perRow] of [[1440, 3], [768, 2], [375, 1]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/services");
      const tops = await page.locator("[data-cards] > article").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(tops.filter((t) => t === tops[0]).length, `${width}px`).toBe(perRow);
    }
  });

  test("follows a service edit in /admin (R-6)", async ({ page, request }) => {
    const id = await findId(request, "services", "title", "Invented Service Three");
    try {
      await staffApi(request, "PATCH", `/api/services/${id}`, { title: "Invented Service Renamed", order: 0 });
      await page.goto("/services");
      const titles = await page.locator("[data-cards] h2").allTextContents();
      expect(titles[0]).toBe("Invented Service Renamed");
      expect(titles).not.toContain("Invented Service Three");
    } finally {
      await staffApi(request, "PATCH", `/api/services/${id}`, { title: "Invented Service Three", order: 3 });
    }
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/services")).toEqual([]);
  });
});
