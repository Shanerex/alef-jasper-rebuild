import pg from "pg";
import { resetPasswordHTML } from "@/cms/reset-email";
import { resetQueue } from "@/cms/reset-queue";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { api, createStaffAndLogin, payloadInstance, resetData, staffCredentials } from "./payload-helpers";

const refused = [401, 403];
let userId = 0;

beforeAll(async () => {
  await resetData();
  await createStaffAndLogin();
  userId = (await (await payloadInstance()).find({ collection: "users", limit: 1 })).docs[0].id;
});
afterAll(async () => (await payloadInstance()).destroy());

describe("anonymous access to users", () => {
  it("cannot list or read staff accounts", async () => {
    const list = await api("GET", "/api/users");
    expect(refused).toContain(list.status);
    expect(JSON.stringify(list.body)).not.toContain(staffCredentials.email);
    const one = await api("GET", `/api/users/${userId}`);
    expect(refused).toContain(one.status);
    expect(JSON.stringify(one.body)).not.toContain(staffCredentials.email);
  });

  it("cannot create, change or delete a user", async () => {
    expect(refused).toContain((await api("POST", "/api/users", { json: { email: "intruder@example.invalid", password: "x-intruder-1" } })).status);
    expect(refused).toContain((await api("PATCH", `/api/users/${userId}`, { json: { email: "intruder@example.invalid" } })).status);
    expect(refused).toContain((await api("DELETE", `/api/users/${userId}`)).status);
    const payload = await payloadInstance();
    expect((await payload.count({ collection: "users" })).totalDocs).toBe(1);
  });

  it("cannot create a first user once a staff user exists", async () => {
    const res = await api("POST", "/api/users/first-register", {
      json: { email: "intruder@example.invalid", password: "x-intruder-1" },
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.body.token).toBeUndefined();
    const payload = await payloadInstance();
    expect((await payload.count({ collection: "users" })).totalDocs).toBe(1);
  });
});

describe("login lockout", () => {
  it("is configured for 5 attempts and 10 minutes", async () => {
    const payload = await payloadInstance();
    const auth = payload.collections.users.config.auth;
    expect(auth.maxLoginAttempts).toBe(5);
    expect(auth.lockTime).toBe(600_000);
  });

  it("locks after repeated failures, refuses the right password, and works again after the lock expires", async () => {
    for (let i = 0; i < 5; i++) {
      const bad = await api("POST", "/api/users/login", { json: { ...staffCredentials, password: "wrong-password" } });
      expect(bad.status).toBe(401);
    }
    const locked = await api("POST", "/api/users/login", { json: staffCredentials });
    expect(refused).toContain(locked.status);
    expect(locked.body.token).toBeUndefined();

    // Time travel: move the lock into the past instead of waiting 10 minutes.
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query("update users set lock_until = now() - interval '1 second'");
    await client.end();

    const again = await api("POST", "/api/users/login", { json: staffCredentials });
    expect(again.status).toBe(200);
    expect(again.body.token).toBeTruthy();
  });
});

describe("password reset email (AC-13)", () => {
  it("one request sends one email through the adapter, with a full link to the reset page", async () => {
    const payload = await payloadInstance();
    const spy = vi.spyOn(payload.email, "sendEmail");
    vi.stubEnv("SITE_URL", "https://staff.example.invalid/");
    try {
      const res = await api("POST", "/api/users/forgot-password", { json: { email: staffCredentials.email } });
      expect(res.status).toBe(200);
      // The reset runs after the answer (S-6, S-7), so wait for the line to empty.
      await resetQueue.idle();
      expect(spy).toHaveBeenCalledTimes(1);
      const message: any = spy.mock.calls[0][0];
      expect(message.to).toBe(staffCredentials.email);
      expect(message.html).toMatch(/href="https:\/\/staff\.example\.invalid\/admin\/reset\/[0-9a-f]{20,}"/);
      expect(message.html).not.toContain("//admin");
    } finally {
      vi.unstubAllEnvs();
      spy.mockRestore();
    }
  });

  it("the link uses http://localhost:3000 when SITE_URL is unset or empty", () => {
    expect(resetPasswordHTML({ token: "abc" }, {})).toContain('href="http://localhost:3000/admin/reset/abc"');
    expect(resetPasswordHTML({ token: "abc" }, { SITE_URL: "" })).toContain('href="http://localhost:3000/admin/reset/abc"');
  });

  it("an address that is not a staff account gets no email, and the same answer", async () => {
    const payload = await payloadInstance();
    const spy = vi.spyOn(payload.email, "sendEmail");
    try {
      const res = await api("POST", "/api/users/forgot-password", { json: { email: "nobody@example.invalid" } });
      expect(res.status).toBe(200);
      await resetQueue.idle();
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});
