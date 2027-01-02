import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Photo, TeamMember } from "../src/lib/cms";

const reads = vi.hoisted(() => ({ team: [] as unknown[] }));
vi.mock("@/lib/cms", () => ({ getTeam: async () => reads.team }));

const portrait = (over: Partial<Photo> = {}): Photo => ({
  alt: "An invented portrait",
  credit: null,
  isRendering: false,
  url: "/api/media/file/p.jpg",
  width: 800,
  height: 1000,
  sizes: [{ name: "card", url: "/api/media/file/p-640x800.webp", width: 640 }],
  ...over,
});
const member = (name: string, photo: Photo | null, over: Partial<TeamMember> = {}): TeamMember => ({
  name,
  title: "Detailer",
  department: "Drawings",
  office: "Invented Head Office",
  photo,
  ...over,
});

/** Renders the team page with the given members and returns its HTML. */
async function render(team: TeamMember[]): Promise<string> {
  reads.team = team;
  const { default: TeamPage } = await import("../src/app/(site)/team/page");
  return renderToStaticMarkup(await TeamPage());
}

/** The HTML of the n-th member card (0-based). */
const cardAt = (html: string, n: number) => html.split("<article")[n + 1].split("</article>")[0];

describe("team page photo credits (ALEF-019 R-12, invariant 9)", () => {
  beforeEach(() => {
    reads.team = [];
  });

  it("shows a portrait's credit under the member details, not on the photo", async () => {
    const card = cardAt(await render([member("Invented Person A", portrait({ credit: "Example Studio" }))]), 0);
    expect(card).toContain("Example Studio");
    expect(card).toContain('data-credit="below"');
    expect(card).not.toContain('data-credit="tab"');
    // After the name, job title, department and office, so the names of a row stay level.
    expect(card.indexOf("Example Studio")).toBeGreaterThan(card.indexOf("Invented Head Office"));
    expect(card.indexOf("Invented Head Office")).toBeGreaterThan(card.indexOf("<h2>"));
    // And outside the photo's figure.
    expect(card.slice(card.indexOf("<figure"), card.indexOf("</figure>"))).not.toContain("data-credit");
  });

  it("marks a portrait that is a rendering, with its credit", async () => {
    const card = cardAt(await render([member("Invented Person B", portrait({ isRendering: true, credit: "Example Studio" }))]), 0);
    expect(card).toContain(">Rendering<");
    expect(card).toContain("Example Studio");
  });

  it("marks a rendering that has no credit text", async () => {
    const card = cardAt(await render([member("Invented Person C", portrait({ isRendering: true }))]), 0);
    expect(card).toContain(">Rendering<");
  });

  it("adds nothing for an uncredited portrait, and nothing for a member without one", async () => {
    const html = await render([member("Invented Person D", portrait()), member("Invented Person E", null)]);
    expect(html).not.toContain("data-credit");
    expect(html).not.toContain(">Rendering<");
  });

  it("gives each credited member their own credit in a row", async () => {
    const html = await render([
      member("Invented Person F", portrait({ credit: "Example Studio One" })),
      member("Invented Person G", portrait()),
      member("Invented Person H", portrait({ credit: "Example Studio Two" })),
    ]);
    expect(cardAt(html, 0)).toContain("Example Studio One");
    expect(cardAt(html, 1)).not.toContain("data-credit");
    expect(cardAt(html, 2)).toContain("Example Studio Two");
  });
});
