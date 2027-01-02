import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  FALLBACK_HOME_HEADING,
  getAbout,
  getCounts,
  getHome,
  getNextProject,
  getOffices,
  getProject,
  getProjectSlugs,
  getProjects,
  getRegister,
  getServices,
  getSiteChrome,
  getTeam,
} from "../src/lib/cms";
import { createSampleContent, payloadInstance, resetData } from "./payload-helpers";

afterAll(async () => (await payloadInstance()).destroy());

describe("reads on an empty CMS", () => {
  beforeAll(resetData);

  it("returns empty lists and fallbacks without throwing, so an empty site still builds", async () => {
    expect(await getServices()).toEqual([]);
    expect(await getProjects()).toEqual([]);
    expect(await getProjectSlugs()).toEqual([]);
    expect(await getProject("nothing")).toBeNull();
    expect(await getRegister()).toEqual([]);
    expect(await getTeam()).toEqual([]);
    expect(await getOffices()).toEqual([]);
    expect(await getSiteChrome()).toEqual({ phone: null, footerText: null });
    expect(await getAbout()).toEqual({ facts: [], history: null, clients: [] });
    expect(await getHome()).toEqual({ heading: FALLBACK_HOME_HEADING, text: null, image: null, featured: [] });
  });

  it("counts zero of everything and has no next project (ALEF-019 R-6, R-11)", async () => {
    expect(await getCounts()).toEqual({ register: 0, clients: 0, offices: 0, projects: 0 });
    expect(await getNextProject("nothing")).toBeNull();
  });
});

describe("reads on invented content", () => {
  let ids: Record<string, number> = {};
  const secret = { owner: "Secret Owner Ltd", contractor: "Secret Builders Ltd", recipient: "inbox@secret-recipient.invalid" };

  beforeAll(async () => {
    await resetData();
    ids = await createSampleContent();
  });

  it("lists services by order, then title", async () => {
    const payload = await payloadInstance();
    await payload.create({ collection: "services", data: { title: "Zeta", description: "d", order: 1 } });
    await payload.create({ collection: "services", data: { title: "Alpha", description: "d", order: 1 } });
    await payload.create({ collection: "services", data: { title: "First", description: "d", order: -5 } });
    expect((await getServices()).map((s) => s.title)).toEqual(["First", "Sample Service", "Alpha", "Zeta"]);
  });

  it("lists the register by number with nulls for blanks, and pads nothing itself", async () => {
    const payload = await payloadInstance();
    await payload.create({ collection: "register-entries", data: { number: 12, name: "Twelve", owner: "An Owner" } });
    await payload.create({ collection: "register-entries", data: { number: 7, name: "Seven", contractor: "A Builder" } });
    const rows = await getRegister();
    expect(rows.map((r) => r.number)).toEqual([1, 7, 12]);
    expect(rows[0]).toEqual({ number: 1, name: "Sample Tower", owner: null, contractor: null });
    expect(rows[1].owner).toBeNull();
    expect(rows[2].contractor).toBeNull();
  });

  it("lists projects in staff order with a photo, and returns a detail by slug", async () => {
    const payload = await payloadInstance();
    const second = await payload.create({
      collection: "projects",
      data: {
        slug: "earlier-project",
        name: "Earlier Project",
        sector: "Retail",
        location: "Testburg",
        order: -1,
        summary: "A made-up summary.",
        registerEntries: [ids["register-entries"]],
        photo: ids.media,
      },
    });
    expect(second.id).toBeTruthy();
    const cards = await getProjects();
    expect(cards.map((p) => p.slug)).toEqual(["earlier-project", "sample-tower"]);
    expect(cards[0].photo?.alt).toBe("A made-up building");
    expect(cards[0].photo?.credit).toBe("Example Studio");
    expect(cards[0].photo?.isRendering).toBe(false);
    expect(await getProjectSlugs()).toEqual(expect.arrayContaining(["earlier-project", "sample-tower"]));
    const detail = await getProject("earlier-project");
    expect(detail?.summary).toBe("A made-up summary.");
    expect(detail?.entries).toEqual([{ number: 1, name: "Sample Tower" }]);
    expect(await getProject("no-such-project")).toBeNull();
  });

  it("counts register entries, clients, offices and projects, and returns no document (ALEF-019 R-6, R-18)", async () => {
    const payload = await payloadInstance();
    await payload.updateGlobal({ slug: "clients", data: { names: [{ name: "Example Client A" }, { name: "Example Client B" }, { name: "Example Client C" }] } });
    await payload.create({ collection: "register-entries", data: { number: 50, name: "Counted Entry", owner: secret.owner } });
    const counts = await getCounts();
    expect(counts).toEqual({ register: 4, clients: 3, offices: 1, projects: 2 });
    expect(JSON.stringify(counts)).not.toContain(secret.owner);
  });

  it("picks the next project in /projects order, wraps from the last to the first, and has none for an unknown address (ALEF-019 R-11, AC-9)", async () => {
    // Order is `earlier-project` (-1) then `sample-tower`.
    expect((await getNextProject("earlier-project"))?.slug).toBe("sample-tower");
    expect((await getNextProject("sample-tower"))?.slug).toBe("earlier-project");
    expect((await getNextProject("sample-tower"))?.photo?.alt).toBe("A made-up building");
    expect(await getNextProject("no-such-project")).toBeNull();
    const payload = await payloadInstance();
    const earlier = (await payload.find({ collection: "projects", where: { slug: { equals: "earlier-project" } } })).docs[0].id;
    await payload.delete({ collection: "projects", id: earlier });
    expect(await getNextProject("sample-tower")).toBeNull();
    await payload.create({
      collection: "projects",
      data: { slug: "earlier-project", name: "Earlier Project", sector: "Retail", location: "Testburg", order: -1, summary: "A made-up summary.", registerEntries: [ids["register-entries"]], photo: ids.media },
    });
  });

  it("gives a project detail no owner or contractor, even when the entry has them (R-7)", async () => {
    const payload = await payloadInstance();
    await payload.update({
      collection: "register-entries",
      id: ids["register-entries"],
      data: { owner: secret.owner, contractor: secret.contractor },
    });
    const detail = await getProject("sample-tower");
    const text = JSON.stringify(detail);
    expect(text).not.toContain(secret.owner);
    expect(text).not.toContain(secret.contractor);
    expect(text).not.toMatch(/owner|contractor/i);
    expect(detail?.entries[0]).toEqual({ number: 1, name: "Sample Tower" });
    // The register page does show them: that is its job.
    expect((await getRegister())[0].owner).toBe(secret.owner);
  });

  it("shows active team members only, in order, with the office name", async () => {
    const payload = await payloadInstance();
    await payload.create({ collection: "team", data: { name: "Hidden Person", title: "Engineer", office: ids.offices, photo: ids.media, active: false } });
    await payload.create({ collection: "team", data: { name: "Aaa First", title: "Lead", office: ids.offices, photo: ids.media, order: -2 } });
    const team = await getTeam();
    expect(team.map((m) => m.name)).toEqual(["Aaa First", "Sample Person"]);
    expect(team[1]).toMatchObject({ office: "Sample Office", title: "Engineer", department: null });
    expect(team[1].photo?.alt).toBe("A made-up building");
    expect(JSON.stringify(team)).not.toContain("Hidden Person");
  });

  it("returns offices with their phones and dashes for blanks left as null", async () => {
    const payload = await payloadInstance();
    await payload.update({ collection: "offices", id: ids.offices, data: { phones: [{ phone: "+000 1" }, { phone: "+000 2" }] } });
    const [office] = await getOffices();
    expect(office).toMatchObject({ name: "Sample Office", phones: ["+000 1", "+000 2"], email: null, contact: null });
  });

  it("gives the footer the phone and text but never the enquiry recipients (invariant 5)", async () => {
    const payload = await payloadInstance();
    await payload.updateGlobal({
      slug: "site-settings",
      data: { phone: "+000 0 000 0000", footerText: "Made-up footer.", recipients: [{ email: secret.recipient }] },
    });
    const chrome = await getSiteChrome();
    expect(chrome).toEqual({ phone: "+000 0 000 0000", footerText: "Made-up footer." });
    expect(JSON.stringify(chrome)).not.toContain(secret.recipient);
    for (const read of [getHome, getAbout, getServices, getProjects, getTeam, getOffices, getRegister]) {
      expect(JSON.stringify(await read())).not.toContain(secret.recipient);
    }
  });

  it("returns the home hero and the featured projects in the order staff set", async () => {
    const payload = await payloadInstance();
    const others = await payload.find({ collection: "projects", where: { slug: { equals: "earlier-project" } } });
    const earlier = others.docs[0].id;
    await payload.updateGlobal({
      slug: "homepage",
      data: { heroHeading: "Made-up heading", heroText: "Made-up text.", heroImage: ids.media, featuredProjects: [ids.projects, earlier] },
    });
    const home = await getHome();
    expect(home.heading).toBe("Made-up heading");
    expect(home.text).toBe("Made-up text.");
    expect(home.image?.alt).toBe("A made-up building");
    expect(home.featured.map((p) => p.slug)).toEqual(["sample-tower", "earlier-project"]);
    expect(home.featured[0].photo?.credit).toBe("Example Studio");
    await payload.updateGlobal({ slug: "homepage", data: { featuredProjects: [earlier, ids.projects] } });
    expect((await getHome()).featured.map((p) => p.slug)).toEqual(["earlier-project", "sample-tower"]);
    await payload.updateGlobal({ slug: "homepage", data: { heroImage: null } });
    expect((await getHome()).image).toBeNull();
  });

  it("returns the company facts, history and client names", async () => {
    const payload = await payloadInstance();
    await payload.updateGlobal({ slug: "company", data: { facts: [{ label: "Founded", value: "1999" }], history: "A made-up history." } });
    await payload.updateGlobal({ slug: "clients", data: { names: [{ name: "Example Client A" }, { name: "Example Client B" }] } });
    expect(await getAbout()).toEqual({
      facts: [{ label: "Founded", value: "1999" }],
      history: "A made-up history.",
      clients: ["Example Client A", "Example Client B"],
    });
  });

  it("lists every size Payload made for a photo, and none for an old photo", async () => {
    const photo = (await getProjects())[0].photo!;
    expect(photo.sizes.map((s) => s.name)).toEqual(expect.arrayContaining(["card", "large", "hero"]));
    expect(photo.sizes.every((s) => s.url.startsWith("/api/media/file/") && s.width > 0)).toBe(true);
    // A row that predates the sizes (no size columns filled) falls back to the original file.
    const pg = await import("pg");
    const client = new pg.default.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query("update media set sizes_card_url = null, sizes_card_width = null, sizes_large_url = null, sizes_large_width = null, sizes_hero_url = null, sizes_hero_width = null");
    await client.end();
    const old = (await getProjects())[0].photo!;
    expect(old.sizes).toEqual([]);
    expect(old.url).toMatch(/^\/api\/media\/file\//);
  });
});
