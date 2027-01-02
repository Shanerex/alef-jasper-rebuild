import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Photo as PhotoFigure, PhotoCredit } from "../src/components/site/photo";
import type { Photo } from "../src/lib/cms";
import { SIZES_CARD, SIZES_CARD_LARGE, SIZES_HALF, SIZES_HERO, SIZES_INDEX, SIZES_PORTRAIT, SIZES_PROJECT_HERO, imageAttributes } from "../src/lib/photo";

const photo = (over: Partial<Photo> = {}): Photo => ({
  alt: "A made-up tower",
  credit: null,
  isRendering: false,
  url: "/api/media/file/tower.jpg",
  width: 2400,
  height: 1600,
  sizes: [
    { name: "card", url: "/api/media/file/tower-768x512.webp", width: 768 },
    { name: "large", url: "/api/media/file/tower-1280x853.webp", width: 1280 },
    { name: "hero", url: "/api/media/file/tower-1920x1280.webp", width: 1920 },
  ],
  ...over,
});

describe("plan sizes values", () => {
  it("are the strings the plan names", () => {
    expect(SIZES_CARD).toBe(
      "(min-width: 100rem) 26.5vw, (min-width: 82rem) 379px, (min-width: 64rem) 30vw, (min-width: 48rem) 45vw, calc(100vw - 2.5rem)",
    );
    expect(SIZES_HERO).toBe("100vw");
    expect(SIZES_PROJECT_HERO).toBe("100vw");
    expect(SIZES_INDEX).toBe("(min-width: 64rem) 58vw, (min-width: 48rem) 45vw, calc(100vw - 2rem)");
    expect(SIZES_CARD_LARGE).toBe("(min-width: 100rem) 40vw, (min-width: 82rem) 590px, (min-width: 64rem) 46vw, (min-width: 48rem) 45vw, calc(100vw - 2rem)");
    expect(SIZES_HALF).toBe("(min-width: 64rem) 50vw, 100vw");
    expect(SIZES_PORTRAIT).toBe("(min-width: 100rem) 20vw, (min-width: 64rem) 23vw, (min-width: 48rem) 30vw, 45vw");
  });
});

describe("imageAttributes", () => {
  it("builds a srcset from every size, with the large file as the plain src", () => {
    const a = imageAttributes(photo(), SIZES_CARD);
    expect(a.srcSet).toBe(
      "/api/media/file/tower-768x512.webp 768w, /api/media/file/tower-1280x853.webp 1280w, /api/media/file/tower-1920x1280.webp 1920w",
    );
    expect(a.src).toBe("/api/media/file/tower-1280x853.webp");
    expect(a.sizes).toBe(SIZES_CARD);
    expect(a.width).toBe(2400);
    expect(a.height).toBe(1600);
  });
  it("lists a file once when several sizes have the same width, as a small photo does", () => {
    const small = photo({
      width: 300,
      height: 200,
      sizes: ["card", "large", "hero"].map((name) => ({ name: name as "card", url: "/api/media/file/s-300x200.webp", width: 300 })),
    });
    const a = imageAttributes(small, SIZES_HALF);
    expect(a.srcSet).toBe("/api/media/file/s-300x200.webp 300w");
    expect(a.src).toBe("/api/media/file/s-300x200.webp");
  });
  it("falls back to the original file, without srcset or sizes, when a photo has no sizes yet", () => {
    const a = imageAttributes(photo({ sizes: [] }), SIZES_CARD);
    expect(a.src).toBe("/api/media/file/tower.jpg");
    expect(a.srcSet).toBeUndefined();
    expect(a.sizes).toBeUndefined();
  });
  it("leaves out width and height when the photo does not know them", () => {
    const a = imageAttributes(photo({ width: null, height: null }), SIZES_CARD);
    expect(a.width).toBeUndefined();
    expect(a.height).toBeUndefined();
  });
});

describe("Photo component", () => {
  const render = (p: Photo, extra = {}) => renderToStaticMarkup(createElement(PhotoFigure, { photo: p, sizes: SIZES_CARD, ...extra }));

  it("shows the exact credit next to a credited photo (AC-7)", () => {
    const html = render(photo({ credit: "Example Studio / J. Doe" }));
    expect(html).toContain("<figcaption");
    expect(html).toContain("Example Studio / J. Doe");
  });
  it("shows no credit line and no placeholder for an uncredited photo (AC-7)", () => {
    const html = render(photo());
    expect(html).not.toContain("figcaption");
    expect(html).not.toMatch(/credit|photo by|unknown|n\/a/i);
  });
  it("labels a rendering and only a rendering (AC-8)", () => {
    expect(render(photo({ isRendering: true }))).toContain("Rendering");
    expect(render(photo())).not.toContain("Rendering");
  });
  it("shows both the label and the credit when a rendering has a credit", () => {
    const html = render(photo({ isRendering: true, credit: "Example Studio" }));
    expect(html).toContain("Rendering");
    expect(html).toContain("Example Studio");
  });
  it("always has alt text and size attributes, and loads lazily unless it is the first image", () => {
    const html = render(photo());
    expect(html).toContain('alt="A made-up tower"');
    expect(html).toContain('width="2400"');
    expect(html).toContain('loading="lazy"');
    const first = render(photo(), { priority: true });
    expect(first).toContain('fetchPriority="high"');
    expect(first).not.toContain('loading="lazy"');
  });
  it("puts the credit in a navy tab on the photo when asked, marked as text on a photo (ALEF-019 AC-10)", () => {
    const html = render(photo({ credit: "Example Studio" }), { credit: "tab" });
    expect(html).toMatch(/<figcaption[^>]*data-credit="tab"[^>]*data-on-photo=""/);
    expect(html).toContain("Example Studio");
  });
  it("puts the credit below the photo by default, and shows none when another part of the page does (ALEF-019)", () => {
    expect(render(photo({ credit: "Example Studio" }))).toMatch(/<figcaption[^>]*data-credit="below"/);
    const none = render(photo({ credit: "Example Studio", isRendering: true }), { credit: "none" });
    expect(none).not.toContain("figcaption");
    expect(none).not.toContain("Example Studio");
    expect(none).not.toContain("data-credit");
  });
  it("marks a rendering without uppercase styling in the markup, and a tab for an unmarked photo is absent", () => {
    expect(render(photo({ isRendering: true }), { credit: "tab" })).toContain(">Rendering<");
    expect(render(photo(), { credit: "tab" })).not.toContain("data-credit");
  });
  it("queues later photos of a long list behind the first: lazy with low fetch priority", () => {
    const html = render(photo(), { lowPriority: true });
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('fetchPriority="low"');
  });
});

describe("PhotoCredit", () => {
  const credit = (p: Photo) => renderToStaticMarkup(createElement(PhotoCredit, { photo: p }));
  it("is a line of text with the label and the credit, marked as below the name (ALEF-019 R-8)", () => {
    const html = credit(photo({ isRendering: true, credit: "Example Studio" }));
    expect(html).toMatch(/^<p[^>]*data-credit="below"/);
    expect(html).toContain("Rendering");
    expect(html).toContain("Example Studio");
  });
  it("renders nothing for an unmarked, uncredited photo", () => {
    expect(credit(photo())).toBe("");
  });
});
