import { expect, test } from "@playwright/test";

/**
 * AC-21, rendered side: on every route at 390, 768 and 1440px, each visible line of text has a
 * font size and line height from the R-2 scale for that width, and the heading of each kind is the
 * size it should be. The source side (no spacing or font off the grid in our CSS) is
 * `tests/css-scale.test.ts`. Sizes are in px at the base root (16px), which all three widths use.
 */
const PROJECT_SLUGS = ["tower", "hall", "bridge", "plant", "airport", "mall", "hotel", "station"].map((k) => `invented-${k}`);
const ROUTES = ["/", "/services", "/projects", ...PROJECT_SLUGS.map((s) => `/projects/${s}`), "/register", "/team", "/offices", "/about", "/contact", "/no-such-page"];

type Pair = [number, number];
type Scale = Record<"hero" | "page" | "section" | "sub" | "lead" | "body" | "ui" | "small" | "quote" | "company" | "phone", Pair>;

const SCALE: Record<number, Scale> = {
  390: { hero: [40, 48], page: [40, 48], section: [32, 40], sub: [24, 32], lead: [18, 28], body: [16, 24], ui: [16, 24], small: [14, 20], quote: [32, 40], company: [20, 32], phone: [24, 32] },
  768: { hero: [48, 56], page: [40, 48], section: [40, 48], sub: [24, 32], lead: [20, 32], body: [18, 28], ui: [16, 24], small: [14, 20], quote: [40, 48], company: [20, 32], phone: [24, 32] },
  1440: { hero: [64, 72], page: [48, 56], section: [48, 56], sub: [32, 40], lead: [20, 32], body: [18, 28], ui: [16, 24], small: [14, 20], quote: [40, 48], company: [20, 32], phone: [24, 32] },
};

/** Every visible line of text: the tag and class of its element, its size, line height, and the element's heading level if any. */
async function textStyles(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const out: { name: string; size: number; line: number; tag: string }[] = [];
    const hidden = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === "none" || cs.visibility === "hidden" || cs.clipPath === "inset(50%)") return true;
      }
      return false;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !(n.textContent ?? "").trim() || el.closest("script, style, noscript, template, option") || hidden(el)) continue;
      const cs = getComputedStyle(el);
      out.push({ name: `<${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className ? "." + el.className.split(/\s+/)[0] : ""}> "${(n.textContent ?? "").trim().slice(0, 24)}"`, size: parseFloat(cs.fontSize), line: parseFloat(cs.lineHeight), tag: el.tagName.toLowerCase() });
    }
    return out;
  });
}

for (const width of [390, 768, 1440]) {
  test.describe(`type scale at ${width}px (AC-21)`, () => {
    for (const route of ROUTES) {
      test(`${route}: every line of text is on the scale`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        const scale = SCALE[width];
        const allowed = new Set(Object.values(scale).map(([s, l]) => `${s}/${l}`));
        const offenders = (await textStyles(page)).filter((t) => !allowed.has(`${t.size}/${t.line}`)).map((t) => `${t.name} ${t.size}/${t.line}`);
        expect(offenders, `${route} at ${width}px`).toEqual([]);

        // Each kind of heading has its own size.
        const h1 = await page.locator("h1").evaluate((el) => [parseFloat(getComputedStyle(el).fontSize), parseFloat(getComputedStyle(el).lineHeight)]);
        const isHero = route === "/" || route.startsWith("/projects/invented-");
        expect(h1, `${route} h1`).toEqual(isHero ? scale.hero : scale.page);
        for (const h2 of await page.locator("main h2").all()) {
          const pair = await h2.evaluate((el) => [parseFloat(getComputedStyle(el).fontSize), parseFloat(getComputedStyle(el).lineHeight)]);
          const text = (await h2.textContent())!.trim();
          const kinds = Object.values(scale).map(([s, l]) => `${s}/${l}`);
          expect(kinds, `${route} h2 "${text.slice(0, 20)}"`).toContain(`${pair[0]}/${pair[1]}`);
        }
        for (const button of await page.locator("main a.aj-button, main button.aj-button").all()) {
          if (!(await button.isVisible())) continue;
          const pair = await button.evaluate((el) => [parseFloat(getComputedStyle(el).fontSize), parseFloat(getComputedStyle(el).lineHeight)]);
          expect(pair, `${route} button`).toEqual(scale.ui);
        }
      });
    }

    test("the named sizes: body, lead, page and section headings, quote band, footer and the credit tab", async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const scale = SCALE[width];
      const pair = (selector: string) => page.locator(selector).first().evaluate((el) => [parseFloat(getComputedStyle(el).fontSize), parseFloat(getComputedStyle(el).lineHeight)]);
      await page.goto("/services");
      expect(await pair("body"), "body").toEqual(scale.body);
      expect(await pair(".aj-intro p"), "lead").toEqual(scale.lead);
      expect(await pair("[data-rows] h2"), "a service title is a subheading").toEqual(scale.sub);
      expect(await pair("main section.aj-blue h2"), "quote band title").toEqual(scale.quote);
      expect(await pair("footer p"), "footer company name").toEqual(scale.company);
      expect(await pair("footer a[href^='tel:']"), "footer phone").toEqual(scale.phone);
      expect(await pair("footer .aj-caption"), "footer copyright").toEqual(scale.small);
      await page.goto("/about");
      expect(await pair("main h2"), "a section title").toEqual(scale.section);
      await page.goto("/projects/invented-hall");
      expect(await pair("[data-hero] figcaption"), "credit tab").toEqual(scale.small);
      expect(await pair("[data-facts] dd"), "a fact").toEqual(scale.lead);
      expect(await pair("[data-next-project] h2"), "next project name").toEqual(scale.section);
      await page.goto("/");
      expect(await pair("[data-statement] p"), "counts sentence").toEqual(scale.section);
      expect(await pair("[data-index] h3"), "project name in the index").toEqual(scale.sub);
    });
  });
}
