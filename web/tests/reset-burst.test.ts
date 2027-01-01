import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetQueue } from "@/cms/reset-queue";
import { buildEmailAdapter } from "@/email/adapter";
import { handleSubmission } from "@/enquiries/handle-submission";
import { api, payloadInstance, resetData, staffCredentials } from "./payload-helpers";

let realEmail: unknown;

/** A Resend stand-in that accepts every send at once. */
function stubResend() {
  const stub = vi.fn(async () => new Response(JSON.stringify({ id: "stub-id" }), { status: 200 }));
  vi.stubGlobal("fetch", stub);
  return stub;
}

beforeAll(async () => {
  const payload = await payloadInstance();
  realEmail = payload.email;
  payload.email = buildEmailAdapter({ RESEND_API_KEY: "re_test_key", MAIL_FROM: "ALEF <from@example.invalid>", ENQUIRY_TO: "to@example.invalid" })({ payload });
});
afterAll(async () => {
  const payload = await payloadInstance();
  payload.email = realEmail as typeof payload.email;
  await payload.destroy();
});
beforeEach(async () => {
  await resetData();
  await (await payloadInstance()).create({ collection: "users", data: staffCredentials });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a burst of anonymous reset requests (S-7)", () => {
  it("60 at once, staff and unknown mixed: every one answers 200 promptly and an enquiry sent meanwhile is saved", async () => {
    const stub = stubResend();
    const emails = [staffCredentials.email, ...Array.from({ length: 59 }, (_, i) => (i % 5 === 0 ? staffCredentials.email : `nobody${i}@example.invalid`))];
    const started = performance.now();
    const burst = emails.map((email) => api("POST", "/api/users/forgot-password", { json: { email } }));
    const enquiry = handleSubmission(
      new Request("http://localhost:3000/contact/submit", {
        method: "POST",
        headers: { "content-type": "application/json", "x-test-ip": "203.0.113.9" },
        body: JSON.stringify({ name: "Burst Visitor", email: "burst.visitor@example.invalid", message: "Sent during the burst." }),
      }),
      { payload: await payloadInstance(), schedule: () => undefined, env: { PAYLOAD_SECRET: "s", CLIENT_IP_HEADER: "x-test-ip" } },
    );
    const results = await Promise.all(burst);
    const saved = await enquiry;
    expect(performance.now() - started).toBeLessThan(10_000);
    expect(results.map((r) => r.status)).toEqual(emails.map(() => 200));
    expect(new Set(results.map((r) => JSON.stringify(r.body))).size).toBe(1);
    expect(saved.status).toBe(201);
    const payload = await payloadInstance();
    expect((await payload.count({ collection: "enquiries" })).totalDocs).toBe(1);
    // The staff address was asked for many times: the 15-second limit still lets exactly one email through.
    await vi.waitFor(() => expect(stub).toHaveBeenCalledTimes(1), { timeout: 10_000 });
    await new Promise((r) => setTimeout(r, 300));
    expect(stub).toHaveBeenCalledTimes(1);
  });

  it("the database still works right after the burst", async () => {
    stubResend();
    await Promise.all(Array.from({ length: 40 }, (_, i) => api("POST", "/api/users/forgot-password", { json: { email: `n${i}@example.invalid` } })));
    const payload = await payloadInstance();
    await expect(payload.count({ collection: "users" })).resolves.toMatchObject({ totalDocs: 1 });
  });

  it("a line that is full still answers 200 for every request, logs the dropped ones without an address, and recovers", async () => {
    const payload = await payloadInstance();
    let release: () => void = () => undefined;
    const hold = new Promise<void>((resolve) => (release = resolve));
    const run = vi.spyOn(payload, "forgotPassword").mockImplementation((async () => {
      await hold;
      return null;
    }) as never);
    const warned = vi.spyOn(payload.logger, "warn");
    const emails = Array.from({ length: 70 }, (_, i) => `flood${i}@example.invalid`);
    const results = await Promise.all(emails.map((email) => api("POST", "/api/users/forgot-password", { json: { email } })));
    expect(results.map((r) => r.status)).toEqual(emails.map(() => 200));
    expect(new Set(results.map((r) => JSON.stringify(r.body))).size).toBe(1);
    // One job runs and 50 wait: the other 19 are dropped and logged, with no address in the log.
    expect(warned.mock.calls.length).toBe(19);
    expect(JSON.stringify(warned.mock.calls)).not.toMatch(/flood\d+@/);
    release();
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(51));
    await resetQueue.idle();
    run.mockRestore();
    // After the flood the line works again: a staff request sends its email.
    const stub = stubResend();
    expect((await api("POST", "/api/users/forgot-password", { json: { email: staffCredentials.email } })).status).toBe(200);
    await vi.waitFor(() => expect(stub).toHaveBeenCalledTimes(1));
  }, 30_000);
});
