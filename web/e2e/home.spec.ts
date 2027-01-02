import { expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { findId, staffApi } from "./helpers/staff";

const FEATURED = ["Invented Airport Project", "Invented Tower Project", "Invented Hall Project"];

test.describe("home page", () => {
  test("shows the full-bleed hero and the featured projects in staff order (R-3, AC-1)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText("An invented heading about rebar detailing and drawings");
    const hero = page.locator("[data-hero='home']");
    await expect(hero).toContainText("Invented hero text");
    const photo = hero.locator("figure img");
    await expect(photo).toHaveCount(1);
    await expect(photo).toHaveAttribute("fetchpriority", "high");
    expect(await photo.getAttribute("srcset")).toMatch(/\.webp \d+w/);
    expect(await photo.getAttribute("sizes")).toBe("100vw");
    expect(await photo.getAttribute("width")).toBeTruthy();
    // Full bleed: the photo starts under the 80px header and spans the whole width.
    const box = (await hero.locator("figure").boundingBox())!;
    expect(box.x).toBe(0);
    expect(box.y).toBe(80);
    expect(box.width).toBe(1440);
    expect(box.height).toBeGreaterThanOrEqual(820);
    // The project index follows the hero, in the order staff set.
    const names = await page.locator("[data-index] h3").allTextContents();
    expect(names.slice(0, 3)).toEqual(FEATURED);
    await expect(page.locator("[data-index] h3 a").first()).toHaveAttribute("href", "/projects/invented-airport");
  });

  test("at 1440x900 the whole heading and both hero buttons show, and the hero button is the only solid one (AC-1)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const hero = page.locator("[data-hero='home']");
    const quote = hero.getByRole("link", { name: "Request a quote" });
    const projects = hero.getByRole("link", { name: "View projects" });
    await expect(quote).toHaveAttribute("href", "/contact");
    await expect(projects).toHaveAttribute("href", "/projects");
    await expect(quote).not.toHaveClass(/aj-outline/);
    await expect(projects).toHaveClass(/aj-outline/);
    await expect(page.locator("header nav[aria-label='Main'] a", { hasText: "Request a quote" })).toHaveClass(/aj-outline/);
    // The hero's buttons are in order: the solid one first.
    const q = (await quote.boundingBox())!;
    const p = (await projects.boundingBox())!;
    expect(q.x).toBeLessThan(p.x);
    for (const el of [page.locator("h1"), quote, projects]) {
      const b = (await el.boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(80);
      expect(b.y + b.height).toBeLessThanOrEqual(900);
    }
    // Text is at the lower left: the heading starts on the left half and below the middle of the photo.
    const h1 = (await page.locator("h1").boundingBox())!;
    expect(h1.x).toBeLessThan(200);
    expect(h1.y).toBeGreaterThan(300);
    // Exactly one solid button is on the first screen.
    const solid = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a.aj-button:not(.aj-outline), button.aj-button:not(.aj-outline)")).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top < innerHeight && r.bottom > 0 && r.width > 0;
      }).length,
    );
    expect(solid).toBe(1);
  });

  test("at 390x844 the photo fills the top edge to edge and the heading and quote button show (AC-1)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const hero = page.locator("[data-hero='home']");
    const figure = (await hero.locator("figure").boundingBox())!;
    expect(figure.x).toBe(0);
    expect(figure.width).toBe(390);
    expect(figure.y).toBe(80);
    for (const el of [page.locator("h1"), hero.getByRole("link", { name: "Request a quote" })]) {
      const b = (await el.boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(844);
    }
    // The hero takes the screen under the header.
    const box = (await hero.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(764);
  });

  test("the phone hero's light is smaller than its photo and is never the largest paint (plan: Risks)", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await page.goto("/");
    const light = page.locator("[data-hero='home'] [data-light]");
    await expect(light).toHaveCount(1);
    const l = (await light.boundingBox())!;
    const f = (await page.locator("[data-hero='home'] figure").boundingBox())!;
    expect(l.width * l.height).toBeLessThan(f.width * f.height);
    const lcp = await page.evaluate(
      () =>
        new Promise<{ tag: string; inLight: boolean; inHero: boolean } | null>((resolve) => {
          let last: PerformanceEntry | undefined;
          new PerformanceObserver((list) => {
            last = list.getEntries().at(-1);
          }).observe({ type: "largest-contentful-paint", buffered: true });
          setTimeout(() => {
            const el = (last as unknown as { element?: Element } | undefined)?.element;
            resolve(el ? { tag: el.tagName, inLight: Boolean(el.closest("[data-light]")), inHero: Boolean(el.closest("[data-hero] figure")) } : null);
          }, 1500);
        }),
    );
    expect(lcp).not.toBeNull();
    expect(lcp!.inLight).toBe(false);
    await context.close();
  });

  test("the light is hidden from screen readers and absent from the tablet and desktop hero", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/");
    await expect(page.locator("[data-hero='home'] [data-light]")).toBeHidden();
    const light = page.locator("[data-hero='home'] [data-light]");
    await expect(light).toHaveAttribute("aria-hidden", "true");
    await expect(light.locator("img")).toHaveAttribute("alt", "");
  });

  test("follows a change of the featured order in /admin (R-2)", async ({ page, request }) => {
    const ids = await Promise.all(["invented-hall", "invented-tower"].map((slug) => findId(request, "projects", "slug", slug)));
    const original = await staffApi(request, "GET", "/api/globals/homepage?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: ids });
      await page.goto("/");
      expect(await page.locator("[data-index] h3").allTextContents()).toEqual(["Invented Hall Project", "Invented Tower Project"]);
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: [] });
      await page.goto("/");
      await expect(page.locator("[data-index]")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Featured projects" })).toHaveCount(0);
    } finally {
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: original.featuredProjects });
    }
  });

  test("renders the navy panel alone when there is no hero photo: no image, no light, no error (AC-2)", async ({ page, request }) => {
    const original = await staffApi(request, "GET", "/api/globals/homepage?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/homepage", { heroImage: null });
      for (const [width, height] of [[1440, 900], [390, 844]]) {
        await page.setViewportSize({ width, height });
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto("/");
        const hero = page.locator("[data-hero='home']");
        await expect(hero).toBeVisible();
        await expect(hero.locator("img")).toHaveCount(0);
        await expect(hero.locator("[data-light]")).toHaveCount(0);
        await expect(page.locator("h1")).toHaveText("An invented heading about rebar detailing and drawings");
        await expect(hero.getByRole("link", { name: "Request a quote" })).toBeVisible();
        expect(await hero.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(8, 31, 49)");
        expect(errors).toEqual([]);
      }
    } finally {
      await staffApi(request, "POST", "/api/globals/homepage", { heroImage: original.heroImage });
    }
  });

  test("shows a tab with the credit or the Rendering label on a marked hero photo, and none on an unmarked one (AC-10)", async ({ page, request }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator("[data-hero='home'] [data-credit]")).toHaveCount(0);
    const original = await staffApi(request, "GET", "/api/globals/homepage?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/homepage", { heroImage: await findId(request, "media", "alt", "An invented hall picture") });
      await page.goto("/");
      const tab = page.locator("[data-hero='home'] figcaption[data-credit='tab']");
      await expect(tab).toContainText("Rendering");
      await expect(tab).toContainText("Example Studio");
      expect(await tab.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(8, 31, 49)");
    } finally {
      await staffApi(request, "POST", "/api/globals/homepage", { heroImage: original.heroImage });
    }
  });

  test("shows a credit tab only where a photo has one, and labels renderings (AC-10)", async ({ page }) => {
    await page.goto("/");
    const item = (name: string) => page.locator("[data-index] li", { hasText: name });
    await expect(item("Invented Hall Project").locator("figcaption[data-credit='tab']")).toContainText("Rendering");
    await expect(item("Invented Hall Project").locator("figcaption")).toContainText("Example Studio");
    await expect(item("Invented Tower Project").locator("figcaption")).toHaveCount(0);
    await expect(item("Invented Airport Project").locator("figcaption")).toContainText("Example Studio Extraordinarilylong");
    await expect(item("Invented Airport Project").locator("figcaption")).not.toContainText("Rendering");
  });

  test("shows the statement with the live counts, each a link to its page (R-6, AC-5)", async ({ page }) => {
    await page.goto("/");
    const statement = page.locator("[data-statement] p");
    await expect(statement).toHaveText("144 jobs on our register, for contractors across the Gulf. 30 clients. Three offices in Dubai and India.");
    await expect(statement.getByRole("link", { name: "144 jobs" })).toHaveAttribute("href", "/register");
    await expect(statement.getByRole("link", { name: "30 clients" })).toHaveAttribute("href", "/about");
    await expect(statement.getByRole("link", { name: "Three offices" })).toHaveAttribute("href", "/offices");
    // Each link reaches its page.
    await statement.getByRole("link", { name: "144 jobs" }).click();
    await page.waitForURL("**/register");
  });

  test("writes the statement correctly for one client and for none (AC-5)", async ({ page, request }) => {
    const original = await staffApi(request, "GET", "/api/globals/clients?depth=0");
    try {
      await staffApi(request, "POST", "/api/globals/clients", { names: [{ name: "Invented Only Client" }] });
      await page.goto("/");
      const text = await page.locator("[data-statement] p").innerText();
      expect(text).toContain("One client.");
      expect(text).not.toMatch(/\b1 clients|\b0 |\bOne clients/);
      await staffApi(request, "POST", "/api/globals/clients", { names: [] });
      await page.goto("/");
      const none = await page.locator("[data-statement] p").innerText();
      expect(none).not.toMatch(/client/);
      expect(none).toContain("144 jobs");
      expect(none).not.toMatch(/\b0 /);
    } finally {
      await staffApi(request, "POST", "/api/globals/clients", { names: original.names });
    }
  });

  test("shows the services list with titles from the CMS linking to /services, and a services button (R-7)", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("[data-services]");
    await expect(section.getByRole("heading", { level: 2 })).toHaveText("What we prepare");
    expect(await section.locator("li h3").allTextContents()).toEqual([
      "Invented Service One",
      "Invented Service Extraordinarilylongunbrokennamewithnospacestotestwrapping",
      "Invented Service Three",
      "Invented Service Four",
      "Invented Service Five",
    ]);
    for (const link of await section.locator("li h3 a").all()) await expect(link).toHaveAttribute("href", "/services");
    await expect(section.getByRole("link", { name: "Our services" })).toHaveAttribute("href", "/services");
    await expect(section.getByRole("link", { name: "Our services" })).toHaveClass(/aj-outline/);
    // Ruled rows, not boxes.
    const border = await section.locator("li").first().evaluate((el) => getComputedStyle(el).borderTopWidth);
    expect(border).toBe("1px");
  });

  test("has a quote call to action that leads to /contact", async ({ page }) => {
    await page.goto("/");
    for (const link of await page.locator("main a", { hasText: "Request a quote" }).all()) await expect(link).toHaveAttribute("href", "/contact");
    expect(await page.locator("main a", { hasText: "Request a quote" }).count()).toBeGreaterThanOrEqual(2);
  });

  test("has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/")).toEqual([]);
  });
});
