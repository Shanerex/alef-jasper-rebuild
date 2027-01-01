import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { findId, staffApi } from "./helpers/staff";

const FEATURED = ["Invented Airport Project", "Invented Tower Project", "Invented Hall Project"];

test.describe("home page", () => {
  test("shows the hero with a photo and the featured projects in staff order (R-5)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText("An invented heading about rebar detailing and drawings");
    await expect(page.locator(".aj-hero")).toContainText("Invented hero text");
    const hero = page.locator(".aj-hero img");
    await expect(hero).toHaveCount(1);
    await expect(hero).toHaveAttribute("fetchpriority", "high");
    expect(await hero.getAttribute("srcset")).toMatch(/\.webp \d+w/);
    expect(await hero.getAttribute("width")).toBeTruthy();
    const names = await page.locator("[data-cards] h3").allTextContents();
    expect(names.slice(0, 3)).toEqual(FEATURED);
    expect(names).toHaveLength(4);
    expect(names[3]).toContain("Invented Bridge");
    // Each card links to its project page.
    await expect(page.locator("[data-cards] h3 a").first()).toHaveAttribute("href", "/projects/invented-airport");
  });

  test("follows a change of the featured order in /admin (R-2)", async ({ page, request }) => {
    const ids = await Promise.all(["invented-hall", "invented-tower"].map((slug) => findId(request, "projects", "slug", slug)));
    const original = await staffApi(request, "GET", "/api/globals/homepage?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: ids });
      await page.goto("/");
      expect(await page.locator("[data-cards] h3").allTextContents()).toEqual(["Invented Hall Project", "Invented Tower Project"]);
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: [] });
      await page.goto("/");
      await expect(page.locator("[data-cards]")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Featured projects" })).toHaveCount(0);
    } finally {
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: original.featuredProjects });
    }
  });

  test("renders the hero copy alone when there is no hero photo (A-2)", async ({ page, request }) => {
    const original = await staffApi(request, "GET", "/api/globals/homepage?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/homepage", { heroImage: null });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/");
      await expect(page.locator(".aj-hero")).toBeVisible();
      await expect(page.locator(".aj-hero img")).toHaveCount(0);
      await expect(page.locator("h1")).toHaveText("An invented heading about rebar detailing and drawings");
      // The copy column takes the whole width.
      const copy = await page.locator(".aj-hero-copy").boundingBox();
      expect(copy!.width).toBeGreaterThan(1300);
    } finally {
      await staffApi(request, "POST", "/api/globals/homepage", { heroImage: original.heroImage });
    }
  });

  test("shows a credit only where a photo has one, and labels renderings (AC-7, AC-8)", async ({ page }) => {
    await page.goto("/");
    const card = (name: string) => page.locator("[data-cards] article", { hasText: name });
    await expect(card("Invented Hall Project").locator("figcaption")).toContainText("Rendering");
    await expect(card("Invented Hall Project").locator("figcaption")).toContainText("Example Studio");
    await expect(card("Invented Tower Project").locator("figcaption")).toHaveCount(0);
    await expect(card("Invented Airport Project").locator("figcaption")).toContainText("Example Studio Extraordinarilylong");
    await expect(card("Invented Airport Project").locator("figcaption")).not.toContainText("Rendering");
  });

  test("has a quote call to action that leads to /contact", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("main a.aj-button", { hasText: "Request a quote" })).toHaveAttribute("href", "/contact");
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/")).toEqual([]);
  });
});
