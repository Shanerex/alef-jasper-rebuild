import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Photo, ProjectCard, ProjectDetail } from "../src/lib/cms";

const reads = vi.hoisted(() => ({ project: null as unknown, next: null as unknown }));
vi.mock("@/lib/cms", () => ({
  getProject: async () => reads.project,
  getNextProject: async () => reads.next,
  getProjectSlugs: async () => [],
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const photo: Photo = {
  alt: "An invented building",
  credit: "Example Studio",
  isRendering: true,
  url: "/api/media/file/x.jpg",
  width: 2000,
  height: 1333,
  sizes: [{ name: "large", url: "/api/media/file/x-1280x853.webp", width: 1280 }],
};
const detail = (over: Partial<ProjectDetail> = {}): ProjectDetail => ({
  slug: "sample",
  name: "Sample Tower",
  sector: "Aviation",
  location: "Testburg",
  photo,
  summary: null,
  entries: [{ number: 7, name: "Sample Tower" }],
  ...over,
});
const card = (over: Partial<ProjectCard> = {}): ProjectCard => ({ slug: "other", name: "Other Tower", sector: "Retail", location: "Elsewhere", photo, ...over });

/** Renders the project page with the reads replaced by the given project, and returns its HTML. */
async function render(project: ProjectDetail | null, next: ProjectCard | null = null): Promise<string> {
  reads.project = project;
  reads.next = next;
  const { default: ProjectPage } = await import("../src/app/(site)/projects/[slug]/page");
  return renderToStaticMarkup(await ProjectPage({ params: Promise.resolve({ slug: "sample" }) }));
}

describe("project page without a photo (ALEF-019 AC-7, A-4)", () => {
  beforeEach(() => {
    reads.project = null;
    reads.next = null;
  });

  it("shows the name and facts on plain navy: no image, no light, no credit", async () => {
    const html = await render(detail({ photo: null }), card({ photo: null }));
    expect(html).toContain("<h1>Sample Tower</h1>");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("data-light");
    expect(html).not.toContain("data-credit");
    expect(html).toContain("<dt>Sector</dt><dd>Aviation</dd>");
    expect(html).toContain("<dt>Location</dt><dd>Testburg</dd>");
    expect(html).toContain("<dt>Register number</dt><dd>007</dd>");
    // The next project still shows its text without a picture.
    expect(html).toContain("Other Tower");
  });

  it("with a photo has the hero photo, its tab, and one light in the facts band only", async () => {
    const html = await render(detail());
    expect((html.match(/data-light/g) ?? []).length).toBe(1);
    expect(html.indexOf("data-light")).toBeGreaterThan(html.indexOf("data-facts"));
    expect(html).toContain('data-credit="tab"');
    expect(html).toContain(">Rendering<");
  });

  it("never prints an owner or contractor, and leaves out the next link for a single project", async () => {
    const html = await render(detail({ entries: [{ number: 7, name: "Sample Tower" }, { number: 8, name: "Sample Tower Phase 2" }] }));
    expect(html).not.toMatch(/owner|contractor/i);
    expect(html).not.toContain("data-next-project");
    expect(html).toContain("On our register");
  });

  it("answers an unknown address with not-found", async () => {
    await expect(render(null)).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
