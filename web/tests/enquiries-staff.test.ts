import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { api, createEnquiryRow, createStaffAndLogin, payloadInstance, resetData } from "./payload-helpers";

let token = "";

beforeAll(async () => {
  await resetData();
  token = await createStaffAndLogin();
});
afterAll(async () => (await payloadInstance()).destroy());

/** Fields staff must not change, each with a different value to try. */
const locked: Record<string, unknown> = {
  name: "Changed",
  email: "changed@example.invalid",
  message: "Changed",
  phone: "Changed",
  company: "Changed",
  projectType: "Changed",
  ipHash: "changed-hash",
  noticeState: "sent",
  noticeAttempts: 9,
  noticeNextAttemptAt: "2030-01-01T00:00:00.000Z",
  noticeError: "Changed",
  confirmationState: "sent",
  confirmationAttempts: 9,
  confirmationNextAttemptAt: "2030-01-01T00:00:00.000Z",
  confirmationError: "Changed",
};

/** Reads the row straight from the database, including the hidden hash. */
async function stored(id: number) {
  const payload = await payloadInstance();
  return payload.findByID({ collection: "enquiries", id, depth: 0 }) as unknown as Promise<Record<string, unknown>>;
}

describe("staff changes to enquiries (AC-10)", () => {
  it("can set status and notes", async () => {
    const row = await createEnquiryRow();
    const res = await api("PATCH", `/api/enquiries/${row.id}`, { json: { status: "handled", notes: "Called back." }, token });
    expect(res.status).toBe(200);
    const after = await stored(row.id);
    expect(after.status).toBe("handled");
    expect(after.notes).toBe("Called back.");
  });

  for (const [field, value] of Object.entries(locked)) {
    it(`a change to ${field} leaves the row unchanged`, async () => {
      const row = await createEnquiryRow({ phone: "111", company: "Co", projectType: "Type" });
      const before = await stored(row.id);
      await api("PATCH", `/api/enquiries/${row.id}`, { json: { [field]: value }, token });
      const after = await stored(row.id);
      expect(after[field]).toEqual(before[field]);
    });
  }

  it("a bulk change to every locked field leaves every row unchanged, while status still applies", async () => {
    const a = await createEnquiryRow({ phone: "111" });
    const b = await createEnquiryRow({ phone: "222" });
    const beforeA = await stored(a.id);
    const beforeB = await stored(b.id);
    const res = await api("PATCH", `/api/enquiries?where[id][in][0]=${a.id}&where[id][in][1]=${b.id}`, {
      json: { ...locked, status: "handled" },
      token,
    });
    expect(res.status).toBe(200);
    for (const [row, before] of [[a, beforeA], [b, beforeB]] as const) {
      const after = await stored(row.id);
      for (const field of Object.keys(locked)) expect(after[field], field).toEqual(before[field]);
      expect(after.status).toBe("handled");
    }
  });

  it("saves the way the admin form does: multipart with the whole document in _payload, read-only fields included", async () => {
    const row = await createEnquiryRow({ phone: "111" });
    const before = await stored(row.id);
    const form = new FormData();
    form.set("_payload", JSON.stringify({ ...before, ...locked, status: "handled", notes: "Saved from the admin form." }));
    const res = await api("PATCH", `/api/enquiries/${row.id}`, { form, token });
    expect(res.status).toBe(200);
    const after = await stored(row.id);
    expect(after).toMatchObject({ status: "handled", notes: "Saved from the admin form." });
    for (const field of Object.keys(locked)) expect(after[field], field).toEqual(before[field]);
  });

  it("can delete a row, one at a time or in bulk", async () => {
    const a = await createEnquiryRow();
    const b = await createEnquiryRow();
    const c = await createEnquiryRow();
    expect((await api("DELETE", `/api/enquiries/${a.id}`, { token })).status).toBe(200);
    expect((await api("DELETE", `/api/enquiries?where[id][in][0]=${b.id}&where[id][in][1]=${c.id}`, { token })).status).toBe(200);
    const payload = await payloadInstance();
    const left = await payload.find({ collection: "enquiries", where: { id: { in: [a.id, b.id, c.id] } } });
    expect(left.totalDocs).toBe(0);
  });
});
