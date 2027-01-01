import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";

test.describe("project detail", () => {
  test("shows name, sector, location, summary, photo and padded register entries (R-7)", async ({ page }) => {
    await page.goto("/projects/invented-tower");
    await expect(page.locator("h1")).toHaveText("Invented Tower Project");
    const facts = page.locator("main dl");
    await expect(facts).toContainText("Aviation");
    await expect(facts).toContainText("Inventedville, Exampleland");
    await expect(page.locator("main")).toContainText("A made-up summary for the tower project.");
    await expect(page.locator("main figure img")).toHaveAttribute("alt", "An invented tower picture");
    expect(await page.locator("main figure img").getAttribute("srcset")).toMatch(/\.webp \d+w/);
    const entries = await page.locator("main ul li").allTextContents();
    expect(entries).toEqual(["001Invented Project 001", "020Invented Project 020"]);
    await expect(page).toHaveTitle("Invented Tower Project | ALEF and Jasper");
    await expect(page.locator("meta[name='description']")).toHaveAttribute("content", /tower project/);
  });

  test("never shows the owner or contractor of an entry (R-7, R-16)", async ({ page }) => {
    for (const slug of ["invented-tower", "invented-hall", "invented-bridge"]) {
      await page.goto(`/projects/${slug}`);
      const text = await page.locator("main").innerText();
      expect(text, slug).not.toMatch(/Invented Owner|Invented Contractor|Owner|Contractor/);
    }
  });

  test("leaves out the summary when a project has none", async ({ page }) => {
    await page.goto("/projects/invented-hall");
    await expect(page.locator("main")).not.toContainText("A made-up summary");
    await expect(page.locator("h1")).toHaveText("Invented Hall Project");
  });

  test("shows the credit and the rendering label with the photo (AC-7, AC-8)", async ({ page }) => {
    await page.goto("/projects/invented-hall");
    await expect(page.locator("main figure figcaption")).toContainText("Rendering");
    await expect(page.locator("main figure figcaption")).toContainText("Example Studio");
    await page.goto("/projects/invented-tower");
    await expect(page.locator("main figure figcaption")).toHaveCount(0);
  });

  test("answers an unknown address with the 404 page and status 404 (AC-12)", async ({ page, request }) => {
    expect((await request.get("/projects/no-such-project")).status()).toBe(404);
    await page.goto("/projects/no-such-project");
    await expect(page.locator("h1")).toHaveText("Page not found");
    await expect(page.locator("header .aj-brand")).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to the home page" })).toBeVisible();
  });

  test("puts the photo on two thirds of the width on a desktop and stacks on a tablet", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/projects/invented-tower");
    const photo = await page.locator("main figure").boundingBox();
    const facts = await page.locator("main dl").boundingBox();
    expect(photo!.width / 1200).toBeGreaterThan(0.6);
    expect(facts!.x).toBeGreaterThan(photo!.x + photo!.width);
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto("/projects/invented-tower");
    const photoT = await page.locator("main figure").boundingBox();
    const factsT = await page.locator("main dl").boundingBox();
    expect(factsT!.y).toBeGreaterThan(photoT!.y + photoT!.height - 1);
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/projects/invented-bridge")).toEqual([]);
    expect(await problemsAtAllSizes(page, "/projects/invented-tower")).toEqual([]);
  });
});
