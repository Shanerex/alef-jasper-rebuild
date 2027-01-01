import { type Page, expect, test } from "@playwright/test";

const LINKS = [
  ["Services", "/services"],
  ["Projects", "/projects"],
  ["Our team", "/team"],
  ["Offices", "/offices"],
  ["Request a quote", "/contact"],
];

/** The text and address of every link in the open menu. */
async function menuLinks(page: Page) {
  return page.locator("dialog[open] nav a").evaluateAll((els) => els.map((e) => [e.textContent?.trim(), e.getAttribute("href")]));
}

/** True when the element with keyboard focus is inside the open dialog. */
async function focusInsideMenu(page: Page) {
  return page.evaluate(() => Boolean(document.activeElement?.closest("dialog[open]")));
}

test.describe("mobile menu (AC-6)", () => {
  test("opens and closes by touch at 375px", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto("/");
    const button = page.getByRole("button", { name: "Menu" });
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("header nav[aria-label='Main']")).toBeHidden();
    await button.tap();
    await expect(page.locator("dialog[open]")).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    expect(await menuLinks(page)).toEqual(LINKS);
    await page.getByRole("button", { name: "Close" }).tap();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect(button).toHaveAttribute("aria-expanded", "false");
    // Tapping the dimmed backdrop closes it too.
    await button.tap();
    await page.touchscreen.tap(5, 790);
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await context.close();
  });

  test("works by keyboard: Esc closes, focus stays inside and is visible, and returns to the button", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const button = page.getByRole("button", { name: "Menu" });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("dialog[open]")).toBeVisible();
    expect(await focusInsideMenu(page)).toBe(true);
    // Tab through more stops than the menu has: focus never leaves the dialog and always shows an outline.
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press("Tab");
      expect(await focusInsideMenu(page), `tab ${i + 1}`).toBe(true);
      const outline = await page.evaluate(() => {
        const cs = getComputedStyle(document.activeElement!);
        return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
      });
      expect(outline.style).not.toBe("none");
      expect(outline.width).toBeGreaterThanOrEqual(3);
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect(button).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.locator("dialog[open]")).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("shows the same links at 320 and 768px", async ({ page }) => {
    for (const width of [320, 768]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.getByRole("button", { name: "Menu" }).click();
      expect(await menuLinks(page), `${width}px`).toEqual(LINKS);
      await page.keyboard.press("Escape");
    }
  });

  test("a link in the menu closes it and goes to the page", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.locator("dialog[open] nav a", { hasText: "Offices" }).click();
    await page.waitForURL("**/offices");
    await expect(page.locator("dialog[open]")).toHaveCount(0);
  });

  test("scrolls inside itself on a phone in landscape and every link can be reached", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    const dialog = page.locator("dialog[open]");
    const box = await dialog.boundingBox();
    expect(box!.height).toBeLessThanOrEqual(390);
    expect(await dialog.evaluate((el) => getComputedStyle(el).overflowY)).toBe("auto");
    const last = page.locator("dialog[open] nav a").last();
    await last.scrollIntoViewIfNeeded();
    const lastBox = await last.boundingBox();
    expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(390.5);
    expect(lastBox!.y).toBeGreaterThanOrEqual(0);
    // A shorter screen than that still scrolls the panel, not the page.
    await page.setViewportSize({ width: 844, height: 260 });
    await last.scrollIntoViewIfNeeded();
    const short = await last.boundingBox();
    expect(short!.y + short!.height).toBeLessThanOrEqual(260.5);
  });

  test("closes when the window reaches 1024px, and the page is not left blocked", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.locator("dialog[open]")).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("visible");
    await expect(page.locator("header nav[aria-label='Main']")).toBeVisible();
    await page.locator("header nav[aria-label='Main'] a", { hasText: "Offices" }).click();
    await page.waitForURL("**/offices");
  });

  test("the menu button is at least 44px tall and 44px wide", async ({ page }) => {
    for (const width of [320, 768]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const box = await page.getByRole("button", { name: "Menu" }).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
  });
});
