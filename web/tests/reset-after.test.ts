import config from "@payload-config";
import { handleEndpoints } from "payload";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetQueue } from "@/cms/reset-queue";
import { buildEmailAdapter } from "@/email/adapter";
import { api, payloadInstance, resetData, staffCredentials } from "./payload-helpers";

/** What each call to Next's `after()` was given, so a test can see what a request keeps alive. */
const registered: (() => unknown)[] = [];
vi.mock("next/server", () => ({ after: (task: () => unknown) => void registered.push(task) }));

let realEmail: unknown;

/** A promise and the function that settles it, for holding a job or a send until the test says so. */
function gate() {
  let open: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

/** True if `p` has settled within a short wait. */
async function settled(p: Promise<unknown>): Promise<boolean> {
  return Promise.race([p.then(() => true, () => true), new Promise<boolean>((r) => setTimeout(() => r(false), 150))]);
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
  registered.length = 0;
  await resetData();
  await (await payloadInstance()).create({ collection: "users", data: staffCredentials });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("what a reset request keeps alive after its answer (S-9)", () => {
  it("only accepted requests register after(), and each waits for its own job and email, not for the line", async () => {
    const payload = await payloadInstance();
    const sendGate = gate();
    vi.stubGlobal("fetch", vi.fn(async () => {
      await sendGate.wait;
      return new Response(JSON.stringify({ id: "stub" }), { status: 200 });
    }));
    const jobGates = [gate(), gate()];
    let calls = 0;
    const run = vi.spyOn(payload, "forgotPassword").mockImplementation((async () => {
      const mine = jobGates[calls++];
      // The first job sends an email; the second does not.
      if (calls === 1) await payload.email.sendEmail({ to: "a@example.invalid", subject: "s", html: "h" });
      await mine?.wait;
      return null;
    }) as never);

    // 70 at once while the first job is held: 1 running + 50 waiting are accepted, 19 are refused.
    const results = await Promise.all(Array.from({ length: 70 }, (_, i) => api("POST", "/api/users/forgot-password", { json: { email: `flood${i}@example.invalid` } })));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(registered.length).toBe(51);

    // Next runs each registered task after its own response: start them all.
    const tasks = registered.map((task) => Promise.resolve(task()));
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    expect(await settled(tasks[0])).toBe(false);

    jobGates[0].open();
    expect(await settled(tasks[0])).toBe(false); // its email is still being sent
    sendGate.open();
    expect(await settled(tasks[0])).toBe(true); // its own job and its own email are done
    // The second job is running and the other 49 still wait, yet the first request is already free.
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    expect(await settled(tasks[1])).toBe(false);
    expect(await settled(tasks[50])).toBe(false);
    jobGates[1].open();
    // Let the rest run to the end so nothing is left for the next test.
    run.mockImplementation((async () => null) as never);
    await resetQueue.idle();
    expect(await settled(tasks[50])).toBe(true);
  }, 30_000);

  it("a refused request leaves nothing behind after its answer", async () => {
    const payload = await payloadInstance();
    const hold = gate();
    vi.spyOn(payload, "forgotPassword").mockImplementation((async () => {
      await hold.wait;
      return null;
    }) as never);
    await Promise.all(Array.from({ length: 51 }, (_, i) => api("POST", "/api/users/forgot-password", { json: { email: `fill${i}@example.invalid` } })));
    const before = registered.length;
    const refused = await api("POST", "/api/users/forgot-password", { json: { email: "refused@example.invalid" } });
    expect(refused.status).toBe(200);
    expect(registered.length).toBe(before);
    hold.open();
    await resetQueue.idle();
  }, 30_000);
});

describe("the address and the body are capped (S-11)", () => {
  const long = (n: number) => `${"a".repeat(n - "@example.invalid".length)}@example.invalid`;

  it("an address over 254 characters is not queued, is not logged, and gets the same 200 and body", async () => {
    const payload = await payloadInstance();
    const run = vi.spyOn(payload, "forgotPassword").mockImplementation((async () => null) as never);
    const logs = (["error", "warn", "info"] as const).map((level) => vi.spyOn(payload.logger, level));
    const normal = await api("POST", "/api/users/forgot-password", { json: { email: "someone@example.invalid" } });
    const tooLong = await api("POST", "/api/users/forgot-password", { json: { email: long(255) } });
    const atLimit = await api("POST", "/api/users/forgot-password", { json: { email: long(254) } });
    await resetQueue.idle();
    expect([tooLong.status, tooLong.body]).toEqual([normal.status, normal.body]);
    expect(atLimit.status).toBe(200);
    expect(run).toHaveBeenCalledTimes(2); // the normal one and the 254-character one
    expect(JSON.stringify(run.mock.calls)).not.toContain("a".repeat(255 - 15));
    expect(JSON.stringify(logs.flatMap((l) => l.mock.calls))).not.toContain("aaaaaaaaaa");
  });

  it("a body is not read past the cap: a huge upload is cut off, and the answer is the same 200", async () => {
    const payload = await payloadInstance();
    const run = vi.spyOn(payload, "forgotPassword").mockImplementation((async () => null) as never);
    const normal = await api("POST", "/api/users/forgot-password", { json: { email: "someone@example.invalid" } });
    let pulled = 0;
    const chunk = new TextEncoder().encode("x".repeat(64 * 1024));
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pulled++ >= 400) controller.close();
        else controller.enqueue(chunk); // up to 25 MB on offer
      },
    });
    const response = await handleEndpoints({
      config,
      request: new Request("http://localhost:3000/api/users/forgot-password", { method: "POST", headers: { "content-type": "application/json" }, body, duplex: "half" } as RequestInit),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(normal.body);
    expect(pulled).toBeLessThan(10);
    await resetQueue.idle();
    expect(run).toHaveBeenCalledTimes(1); // only the normal request
  });

  it("a declared size over the cap is refused without reading, with the same answer", async () => {
    const normal = await api("POST", "/api/users/forgot-password", { json: { email: "someone@example.invalid" } });
    const big = JSON.stringify({ email: "someone@example.invalid", pad: "x".repeat(100_000) });
    const res = await api("POST", "/api/users/forgot-password", { json: JSON.parse(big), headers: { "content-length": String(big.length) } });
    expect([res.status, res.body]).toEqual([200, normal.body]);
  });
});
