import { describe, expect, it } from "vitest";
import { NOT_YET, ownCssFiles, scanCss, scanFile } from "./css-scale";

describe("css scale scan (AC-21): the reader", () => {
  it("accepts tokens, 0, auto, keywords and multipliers", () => {
    const css = `.a { margin: 0; padding: var(--s-16) var(--s-24); gap: var(--s-8) var(--aj-gap);
      margin-block-start: calc(var(--s-8) * -1); margin-inline: auto; font: 600 var(--t-ui) var(--aj-sans);
      font-size: inherit; padding-inline: var(--pad); padding-block: var(--fade) var(--s-64); }`;
    expect(scanCss(css)).toEqual([]);
  });

  it("rejects a literal length in spacing, even one that is on the grid", () => {
    const bad = scanCss(`.a { margin-block-start: 1rem; padding: 10px; gap: 0.75rem var(--s-8); }`);
    expect(bad.map((v) => v.property)).toEqual(["margin-block-start", "padding", "gap"]);
  });

  it("rejects literal font sizes, line heights and font shorthands", () => {
    const bad = scanCss(`.a { font-size: 1.25rem; line-height: 1.5; font: 700 .75rem/1.5 sans-serif; line-height: 24px; }`);
    expect(bad.map((v) => v.property)).toEqual(["font-size", "line-height", "font", "line-height"]);
  });

  it("rejects a var() that is not a token", () => {
    expect(scanCss(`.a { padding: var(--whatever); }`)).toHaveLength(1);
  });

  it("checks the token definitions against the scale", () => {
    expect(scanCss(`body { --s-8: 0.5rem; --s-96: 6rem; --t-page: 2.5rem/3rem; --t-small: .875rem/1.25rem; }`)).toEqual([]);
    expect(scanCss(`body { --s-8: 0.6rem; --t-page: 2.6rem/3rem; --t-body: 1rem/1.6rem; }`)).toHaveLength(3);
  });

  it("does not read selectors, at-rules or comments as declarations", () => {
    const css = `/* margin: 1rem */ a:hover, .b:focus-visible { color: red } @media (min-width: 48rem) { .c { padding: var(--s-8) } }
      @supports selector(:has(a)) { .d { margin: 0 } }`;
    expect(scanCss(css)).toEqual([]);
  });

  it("allows only the named exemption: the visually hidden -1px margin, in site.css", () => {
    expect(scanCss(`.a { margin: -1px; }`, "src/styles/site.css")).toEqual([]);
    expect(scanCss(`.a { margin: -1px; }`, "src/other.css")).toHaveLength(1);
  });
});

describe("css scale scan (AC-21): our stylesheets", () => {
  const files = ownCssFiles();

  it("finds our CSS and lists only files that exist", () => {
    expect(files).toContain("src/styles/site.css");
    for (const file of NOT_YET) expect(files, file).toContain(file);
  });

  it("every file that has moved onto the tokens is clean", () => {
    for (const file of files.filter((f) => !NOT_YET.includes(f))) expect(scanFile(file), file).toEqual([]);
  });

  it("NOT_YET lists only files that still break the scale, so it can only shrink", () => {
    for (const file of NOT_YET) expect(scanFile(file).length, `${file} is clean: remove it from NOT_YET`).toBeGreaterThan(0);
  });
});
