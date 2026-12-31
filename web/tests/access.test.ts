import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  api,
  createSampleContent,
  createStaffAndLogin,
  globalSlugs,
  payloadInstance,
  privateCollections,
  resetData,
} from "./payload-helpers";

let ids: Record<string, number> = {};
const denied = [401, 403];

beforeAll(async () => {
  await resetData();
  await createStaffAndLogin();
  ids = await createSampleContent();
});
afterAll(async () => (await payloadInstance()).destroy());

describe("anonymous access to private collections", () => {
  for (const slug of privateCollections) {
    it(`${slug}: cannot list, read, create, change or delete`, async () => {
      const list = await api("GET", `/api/${slug}`);
      expect(denied).toContain(list.status);
      expect(list.body.docs).toBeUndefined();

      const one = await api("GET", `/api/${slug}/${ids[slug]}`);
      expect(denied).toContain(one.status);
      expect(one.body.id).toBeUndefined();

      expect(denied).toContain((await api("POST", `/api/${slug}`, { json: { name: "Injected", title: "Injected" } })).status);
      expect(denied).toContain((await api("PATCH", `/api/${slug}/${ids[slug]}`, { json: { name: "Changed", title: "Changed" } })).status);
      expect(denied).toContain((await api("DELETE", `/api/${slug}/${ids[slug]}`)).status);
    });
  }

  it("leaves the data exactly as it was after those attempts", async () => {
    const payload = await payloadInstance();
    for (const slug of privateCollections) {
      const doc: any = await payload.findByID({ collection: slug, id: ids[slug], depth: 0 });
      expect(JSON.stringify(doc)).not.toMatch(/Injected|Changed/);
    }
  });
});

describe("anonymous access to media", () => {
  it("can read the list and one photo", async () => {
    const list = await api("GET", "/api/media");
    expect(list.status).toBe(200);
    expect(list.body.docs).toHaveLength(1);
    expect((await api("GET", `/api/media/${ids.media}`)).status).toBe(200);
  });

  it("cannot create, change or delete a photo", async () => {
    expect(denied).toContain((await api("POST", "/api/media", { json: { alt: "Injected" } })).status);
    expect(denied).toContain((await api("PATCH", `/api/media/${ids.media}`, { json: { alt: "Changed" } })).status);
    expect(denied).toContain((await api("DELETE", `/api/media/${ids.media}`)).status);
    const payload = await payloadInstance();
    const doc = await payload.findByID({ collection: "media", id: ids.media });
    expect(doc.alt).toBe("A made-up building");
  });
});

describe("anonymous access to globals", () => {
  for (const slug of globalSlugs) {
    it(`${slug}: cannot read or save`, async () => {
      const read = await api("GET", `/api/globals/${slug}`);
      expect(denied).toContain(read.status);
      expect(read.body.heroHeading ?? read.body.history ?? read.body.names ?? read.body.phone).toBeUndefined();
      expect(denied).toContain((await api("POST", `/api/globals/${slug}`, { json: { heroHeading: "Injected", history: "Injected" } })).status);
    });
  }
});

describe("GraphQL", () => {
  it("does not exist: GET and POST on /api/graphql return 404", async () => {
    expect((await api("GET", "/api/graphql")).status).toBe(404);
    expect((await api("POST", "/api/graphql", { json: { query: "{ __typename }" } })).status).toBe(404);
    expect((await api("GET", "/api/graphql-playground")).status).toBe(404);
  });
});
