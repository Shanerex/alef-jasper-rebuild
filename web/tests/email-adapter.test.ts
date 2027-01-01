import { describe, expect, it, vi } from "vitest";
import { LOG_ADAPTER_NAME, buildEmailAdapter, mailSettings } from "@/email/adapter";

/** A stand-in for the Payload instance the adapter is initialised with: only the logger is used. */
function fakePayload() {
  return { logger: { info: vi.fn() } } as any;
}

describe("email adapter (AC-12)", () => {
  it("with no key it logs recipient and subject, and succeeds without sending anything", async () => {
    const payload = fakePayload();
    const adapter = buildEmailAdapter({ NODE_ENV: "development" })({ payload });
    expect(adapter.name).toBe(LOG_ADAPTER_NAME);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(adapter.sendEmail({ to: "a@example.invalid", subject: "Hello", text: "body with a link" })).resolves.toBeDefined();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    const logged = payload.logger.info.mock.calls[0][0];
    expect(logged.msg).toContain("a@example.invalid");
    expect(logged.msg).toContain("Hello");
    expect(logged.body).toBe("body with a link");
  });

  it("in production the log never holds the body", async () => {
    const payload = fakePayload();
    const adapter = buildEmailAdapter({ NODE_ENV: "production" })({ payload });
    await adapter.sendEmail({ to: "a@example.invalid", subject: "Hello", text: "secret visitor text" });
    expect(JSON.stringify(payload.logger.info.mock.calls)).not.toContain("secret visitor text");
  });

  it("with a key it refuses to start unless MAIL_FROM and ENQUIRY_TO are set", () => {
    expect(() => buildEmailAdapter({ RESEND_API_KEY: "k" })).toThrow(/MAIL_FROM and ENQUIRY_TO/);
    expect(() => buildEmailAdapter({ RESEND_API_KEY: "k", MAIL_FROM: "a@example.invalid" })).toThrow(/ENQUIRY_TO/);
    expect(() => buildEmailAdapter({ RESEND_API_KEY: "k", ENQUIRY_TO: "a@example.invalid" })).toThrow(/MAIL_FROM/);
  });

  it("with a key and both addresses it is the Resend adapter, with the sender from MAIL_FROM", () => {
    const adapter = buildEmailAdapter({ RESEND_API_KEY: "k", MAIL_FROM: "ALEF Site <from@example.invalid>", ENQUIRY_TO: "to@example.invalid" })({ payload: fakePayload() });
    expect(adapter.name).toBe("resend-rest");
    expect(adapter.defaultFromAddress).toBe("from@example.invalid");
    expect(adapter.defaultFromName).toBe("ALEF Site");
  });

  it("mailSettings reads MAIL_FROM and ENQUIRY_TO, and has invalid-domain placeholders otherwise", () => {
    expect(mailSettings({ MAIL_FROM: "f@example.invalid", ENQUIRY_TO: "t@example.invalid" })).toEqual({ from: "f@example.invalid", to: "t@example.invalid" });
    expect(mailSettings({}).to).toMatch(/\.invalid$/);
  });

  it("the test run forces RESEND_API_KEY empty, so it can never send real email", () => {
    expect(process.env.RESEND_API_KEY).toBe("");
  });
});

describe("what the log adapter writes (S-4)", () => {
  /** Sends one message through the log adapter built for `env` and returns what it logged. */
  async function logged(env: Record<string, string | undefined>) {
    const payload = fakePayload();
    await buildEmailAdapter(env)({ payload }).sendEmail({ to: "a@example.invalid", subject: "Hello", text: "SECRETBODY" });
    return JSON.stringify(payload.logger.info.mock.calls);
  }

  it("logs the body only when NODE_ENV is development or test", async () => {
    expect(await logged({ NODE_ENV: "development" })).toContain("SECRETBODY");
    expect(await logged({ NODE_ENV: "test" })).toContain("SECRETBODY");
  });

  it("an unset or other NODE_ENV is treated like production: recipient and subject, never the body", async () => {
    for (const NODE_ENV of [undefined, "", "production", "staging"]) {
      const text = await logged({ NODE_ENV });
      expect(text, String(NODE_ENV)).not.toContain("SECRETBODY");
      expect(text, String(NODE_ENV)).toContain("Hello");
    }
  });
});
