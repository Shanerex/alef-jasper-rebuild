import type { Page } from "@playwright/test";

/** The eight sizes AC-21 names: seven widths and a phone in landscape. */
export const AC21_SIZES = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 3840, height: 2160 },
  { width: 844, height: 390 },
] as const;

/**
 * Checks the layout of the page that is currently open against AC-21 and returns a list of
 * problems (empty when all is well). Run it once per size from `AC21_SIZES`.
 *
 * What it checks, and why each is a way a page "breaks":
 * - the page scrolls sideways;
 * - a visible element sticks out past the left or right edge of the screen;
 * - an element cuts its own content off (overflow hidden or scrolling sideways, or an ellipsis);
 * - two controls, images or lines of text overlap each other, except text or a control that sits
 *   in a `[data-on-photo]` element over an image inside that element's own parent (a hero's text,
 *   a credit tab). Text over text, or over a control, is always reported. Content that has
 *   scrolled beneath a sticky header is not an overlap, but at the top of the page it still is;
 * - below 64rem wide, a button, field or nav link is shorter than 44px;
 * - at 1920px wide and up, the content area is under 80% of the width, any row of a card list
 *   (`data-cards`) differs from its pattern (three per row by default; `data-cards="2 3"` is rows of
 *   two then three, repeating; `"4"` is four), or body text is not larger than it is at 1440px.
 *
 * What it cannot judge: whether the page looks good. A person views screenshots for that (T-27).
 * Gotchas: it ignores what is hidden from everyone (display none, zero size), visually hidden
 * text (the 1px clipped kind), and the `aria-hidden` honeypot field, since none is on screen.
 * Elements that wrap to several lines (text, and links inside a sentence) are compared line by
 * line, so a wrapped link does not count as overlapping its neighbours. Lines of one paragraph may overlap slightly when the
 * line height is below the font's own height, so text overlap counts only above 40% of a line.
 */
export async function checkLayout(page: Page, options: { bodyFontAt1440?: number } = {}): Promise<string[]> {
  const viewport = page.viewportSize()!;
  const problems: string[] = await page.evaluate(
    ({ width, height, bodyFontAt1440 }) => {
      const out: string[] = [];
      const root = document.documentElement;
      const describe = (el: Element) => {
        const id = el.id ? `#${el.id}` : "";
        const cls = typeof el.className === "string" && el.className ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}` : "";
        const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30);
        return `<${el.tagName.toLowerCase()}${id}${cls}>${text ? ` "${text}"` : ""}`;
      };

      /** True when nobody sees the element: not rendered, zero size, clipped to nothing or aria-hidden. */
      const unseen = (el: Element): boolean => {
        if (el.closest("[aria-hidden='true']")) return true;
        for (let e: Element | null = el; e; e = e.parentElement) {
          const cs = getComputedStyle(e);
          if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse") return true;
          if (e !== el && cs.contentVisibility === "hidden") return true;
          // Visually hidden wrappers (clipped to nothing) hide everything inside them.
          if (cs.clip === "rect(0px, 0px, 0px, 0px)" || cs.clipPath === "inset(50%)") return true;
        }
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return true;
        const cs = getComputedStyle(el);
        if (cs.clip === "rect(0px, 0px, 0px, 0px)" || cs.clipPath === "inset(50%)") return true;
        if (r.width <= 1 && r.height <= 1) return true;
        if (el.closest("dialog:not([open])")) return true;
        return false;
      };

      const all = Array.from(document.body.querySelectorAll("*")).filter((el) => !unseen(el) && !["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName));

      // 1. Sideways page scroll.
      if (root.scrollWidth > root.clientWidth + 1) out.push(`page scrolls sideways (scrollWidth ${root.scrollWidth} > ${root.clientWidth})`);
      if (document.body.scrollWidth > root.clientWidth + 1) out.push(`body is wider than the screen (${document.body.scrollWidth} > ${root.clientWidth})`);

      // 2. Elements outside the screen edges.
      for (const el of all) {
        const r = el.getBoundingClientRect();
        if (r.right > width + 1 || r.left < -1) out.push(`sticks out of the screen: ${describe(el)} (left ${Math.round(r.left)}, right ${Math.round(r.right)})`);
      }

      // 3. Content cut off inside its own box.
      for (const el of all) {
        const cs = getComputedStyle(el);
        if (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.tagName === "SELECT") continue;
        const clipsX = ["hidden", "clip", "auto", "scroll"].includes(cs.overflowX);
        if (clipsX && el.scrollWidth > el.clientWidth + 1 && el !== root && el !== document.body) {
          out.push(`cuts off or scrolls sideways: ${describe(el)} (${el.scrollWidth} > ${el.clientWidth})`);
        }
        const clipsY = ["hidden", "clip"].includes(cs.overflowY);
        if (clipsY && el.scrollHeight > el.clientHeight + 1 && el !== root && el !== document.body) {
          out.push(`cuts off vertically: ${describe(el)} (${el.scrollHeight} > ${el.clientHeight})`);
        }
      }

      // 4. Overlaps. Boxes: one per control or image, one per line of text.
      type Box = { owner: Element; kind: "control" | "text"; r: DOMRect; inline?: boolean };
      const boxes: Box[] = [];
      const isControl = (el: Element) => el.matches("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]");
      for (const el of all) {
        if (isControl(el) || el.tagName === "IMG" || el.tagName.toLowerCase() === "svg") {
          // A link inside a sentence that wraps is several boxes, one per line, not one tall box that covers its neighbours.
          const rects = getComputedStyle(el).display === "inline" ? Array.from(el.getClientRects()).filter((r) => r.width > 1 && r.height > 1) : [el.getBoundingClientRect()];
          for (const r of rects) boxes.push({ owner: el, kind: "control", r, inline: rects.length > 0 && getComputedStyle(el).display === "inline" });
        }
      }
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const parent = n.parentElement;
        if (!parent || !(n.textContent ?? "").trim() || unseen(parent)) continue;
        if (parent.closest("script, style, noscript, option")) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of Array.from(range.getClientRects())) if (r.width > 1 && r.height > 1) boxes.push({ owner: parent, kind: "text", r });
      }
      /** True when `text` sits on a photo on purpose: `image` is an img and `text` is in a `[data-on-photo]` whose parent holds that image. */
      const onPhoto = (text: Element, image: Element): boolean => {
        if (image.tagName !== "IMG" || text.tagName === "IMG") return false;
        const marked = text.closest("[data-on-photo]");
        return Boolean(marked?.parentElement?.contains(image));
      };
      /** True for anything inside a header that stays on screen while the page scrolls. */
      const underStuckHeader = (el: Element): boolean => {
        const bar = el.closest("header");
        return Boolean(bar && ["sticky", "fixed"].includes(getComputedStyle(bar).position));
      };
      let reported = 0;
      for (let i = 0; i < boxes.length && reported < 10; i++) {
        for (let j = i + 1; j < boxes.length && reported < 10; j++) {
          const a = boxes[i];
          const b = boxes[j];
          if (a.owner === b.owner || a.owner.contains(b.owner) || b.owner.contains(a.owner)) continue;
          if (onPhoto(a.owner, b.owner) || onPhoto(b.owner, a.owner)) continue;
          if (scrollY > 0 && underStuckHeader(a.owner) !== underStuckHeader(b.owner)) continue;
          const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
          const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
          if (w <= 2 || h <= 2) continue;
          const smaller = Math.min(a.r.height, b.r.height);
          // Lines of text, and links inside a sentence, have boxes a little taller than their line, so neighbouring lines may touch.
          const loose = (a.kind === "text" || a.inline) && (b.kind === "text" || b.inline);
          const needs = loose ? 0.4 : 0.2;
          if (h > smaller * needs || (a.kind === "control" && b.kind === "control" && !(a.inline && b.inline) && w * h > 16)) {
            out.push(`overlap: ${describe(a.owner)} and ${describe(b.owner)}`);
            reported++;
          }
        }
      }

      // 5. Touch targets below 64rem (1024px at the default text size).
      if (width < 1024) {
        const targets = all.filter((el) => el.matches("button, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, .aj-button, nav a"));
        for (const el of targets) {
          const r = el.getBoundingClientRect();
          if (r.height < 43.5) out.push(`target under 44px tall: ${describe(el)} (${Math.round(r.height)}px)`);
        }
      }

      // 6. Large screens.
      if (width >= 1920) {
        const containers = all.filter((el) => el.classList.contains("aj-container"));
        const widest = Math.max(0, ...containers.map((el) => el.getBoundingClientRect().width));
        if (widest / width < 0.8) out.push(`content fills only ${Math.round((widest / width) * 100)}% of the width`);
        for (const list of Array.from(document.querySelectorAll("[data-cards]"))) {
          if (unseen(list)) continue;
          const items = Array.from(list.children).filter((c) => !unseen(c));
          if (items.length < 3) continue;
          // The pattern: `data-cards="2 3"` means rows of two, then three, repeating.
          // A bare attribute (React writes `data-cards="true"`) has no numbers in it, so it means the default.
          const numbers = (list.getAttribute("data-cards") ?? "").split(/\s+/).map(Number).filter((n) => n > 0);
          const pattern = numbers.length > 0 ? numbers : [3];
          // Group the items into rows by their top edge, then check every row but the last exactly; the last may be shorter.
          const rows: number[] = [];
          let rowTop = Number.NEGATIVE_INFINITY;
          for (const item of items) {
            const top = item.getBoundingClientRect().top;
            if (Math.abs(top - rowTop) >= 4) {
              rows.push(0);
              rowTop = top;
            }
            rows[rows.length - 1]++;
          }
          rows.forEach((perRow, i) => {
            const expected = pattern[i % pattern.length];
            const last = i === rows.length - 1;
            if (last ? perRow > expected : perRow !== expected) out.push(`${perRow} cards per row, expected ${expected} (row ${i + 1} of ${rows.length}): ${describe(list)}`);
          });
        }
        const p = document.querySelector("main p");
        if (p && bodyFontAt1440 !== undefined) {
          const size = parseFloat(getComputedStyle(p).fontSize);
          if (!(size > bodyFontAt1440)) out.push(`body text ${size}px is not larger than ${bodyFontAt1440}px at 1440px`);
        }
      }
      void height;
      return out;
    },
    { width: viewport.width, height: viewport.height, bodyFontAt1440: options.bodyFontAt1440 },
  );
  return problems;
}

/**
 * Reads the font size of the first paragraph in `main` at 1440px wide, for the large-screen
 * comparison in `checkLayout`. Resizes the window and puts it back; the page is not reloaded.
 */
export async function bodyFontAt1440(page: Page): Promise<number | undefined> {
  const original = page.viewportSize()!;
  await page.setViewportSize({ width: 1440, height: 900 });
  const size = await page.evaluate(() => {
    const p = document.querySelector("main p");
    return p ? parseFloat(getComputedStyle(p).fontSize) : undefined;
  });
  await page.setViewportSize(original);
  return size;
}

/**
 * Opens `url` at each of the eight AC-21 sizes and runs `checkLayout`, returning every problem
 * prefixed with the size it appeared at (an empty list means the page passes AC-21).
 * Each page's own spec calls this, so a page is not done until it holds at all eight sizes.
 * It runs with reduced motion, so the page is measured finished, not mid-animation.
 */
export async function problemsAtAllSizes(page: Page, url: string): Promise<string[]> {
  const all: string[] = [];
  // Reduced motion, so the opening sequence and scroll reveals are finished and the page is measured as it rests (ALEF-019 AC-14).
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    for (const size of AC21_SIZES) {
      await page.setViewportSize(size);
      await page.goto(url);
      const base = await bodyFontAt1440(page);
      for (const problem of await checkLayout(page, { bodyFontAt1440: base })) all.push(`${size.width}x${size.height}: ${problem}`);
    }
  } finally {
    await page.emulateMedia({ reducedMotion: null });
  }
  return all;
}
