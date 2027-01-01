import { expect, test } from "@playwright/test";
import { bodyFontAt1440, checkLayout } from "./helpers/layout";

/** A small page with the same class names the site uses, so the helper's rules can be tried on known good and bad layouts. */
const shell = (body: string, css = "") => `<!doctype html><html><head><style>
  body{margin:0;font:16px/1.5 sans-serif} .aj-container{width:calc(100% - 40px);max-width:83.34%;margin-inline:auto}
  .aj-button{display:inline-flex;align-items:center;min-height:48px;padding:0 16px}
  ${css}</style></head><body><main><div class="aj-container">${body}</div></main></body></html>`;

test.describe("AC-21 layout helper", () => {
  test("passes a well-behaved page at every size", async ({ page }) => {
    for (const [width, height] of [[320, 640], [1024, 768], [1920, 1080], [3840, 2160]]) {
      await page.setViewportSize({ width, height });
      await page.setContent(
        shell(`<h1>Title</h1><p style="font-size:${width >= 1920 ? 20 : 16}px">Some text</p><a class="aj-button" href="#">Go</a>
          <div data-cards style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px"><div>a</div><div>b</div><div>c</div><div>d</div></div>`),
      );
      expect(await checkLayout(page, { bodyFontAt1440: 16 }), `${width}px`).toEqual([]);
    }
  });

  test("reports sideways scrolling and elements past the screen edge", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.setContent(shell(`<div style="width:600px;height:20px;background:#ccc">wide</div>`));
    const problems = await checkLayout(page);
    expect(problems.join("\n")).toMatch(/scrolls sideways/);
    expect(problems.join("\n")).toMatch(/sticks out of the screen/);
  });

  test("reports content cut off inside its box", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 800 });
    await page.setContent(shell(`<div style="width:100px;overflow:hidden;white-space:nowrap">A long line of text that does not fit in its box</div>`));
    expect((await checkLayout(page)).join("\n")).toMatch(/cuts off/);
  });

  test("reports overlapping controls and overlapping text", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 800 });
    await page.setContent(
      shell(`<a class="aj-button" href="#a" style="position:relative">One</a><a class="aj-button" href="#b" style="position:relative;left:-10px;margin-left:-10px">Two</a>
        <p style="position:relative;top:10px">First line of text</p><p style="position:relative;top:-14px">Second line of text</p>`),
    );
    expect((await checkLayout(page)).join("\n")).toMatch(/overlap/);
  });

  test("reports a small touch target on a phone but not on a desktop", async ({ page }) => {
    const html = shell(`<button style="height:30px">Tiny</button>`);
    await page.setViewportSize({ width: 375, height: 800 });
    await page.setContent(html);
    expect((await checkLayout(page)).join("\n")).toMatch(/target under 44px/);
    await page.setViewportSize({ width: 1440, height: 900 });
    expect(await checkLayout(page)).toEqual([]);
  });

  test("ignores the aria-hidden honeypot and visually hidden text", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.setContent(
      shell(`<div aria-hidden="true" style="position:absolute;left:-9999px"><input></div>
        <span style="position:absolute;width:1px;height:1px;clip:rect(0,0,0,0);overflow:hidden">Hidden label</span><p>Visible</p>`),
    );
    expect(await checkLayout(page)).toEqual([]);
  });

  test("reports thin content, wrong card counts and unchanged text size on a TV", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.setContent(
      shell(
        `<p>Text</p><div data-cards style="display:grid;grid-template-columns:repeat(4,1fr)"><div>a</div><div>b</div><div>c</div><div>d</div></div>`,
        ".aj-container{width:800px}",
      ),
    );
    const text = (await checkLayout(page, { bodyFontAt1440: 16 })).join("\n");
    expect(text).toMatch(/content fills only/);
    expect(text).toMatch(/4 cards per row, expected 3/);
    expect(text).toMatch(/not larger than 16px/);
  });

  test("reads the body size at 1440px and restores the window", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.setContent(shell(`<p>Text</p>`, "@media (min-width:1600px){p{font-size:20px}} p{font-size:16px}"));
    expect(await bodyFontAt1440(page)).toBe(16);
    expect(page.viewportSize()).toEqual({ width: 1920, height: 1080 });
  });
});
