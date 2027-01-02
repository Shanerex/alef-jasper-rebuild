import { type Page, expect, test } from "@playwright/test";

const ROUTES = ["/", "/services", "/projects", "/projects/invented-tower", "/projects/invented-hall", "/register", "/team", "/offices", "/about", "/contact", "/no-such-page"];

/**
 * The lowest opacity any visible text has, counting every ancestor's opacity; 1 means no text is
 * faded. Hidden text (display none, visibility hidden) is skipped because nobody sees it.
 */
async function lowestTextOpacity(page: Page): Promise<{ lowest: number; where: string }> {
  return page.evaluate(() => {
    let lowest = 1;
    let where = "";
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !(n.textContent ?? "").trim() || el.closest("script, style, noscript, template, option")) continue;
      let hidden = false;
      let opacity = 1;
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === "none" || cs.visibility === "hidden") hidden = true;
        opacity *= parseFloat(cs.opacity);
      }
      if (!hidden && opacity < lowest) {
        lowest = opacity;
        where = `<${el.tagName.toLowerCase()}> "${(n.textContent ?? "").trim().slice(0, 30)}"`;
      }
    }
    return { lowest, where };
  });
}

/** Every running CSS animation or transition on the page and the properties it moves. */
async function animatedProperties(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const props = new Set<string>();
    for (const animation of document.getAnimations()) {
      const effect = animation.effect as KeyframeEffect | null;
      for (const frame of effect?.getKeyframes() ?? []) for (const key of Object.keys(frame)) if (!["offset", "easing", "composite", "computedOffset"].includes(key)) props.add(key);
    }
    return [...props].sort();
  });
}

test.describe("reduced motion (ALEF-019 AC-14)", () => {
  test.use({ reducedMotion: "reduce" });

  for (const route of ROUTES) {
    test(`${route}: everything is visible and static at load, and no text has reduced opacity`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route, { waitUntil: "commit" });
      await page.waitForLoadState("domcontentloaded");
      expect(await page.evaluate(() => document.getAnimations().length), "running animations").toBe(0);
      const hero = page.locator("[data-hero] figure img");
      if (await hero.count()) {
        const cs = await hero.evaluate((el) => ({ animation: getComputedStyle(el).animationName, opacity: getComputedStyle(el).opacity, transform: getComputedStyle(el).transform }));
        expect(cs).toEqual({ animation: "none", opacity: "1", transform: "none" });
      }
      // Scroll reveals and the opening sequence are off: nothing is shifted.
      const shifted = await page.evaluate(() =>
        Array.from(document.querySelectorAll("main *")).filter((el) => {
          const t = getComputedStyle(el).transform;
          return t !== "none" && !el.closest("[aria-hidden='true']") && getComputedStyle(el).animationName !== "none";
        }).length,
      );
      expect(shifted).toBe(0);
      const { lowest, where } = await lowestTextOpacity(page);
      expect(lowest, where).toBe(1);
    });
  }

  test("the home index still switches photos, at once, and no text is faded in any state (R-5, AC-14)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const links = page.locator("[data-index] li h3 a");
    await links.first().scrollIntoViewIfNeeded();
    for (const n of [0, 2, 1, 3]) {
      const box = (await links.nth(n).boundingBox())!;
      await page.mouse.move(box.x + 10, box.y + box.height / 2);
      const state = await page.evaluate(() => {
        const visible = Array.from(document.querySelectorAll("[data-index] li figure")).map((f) => getComputedStyle(f).visibility === "visible");
        return { visible, animations: document.getAnimations().length, duration: getComputedStyle(document.querySelector("[data-index] li figure")!).transitionDuration };
      });
      expect(state.visible.filter(Boolean).length, `hover ${n}`).toBe(1);
      expect(state.visible.indexOf(true)).toBe(n);
      expect(state.animations).toBe(0);
      expect(state.duration).toBe("0s");
      expect((await lowestTextOpacity(page)).lowest).toBe(1);
    }
  });
});

test.describe("motion allowed (ALEF-019 AC-14, R-16)", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the opening sequence moves the hero photo and the text block by transform only, and the photo is never hidden or faded", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "commit" });
    await page.waitForSelector("[data-hero] figure img");
    const start = await page.evaluate(() => {
      const img = document.querySelector("[data-hero] figure img") as HTMLElement;
      const cs = getComputedStyle(img);
      return { name: cs.animationName, opacity: cs.opacity, visibility: cs.visibility, copy: getComputedStyle(document.querySelector("[data-hero] [data-on-photo] > div")!).animationName };
    });
    expect(start.name).not.toBe("none");
    expect(start.copy).not.toBe("none");
    expect(start.opacity).toBe("1");
    expect(start.visibility).toBe("visible");
    // Whatever is animating moves transform and nothing else: no opacity anywhere.
    const props = await animatedProperties(page);
    expect(props).toContain("transform");
    expect(props).not.toContain("opacity");
    expect(props.every((p) => ["transform", "translate", "scale"].includes(p))).toBe(true);
    // The text is at full opacity from the first frame.
    expect((await lowestTextOpacity(page)).lowest).toBe(1);
    // After about a second and a half the sequence is over and the page is at rest.
    await page.waitForTimeout(2200);
    const rest = await page.evaluate(() => ({ photo: getComputedStyle(document.querySelector("[data-hero] figure img")!).transform, running: document.getAnimations().filter((a) => a.playState === "running" && !(a.timeline instanceof (window as any).ScrollTimeline) && !((a.timeline as any)?.subject)).length }));
    // A finished animation holds its last frame, which is the identity transform.
    expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(rest.photo);
    expect(rest.running).toBe(0);
  });

  test("the header does not move during the opening sequence (A-5)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "commit" });
    await page.waitForSelector("header");
    const names = await page.evaluate(() => Array.from(document.querySelectorAll("header, header *")).map((el) => getComputedStyle(el).animationName));
    expect(new Set(names)).toEqual(new Set(["none"]));
  });

  test("scroll reveals rise into place with transform only and leave the text at full opacity (R-16)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const statement = page.locator("[data-statement] p");
    expect(await statement.evaluate((el) => getComputedStyle(el).animationName)).not.toBe("none");
    await statement.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector("[data-statement]")!.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(await statement.evaluate((el) => getComputedStyle(el).transform));
    const props = await animatedProperties(page);
    expect(props).not.toContain("opacity");
    expect((await lowestTextOpacity(page)).lowest).toBe(1);
  });

  test("the index photo is revealed with a transition, and one photo is drawn once it has settled (A-5)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const links = page.locator("[data-index] li h3 a");
    await links.first().scrollIntoViewIfNeeded();
    const figure = page.locator("[data-index] li figure").first();
    expect(await figure.evaluate((el) => getComputedStyle(el).transitionDuration)).toContain("0.6s");
    const box = (await links.nth(2).boundingBox())!;
    await page.mouse.move(box.x + 10, box.y + box.height / 2);
    await page.waitForTimeout(1000);
    const visible = await page.evaluate(() => Array.from(document.querySelectorAll("[data-index] li figure")).map((f) => getComputedStyle(f).visibility === "visible"));
    expect(visible).toEqual([false, false, true, false]);
    // The fade is on the light, which has no text, and nothing else fades.
    const props = await animatedProperties(page);
    expect(props).not.toContain("opacity");
    expect((await lowestTextOpacity(page)).lowest).toBe(1);
  });
});
