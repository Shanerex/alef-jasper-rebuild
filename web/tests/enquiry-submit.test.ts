import pg from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { HOURLY_LIMIT, submitEnquiry } from "@/enquiries/submit";
import { payloadInstance, resetData } from "./payload-helpers";

const input = { name: "Test Person", email: "test.person@example.invalid", message: "An invented enquiry." };
const RAW_IP = "203.0.113.77";

beforeEach(resetData);
afterAll(async () => (await payloadInstance()).destroy());

describe("submitEnquiry (AC-1, AC-4)", () => {
  it("saves a valid enquiry with pending emails and returns its id", async () => {
    const payload = await payloadInstance();
    const result = await submitEnquiry(payload, input, "hash-1");
    expect(result.ok).toBe(true);
    const row: any = await payload.findByID({ collection: "enquiries", id: (result as any).id });
    expect(row).toMatchObject({ name: "Test Person", status: "new", noticeState: "pending", confirmationState: "pending", noticeAttempts: 0 });
  });

  it("accepts the first 5 and refuses the 6th, with a Retry-After of about an hour", async () => {
    const payload = await payloadInstance();
    for (let i = 0; i < HOURLY_LIMIT; i++) expect((await submitEnquiry(payload, input, "hash-1")).ok).toBe(true);
    const sixth = await submitEnquiry(payload, input, "hash-1");
    expect(sixth.ok).toBe(false);
    expect(!sixth.ok && sixth.retryAfterSeconds).toBeGreaterThan(3500);
    expect(!sixth.ok && sixth.retryAfterSeconds).toBeLessThanOrEqual(3600);
    expect((await payload.count({ collection: "enquiries" })).totalDocs).toBe(5);
  });

  it("counts each visitor separately", async () => {
    const payload = await payloadInstance();
    for (let i = 0; i < HOURLY_LIMIT; i++) await submitEnquiry(payload, input, "hash-1");
    expect((await submitEnquiry(payload, input, "hash-2")).ok).toBe(true);
  });

  it("8 at once from one visitor give exactly 5 rows", async () => {
    const payload = await payloadInstance();
    const results = await Promise.all(Array.from({ length: 8 }, () => submitEnquiry(payload, input, "hash-1")));
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect(results.filter((r) => !r.ok)).toHaveLength(3);
    expect((await payload.count({ collection: "enquiries" })).totalDocs).toBe(5);
  });

  it("is allowed again after an hour", async () => {
    const payload = await payloadInstance();
    for (let i = 0; i < HOURLY_LIMIT; i++) await submitEnquiry(payload, input, "hash-1");
    expect((await submitEnquiry(payload, input, "hash-1")).ok).toBe(false);
    const later = new Date(Date.now() + 61 * 60 * 1000);
    expect((await submitEnquiry(payload, input, "hash-1", later)).ok).toBe(true);
  });

  it("stores no raw address in any column (the key is a hash passed in)", async () => {
    const payload = await payloadInstance();
    await submitEnquiry(payload, input, "a-hash-not-an-address");
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      const { rows } = await client.query("select e::text as row from enquiries e");
      expect(rows).toHaveLength(1);
      expect(rows[0].row).not.toContain(RAW_IP);
    } finally {
      await client.end();
    }
  });

  it("a refused submission saves nothing, so it never counts against the visitor", async () => {
    const payload = await payloadInstance();
    for (let i = 0; i < HOURLY_LIMIT + 3; i++) await submitEnquiry(payload, input, "hash-1");
    expect((await payload.count({ collection: "enquiries", where: { ipHash: { equals: "hash-1" } } })).totalDocs).toBe(5);
  });
});
