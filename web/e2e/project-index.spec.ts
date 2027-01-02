import { type Page, expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";
import { findId, staffApi } from "./helpers/staff";

/** How long a page may still be old after a save: the second refresh runs 3 seconds after it (src/cms/refresh.ts), plus a margin. */
const REFRESH_SETTLE_MS = 8000;

const FEATURED = ["Invented Airport Project", "Invented Tower Project", "Invented Hall Project", "Invented Bridge"];

/**
 * What a visitor can really see in the project index: which item photos and which light copies are
 * drawn. Hidden means display none, visibility hidden, fully transparent or clipped away, so the
 * count is of pictures a person would see, not of elements in the page.
 */
async function visibleCounts(page: Page) {
  return page.evaluate(() => {
    const drawn = (el: Element) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility !== "visible" || parseFloat(cs.opacity) === 0) return false;
      if (cs.clipPath !== "none" && cs.clipPath !== "inset(0px)") return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const items = Array.from(document.querySelectorAll("[data-index] li"));
    const photos = items.map((li) => (li.querySelector("figure") ? drawn(li.querySelector("figure")!) : false));
    const lights = items.map((li) => (li.querySelector("[data-light]") ? drawn(li.querySelector("[data-light]")!) : false));
    return { photos, lights, items: items.length };
  });
}

/** Which item is the only one with a drawn photo (its index), or -1 when the count is not exactly one. */
const onlyPhoto = (c: { photos: boolean[] }) => (c.photos.filter(Boolean).length === 1 ? c.photos.indexOf(true) : -1);

/** Moves the mouse over the name of item `n` (0-based). */
async function hover(page: Page, n: number) {
  const link = page.locator("[data-index] li h3 a").nth(n);
  await link.scrollIntoViewIfNeeded();
  const box = (await link.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
}

/** Tabs until the name link of item `n` has focus, by keyboard. */
async function focusName(page: Page, n: number) {
  const target = await page.locator("[data-index] li h3 a").nth(n).getAttribute("href");
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    if ((await page.evaluate(() => (document.activeElement as HTMLAnchorElement | null)?.getAttribute("href") ?? "")) === target) return;
  }
  throw new Error(`could not focus item ${n} by keyboard`);
}

/**
 * These tests count which photo is drawn after a change, so they run with reduced motion, where the
 * index switches at once. The animated switch is measured in motion.spec.ts.
 */
test.use({ reducedMotion: "reduce" });

test.describe("home project index (ALEF-019 R-4, R-5)", () => {
  test("lists the featured projects in staff order as links, with the all-projects link and its count below (AC-3)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const section = page.locator("[data-index]");
    await expect(section.getByRole("heading", { level: 2 })).toHaveText("Featured projects");
    const names = await section.locator("li h3").allTextContents();
    expect(names.slice(0, 3)).toEqual(FEATURED.slice(0, 3));
    expect(names).toHaveLength(4);
    await expect(section.locator("li h3 a").first()).toHaveAttribute("href", "/projects/invented-airport");
    await expect(section.locator("li").first()).toContainText("Inventedville, Exampleland");
    const all = section.getByRole("link", { name: "See all 8 projects" });
    await expect(all).toHaveAttribute("href", "/projects");
    const last = (await section.locator("li h3").last().boundingBox())!;
    expect((await all.boundingBox())!.y).toBeGreaterThan(last.y + last.height - 1);
  });

  test("shows only the first photo and its light when nothing is hovered or focused (AC-3)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.mouse.move(2, 2);
    const c = await visibleCounts(page);
    expect(c.photos).toEqual([true, false, false, false]);
    expect(c.lights).toEqual([true, false, false, false]);
  });

  test("hovering a name shows only that photo, its credit and its light (AC-3)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    for (const n of [2, 1, 3, 0]) {
      await hover(page, n);
      const c = await visibleCounts(page);
      expect(onlyPhoto(c), `hover ${n}`).toBe(n);
      expect(c.lights.filter(Boolean).length).toBe(1);
      expect(c.lights.indexOf(true)).toBe(n);
    }
    // The hovered photo's credit is in its tab: the hall photo is a rendering with a credit.
    await hover(page, 2);
    const tab = page.locator("[data-index] li").nth(2).locator("figcaption[data-credit='tab']");
    await expect(tab).toContainText("Rendering");
    await expect(tab).toContainText("Example Studio");
  });

  test("keyboard focus shows its photo when nothing is hovered, and hover wins over focus (AC-3)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.mouse.move(2, 2);
    await focusName(page, 1);
    expect(onlyPhoto(await visibleCounts(page)), "focus 1").toBe(1);
    // Hover another item while item 1 keeps focus: the hovered one is shown, and it is the only one.
    await hover(page, 3);
    const both = await visibleCounts(page);
    expect(onlyPhoto(both), "hover 3 with focus on 1").toBe(3);
    expect(both.lights.filter(Boolean).length).toBe(1);
    expect(both.lights.indexOf(true)).toBe(3);
    // Moving the mouse away hands the photo back to the focused item.
    await page.mouse.move(2, 2);
    expect(onlyPhoto(await visibleCounts(page)), "focus again").toBe(1);
  });

  test("a mouse click focus does not take the photo from the first item: only keyboard focus counts", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.mouse.move(2, 2);
    await page.locator("[data-index] .all a, [data-index] p a").first().focus();
    expect(onlyPhoto(await visibleCounts(page))).toBe(0);
  });

  test("a touch device at 1440px gets the stack: every photo, no light (AC-4)", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto("/");
    const c = await visibleCounts(page);
    expect(c.photos).toEqual([true, true, true, true]);
    expect(c.lights.some(Boolean)).toBe(false);
    await context.close();
  });

  test("under 64rem wide, even with a mouse, every photo shows in a stack with no light (AC-4)", async ({ page }) => {
    for (const width of [390, 768, 1000]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const c = await visibleCounts(page);
      expect(c.photos, `${width}px`).toEqual([true, true, true, true]);
      expect(c.lights.some(Boolean), `${width}px`).toBe(false);
    }
    // A phone stacks them one per row; a tablet puts two side by side.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const tops = await page.locator("[data-index] li").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(4);
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/");
    const tops2 = await page.locator("[data-index] li").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops2).size).toBe(2);
  });

  test("the list sits on the left and the photo beside it on the right, and the photo stays in view while the list scrolls (plan)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const row = (await page.locator("[data-index] li h3").first().boundingBox())!;
    const photo = (await page.locator("[data-index] li figure").first().boundingBox())!;
    expect(row.x).toBeLessThan(photo.x);
    expect(photo.x).toBeGreaterThan(600);
    expect(photo.x + photo.width).toBeCloseTo(1320, 0);
    expect(photo.height).toBe(560);
    // The four rows are as tall as the photo, so they share its height between them.
    const rowTop = (await page.locator("[data-index] li h3").first().boundingBox())!;
    const lastRow = (await page.locator("[data-index] li h3").last().boundingBox())!;
    expect(rowTop.y).toBeGreaterThan(photo.y - 1);
    expect(lastRow.y + lastRow.height).toBeLessThan(photo.y + 560);
  });

  test("works with 0, 1, 4 and 9 featured projects, set through the staff API and put back (AC-4)", async ({ page, request }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const original = await staffApi(request, "GET", "/api/globals/homepage?depth=0");
    const slugs = ["tower", "hall", "bridge", "plant", "airport", "mall", "hotel", "station"].map((k) => `invented-${k}`);
    const ids = await Promise.all(slugs.map((slug) => findId(request, "projects", "slug", slug)));
    const source = await staffApi(request, "GET", `/api/projects/${ids[0]}?depth=0`);
    let ninth: number | undefined;
    try {
      // Zero: the section and its heading are absent.
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: [] });
      await page.goto("/");
      // A page is refreshed right after a save and again 3 seconds later, so look again for up to that long (src/cms/refresh.ts).
      await expect.poll(async () => (await page.reload(), await page.locator("[data-index]").count()), { message: "0 featured", timeout: REFRESH_SETTLE_MS }).toBe(0);
      await expect(page.getByRole("heading", { name: "Featured projects" })).toHaveCount(0);
      // One, four and nine (the ninth is created here and deleted at the end).
      const created = await staffApi(request, "POST", "/api/projects", {
        slug: "invented-ninth",
        name: "Invented Ninth Project",
        sector: "Retail",
        location: "Nowhere",
        photo: source.photo,
        registerEntries: source.registerEntries,
      });
      ninth = created.doc.id;
      for (const n of [1, 4, 9]) {
        await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: [...ids, ninth!].slice(0, n) });
        await page.goto("/");
        await expect.poll(async () => (await page.reload(), (await visibleCounts(page)).items), { message: `${n} featured`, timeout: REFRESH_SETTLE_MS }).toBe(n);
        const c = await visibleCounts(page);
        expect(c.photos.filter(Boolean).length, `${n} featured: one photo`).toBe(1);
        expect(c.lights.filter(Boolean).length, `${n} featured: one light`).toBe(1);
        await page.mouse.move(2, 2);
        await hover(page, n - 1);
        expect(onlyPhoto(await visibleCounts(page)), `${n} featured: hover the last`).toBe(n - 1);
        if (n === 9) {
          // With a list taller than the photo, the photo stays in view beside the rows that are on screen.
          const photo = (await page.locator("[data-index] li figure").nth(8).boundingBox())!;
          const row = (await page.locator("[data-index] li h3").nth(8).boundingBox())!;
          expect(row.y + row.height / 2).toBeGreaterThan(photo.y);
          expect(row.y + row.height / 2).toBeLessThan(photo.y + photo.height);
          expect(photo.y + photo.height).toBeGreaterThan(300);
        }
        // Touch: all of them in a stack.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/");
        expect((await visibleCounts(page)).photos.filter(Boolean).length, `${n} featured on a phone`).toBe(n);
        await page.setViewportSize({ width: 1440, height: 900 });
      }
    } finally {
      await staffApi(request, "POST", "/api/globals/homepage", { featuredProjects: original.featuredProjects });
      if (ninth) await staffApi(request, "DELETE", `/api/projects/${ninth}`);
    }
  });

  test("a light needs the browser to support masks, and it is hidden from screen readers with empty alt text (R-16)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const lights = page.locator("[data-index] [data-light]");
    await expect(lights).toHaveCount(4);
    for (const light of await lights.all()) {
      await expect(light).toHaveAttribute("aria-hidden", "true");
      await expect(light.locator("img")).toHaveAttribute("alt", "");
      await expect(light.locator("img")).toHaveAttribute("loading", "lazy");
    }
    expect(await lights.first().evaluate((el) => getComputedStyle(el).maskImage)).not.toBe("none");
    // The light copies reuse the photo's own file, so the page fetches nothing extra for them.
    const photoSrc = await page.locator("[data-index] li figure img").first().getAttribute("srcset");
    expect(await lights.first().locator("img").getAttribute("srcset")).toBe(photoSrc);
    expect(await lights.first().locator("img").getAttribute("sizes")).toBe(await page.locator("[data-index] li figure img").first().getAttribute("sizes"));
  });

  test("has no layout problems at any of the eight sizes (AC-15)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, "/")).toEqual([]);
  });
});
