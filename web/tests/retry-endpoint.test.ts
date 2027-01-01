import { spawnSync } from "node:child_process";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { isAuthorized } from "@/enquiries/retry-endpoint";
import { api, createEnquiryRow, payloadInstance, resetData } from "./payload-helpers";

const SECRET = "test-cron-secret-value";

beforeEach(async () => {
  await resetData();
  vi.stubEnv("CRON_SECRET", SECRET);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await (await payloadInstance()).destroy();
});

describe("retry endpoint (AC-7)", () => {
  it("refuses a request with no secret, a wrong one, or the wrong scheme", async () => {
    await createEnquiryRow();
    const wrong: Record<string, string>[] = [{}, { authorization: "Bearer wrong" }, { authorization: SECRET }, { authorization: `Basic ${SECRET}` }, { authorization: `Bearer ${SECRET}x` }];
    for (const headers of wrong) {
      const res = await api("GET", "/api/enquiry-emails/retry", { headers });
      expect(res.status, JSON.stringify(headers)).toBe(401);
    }
    const payload = await payloadInstance();
    const row: any = (await payload.find({ collection: "enquiries" })).docs[0];
    expect(row.noticeState).toBe("pending");
  });

  it("refuses everything when the secret is unset or empty, even a blank header", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await api("GET", "/api/enquiry-emails/retry", { headers: { authorization: "Bearer " } })).status).toBe(401);
    expect((await api("GET", "/api/enquiry-emails/retry", { headers: { authorization: "Bearer" } })).status).toBe(401);
    expect((await api("GET", "/api/enquiry-emails/retry")).status).toBe(401);
    expect(isAuthorized("Bearer ", undefined)).toBe(false);
  });

  it("with the right secret it sweeps and returns counts only", async () => {
    const { id } = await createEnquiryRow({ name: "Visible Name", email: "visible@example.invalid" });
    const res = await api("GET", "/api/enquiry-emails/retry", { headers: { authorization: `Bearer ${SECRET}` } });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ tried: 2, sent: 2, failed: 0 });
    expect(JSON.stringify(res.body)).not.toMatch(/Visible|visible@/);
    const row: any = await (await payloadInstance()).findByID({ collection: "enquiries", id });
    expect(row.noticeState).toBe("logged");
  });

  it("does not accept a POST", async () => {
    const res = await api("POST", "/api/enquiry-emails/retry", { headers: { authorization: `Bearer ${SECRET}` } });
    expect([404, 405]).toContain(res.status);
  });

  it("`npm run email:retry` runs one sweep and prints the counts", async () => {
    const { id } = await createEnquiryRow();
    const webDir = path.resolve(import.meta.dirname, "..");
    const result = spawnSync(path.join(webDir, "node_modules/.bin/tsx"), ["src/enquiries/retry-cli.ts"], {
      cwd: webDir,
      env: { ...process.env, RESEND_API_KEY: "", MAIL_FROM: "", ENQUIRY_TO: "" },
      encoding: "utf8",
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('{"tried":2,"sent":2,"failed":0}');
    const row: any = await (await payloadInstance()).findByID({ collection: "enquiries", id });
    expect(row.confirmationState).toBe("logged");
  });
});
