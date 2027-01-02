import { expect, test } from "@playwright/test";
import { findId, staffApi } from "./helpers/staff";

/**
 * Staff edits made through Payload's API (what /admin calls) on the running production build:
 * each must show on the next page load with no rebuild or restart (AC-2, R-2). Every test puts
 * the content back so the others see the original invented dataset.
 */
test.describe("an edit shows on the next load (AC-2)", () => {
  test("service title", async ({ page, request }) => {
    const id = await findId(request, "services", "title", "Invented Service Four");
    try {
      await staffApi(request, "PATCH", `/api/services/${id}`, { title: "Invented Service Edited" });
      await page.goto("/services");
      await expect(page.locator("[data-rows] h2", { hasText: "Invented Service Edited" })).toHaveCount(1);
      await expect(page.locator("[data-rows] h2", { hasText: "Invented Service Four" })).toHaveCount(0);
    } finally {
      await staffApi(request, "PATCH", `/api/services/${id}`, { title: "Invented Service Four" });
    }
  });

  test("project address: the new one works, the old one is a 404, and the links follow", async ({ page, request }) => {
    const id = await findId(request, "projects", "slug", "invented-station");
    try {
      await staffApi(request, "PATCH", `/api/projects/${id}`, { slug: "invented-station-renamed", name: "Invented Station Renamed" });
      expect((await request.get("/projects/invented-station-renamed")).status()).toBe(200);
      expect((await request.get("/projects/invented-station")).status()).toBe(404);
      await page.goto("/projects");
      await expect(page.locator("[data-cards] h3 a[href='/projects/invented-station-renamed']")).toHaveText("Invented Station Renamed");
      await expect(page.locator("[data-cards] h3 a[href='/projects/invented-station']")).toHaveCount(0);
    } finally {
      await staffApi(request, "PATCH", `/api/projects/${id}`, { slug: "invented-station", name: "Invented Station Project" });
    }
    expect((await request.get("/projects/invented-station")).status()).toBe(200);
    expect((await request.get("/projects/invented-station-renamed")).status()).toBe(404);
  });

  test("a new project works without a rebuild, and deleting it gives a 404 again", async ({ page, request }) => {
    const source = await staffApi(request, "GET", `/api/projects/${await findId(request, "projects", "slug", "invented-tower")}?depth=0`);
    // A first visit before it exists caches the 404; creating the project must clear that.
    expect((await request.get("/projects/invented-brand-new")).status()).toBe(404);
    const created = await staffApi(request, "POST", "/api/projects", {
      slug: "invented-brand-new",
      name: "Invented Brand New Project",
      sector: "Retail",
      location: "Nowhere",
      photo: source.photo,
      registerEntries: source.registerEntries,
    });
    try {
      await page.goto("/projects/invented-brand-new");
      await expect(page.locator("h1")).toHaveText("Invented Brand New Project");
    } finally {
      await staffApi(request, "DELETE", `/api/projects/${created.doc.id}`);
    }
    expect((await request.get("/projects/invented-brand-new")).status()).toBe(404);
  });

  test("office name, on the offices page and on the team page", async ({ page, request }) => {
    const id = await findId(request, "offices", "name", "Invented Branch");
    try {
      await staffApi(request, "PATCH", `/api/offices/${id}`, { name: "Invented Branch Edited" });
      await page.goto("/offices");
      await expect(page.locator("[data-cards] h2", { hasText: "Invented Branch Edited" })).toHaveCount(1);
      await page.goto("/team");
      await expect(page.locator("[data-cards] article", { hasText: "Invented Branch Edited" }).first()).toBeVisible();
    } finally {
      await staffApi(request, "PATCH", `/api/offices/${id}`, { name: "Invented Branch" });
    }
  });

  test("homepage hero heading and text", async ({ page, request }) => {
    const before = await staffApi(request, "GET", "/api/globals/homepage?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/homepage", { heroHeading: "An edited invented heading", heroText: "Edited invented hero text." });
      await page.goto("/");
      await expect(page.locator("h1")).toHaveText("An edited invented heading");
      await expect(page.locator("[data-hero='home']")).toContainText("Edited invented hero text.");
    } finally {
      await staffApi(request, "POST", "/api/globals/homepage", { heroHeading: before.heroHeading, heroText: before.heroText });
    }
  });

  test("team member set inactive", async ({ page, request }) => {
    const id = await findId(request, "team", "name", "Invented Person Three");
    try {
      await staffApi(request, "PATCH", `/api/team/${id}`, { active: false });
      await page.goto("/team");
      await expect(page.locator("[data-cards] h2", { hasText: "Invented Person Three" })).toHaveCount(0);
    } finally {
      await staffApi(request, "PATCH", `/api/team/${id}`, { active: true });
    }
  });

  test("site settings: the footer phone and text", async ({ page, request }) => {
    const before = await staffApi(request, "GET", "/api/globals/site-settings?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/site-settings", { phone: "+000 0 000 9999", footerText: "Edited footer." });
      await page.goto("/about");
      await expect(page.locator("footer")).toContainText("+000 0 000 9999");
      await expect(page.locator("footer")).toContainText("Edited footer.");
    } finally {
      await staffApi(request, "POST", "/api/globals/site-settings", { phone: before.phone, footerText: before.footerText });
    }
  });

  test("a register entry edit shows on /register and on the project that links it", async ({ page, request }) => {
    const id = await findId(request, "register-entries", "number", "20");
    try {
      await staffApi(request, "PATCH", `/api/register-entries/${id}`, { name: "Invented Edited Entry" });
      await page.goto("/register");
      await expect(page.locator("tbody tr").nth(19)).toContainText("Invented Edited Entry");
      await page.goto("/projects/invented-tower");
      await expect(page.locator("main ul li", { hasText: "Invented Edited Entry" })).toHaveText("020Invented Edited Entry");
    } finally {
      await staffApi(request, "PATCH", `/api/register-entries/${id}`, { name: "Invented Project 020" });
    }
  });
});
