import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { api, createStaffAndLogin, payloadInstance, photoForm, resetData } from "./payload-helpers";

let token = "";

beforeAll(async () => {
  await resetData();
  token = await createStaffAndLogin();
});
beforeEach(async () => {
  const payload = await payloadInstance();
  for (const collection of ["projects", "team", "media", "offices", "register-entries"] as const) {
    await payload.delete({ collection, where: { id: { exists: true } } });
  }
});
afterAll(async () => (await payloadInstance()).destroy());

describe("register-entries", () => {
  it("refuses a second entry with the same number", async () => {
    const first = await api("POST", "/api/register-entries", { token, json: { number: 7, name: "First" } });
    expect(first.status).toBe(201);
    const second = await api("POST", "/api/register-entries", { token, json: { number: 7, name: "Second" } });
    expect(second.status).toBe(400);
    expect(JSON.stringify(second.body)).toMatch(/unique/i);
  });

  it("refuses a number that is not a whole number", async () => {
    const res = await api("POST", "/api/register-entries", { token, json: { number: 7.5, name: "Odd" } });
    expect(res.status).toBe(400);
  });
});

describe("media", () => {
  it("refuses an upload without alt text", async () => {
    const res = await api("POST", "/api/media", { token, form: photoForm({}) });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toMatch(/alt/i);
  });

  it("accepts an upload with alt text, a credit and the rendering mark", async () => {
    const res = await api("POST", "/api/media", {
      token,
      form: photoForm({ alt: "A made-up tower", credit: "Example Studio", isRendering: true }),
    });
    expect(res.status).toBe(201);
    expect(res.body.doc.isRendering).toBe(true);
  });

  it("refuses a file type that is not an allowed image", async () => {
    const form = new FormData();
    form.set("_payload", JSON.stringify({ alt: "A script" }));
    form.set("file", new File(["<svg xmlns='http://www.w3.org/2000/svg'/>"], "x.svg", { type: "image/svg+xml" }));
    const res = await api("POST", "/api/media", { token, form });
    expect(res.status).toBe(400);
  });
});

describe("deleting something still in use", () => {
  // Observed behaviour (plan risk): the database foreign key refuses the delete, so nothing is lost,
  // but Payload reports it as a generic 500 instead of a readable message. Staff see "something went
  // wrong" and the row stays. A friendlier message is a possible follow-up, not part of ALEF-015.
  it("refuses to delete a photo a project uses, and keeps the link", async () => {
    const media = await api("POST", "/api/media", { token, form: photoForm({ alt: "A made-up hall" }) });
    const entry = await api("POST", "/api/register-entries", { token, json: { number: 1, name: "Entry" } });
    const project = await api("POST", "/api/projects", {
      token,
      json: {
        slug: "made-up-hall",
        name: "Made-up Hall",
        sector: "Retail",
        location: "Testville",
        registerEntries: [entry.body.doc.id],
        photo: media.body.doc.id,
      },
    });
    expect(project.status).toBe(201);

    const removal = await api("DELETE", `/api/media/${media.body.doc.id}`, { token });
    expect(removal.status).toBeGreaterThanOrEqual(400);
    expect((await api("GET", `/api/media/${media.body.doc.id}`)).status).toBe(200);
    const after = await api("GET", `/api/projects/${project.body.doc.id}?depth=0`, { token });
    expect(after.body.photo).toBe(media.body.doc.id);
  });

  it("refuses to delete an office a team member uses, and keeps the link", async () => {
    const media = await api("POST", "/api/media", { token, form: photoForm({ alt: "Portrait" }) });
    const office = await api("POST", "/api/offices", {
      token,
      json: { name: "Test Office", company: "Example Co", role: "Branch", address: "1 Example Street", mapUrl: "https://example.invalid/m" },
    });
    const member = await api("POST", "/api/team", {
      token,
      json: { name: "Test Person", title: "Engineer", office: office.body.doc.id, photo: media.body.doc.id },
    });
    expect(member.status).toBe(201);

    const removal = await api("DELETE", `/api/offices/${office.body.doc.id}`, { token });
    expect(removal.status).toBeGreaterThanOrEqual(400);
    const after = await api("GET", `/api/team/${member.body.doc.id}?depth=0`, { token });
    expect(after.body.office).toBe(office.body.doc.id);
  });
});
