import { expect, test } from "@playwright/test";
import { bodyFontAt1440, checkLayout } from "./helpers/layout";

/** A flat 800x300 picture as a data address, so a test can put text on a real image without a file. */
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="300"><rect width="800" height="300" fill="#456"/></svg>')}`;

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

  test("allows text and controls on a photo only inside [data-on-photo] whose parent holds the photo (ALEF-019)", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    const photo = `<figure style="margin:0"><img alt="" width="800" height="300" src="${PICTURE}" style="display:block;width:100%;height:300px"></figure>`;
    const copy = (attrs: string) => `<div ${attrs} style="position:absolute;left:20px;top:20px"><h1>Title on the photo</h1><a class="aj-button" href="#">Go</a></div>`;
    // Good: the text block is marked and its parent (the section) holds the image.
    await page.setContent(shell(`<section style="position:relative">${photo}${copy("data-on-photo")}</section>`));
    expect(await checkLayout(page)).toEqual([]);
    // Bad: the same layout without the mark.
    await page.setContent(shell(`<section style="position:relative">${photo}${copy("")}</section>`));
    expect((await checkLayout(page)).join("\n")).toMatch(/overlap/);
    // Bad: marked, but the photo is not inside the marked element's parent (it is in another section that the text is pulled over).
    await page.setContent(
      shell(`<section>${photo}</section><section style="position:relative;top:-280px"><div data-on-photo style="position:relative"><h1>Title</h1><a class="aj-button" href="#">Go</a></div></section>`),
    );
    expect((await checkLayout(page)).join("\n")).toMatch(/overlap/);
  });

  test("still reports text over text and a control over a control inside [data-on-photo] (ALEF-019)", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    const photo = `<figure style="margin:0"><img alt="" width="800" height="300" src="${PICTURE}" style="display:block;width:100%;height:300px"></figure>`;
    await page.setContent(
      shell(`<section style="position:relative">${photo}<div data-on-photo style="position:absolute;left:20px;top:20px">
        <p>First line of text</p><p style="position:relative;top:-32px">Second line of text</p></div></section>`),
    );
    expect((await checkLayout(page)).join("\n")).toMatch(/overlap/);
    await page.setContent(
      shell(`<section style="position:relative">${photo}<div data-on-photo style="position:absolute;left:20px;top:20px">
        <a class="aj-button" href="#a">One</a><a class="aj-button" href="#b" style="position:relative;left:-10px">Two</a></div></section>`),
    );
    expect((await checkLayout(page)).join("\n")).toMatch(/overlap/);
  });

  test("checks every row of a card list against its pattern: default three, '2 3' and '4' (ALEF-019)", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    const items = (n: number, spans: number[]) => Array.from({ length: n }, (_, i) => `<div style="grid-column:span ${spans[i]}">${i + 1}</div>`).join("");
    const list = (attr: string, n: number, spans: number[]) =>
      shell(`<p style="font-size:20px">Text</p><div data-cards${attr} style="display:grid;grid-template-columns:repeat(12,1fr);gap:8px">${items(n, spans)}</div>`);
    const run = async (html: string) => {
      await page.setContent(html);
      return (await checkLayout(page, { bodyFontAt1440: 16 })).join("\n");
    };
    // Default: rows of three; a shorter last row is fine.
    expect(await run(list("", 7, [4, 4, 4, 4, 4, 4, 4]))).toBe("");
    // '2 3': rows of two, three, two, three; the last row may be shorter.
    await page.setContent(list('="2 3"', 11, [6, 6, 4, 4, 4, 6, 6, 4, 4, 4, 6]));
    expect(await checkLayout(page, { bodyFontAt1440: 16 })).toEqual([]);
    // '2 3' with only the first row right: row 2 holds two, not three.
    await page.setContent(list('="2 3"', 7, [6, 6, 6, 6, 4, 4, 4]));
    expect((await checkLayout(page, { bodyFontAt1440: 16 })).join("\n")).toMatch(/2 cards per row, expected 3 \(row 2/);
    // Three columns where '2 3' is expected: the first row already fails.
    await page.setContent(list('="2 3"', 6, [4, 4, 4, 4, 4, 4]));
    expect((await checkLayout(page, { bodyFontAt1440: 16 })).join("\n")).toMatch(/3 cards per row, expected 2 \(row 1/);
    // '4': four per row passes, three fails.
    await page.setContent(list('="4"', 8, [3, 3, 3, 3, 3, 3, 3, 3]));
    expect(await checkLayout(page, { bodyFontAt1440: 16 })).toEqual([]);
    await page.setContent(list('="4"', 6, [4, 4, 4, 4, 4, 4]));
    expect((await checkLayout(page, { bodyFontAt1440: 16 })).join("\n")).toMatch(/3 cards per row, expected 4/);
  });

  test("does not count content scrolled under a sticky header, but does at the top of the page (ALEF-019)", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 600 });
    const html = shell(`<header style="position:sticky;top:0;background:#fff;height:80px"><a class="aj-button" href="#">Menu</a></header>
      <div style="height:2000px"><p style="margin:0">Some text at the top of the page</p><p style="margin-top:800px">Text further down</p></div>`);
    await page.setContent(html);
    await page.evaluate(() => scrollTo(0, 780));
    expect(await checkLayout(page)).toEqual([]);
    // At scroll 0 the same text under the header is a real overlap.
    await page.setContent(html.replace("<p style=\"margin:0\">", "<p style=\"margin:0;position:relative;top:-60px\">"));
    await page.evaluate(() => scrollTo(0, 0));
    expect((await checkLayout(page)).join("\n")).toMatch(/overlap/);
  });

  test("compares a link that wraps across lines line by line, not as one tall box (ALEF-019)", async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await page.setContent(
      shell(`<p style="font:20px/30px sans-serif"><a href="#a">First link that is long enough to wrap onto a second line</a> and <a href="#b">second link</a> end.</p>`),
    );
    expect(await checkLayout(page)).toEqual([]);
    // Two links really drawn over each other are still reported.
    await page.setContent(shell(`<p style="font:20px/30px sans-serif"><a href="#a">One</a><a href="#b" style="position:relative;left:-20px">Two</a></p>`));
    expect((await checkLayout(page)).join("\n")).toMatch(/overlap/);
  });
});
