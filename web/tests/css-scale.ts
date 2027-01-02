import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const webDir = path.resolve(import.meta.dirname, "..");

/** One declaration that breaks the grid or the type scale: where it is and what it says. */
export type Violation = { file: string; property: string; value: string; reason: string };

/**
 * Files whose CSS has not moved onto the token layer yet (ALEF-019 AC-21). Each task that moves a
 * file removes it here, and `css-scale.test.ts` fails if a listed file is already clean, so the
 * list can only shrink. T-14 ends with it empty.
 */
export const NOT_YET: string[] = [
];

/**
 * The declarations allowed to break the grid, and why (plan: Tests). The third, the root size's
 * growth from 1600px (ALEF-016 R-18), is the mechanism that makes every rem on the site scale.
 */
export const EXEMPT: { file: string; property: string; value: string; why: string }[] = [
  { file: "src/styles/site.css", property: "margin", value: "-1px", why: "the visually hidden text trick" },
  { file: "src/components/site/register-search.module.css", property: "margin", value: "-1px", why: "the same trick, for the register table's heading row on a phone" },
  { file: "src/styles/site.css", property: "font-size", value: "calc(100% + max(0px, 0.625vw - 10px, 0.9375vw - 16px))", why: "the root size growth from 1600px" },
];

/** Spacing steps in rem (8, 16, 24, 32, 48, 64 and 96px at the base root size). */
const SPACE_REM = [0.5, 1, 1.5, 2, 3, 4, 6];
/** Every size/line-height pair of the R-2 scale, in rem. */
const TYPE_PAIRS = [
  "2.5/3", "3/3.5", "4/4.5", "2/2.5", "1.5/2", "1.125/1.75", "1.25/2", "1/1.5", ".875/1.25", "0.875/1.25",
].map((p) => p.replace(/^\./, "0."));

/** `var()` names a spacing or font declaration may use: the tokens, the two font stacks and the hero shade's fade. */
const ALLOWED_VARS = /^--(s-(8|16|24|32|48|64|96)|aj-gutter|aj-gap|aj-section|pad|pad-vw|t-[a-z]+|aj-display|aj-sans|fade)$/;
const SPACING = /^(margin|padding)(-[a-z-]+)?$|^(gap|row-gap|column-gap)$/;
const DIMENSION = /(^|[^\w-])-?\d*\.?\d+(px|rem|em|%|vw|vh|svh|dvh|lvh|ch|ex|pt|cm|mm|in)\b/;

/** Removes comments so a commented-out rule is not read. */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * Reads CSS text and returns every declaration that is off the R-2 grid or scale.
 *
 * Decisions: the checked properties are margin, padding, gap, font, font-size and line-height,
 * as the plan says. A spacing value may hold only tokens, `0`, `auto`, keywords and unitless
 * multipliers inside `calc()`; a length such as `1.25rem` is rejected even when it happens to be
 * on the grid, so every spacing has one name. The token definitions themselves (`--s-*`, `--t-*`)
 * are checked against the lists above, so the scale cannot drift by editing a token.
 * Gotcha: it is a small reader, not a CSS parser. It finds `name: value;` pairs, which is all our
 * own stylesheets use (no nesting, no `@property`).
 */
export function scanCss(css: string, file = "test.css"): Violation[] {
  const out: Violation[] = [];
  const text = stripComments(css);
  const declaration = /([\w-]+)\s*:\s*([^;{}]+?)\s*(?=;|\})/g;
  for (let m = declaration.exec(text); m; m = declaration.exec(text)) {
    const property = m[1];
    const value = m[2].replace(/\s+/g, " ").trim();
    const fail = (reason: string) => {
      if (!EXEMPT.some((e) => e.file === file && e.property === property && e.value === value)) out.push({ file, property, value, reason });
    };
    // The token definitions.
    if (/^--s-\d+$/.test(property)) {
      const rem = parseFloat(value);
      if (!/^\d*\.?\d+rem$/.test(value) || !SPACE_REM.includes(rem)) fail("a spacing token must be 0.5, 1, 1.5, 2, 3, 4 or 6rem");
      continue;
    }
    if (/^--t-[a-z]+$/.test(property)) {
      const pair = value.replace(/rem/g, "").replace(/\s/g, "").replace(/(^|\/)\./g, "$10.");
      if (!TYPE_PAIRS.includes(pair)) fail("a type token must be a size/line-height pair from the R-2 scale");
      continue;
    }
    const spacing = SPACING.test(property);
    const font = property === "font";
    const sizeOrLine = property === "font-size" || property === "line-height";
    if (!spacing && !font && !sizeOrLine) continue;
    // Every var() must be a known token.
    let rest = value;
    for (const v of value.matchAll(/var\(\s*(--[\w-]+)/g)) {
      if (!ALLOWED_VARS.test(v[1])) fail(`${v[1]} is not a spacing, type or layout token`);
    }
    rest = rest.replace(/var\(\s*--[\w-]+\s*(,[^)]*)?\)/g, " ");
    if (value === "0" || value === "0 0") continue;
    if (sizeOrLine && /\d/.test(rest)) fail(`${property} must come from a type token, not a number`);
    else if (DIMENSION.test(rest)) fail("a length must be a token (or 0), not a literal");
  }
  return out;
}

/** Every CSS file of ours under `src/` (never `alef-jasper.css`, which is not ours to edit), relative to web/. */
export function ownCssFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(path.join(webDir, dir))) {
      const rel = path.join(dir, name);
      if (statSync(path.join(webDir, rel)).isDirectory()) walk(rel);
      else if (name.endsWith(".css") && name !== "alef-jasper.css") out.push(rel);
    }
  };
  walk("src");
  return out.sort();
}

/** Scans one file of ours, given relative to web/. */
export function scanFile(file: string): Violation[] {
  return scanCss(readFileSync(path.join(webDir, file), "utf8"), file);
}
