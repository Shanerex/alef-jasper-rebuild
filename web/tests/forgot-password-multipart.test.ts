import config from "@payload-config";
import { handleEndpoints } from "payload";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetQueue } from "@/cms/reset-queue";
import { buildEmailAdapter } from "@/email/adapter";
import { api, payloadInstance, resetData, staffCredentials } from "./payload-helpers";

const staff = staffCredentials.email;
const unknown = "nobody.here@example.invalid";
let realEmail: unknown;

/** A Resend stand-in that accepts every send, so a test can count the emails. */
function stubResend() {
  const stub = vi.fn(async () => new Response(JSON.stringify({ id: "stub-id" }), { status: 200 }));
  vi.stubGlobal("fetch", stub);
  return stub;
}

/** The body the admin's forgot-password form posts: FormData with one field, `_payload`, holding the JSON (Payload UI Form, createFormData). */
function adminForm(data: Record<string, unknown>, extra?: (form: FormData) => void): FormData {
  const form = new FormData();
  form.set("_payload", JSON.stringify(data));
  extra?.(form);
  return form;
}

const post = (form: FormData) => api("POST", "/api/users/forgot-password", { form });
const long = (n: number) => `${"a".repeat(n - "@example.invalid".length)}@example.invalid`;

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

describe("the admin's forgot-password form (multipart with _payload)", () => {
  it("works like the JSON request: same 200 and body, and one working email for a staff address", async () => {
    const stub = stubResend();
    vi.stubEnv("SITE_URL", "https://staff.example.invalid");
    try {
      const viaJson = await api("POST", "/api/users/forgot-password", { json: { email: unknown } });
      const viaForm = await post(adminForm({ email: staff }));
      expect([viaForm.status, viaForm.body]).toEqual([200, viaJson.body]);
      await vi.waitFor(() => expect(stub).toHaveBeenCalledTimes(1));
      await resetQueue.idle();
      expect(stub).toHaveBeenCalledTimes(1);
      const sent = JSON.parse((stub.mock.calls[0] as unknown as [string, { body: string }])[1].body);
      expect(sent.to).toBe(staff);
      expect(sent.html).toMatch(/https:\/\/staff\.example\.invalid\/admin\/reset\/[0-9a-f]{20,}/);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("a staff and an unknown address get identical answers, and the unknown one sends nothing", async () => {
    const stub = stubResend();
    const a = await post(adminForm({ email: unknown }));
    const b = await post(adminForm({ email: staff }));
    await resetQueue.idle();
    expect([a.status, a.body]).toEqual([b.status, b.body]);
    expect(stub).toHaveBeenCalledTimes(1);
  });

  it("a file part beside _payload is ignored", async () => {
    const stub = stubResend();
    const res = await post(adminForm({ email: staff }, (f) => f.set("file", new File([new Uint8Array([1, 2, 3])], "x.png", { type: "image/png" }))));
    expect(res.status).toBe(200);
    await vi.waitFor(() => expect(stub).toHaveBeenCalledTimes(1));
  });

  it("the address cap applies: 255 characters is not queued, 254 is, and both answer 200", async () => {
    const payload = await payloadInstance();
    const run = vi.spyOn(payload, "forgotPassword").mockImplementation((async () => null) as never);
    const normal = await post(adminForm({ email: "someone@example.invalid" }));
    const tooLong = await post(adminForm({ email: long(255) }));
    const atLimit = await post(adminForm({ email: long(254) }));
    await resetQueue.idle();
    expect([tooLong.status, tooLong.body]).toEqual([200, normal.body]);
    expect(atLimit.status).toBe(200);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("the body cap applies before parsing: a declared oversize multipart body gets the same 200 and is not processed", async () => {
    const payload = await payloadInstance();
    const run = vi.spyOn(payload, "forgotPassword").mockImplementation((async () => null) as never);
    const normal = await post(adminForm({ email: "someone@example.invalid" }));
    const big = adminForm({ email: "someone@example.invalid", pad: "x".repeat(100_000) });
    const res = await post(big);
    await resetQueue.idle();
    expect([res.status, res.body]).toEqual([200, normal.body]);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("a streamed oversize multipart body is cut off early, with the same 200", async () => {
    const payload = await payloadInstance();
    const run = vi.spyOn(payload, "forgotPassword").mockImplementation((async () => null) as never);
    const normal = await post(adminForm({ email: "someone@example.invalid" }));
    const boundary = "----cap";
    const head = new TextEncoder().encode(`--${boundary}\r\nContent-Disposition: form-data; name="_payload"\r\n\r\n`);
    const chunk = new TextEncoder().encode("x".repeat(64 * 1024));
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pulled === 0) controller.enqueue(head);
        if (pulled++ >= 400) controller.close();
        else controller.enqueue(chunk);
      },
    });
    const response = await handleEndpoints({
      config,
      request: new Request("http://localhost:3000/api/users/forgot-password", { method: "POST", headers: { "content-type": `multipart/form-data; boundary=${boundary}` }, body, duplex: "half" } as RequestInit),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(normal.body);
    expect(pulled).toBeLessThan(10);
    await resetQueue.idle();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("malformed multipart, a missing _payload, a bad _payload and a file only give a plain 400, never a 500, for any address", async () => {
    stubResend();
    const send = async (body: BodyInit, type: string) => {
      const res = await handleEndpoints({ config, request: new Request("http://localhost:3000/api/users/forgot-password", { method: "POST", headers: { "content-type": type }, body }) });
      return res.status;
    };
    const statuses = [
      await send("this is not multipart at all", "multipart/form-data; boundary=zz"),
      await send("--zz\r\nContent-Disposition: form-data; name=\"_payload\"\r\n\r\n{not json\r\n--zz--\r\n", "multipart/form-data; boundary=zz"),
      await send("--zz\r\nContent-Disposition: form-data; name=\"other\"\r\n\r\nvalue\r\n--zz--\r\n", "multipart/form-data; boundary=zz"),
      await send("--zz\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.txt\"\r\nContent-Type: text/plain\r\n\r\nhello\r\n--zz--\r\n", "multipart/form-data; boundary=zz"),
      await send("--zz\r\nContent-Disposition: form-data; name=\"_payload\"\r\n\r\n[1,2]\r\n--zz--\r\n", "multipart/form-data; boundary=zz"),
      await send("--zz\r\nContent-Disposition: form-data; name=\"_payload\"\r\n\r\n{\"email\":42}\r\n--zz--\r\n", "multipart/form-data; boundary=zz"),
      await send("", "multipart/form-data; boundary=zz"),
    ];
    expect(statuses).toEqual(statuses.map(() => 400));
  });
});
