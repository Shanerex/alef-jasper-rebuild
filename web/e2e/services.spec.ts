import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { findId, staffApi } from "./helpers/staff";

test.describe("services page", () => {
  test("lists every service in staff order under one h1 as ruled rows (R-13, AC-11)", async ({ page }) => {
    await page.goto("/services");
    await expect(page.locator("h1")).toHaveText("Services");
    const titles = await page.locator("[data-rows] h2").allTextContents();
    expect(titles).toHaveLength(5);
    expect(titles[0]).toBe("Invented Service One");
    expect(titles[1]).toContain("Invented Service Extraordinarilylong");
    expect(titles.slice(2)).toEqual(["Invented Service Three", "Invented Service Four", "Invented Service Five"]);
    for (const link of await page.locator("main a", { hasText: "Request a quote" }).all()) await expect(link).toHaveAttribute("href", "/contact");
    await expect(page).toHaveTitle("Services | ALEF and Jasper");
  });

  test("has no outlined boxes: each row has a rule above it and the last one below, and no border on the sides (AC-11)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/services");
    const borders = await page.locator("[data-rows] > article").evaluateAll((els) =>
      els.map((el) => {
        const cs = getComputedStyle(el);
        return [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth, cs.borderRadius];
      }),
    );
    borders.forEach((b, i) => expect(b, `row ${i}`).toEqual(["1px", "0px", i === borders.length - 1 ? "1px" : "0px", "0px", "0px"]));
  });

  test("puts the title on the left and the text on the right from 64rem, and stacks them below (R-13)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/services");
    const h = (await page.locator("[data-rows] article").first().locator("h2").boundingBox())!;
    const p = (await page.locator("[data-rows] article").first().locator("p").boundingBox())!;
    expect(p.x).toBeGreaterThan(h.x + h.width);
    expect(Math.abs(p.y - h.y)).toBeLessThan(40);
    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/services");
      const h2 = (await page.locator("[data-rows] article").first().locator("h2").boundingBox())!;
      const p2 = (await page.locator("[data-rows] article").first().locator("p").boundingBox())!;
      expect(p2.y, `${width}px`).toBeGreaterThan(h2.y + h2.height - 1);
    }
  });

  test("a service added through the staff API is a new row, in order, and is gone again when deleted (AC-11)", async ({ page, request }) => {
    const created = await staffApi(request, "POST", "/api/services", { title: "Invented Service Added", description: "Added through the API in a test.", order: 2.5 });
    try {
      await page.goto("/services");
      const titles = await page.locator("[data-rows] h2").allTextContents();
      expect(titles).toHaveLength(6);
      expect(titles.indexOf("Invented Service Added")).toBe(2);
      await page.goto("/");
      await expect(page.locator("[data-services] li h3", { hasText: "Invented Service Added" })).toHaveCount(1);
    } finally {
      await staffApi(request, "DELETE", `/api/services/${created.doc.id}`);
    }
    await page.goto("/services");
    await expect(page.locator("[data-rows] article")).toHaveCount(5);
  });

  test("follows a service edit in /admin (R-6)", async ({ page, request }) => {
    const id = await findId(request, "services", "title", "Invented Service Three");
    try {
      await staffApi(request, "PATCH", `/api/services/${id}`, { title: "Invented Service Renamed", order: 0 });
      await page.goto("/services");
      const titles = await page.locator("[data-rows] h2").allTextContents();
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
