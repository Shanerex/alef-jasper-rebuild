import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { findId, staffApi } from "./helpers/staff";

test.describe("project detail", () => {
  test("shows the photo full-bleed with the name as the h1, then the facts band on the first screen (R-9, AC-7)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/projects/invented-tower");
    await expect(page.locator("h1")).toHaveText("Invented Tower Project");
    const hero = page.locator("[data-hero='project']");
    const figure = (await hero.locator("figure").boundingBox())!;
    expect(figure.x).toBe(0);
    expect(figure.width).toBe(1440);
    expect(figure.y).toBe(80);
    // The name is on the photo, inside the hero.
    const h1 = (await page.locator("h1").boundingBox())!;
    expect(h1.y).toBeGreaterThan(figure.y);
    expect(h1.y + h1.height).toBeLessThan(figure.y + figure.height);
    // The hero is 10rem shorter than the screen, so the facts band shows on the first screen at 1440x900.
    const facts = page.locator("[data-facts]");
    const band = (await facts.boundingBox())!;
    expect(band.y).toBeLessThan(900 - 100);
    const dl = page.locator("main dl");
    await expect(dl).toContainText("Aviation");
    await expect(dl).toContainText("Inventedville, Exampleland");
    for (const dd of await dl.locator("dd").all()) {
      const b = (await dd.boundingBox())!;
      expect(b.y + b.height, "facts show without scrolling").toBeLessThanOrEqual(900);
    }
    expect(await facts.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(8, 31, 49)");
    // The facts line up with the name above them, on the same left edge.
    const first = (await dl.locator("dt").first().boundingBox())!;
    expect(first.x).toBe(h1.x);
    await expect(page).toHaveTitle("Invented Tower Project | ALEF and Jasper");
    await expect(page.locator("meta[name='description']")).toHaveAttribute("content", /tower project/);
  });

  test("shows the register numbers padded to three digits, joined, and labelled by how many there are (AC-7)", async ({ page }) => {
    await page.goto("/projects/invented-tower");
    await expect(page.locator("main dl")).toContainText("Register numbers");
    await expect(page.locator("main dl")).toContainText("001, 020");
    await page.goto("/projects/invented-mall");
    await expect(page.locator("main dl")).toContainText("Register number");
    await expect(page.locator("main dl dt", { hasText: "Register number" })).toHaveText("Register number");
    await expect(page.locator("main dl")).toContainText("006");
  });

  test("shows the summary when there is one and the padded register entries (R-9, R-10)", async ({ page }) => {
    await page.goto("/projects/invented-tower");
    await expect(page.locator("main")).toContainText("A made-up summary for the tower project.");
    await expect(page.locator("main figure img").first()).toHaveAttribute("alt", "An invented tower picture");
    expect(await page.locator("main figure img").first().getAttribute("srcset")).toMatch(/\.webp \d+w/);
    expect(await page.locator("main ul li").allTextContents()).toEqual(["001Invented Project 001", "020Invented Project 020"]);
    await expect(page.getByRole("heading", { name: "On our register" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See the full register" })).toHaveAttribute("href", "/register");
  });

  test("shows 'On our register' for a summary, for two or more entries and for one differently named entry, and not for one entry with the project's own name (R-10, AC-8)", async ({ page, request }) => {
    const heading = page.getByRole("heading", { name: "On our register" });
    // Summary and two entries.
    await page.goto("/projects/invented-tower");
    await expect(heading).toHaveCount(1);
    // No summary, two entries.
    await page.goto("/projects/invented-hall");
    await expect(page.locator("main")).not.toContainText("A made-up summary");
    await expect(heading).toHaveCount(1);
    // No summary, one entry with a different name.
    await page.goto("/projects/invented-station");
    await expect(heading).toHaveCount(1);
    await expect(page.locator("main ul li")).toHaveText(["008Invented Project 008"]);
    // No summary, one entry with the project's own name: the list is left out, the number stays in the facts.
    await page.goto("/projects/invented-mall");
    await expect(heading).toHaveCount(0);
    await expect(page.locator("main ul")).toHaveCount(0);
    await expect(page.locator("main dl")).toContainText("006");
    // Give that project a summary through the staff API: the list appears.
    const id = await findId(request, "projects", "slug", "invented-mall");
    try {
      await staffApi(request, "PATCH", `/api/projects/${id}`, { summary: "A made-up summary for the mall." });
      await page.goto("/projects/invented-mall");
      await expect(heading).toHaveCount(1);
    } finally {
      await staffApi(request, "PATCH", `/api/projects/${id}`, { summary: null });
    }
  });

  test("never shows the owner or contractor of an entry (R-9, R-16)", async ({ page }) => {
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

  test("shows the credit or the Rendering label in a navy tab on the hero photo, and nothing for an unmarked photo (AC-10)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/projects/invented-hall");
    const tab = page.locator("[data-hero='project'] figcaption[data-credit='tab']");
    await expect(tab).toContainText("Rendering");
    await expect(tab).toContainText("Example Studio");
    expect(await tab.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(8, 31, 49)");
    await page.goto("/projects/invented-tower");
    await expect(page.locator("[data-hero='project'] [data-credit]")).toHaveCount(0);
    // The credited airport project shows its long credit text in the tab without breaking the page.
    await page.goto("/projects/invented-airport");
    await expect(page.locator("[data-hero='project'] figcaption")).toContainText("Example Studio Extraordinarilylong");
  });

  test("at 390px the photo fills the top edge to edge and the name follows on navy, with the facts band below (R-9)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/projects/invented-tower");
    const figure = (await page.locator("[data-hero='project'] figure").boundingBox())!;
    expect(figure.x).toBe(0);
    expect(figure.width).toBe(390);
    expect(figure.height).toBeGreaterThan(844 * 0.55);
    const h1 = (await page.locator("h1").boundingBox())!;
    expect(h1.y).toBeGreaterThanOrEqual(figure.y + figure.height - 1);
    expect((await page.locator("[data-facts]").boundingBox())!.y).toBeGreaterThan(h1.y);
  });

  test("lights the facts band with the hero photo and hides the light from screen readers (R-16)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/projects/invented-tower");
    const light = page.locator("[data-facts] [data-light]");
    await expect(light).toHaveCount(1);
    await expect(light).toHaveAttribute("aria-hidden", "true");
    await expect(light.locator("img")).toHaveAttribute("alt", "");
    expect(await light.locator("img").getAttribute("srcset")).toBe(await page.locator("[data-hero='project'] figure img").getAttribute("srcset"));
    // The hero itself has no light.
    await expect(page.locator("[data-hero='project'] [data-light]")).toHaveCount(0);
  });

  test("ends with a link to the next project in /projects order, and the last project links to the first (R-11, AC-9)", async ({ page }) => {
    await page.goto("/projects/invented-tower");
    const next = page.locator("[data-next-project]");
    await expect(next.locator("h2 a")).toHaveText("Invented Hall Project");
    await expect(next.locator("h2 a")).toHaveAttribute("href", "/projects/invented-hall");
    await expect(next).toContainText("Next project");
    await expect(next).toContainText("Inventedville, Exampleland");
    // The last project (station) wraps to the first (tower).
    await page.goto("/projects/invented-station");
    await expect(page.locator("[data-next-project] h2 a")).toHaveAttribute("href", "/projects/invented-tower");
    // The next project's photo carries its own credit or Rendering label: hall is a rendering with a credit.
    await page.goto("/projects/invented-tower");
    const tab = page.locator("[data-next-project] figcaption[data-credit='tab']");
    await expect(tab).toContainText("Rendering");
    await expect(tab).toContainText("Example Studio");
    await page.goto("/projects/invented-hall");
    // The following project is the bridge, which has a credit but no rendering mark? (bridge is credited, not a rendering.)
    await expect(page.locator("[data-next-project] h2 a")).toHaveAttribute("href", "/projects/invented-bridge");
    await expect(page.locator("[data-next-project] figcaption")).not.toContainText("Rendering");
    // The whole block is one link: the name's link covers it.
    const block = (await page.locator("[data-next-project]").boundingBox())!;
    const link = page.locator("[data-next-project] h2 a");
    expect(await link.evaluate((el) => { const r = getComputedStyle(el, "::after"); return [r.position, r.top, r.left]; })).toEqual(["absolute", "0px", "0px"]);
    expect(block.width).toBeGreaterThan(1000);
  });

  test("has no next link with a single project (AC-9)", async ({ page, request }) => {
    // Delete every other project (restoring them afterwards is done by the seed of the next run), so work on a copy of the dataset through the API.
    const all = await staffApi(request, "GET", "/api/projects?limit=100&depth=0");
    const docs = all.docs as { id: number; slug: string; name: string; sector: string; location: string; photo: number; registerEntries: number[]; order: number; summary: string | null }[];
    const keep = "invented-tower";
    // Deleting a project drops it from the home page's featured list, so note that list by address and put it back.
    const home = await staffApi(request, "GET", "/api/globals/homepage?depth=1");
    const featuredSlugs: string[] = (home.featuredProjects ?? []).map((p: { slug: string }) => p.slug);
    try {
      for (const d of docs) if (d.slug !== keep) await staffApi(request, "DELETE", `/api/projects/${d.id}`);
      await page.goto("/projects/invented-tower");
      await expect(page.locator("[data-next-project]")).toHaveCount(0);
      await expect(page.locator("h1")).toHaveText("Invented Tower Project");
    } finally {
      for (const d of docs) {
        if (d.slug === keep) continue;
        await staffApi(request, "POST", "/api/projects", { slug: d.slug, name: d.name, sector: d.sector, location: d.location, photo: d.photo, registerEntries: d.registerEntries, order: d.order, summary: d.summary });
      }
      const ids = await Promise.all(featuredSlugs.map((slug) => findId(request, "projects", "slug", slug)));
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: ids });
    }
    await page.goto("/projects/invented-tower");
    await expect(page.locator("[data-next-project]")).toHaveCount(1);
  });

  test("answers an unknown address with the 404 page and status 404 (AC-12)", async ({ page, request }) => {
    expect((await request.get("/projects/no-such-project")).status()).toBe(404);
    await page.goto("/projects/no-such-project");
    await expect(page.locator("h1")).toHaveText("Page not found");
    await expect(page.locator("header .aj-brand")).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to the home page" })).toBeVisible();
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    for (const slug of ["bridge", "tower", "mall", "hall"]) expect(await problemsAtAllSizes(page, `/projects/invented-${slug}`), slug).toEqual([]);
  });
});
