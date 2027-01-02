import { expect, test } from "@playwright/test";
import { contrastProblems, useWhitePhotos } from "./helpers/contrast";

/** A page with the same kind of parts as the site's heroes: a photo, an optional navy shade, and text on top. */
const sample = (shade: string, text = "#ffffff") => `<!doctype html><body style="margin:0;font:20px/1.5 sans-serif">
  <section style="position:relative;height:200px;overflow:hidden;background:#123">
    <img src="http://localhost:3100/api/media/file/sample-1600x1067.webp" alt="" width="1600" height="1067" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
    ${shade}
    <p style="position:relative;margin:0;padding:20px;color:${text}">Text over a photo</p>
  </section></body>`;

test.describe("white-photo contrast helper (ALEF-019 AC-16)", () => {
  test("passes light text on a photo under an 82% navy shade", async ({ page }) => {
    await useWhitePhotos(page);
    await page.setContent(sample(`<div style="position:absolute;inset:0;background:#081F31;opacity:.82"></div>`));
    expect(await contrastProblems(page)).toEqual([]);
  });

  test("passes gold text under the shade, as the site's gold links and buttons sit", async ({ page }) => {
    await useWhitePhotos(page);
    await page.setContent(sample(`<div style="position:absolute;inset:0;background:#081F31;opacity:.82"></div>`, "#DBB877"));
    expect(await contrastProblems(page)).toEqual([]);
  });

  test("fails white text on the bare white photo, and says which line", async ({ page }) => {
    await useWhitePhotos(page);
    await page.setContent(sample(""));
    const problems = await contrastProblems(page);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("Text over a photo");
    expect(problems[0]).toMatch(/1\.00:1/);
  });

  test("fails text under too light a shade (the photo shows through)", async ({ page }) => {
    await useWhitePhotos(page);
    await page.setContent(sample(`<div style="position:absolute;inset:0;background:#081F31;opacity:.3"></div>`));
    expect((await contrastProblems(page)).length).toBe(1);
  });

  test("measures the worst pixel: a shade that stops halfway fails a line that runs past it", async ({ page }) => {
    await useWhitePhotos(page);
    await page.setContent(sample(`<div style="position:absolute;inset:0 60% 0 0;background:#081F31;opacity:.9"></div>`).replace("Text over a photo", "Text over a photo that runs on past the end of the shade"));
    expect((await contrastProblems(page)).length).toBe(1);
  });

  test("skips hidden text and text that is fully on its own background", async ({ page }) => {
    await page.setContent(`<body style="margin:0;font:20px sans-serif"><p style="color:#fff;background:#081F31">Plain</p><p style="color:#fff;visibility:hidden">Hidden</p></body>`);
    expect(await contrastProblems(page)).toEqual([]);
  });
});
