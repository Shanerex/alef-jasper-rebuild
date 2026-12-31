import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { api, createStaffAndLogin, globalSlugs, payloadInstance, photoForm, resetData } from "./payload-helpers";

let token = "";
const created: Record<string, number> = {};

beforeAll(async () => {
  await resetData();
  token = await createStaffAndLogin();
});
afterAll(async () => (await payloadInstance()).destroy());

/** Creates a document through the API as staff and remembers its id. */
async function create(slug: string, json: unknown): Promise<number> {
  const res = await api("POST", `/api/${slug}`, { token, json });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  created[slug] = res.body.doc.id;
  return res.body.doc.id;
}

describe("a logged-in staff user", () => {
  it("creates a document in every collection", async () => {
    const photo = await api("POST", "/api/media", { token, form: photoForm({ alt: "A made-up building" }) });
    expect(photo.status).toBe(201);
    created.media = photo.body.doc.id;
    const entry = await create("register-entries", { number: 5, name: "Sample Tower" });
    const office = await create("offices", {
      name: "Sample Office",
      company: "Example Co",
      role: "Head office",
      address: "1 Example Street",
      phones: [{ phone: "+000 0 000 0001" }],
      mapUrl: "https://example.invalid/m",
    });
    await create("services", { title: "Sample Service", description: "A made-up service." });
    await create("team", { name: "Sample Person", title: "Engineer", office, photo: created.media });
    await create("projects", {
      slug: "sample-tower",
      name: "Sample Tower",
      sector: "Commercial",
      location: "Testville",
      registerEntries: [entry],
      photo: created.media,
    });
  });

  it("reads and edits each document", async () => {
    const edits: Record<string, Record<string, unknown>> = {
      media: { alt: "A made-up building, edited" },
      "register-entries": { name: "Sample Tower, edited" },
      offices: { company: "Example Co, edited" },
      services: { title: "Sample Service, edited" },
      team: { title: "Senior engineer" },
      projects: { name: "Sample Tower, edited" },
    };
    for (const [slug, json] of Object.entries(edits)) {
      const patch = await api("PATCH", `/api/${slug}/${created[slug]}`, { token, json });
      expect(patch.status, `${slug}: ${JSON.stringify(patch.body)}`).toBe(200);
      const read = await api("GET", `/api/${slug}/${created[slug]}`, { token });
      expect(read.status).toBe(200);
      expect(JSON.stringify(read.body)).toContain(Object.values(json)[0] as string);
    }
  });

  it("saves each global and reads it back", async () => {
    const data: Record<(typeof globalSlugs)[number], Record<string, unknown>> = {
      homepage: { heroHeading: "Test heading", heroText: "Test text.", featuredProjects: [created.projects] },
      company: { facts: [{ label: "Test fact", value: "42" }], history: "A made-up history." },
      clients: { names: [{ name: "Example Client A" }] },
      "site-settings": { recipients: [{ email: "staff@example.invalid" }], phone: "+000 0 000 0001", footerText: "Test footer." },
    };
    const marker: Record<(typeof globalSlugs)[number], string> = {
      homepage: "Test heading",
      company: "A made-up history.",
      clients: "Example Client A",
      "site-settings": "Test footer.",
    };
    for (const slug of globalSlugs) {
      const save = await api("POST", `/api/globals/${slug}`, { token, json: data[slug] });
      expect(save.status, `${slug}: ${JSON.stringify(save.body)}`).toBe(200);
      const read = await api("GET", `/api/globals/${slug}`, { token });
      expect(read.status).toBe(200);
      expect(JSON.stringify(read.body)).toContain(marker[slug]);
    }
  });

  it("deletes each document", async () => {
    // Children first: a project and a team member use the photo, the entry and the office.
    for (const slug of ["projects", "team", "register-entries", "offices", "services", "media"]) {
      const res = await api("DELETE", `/api/${slug}/${created[slug]}`, { token });
      expect(res.status, `${slug}: ${JSON.stringify(res.body)}`).toBe(200);
      expect((await api("GET", `/api/${slug}/${created[slug]}`, { token })).status).toBe(404);
    }
  });
});
