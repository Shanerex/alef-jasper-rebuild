import { inspect } from "node:util";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildEmailAdapter } from "@/email/adapter";
import { api, payloadInstance, resetData, staffCredentials } from "./payload-helpers";

const PROVIDER_TEXT = "You can only send testing emails to your own email address MARKERPROVIDER9z";
const staff = staffCredentials.email;
const unknown = "nobody.here@example.invalid";

let realEmail: unknown;
let token = "";

/** Replaces `fetch` with a Resend stand-in that answers after `delayMs` with `status` (or never, when `hang`). */
function stubResend(options: { status?: number; delayMs?: number; hang?: boolean; hold?: Promise<void>; echo?: (html: string) => string } = {}) {
  const { status = 403, delayMs = 0, hang = false, hold, echo } = options;
  const stub = vi.fn(async (_url: unknown, init?: { body?: string }) => {
    if (hang) return new Promise<Response>(() => undefined);
    if (hold) await hold;
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    const body = status === 200 ? { id: "stub-id" } : { statusCode: status, name: "validation_error", message: echo ? echo(JSON.parse(init?.body ?? "{}").html ?? "") : PROVIDER_TEXT };
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal("fetch", stub);
  return stub;
}

/** One anonymous reset request, with its answer and how long it took. */
async function reset(email: string) {
  const started = performance.now();
  const res = await api("POST", "/api/users/forgot-password", { json: { email } });
  return { ...res, ms: performance.now() - started };
}

beforeAll(async () => {
  const payload = await payloadInstance();
  realEmail = payload.email;
  // The real Resend adapter, so a refusal reaches the code under test exactly as it would live.
  payload.email = buildEmailAdapter({ RESEND_API_KEY: "re_test_key", MAIL_FROM: "ALEF <from@example.invalid>", ENQUIRY_TO: "to@example.invalid" })({ payload });
});
afterAll(async () => {
  const payload = await payloadInstance();
  payload.email = realEmail as typeof payload.email;
  await payload.destroy();
});
beforeEach(async () => {
  await resetData();
  const payload = await payloadInstance();
  await payload.create({ collection: "users", data: staffCredentials });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Reads the reset token the request stored, so tests can check it never appears in a log. */
async function storedToken(): Promise<string> {
  const payload = await payloadInstance();
  const row: any = await payload.db.findOne({ collection: "users", where: { email: { equals: staff } } });
  return row?.resetPasswordToken ?? "";
}

describe("a refused or hung reset email (S-1, S-2)", () => {
  it("S-1: the provider refusing gives a staff address the same status and body as an unknown one, with no provider text", async () => {
    stubResend({ status: 403 });
    const a = await reset(staff);
    const b = await reset(unknown);
    expect(a.status).toBe(200);
    expect(a.status).toBe(b.status);
    expect(a.body).toEqual(b.body);
    expect(JSON.stringify(a.body)).not.toMatch(/MARKERPROVIDER|testing emails|validation_error|Error sending/);
  });

  it("S-1: the failure is logged for staff, without the reset link or token", async () => {
    const payload = await payloadInstance();
    const logged = vi.spyOn(payload.logger, "error");
    stubResend({ status: 403 });
    expect((await reset(staff)).status).toBe(200);
    await vi.waitFor(() => expect(logged).toHaveBeenCalled());
    token = await storedToken();
    expect(token).toMatch(/^[0-9a-f]{20,}$/);
    const text = inspect(logged.mock.calls, { depth: 10 });
    expect(text).not.toContain(token);
    expect(text).not.toMatch(/\/admin\/reset|href=/);
    expect(text).toMatch(/reset/i);
  });

  it("S-2: the answer comes while the send is still unfinished, and the send completes once released", async () => {
    let release: () => void = () => undefined;
    const hold = new Promise<void>((resolve) => (release = resolve));
    const stub = stubResend({ status: 200, hold });
    const staffAnswer = await reset(staff);
    expect(staffAnswer.status).toBe(200);
    // The answer is back, yet the send has not finished: it is waiting for the test to release it.
    await vi.waitFor(() => expect(stub).toHaveBeenCalledTimes(1));
    let finished = false;
    void hold.then(() => (finished = true));
    expect(finished).toBe(false);
    release();
    await vi.waitFor(() => expect(finished).toBe(true));
  });

  it("S-6: the answer does not wait for the token to be written: it is back while the operation is still running", async () => {
    const payload = await payloadInstance();
    let release: () => void = () => undefined;
    const hold = new Promise<void>((resolve) => (release = resolve));
    const started = vi.fn();
    vi.spyOn(payload, "forgotPassword").mockImplementation((async () => {
      started();
      await hold;
      return null;
    }) as never);
    const answer = await reset(staff);
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual((await reset(unknown)).body);
    await vi.waitFor(() => expect(started).toHaveBeenCalled());
    release();
  });

  it("S-8: a token the provider repeats in any form never reaches the log", async () => {
    const payload = await payloadInstance();
    const logged = vi.spyOn(payload.logger, "error");
    const forms: Record<string, (t: string) => string> = {
      link: (t) => `https://staff.example.invalid/admin/reset/${t}`,
      bare: (t) => t,
      upper: (t) => t.toUpperCase(),
      urlEncoded: (t) => `https%3A%2F%2Fstaff.example.invalid%2Fadmin%2Freset%2F${t}`,
      escapedSlashes: (t) => `https:\\/\\/staff.example.invalid\\/admin\\/reset\\/${t}`,
      doubleEncoded: (t) => `%252Fadmin%252Freset%252F${t}`,
      hexEncoded: (t) => [...t].map((c) => "%" + c.charCodeAt(0).toString(16)).join(""),
      inWords: (t) => `reset-token:${t}`,
    };
    let seen = 0;
    for (const [name, form] of Object.entries(forms)) {
      stubResend({ status: 403, echo: (html) => `provider says ${form(/reset\/([0-9a-f]{40})/.exec(html)![1])} end` });
      await payload.db.updateOne({ collection: "users", where: { email: { equals: staff } }, data: { resetPasswordRequestedAt: null }, options: { atomic: true } });
      expect((await reset(staff)).status, name).toBe(200);
      await vi.waitFor(() => expect(logged.mock.calls.length, name).toBeGreaterThan(seen));
      seen = logged.mock.calls.length;
      const realToken = await storedToken();
      expect(realToken, name).toMatch(/^[0-9a-f]{40}$/);
      const text = inspect(logged.mock.calls.at(-1), { depth: 10 });
      expect(text.toLowerCase(), name).not.toContain(realToken);
      expect(text, name).not.toMatch(/[0-9a-f]{32,}/i);
      expect(text, name).not.toMatch(/\/reset\/|%2Freset|reset%2F|%252F/i);
    }
  });

  it("AC-13 still holds: one request sends one email, with the full link, and an unknown address sends none", async () => {
    const stub = stubResend({ status: 200 });
    vi.stubEnv("SITE_URL", "https://staff.example.invalid");
    try {
      await reset(unknown);
      expect(stub).not.toHaveBeenCalled();
      expect((await reset(staff)).status).toBe(200);
      await vi.waitFor(() => expect(stub).toHaveBeenCalledTimes(1));
      const sent = JSON.parse((stub.mock.calls[0] as unknown as [string, { body: string }])[1].body);
      expect(sent.to).toBe(staff);
      expect(sent.html).toMatch(/https:\/\/staff\.example\.invalid\/admin\/reset\/[0-9a-f]{20,}/);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("the 15-second limit between reset emails to one address still applies", async () => {
    const stub = stubResend({ status: 200 });
    await reset(staff);
    await reset(staff);
    await vi.waitFor(() => expect(stub).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 200));
    expect(stub).toHaveBeenCalledTimes(1);
  });

  it("enquiry emails still report a refusal, so it is recorded and retried (R-11)", async () => {
    stubResend({ status: 403 });
    const payload = await payloadInstance();
    // `payload.sendEmail` was bound to the adapter at start-up, so call the swapped-in adapter itself.
    await expect(payload.email.sendEmail({ to: "a@example.invalid", subject: "s", text: "t" })).rejects.toThrow(/403/);
  });

  it("S-1: a provider that never answers does not change the answer either", async () => {
    stubResend({ hang: true });
    const a = await reset(staff);
    const b = await reset(unknown);
    expect([a.status, a.body]).toEqual([b.status, b.body]);
    expect(a.status).toBe(200);
  });
});
