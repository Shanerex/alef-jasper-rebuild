import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { api, createEnquiryRow, createStaffAndLogin, payloadInstance, resetData } from "./payload-helpers";

const denied = [401, 403];
let token = "";
let id = 0;

beforeAll(async () => {
  await resetData();
  token = await createStaffAndLogin();
  id = (await createEnquiryRow({ name: "Original Name" })).id;
});
afterAll(async () => (await payloadInstance()).destroy());

describe("anonymous access to enquiries (AC-8)", () => {
  it("Local API with access enforced and no user: list and read are denied", async () => {
    const payload = await payloadInstance();
    await expect(payload.find({ collection: "enquiries", overrideAccess: false })).rejects.toThrow();
    await expect(payload.findByID({ collection: "enquiries", id, overrideAccess: false })).rejects.toThrow();
  });

  it("REST: list and read are denied and reveal nothing", async () => {
    const list = await api("GET", "/api/enquiries");
    expect(denied).toContain(list.status);
    expect(list.body.docs).toBeUndefined();
    const one = await api("GET", `/api/enquiries/${id}`);
    expect(denied).toContain(one.status);
    expect(JSON.stringify(one.body)).not.toContain("Original Name");
  });

  it("GraphQL does not exist: the enquiries cannot be queried that way", async () => {
    const res = await api("POST", "/api/graphql", { json: { query: "{ Enquiries { docs { name } } }" } });
    expect(res.status).toBe(404);
  });

  it("nobody, not even staff, can create a row over HTTP", async () => {
    const body = { name: "Injected", email: "x@example.invalid", message: "Injected" };
    expect(denied).toContain((await api("POST", "/api/enquiries", { json: body })).status);
    expect(denied).toContain((await api("POST", "/api/enquiries", { json: body, token })).status);
    const payload = await payloadInstance();
    expect((await payload.count({ collection: "enquiries" })).totalDocs).toBe(1);
  });

  it("anonymous change and delete are denied", async () => {
    expect(denied).toContain((await api("PATCH", `/api/enquiries/${id}`, { json: { status: "handled" } })).status);
    expect(denied).toContain((await api("DELETE", `/api/enquiries/${id}`)).status);
    const payload = await payloadInstance();
    const doc = await payload.findByID({ collection: "enquiries", id });
    expect(doc.status).toBe("new");
  });
});

describe("staff access to enquiries (AC-8)", () => {
  it("can list and read, and never sees the address hash", async () => {
    const list = await api("GET", "/api/enquiries", { token });
    expect(list.status).toBe(200);
    expect(list.body.docs).toHaveLength(1);
    const one = await api("GET", `/api/enquiries/${id}`, { token });
    expect(one.status).toBe(200);
    expect(one.body.name).toBe("Original Name");
    expect(one.body.ipHash).toBeUndefined();
  });
});
