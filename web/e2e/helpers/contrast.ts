import type { Page } from "@playwright/test";
import sharp from "sharp";

/** WCAG AA for normal text. ALEF-019 AC-16 applies it to every text line, large or small, so no size is treated as an exception. */
export const MIN_CONTRAST = 4.5;

/** The sizes AC-16 measures contrast at: a phone, a tablet, both edges of 64rem, a desktop, a TV and a phone in landscape. */
export const CONTRAST_SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 844, height: 390 },
] as const;

let whitePicture: Promise<Buffer> | undefined;

/** A pure white 3:2 picture, as a lossless PNG so every pixel is exactly 255 (a JPEG could drift). Made once. */
function white(): Promise<Buffer> {
  whitePicture ??= sharp({ create: { width: 1600, height: 1067, channels: 3, background: "#ffffff" } }).png().toBuffer();
  return whitePicture;
}

/**
 * Makes every photo file the page asks the CMS for come back pure white, so the test measures the
 * worst photo there can be without any change to the CMS or the data. Call it before `page.goto`.
 * Decision: the route answers by address (`/api/media/file/**`), so it covers the photo, the
 * blurred light copy and the next-project photo alike. Gotcha: the white picture is 3:2, so a
 * layout that depends on a photo's own shape is measured with that shape.
 */
export async function useWhitePhotos(page: Page): Promise<void> {
  const body = await white();
  await page.route("**/api/media/file/**", (route) => route.fulfill({ status: 200, contentType: "image/png", body }));
}

/** What the page tells us about one line of text: where it is, what colour it is drawn in, and how to name it. */
type Line = { x: number; y: number; w: number; h: number; r: number; g: number; b: number; a: number; name: string };

/** Relative luminance of an sRGB colour (WCAG), from 0 to 1. */
function luminance(r: number, g: number, b: number): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Contrast ratio of two relative luminances, from 1 to 21. */
function ratio(a: number, b: number): number {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Loads every image on the page (scrolling down and back, because most are lazy) and waits for
 * each to finish, so the screenshot shows the white photos and not empty boxes.
 */
async function loadEverything(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(innerHeight / 2));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
    scrollTo(0, 0);
    const images = Array.from(document.images).filter((img) => img.getClientRects().length > 0);
    await Promise.all(images.map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = img.onerror = () => r(null); }))));
    await Promise.all(images.map((img) => img.decode().catch(() => undefined)));
  });
}

/**
 * Measures the contrast of every visible line of text on the open page against the pixels
 * behind it, and returns one message per line that falls under 4.5:1 (an empty list passes).
 *
 * How (AC-16): axe cannot judge text over a photo, so this reads the rendered page. It records
 * each text line's box and computed colour (multiplied by the opacity of its ancestors), turns
 * all text transparent, takes a full-page screenshot, and for every pixel in each line's box
 * works out the contrast of the text colour against that pixel. The lowest pixel decides, so a
 * line passes only if it reads on the worst spot behind it. Pair it with `useWhitePhotos` to make
 * the photo the worst one possible.
 * Gotchas: line boxes are a little taller than the glyphs, so it is slightly stricter than a
 * reader would be; hidden text (display none, visibility hidden, clipped to nothing) is skipped
 * because nobody sees it; the page is measured as it stands, so hover or focus the element first
 * and wait for any transition to finish.
 */
export async function contrastProblems(page: Page): Promise<string[]> {
  await loadEverything(page);
  const lines: Line[] = await page.evaluate(() => {
    const out: Line[] = [];
    const hidden = (el: Element): boolean => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse") return true;
        if (cs.clip === "rect(0px, 0px, 0px, 0px)" || cs.clipPath === "inset(50%)") return true;
      }
      return false;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const parent = n.parentElement;
      if (!parent || !(n.textContent ?? "").trim() || parent.closest("script, style, noscript, option, template") || hidden(parent)) continue;
      const cs = getComputedStyle(parent);
      const m = cs.color.match(/[\d.]+/g)!.map(Number);
      let opacity = 1;
      for (let e: Element | null = parent; e; e = e.parentElement) opacity *= parseFloat(getComputedStyle(e).opacity);
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of Array.from(range.getClientRects())) {
        if (r.width < 2 || r.height < 2) continue;
        const name = `<${parent.tagName.toLowerCase()}${parent.className && typeof parent.className === "string" ? "." + parent.className.trim().split(/\s+/)[0] : ""}> "${(n.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30)}"`;
        out.push({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, r: m[0], g: m[1], b: m[2], a: (m[3] ?? 1) * opacity, name });
      }
    }
    return out;
  });

  const style = await page.addStyleTag({
    content: "*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; }",
  });
  let shot: Buffer;
  try {
    shot = await page.screenshot({ fullPage: true, animations: "disabled", caret: "hide" });
  } finally {
    await style.evaluate((el) => (el as Element).remove());
  }
  const { data, info } = await sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true });

  const problems: string[] = [];
  for (const line of lines) {
    const x0 = Math.max(0, Math.floor(line.x));
    const y0 = Math.max(0, Math.floor(line.y));
    const x1 = Math.min(info.width, Math.ceil(line.x + line.w));
    const y1 = Math.min(info.height, Math.ceil(line.y + line.h));
    let worst = Infinity;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * info.width + x) * 3;
        const br = data[i];
        const bg = data[i + 1];
        const bb = data[i + 2];
        // Text drawn at partial opacity is blended over the pixel first.
        const fr = line.a * line.r + (1 - line.a) * br;
        const fg = line.a * line.g + (1 - line.a) * bg;
        const fb = line.a * line.b + (1 - line.a) * bb;
        const c = ratio(luminance(fr, fg, fb), luminance(br, bg, bb));
        if (c < worst) worst = c;
      }
    }
    if (worst < MIN_CONTRAST) problems.push(`${line.name} has contrast ${worst.toFixed(2)}:1, under ${MIN_CONTRAST}:1`);
  }
  return problems;
}
