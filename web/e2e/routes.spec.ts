import { type Page, expect, test } from "@playwright/test";
import { problemsAtAllSizes } from "./helpers/layout";

const PROJECT_SLUGS = ["tower", "hall", "bridge", "plant", "airport", "mall", "hotel", "station"].map((k) => `invented-${k}`);
/** Every route in R-1, with every project address (the invented dataset has eight). */
const ROUTES = ["/", "/services", "/projects", ...PROJECT_SLUGS.map((s) => `/projects/${s}`), "/register", "/team", "/offices", "/about", "/contact"];
const NOT_FOUND = "/no-such-page";

/** Links on the open page that stay on the site (no phone, mail or other sites), as paths without a hash. */
async function internalLinks(page: Page): Promise<string[]> {
  return page.$$eval("a[href]", (as) =>
    as
      .map((a) => a.getAttribute("href")!)
      .filter((h) => h.startsWith("/") && !h.startsWith("//"))
      .map((h) => h.split("#")[0].split("?")[0]),
  );
}

test.describe("every route", () => {
  for (const route of ROUTES) {
    test(`${route}: 200, served from the build, noindex, one h1, alt text, sized images`, async ({ page, request }) => {
      // After a content edit the next visit rebuilds the page (MISS); the visit after that is served from cache.
      await request.get(route);
      const res = await request.get(route);
      expect(res.status()).toBe(200);
      expect(res.headers()["x-nextjs-cache"], "served from cache").toBe("HIT");
      expect(res.headers()["cache-control"]).toContain("s-maxage=31536000");
      expect(res.headers()["x-robots-tag"]).toContain("noindex");

      await page.goto(route);
      expect(await page.locator("meta[name='robots']").evaluateAll((els) => els.map((e) => e.getAttribute("content")))).toEqual(["noindex, nofollow"]);
      await expect(page.locator("h1")).toHaveCount(1);
      expect(((await page.locator("h1").textContent()) ?? "").trim()).not.toBe("");
      expect(((await page.title()) ?? "").trim()).not.toBe("");
      expect(await page.locator("meta[name='description']").getAttribute("content")).toBeTruthy();

      for (const img of await page.locator("img").all()) {
        const alt = await img.getAttribute("alt");
        // Empty alt text is allowed only on the blurred light copies, which are hidden from screen readers (ALEF-019 R-16).
        const hiddenLight = await img.evaluate((el) => Boolean(el.closest("[aria-hidden='true'][data-light]")));
        if (hiddenLight) expect(alt, "alt of a light copy").toBe("");
        else expect(alt && alt.trim(), `alt of ${await img.getAttribute("src")}`).toBeTruthy();
        expect(await img.getAttribute("width")).toBeTruthy();
        expect(await img.getAttribute("height")).toBeTruthy();
        const src = (await img.getAttribute("src"))!;
        if (src.startsWith("/api/media/file/")) {
          // A sized file (name ends -WIDTHxHEIGHT.webp), never the original upload.
          expect(src).toMatch(/-\d+x\d+\.webp$/);
          expect(await img.getAttribute("srcset")).toMatch(/\d+w/);
          expect(await img.getAttribute("sizes")).toBeTruthy();
        }
      }
    });

    test(`${route}: every interactive element can be reached and seen by keyboard (AC-13)`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route);
      const wanted = await page.evaluate(() => {
        const visible = (el: Element) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !el.closest("[aria-hidden='true'], dialog:not([open])");
        };
        return Array.from(document.querySelectorAll("a[href], button, input, select, textarea")).filter((el) => visible(el) && el.getAttribute("tabindex") !== "-1").length;
      });
      const focused = new Set<string>();
      let withoutOutline = 0;
      for (let i = 0; i < wanted + 4; i++) {
        await page.keyboard.press("Tab");
        const info = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          const cs = getComputedStyle(el);
          const id = `${el.tagName}|${el.getAttribute("href") ?? el.id ?? ""}|${Math.round(el.getBoundingClientRect().top + scrollY)}|${Math.round(el.getBoundingClientRect().left)}`;
          const r = el.getBoundingClientRect();
          return { id, outline: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2, onScreen: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth };
        });
        if (!info) continue;
        focused.add(info.id);
        expect(info.onScreen, `${info.id} scrolled into view`).toBe(true);
        if (!info.outline) withoutOutline++;
      }
      expect(focused.size, "distinct elements reached by Tab").toBeGreaterThanOrEqual(wanted);
      expect(withoutOutline, "focused elements without a visible outline").toBe(0);
    });

    test(`${route}: no layout problems at any of the eight sizes (AC-21)`, async ({ page }) => {
      expect(await problemsAtAllSizes(page, route)).toEqual([]);
    });
  }

  test("the 404 page has no layout problems at any of the eight sizes (AC-21)", async ({ page }) => {
    expect(await problemsAtAllSizes(page, NOT_FOUND)).toEqual([]);
  });
});

test.describe("reaching every route from the home page (AC-18)", () => {
  test("following links in the header, footer and /projects reaches every route", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const seen = new Set<string>();
    const queue = ["/"];
    while (queue.length) {
      const path = queue.shift()!;
      if (seen.has(path)) continue;
      seen.add(path);
      await page.goto(path);
      for (const link of await internalLinks(page)) {
        if (!seen.has(link) && !link.startsWith("/admin") && !link.startsWith("/api") && !link.startsWith("/brand")) queue.push(link);
      }
    }
    for (const route of ROUTES) expect(seen, route).toContain(route);
  });

  test("the Request a quote button on every page leads to /contact", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of [...ROUTES, NOT_FOUND]) {
      await page.goto(route);
      await expect(page.locator("header nav[aria-label='Main'] a.aj-button"), route).toHaveAttribute("href", "/contact");
      // The header button is outlined on every page: the hero or the quote band owns the solid one (ALEF-019 R-1).
      await expect(page.locator("header nav[aria-label='Main'] a.aj-button"), route).toHaveClass(/aj-outline/);
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/about");
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.locator("dialog[open] a.aj-button")).toHaveAttribute("href", "/contact");
  });
});
