import { inspect } from "node:util";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handleSubmission } from "@/enquiries/handle-submission";
import { MAX_BODY_BYTES } from "@/enquiries/schema";
import { payloadInstance, resetData } from "./payload-helpers";

const valid = { name: "Test Person", email: "test.person@example.invalid", message: "An invented enquiry about a made-up project." };
const env = { PAYLOAD_SECRET: "test-secret-for-route", CLIENT_IP_HEADER: "x-test-ip" };

/** Posts through the handler, collecting the after-response work so tests can run it when they choose. */
async function post(body: unknown, headers: Record<string, string> = {}, raw = false) {
  const payload = await payloadInstance();
  const scheduled: (() => Promise<void>)[] = [];
  const response = await handleSubmission(
    new Request("http://localhost:3000/contact/submit", {
      method: "POST",
      headers: { "content-type": "application/json", "x-test-ip": "203.0.113.5", ...headers },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
    { payload, schedule: (work) => scheduled.push(work), env },
  );
  return { response, json: await response.json(), scheduled, runScheduled: () => Promise.all(scheduled.map((w) => w())) };
}

const rows = async () => (await (await payloadInstance()).find({ collection: "enquiries", depth: 0, limit: 100 })).docs as any[];

beforeEach(resetData);
afterAll(async () => (await payloadInstance()).destroy());

describe("POST /contact/submit (AC-1, AC-2, AC-3, AC-6)", () => {
  it("201: a valid enquiry is saved first, answered received, and the emails run after the response", async () => {
    const { response, json, scheduled, runScheduled } = await post({ ...valid, phone: "+000 0 000 0000", company: "Example Co", projectType: "Rebar" });
    expect(response.status).toBe(201);
    expect(json).toEqual({ status: "received" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(scheduled).toHaveLength(1);
    let saved = await rows();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: "Test Person", company: "Example Co", projectType: "Rebar", noticeState: "pending" });
    await runScheduled();
    saved = await rows();
    expect(saved[0]).toMatchObject({ noticeState: "logged", confirmationState: "logged" });
  });

  it("400: each invalid input gets a message for its field and saves nothing", async () => {
    const cases: [object, string][] = [
      [{ ...valid, name: "" }, "name"],
      [{ ...valid, email: "not-an-email" }, "email"],
      [{ ...valid, message: "  " }, "message"],
      [{ ...valid, message: "x".repeat(5001) }, "message"],
      [{ ...valid, company: "x".repeat(201) }, "company"],
      [{ ...valid, projectType: "a\u0000b" }, "projectType"],
    ];
    for (const [body, field] of cases) {
      const { response, json, scheduled } = await post(body);
      expect(response.status, field).toBe(400);
      expect(Object.keys(json.errors), field).toEqual([field]);
      expect(scheduled).toHaveLength(0);
    }
    expect(await rows()).toHaveLength(0);
  });

  it("400: a body that is not JSON, or not an object, saves nothing", async () => {
    expect((await post("{not json", {}, true)).response.status).toBe(400);
    expect((await post("[]", {}, true)).response.status).toBe(400);
    expect((await post("null", {}, true)).response.status).toBe(400);
    expect(await rows()).toHaveLength(0);
  });

  it("413: a body over 32 KB is refused, by its declared size and by its real size", async () => {
    const big = JSON.stringify({ ...valid, message: "x".repeat(MAX_BODY_BYTES) });
    expect((await post(big, { "content-length": String(big.length) }, true)).response.status).toBe(413);
    expect((await post(big, {}, true)).response.status).toBe(413);
    expect(await rows()).toHaveLength(0);
  });

  it("429: the 6th in an hour is refused with Retry-After; the first 5 are saved", async () => {
    for (let i = 0; i < 5; i++) expect((await post(valid)).response.status).toBe(201);
    const sixth = await post(valid);
    expect(sixth.response.status).toBe(429);
    expect(Number(sixth.response.headers.get("retry-after"))).toBeGreaterThan(3000);
    expect(sixth.scheduled).toHaveLength(0);
    expect(await rows()).toHaveLength(5);
    // Another visitor is not affected.
    expect((await post(valid, { "x-test-ip": "203.0.113.6" })).response.status).toBe(201);
  });

  it("a spoofed address header does not give a 6th submission (AC-5)", async () => {
    for (let i = 0; i < 5; i++) await post(valid, { "x-forwarded-for": `198.51.100.${i}` });
    expect((await post(valid, { "x-forwarded-for": "198.51.100.99" })).response.status).toBe(429);
  });

  it("no raw address is stored in any column (AC-4)", async () => {
    await post(valid, { "x-test-ip": "203.0.113.5", "x-forwarded-for": "198.51.100.1" });
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      const { rows: all } = await client.query("select e::text as row from enquiries e");
      expect(all).toHaveLength(1);
      expect(all[0].row).not.toMatch(/203\.0\.113|198\.51\.100/);
    } finally {
      await client.end();
    }
  });

  it("honeypot: the same 201, no id, no row, no email, and it is not counted", async () => {
    const real = await post(valid);
    const trap = await post({ ...valid, website: "http://spam.invalid" });
    expect(trap.response.status).toBe(201);
    expect(trap.json).toEqual(real.json);
    expect(trap.scheduled).toHaveLength(0);
    expect(await rows()).toHaveLength(1);
    // Even a honeypot body that would fail validation gets the quiet 201.
    const broken = await post({ website: "x", email: "bad" });
    expect(broken.response.status).toBe(201);
    for (let i = 0; i < 10; i++) await post({ ...valid, website: "x" });
    expect((await post(valid)).response.status).toBe(201);
  });

  it("the visitor still gets 201 when the sender fails, and the row records the failure (AC-6)", async () => {
    const payload = await payloadInstance();
    const spy = vi.spyOn(payload, "sendEmail").mockRejectedValue(new Error("Resend is down"));
    try {
      const { response, runScheduled } = await post(valid);
      expect(response.status).toBe(201);
      await runScheduled();
      const [row] = await rows();
      expect(row).toMatchObject({ noticeState: "failed", confirmationState: "failed", noticeError: "Resend is down", noticeAttempts: 1 });
      expect(spy).toHaveBeenCalledTimes(2);
    } finally {
      spy.mockRestore();
    }
  });

  it("the scheduled work also sweeps: an older failed email is retried when it is due", async () => {
    const payload = await payloadInstance();
    const old = await payload.create({
      collection: "enquiries",
      data: { name: "Old", email: "old@example.invalid", message: "Older enquiry", ipHash: "h", noticeState: "failed", noticeAttempts: 1, noticeNextAttemptAt: new Date(Date.now() - 1000).toISOString(), confirmationState: "sent", confirmationAttempts: 1, status: "new" },
    });
    const { runScheduled } = await post(valid);
    await runScheduled();
    expect((await payload.findByID({ collection: "enquiries", id: old.id })).noticeState).toBe("logged");
  });

  it("S-3: when the save fails the log says why but holds none of the visitor's values", async () => {
    const payload = await payloadInstance();
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    // A real database refusal: its error carries the failing row, the query and its parameters.
    await client.query("ALTER TABLE enquiries ADD CONSTRAINT s3_always_fails CHECK (false)");
    const spies = (["error", "warn", "info", "debug"] as const).map((level) => vi.spyOn(payload.logger, level));
    try {
      const marked = {
        name: "MARKERNAME3c",
        email: "markeremail3c@example.invalid",
        message: "MARKERMESSAGE3c",
        phone: "MARKERPHONE3c",
        company: "MARKERCOMPANY3c",
        projectType: "MARKERPROJECT3c",
      };
      const { response } = await post(marked);
      expect(response.status).toBe(500);
      const text = inspect(spies.flatMap((s) => s.mock.calls), { depth: 12, maxStringLength: null });
      expect(text).not.toMatch(/MARKER/i);
      expect(text).toContain("23514"); // enough to diagnose: the database's error code
      expect(text).toMatch(/Saving an enquiry failed/);
    } finally {
      spies.forEach((s) => s.mockRestore());
      await client.query("ALTER TABLE enquiries DROP CONSTRAINT s3_always_fails");
      await client.end();
    }
  });

  it("500 with nothing scheduled when the save fails", async () => {
    const payload = await payloadInstance();
    const spy = vi.spyOn(payload.db, "beginTransaction").mockRejectedValue(new Error("db down"));
    try {
      const { response, json, scheduled } = await post(valid);
      expect(response.status).toBe(500);
      expect(json).toEqual({ status: "error" });
      expect(scheduled).toHaveLength(0);
    } finally {
      spy.mockRestore();
    }
  });
});
