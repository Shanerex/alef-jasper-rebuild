import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handleSubmission } from "@/enquiries/handle-submission";
import { payloadInstance, resetData } from "./payload-helpers";

beforeEach(resetData);
afterAll(async () => (await payloadInstance()).destroy());

describe("database connection timeout (S-7, R-6)", () => {
  it("the pool has a connection timeout, so a wait for a connection ends", async () => {
    const payload = await payloadInstance();
    const options = (payload.db as unknown as { pool: { options: { connectionTimeoutMillis?: number } } }).pool.options;
    expect(options.connectionTimeoutMillis).toBeGreaterThan(0);
    expect(options.connectionTimeoutMillis).toBeLessThanOrEqual(10_000);
  });

  it("an enquiry that cannot get a connection fails with 500 and saves nothing, never a false success", async () => {
    const payload = await payloadInstance();
    const pool = (payload.db as unknown as { pool: { connect(): Promise<{ release(): void }>; options: { max: number } } }).pool;
    const held = await Promise.all(Array.from({ length: pool.options.max }, () => pool.connect()));
    try {
      const scheduled = vi.fn();
      const response = await handleSubmission(
        new Request("http://localhost:3000/contact/submit", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: "Test Person", email: "test.person@example.invalid", message: "An invented enquiry." }),
        }),
        { payload, schedule: scheduled, env: { PAYLOAD_SECRET: "s" } },
      );
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ status: "error" });
      expect(scheduled).not.toHaveBeenCalled();
    } finally {
      held.forEach((client) => client.release());
    }
    expect((await payload.count({ collection: "enquiries" })).totalDocs).toBe(0);
    // The pool recovers once connections are back.
    const again = await handleSubmission(
      new Request("http://localhost:3000/contact/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Test Person", email: "test.person@example.invalid", message: "An invented enquiry." }),
      }),
      { payload, schedule: () => undefined, env: { PAYLOAD_SECRET: "s" } },
    );
    expect(again.status).toBe(201);
  }, 30_000);
});
