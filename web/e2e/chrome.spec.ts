import { type Page, expect, test } from "@playwright/test";

const PHONE = "+000 0 000 0001";

/** Computed pixel values the scaling tests compare, read from the open page. */
async function metrics(page: Page) {
  return page.evaluate(() => {
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const body = parseFloat(getComputedStyle(document.body).fontSize);
    const container = document.querySelector("main .aj-container, header .aj-container") as HTMLElement;
    const logos = Array.from(document.querySelectorAll("header .aj-brand img")).map((i) => i.getBoundingClientRect().height);
    return { root, body, container: container.getBoundingClientRect().width, logos };
  });
}

test.describe("header and footer", () => {
  test("header shows both logos, the four links and the quote button, and no Samples link (AC-17)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const logos = page.locator("header .aj-brand img");
    await expect(logos).toHaveCount(2);
    await expect(logos.nth(0)).toHaveAttribute("alt", "ALEF Architectural & Cadding Services");
    await expect(logos.nth(1)).toHaveAttribute("alt", "Jasper International Engineering Consultants");
    for (const logo of await logos.all()) {
      expect(await logo.getAttribute("width")).toBeTruthy();
      expect(await logo.getAttribute("height")).toBeTruthy();
    }
    const links = page.locator("header nav[aria-label='Main'] a");
    expect(await links.allTextContents()).toEqual(["Services", "Projects", "Our team", "Offices", "Request a quote"]);
    expect(await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")))).toEqual(["/services", "/projects", "/team", "/offices", "/contact"]);
    await expect(page.getByText("Samples")).toHaveCount(0);
    await expect(page.locator("header a[href='/']")).toHaveCount(1);
  });

  test("the inline nav shows from 1024px and fits on one row; below that it is hidden", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/");
    const nav = page.locator("header nav[aria-label='Main']");
    await expect(nav).toBeVisible();
    // One row: every link has the same vertical centre (the button is taller, so tops differ).
    const centres = await nav.locator("a").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)));
    expect(new Set(centres).size).toBe(1);
    const header = await page.locator("header .aj-header").boundingBox();
    expect(header!.height).toBeLessThan(110);
    await page.setViewportSize({ width: 1023, height: 768 });
    await expect(nav).toBeHidden();
  });

  test("footer shows both full company names, the phone and text from settings, and links to /about and /register (AC-17)", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    await expect(footer).toContainText("ALEF Architectural & Cadding Services");
    await expect(footer).toContainText("Jasper International Engineering Consultants");
    await expect(footer).toContainText(PHONE);
    await expect(footer).toContainText("Invented footer text, a sentence or two long.");
    await expect(footer.locator("a[href='tel:+00000000001']")).toHaveCount(1);
    await expect(footer.locator("a[href='/about']")).toHaveCount(1);
    await expect(footer.locator("a[href='/register']")).toHaveCount(1);
    await expect(footer).toHaveClass(/aj-dark/);
  });

  test("the footer divider and copyright line span the full content width at every size (Q-3)", async ({ page }) => {
    for (const width of [375, 768, 1440, 1920, 3840]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const { line, content } = await page.evaluate(() => {
        const copyright = document.querySelector("footer .aj-container > p:last-child") as HTMLElement;
        const container = document.querySelector("footer .aj-container") as HTMLElement;
        const cs = getComputedStyle(container);
        const box = container.getBoundingClientRect();
        return {
          line: copyright.getBoundingClientRect().width,
          content: box.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
        };
      });
      expect(Math.abs(line - content), `footer line at ${width}px`).toBeLessThan(2);
    }
  });

  test("the page carries noindex in its HTML and in a header", async ({ page, request }) => {
    const res = await request.get("/");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
    await page.goto("/");
    await expect(page.locator("meta[name='robots']")).toHaveAttribute("content", /noindex/);
    expect((await request.get("/brand/alef-logo.jpeg")).headers()["x-robots-tag"]).toContain("noindex");
  });
});

test.describe("large-screen scaling (R-18)", () => {
  test("is unchanged at 1440px: 16px root, 18px text, 1200px content", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const m = await metrics(page);
    expect(m.root).toBe(16);
    expect(m.body).toBe(18);
    expect(m.container).toBeCloseTo(1200, 0);
  });

  test("has no jump across 1600px", async ({ page }) => {
    await page.goto("/");
    const at: Record<number, Awaited<ReturnType<typeof metrics>>> = {};
    for (const width of [1599, 1600, 1601, 1610]) {
      await page.setViewportSize({ width, height: 900 });
      at[width] = await metrics(page);
    }
    expect(at[1599].root).toBe(16);
    expect(at[1600].root).toBe(16);
    expect(Math.abs(at[1601].root - 16)).toBeLessThan(0.05);
    expect(Math.abs(at[1601].container - at[1600].container)).toBeLessThan(2);
    expect(Math.abs(at[1600].container - at[1599].container)).toBeLessThan(2);
    expect(Math.abs(at[1601].body - at[1600].body)).toBeLessThan(0.2);
    expect(at[1610].container).toBeGreaterThan(at[1600].container);
  });

  test("gives 18px root and 1600px content at 1920px, and 36px root and 3200px at 3840px", async ({ page }) => {
    await page.goto("/");
    await page.setViewportSize({ width: 1920, height: 1080 });
    const a = await metrics(page);
    expect(a.root).toBe(18);
    expect(a.container).toBeCloseTo(1600, 0);
    expect(a.body).toBeGreaterThan(19.5);
    expect(a.body).toBeLessThan(21);
    await page.setViewportSize({ width: 3840, height: 2160 });
    const b = await metrics(page);
    expect(b.root).toBe(36);
    expect(b.container).toBeCloseTo(3200, 0);
    expect(b.container / 3840).toBeGreaterThan(0.8);
  });

  test("keeps the logos within half their pixel size at every width", async ({ page }) => {
    await page.goto("/");
    for (const width of [375, 768, 1440, 1920, 3840]) {
      await page.setViewportSize({ width, height: 900 });
      const { logos } = await metrics(page);
      for (const h of logos) expect(h, `${width}px`).toBeLessThanOrEqual(109.5);
    }
    await page.setViewportSize({ width: 375, height: 800 });
    expect((await metrics(page)).logos).toEqual([40, 40]);
    await page.setViewportSize({ width: 1440, height: 900 });
    expect((await metrics(page)).logos).toEqual([48, 48]);
  });

  test("zoom: body text on screen doubles by 250% at 1920px and by 500% at 3840px (WCAG 1.4.4)", async ({ page }) => {
    await page.goto("/");
    // Zoom shrinks the CSS viewport: 250% on a 1920px screen is a 768px viewport, 500% on 3840px is 768px too.
    await page.setViewportSize({ width: 1920, height: 1080 });
    const at1920 = (await metrics(page)).body;
    await page.setViewportSize({ width: 768, height: 432 });
    expect((await metrics(page)).body * 2.5 / at1920).toBeGreaterThanOrEqual(2);
    await page.setViewportSize({ width: 3840, height: 2160 });
    const at3840 = (await metrics(page)).body;
    await page.setViewportSize({ width: 768, height: 432 });
    expect((await metrics(page)).body * 5 / at3840).toBeGreaterThanOrEqual(2);
  });

  test("a 24px browser default text size makes text larger at every width", async ({ browser }) => {
    const sizes: Record<string, number[]> = { default: [], large: [] };
    for (const [name, fontSize] of [["default", 16], ["large", 24]] as const) {
      const context = await browser.newContext();
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Page.enable");
      await (cdp as any).send("Page.setFontSizes", { fontSizes: { standard: fontSize, fixed: 13 } });
      await page.goto("/");
      for (const width of [375, 1440, 1920, 3840]) {
        await page.setViewportSize({ width, height: 900 });
        sizes[name].push((await metrics(page)).body);
      }
      await context.close();
    }
    sizes.large.forEach((large, i) => expect(large).toBeGreaterThan(sizes.default[i]));
  });
});

test.describe("shared parts of the landmark look (ALEF-019 R-2)", () => {
  test("the header is sticky on a tall screen, 80px high, with an outlined quote button (R-2, AC-1)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/about");
    const header = page.locator("header").first();
    expect((await header.boundingBox())!.height).toBe(80);
    await page.evaluate(() => scrollTo(0, 900));
    expect((await header.boundingBox())!.y).toBe(0);
    await expect(page.locator("header nav[aria-label='Main'] a", { hasText: "Request a quote" })).toHaveClass(/aj-outline/);
  });

  test("the header is not sticky on a screen shorter than 30rem (a phone in landscape)", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/about");
    await page.evaluate(() => scrollTo(0, 600));
    expect((await page.locator("header").first().boundingBox())!.y).toBeLessThan(0);
  });

  test("a page heading puts the title left and the lead right from 64rem, and stacks below (R-2)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/services");
    const h1 = (await page.locator("h1").boundingBox())!;
    const lead = (await page.locator(".aj-intro p").boundingBox())!;
    expect(lead.x).toBeGreaterThan(h1.x + h1.width - 1);
    expect(Math.abs(lead.y + lead.height - (h1.y + h1.height))).toBeLessThan(48);
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto("/services");
    const h1t = (await page.locator("h1").boundingBox())!;
    const leadt = (await page.locator(".aj-intro p").boundingBox())!;
    expect(leadt.y).toBeGreaterThan(h1t.y + h1t.height - 1);
    expect(await page.locator("main .aj-label, header .aj-label, footer .aj-label").count()).toBe(0);
  });

  test("the quote band is deep blue with one solid button to /contact, and the footer has no light", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/services");
    const band = page.locator("main section.aj-blue");
    await expect(band).toHaveCount(1);
    expect(await band.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(18, 53, 72)");
    await expect(band.locator("h2")).toHaveText("Need drawings for your next project?");
    await expect(band.locator("a.aj-button")).toHaveAttribute("href", "/contact");
    await expect(band.locator("a.aj-button")).not.toHaveClass(/aj-outline/);
    await expect(page.locator("footer img")).toHaveCount(0);
  });

  test("Tab and Shift+Tab never leave the focused element under the sticky header (AC-16)", async ({ page }) => {
    for (const [route, width, height] of [["/", 1440, 900], ["/projects", 1440, 900], ["/about", 1440, 900], ["/contact", 1440, 900], ["/team", 390, 844], ["/contact", 390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      const total = await page.evaluate(() => document.querySelectorAll("a[href], button, input, select, textarea").length);
      for (const key of ["Tab", "Shift+Tab"]) {
        if (key === "Shift+Tab") await page.keyboard.press("End");
        for (let i = 0; i < total + 3; i++) {
          await page.keyboard.press(key);
          const under = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            const bar = document.querySelector("header")!;
            if (!el || el === document.body || bar.contains(el) || el.classList.contains("aj-skip")) return null;
            const r = el.getBoundingClientRect();
            const b = bar.getBoundingClientRect();
            return r.top < b.bottom - 0.5 && r.bottom > b.top ? `${el.tagName} ${el.getAttribute("href") ?? ""} top ${Math.round(r.top)} under header bottom ${Math.round(b.bottom)}` : null;
          });
          expect(under, `${route} at ${width} with ${key}, stop ${i + 1}`).toBeNull();
        }
      }
    }
  });
});
