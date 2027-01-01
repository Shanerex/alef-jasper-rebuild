import { describe, expect, it, vi } from "vitest";
import { clientKey } from "@/enquiries/client-ip";

const secret = "a-test-secret";
const key = (headers: Record<string, string>, env: Record<string, string> = {}, log = vi.fn()) =>
  clientKey(new Headers(headers), { PAYLOAD_SECRET: secret, ...env }, log);

describe("client key (AC-4, AC-5)", () => {
  it("header unset: every address header is ignored and all requests share one key", () => {
    const a = key({ "x-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2" });
    const b = key({ "x-forwarded-for": "9.9.9.9" });
    const c = key({});
    expect(a).toBe(b);
    expect(b).toBe(c);
  });

  it("header set: the key follows that header, and only that one", () => {
    const env = { CLIENT_IP_HEADER: "x-trusted-ip" };
    const one = key({ "x-trusted-ip": "1.1.1.1" }, env);
    expect(key({ "x-trusted-ip": "1.1.1.1", "x-forwarded-for": "8.8.8.8" }, env)).toBe(one);
    expect(key({ "x-trusted-ip": "2.2.2.2" }, env)).not.toBe(one);
  });

  it("a spoofed address header does not change the key (AC-5)", () => {
    const env = { CLIENT_IP_HEADER: "x-trusted-ip" };
    const honest = key({ "x-trusted-ip": "1.1.1.1" }, env);
    for (const spoof of ["x-forwarded-for", "x-real-ip", "forwarded", "cf-connecting-ip", "x-client-ip"]) {
      expect(key({ "x-trusted-ip": "1.1.1.1", [spoof]: "6.6.6.6" }, env)).toBe(honest);
    }
    expect(key({ "x-forwarded-for": "6.6.6.6" })).toBe(key({ "x-forwarded-for": "7.7.7.7" }));
  });

  it("a list uses the right-most value, which the host's proxy added", () => {
    const env = { CLIENT_IP_HEADER: "x-forwarded-for" };
    expect(key({ "x-forwarded-for": "6.6.6.6, 1.1.1.1" }, env)).toBe(key({ "x-forwarded-for": "1.1.1.1" }, env));
    expect(key({ "x-forwarded-for": "6.6.6.6, 1.1.1.1" }, env)).not.toBe(key({ "x-forwarded-for": "6.6.6.6" }, env));
  });

  it("header set but missing or not an address: shared key, and an error is logged", () => {
    const env = { CLIENT_IP_HEADER: "x-trusted-ip" };
    const log = vi.fn();
    const shared = key({}, {}, vi.fn());
    expect(key({}, env, log)).toBe(shared);
    expect(key({ "x-trusted-ip": "not-an-address" }, env, log)).toBe(shared);
    expect(log).toHaveBeenCalledTimes(2);
    expect(log.mock.calls[0][0]).toContain("x-trusted-ip");
  });

  it("IPv6: addresses in one /64 share a key, another /64 differs, spelling does not matter", () => {
    const env = { CLIENT_IP_HEADER: "x-ip" };
    const a = key({ "x-ip": "2001:db8:1:2:aaaa:bbbb:cccc:dddd" }, env);
    expect(key({ "x-ip": "2001:DB8:1:2::1" }, env)).toBe(a);
    expect(key({ "x-ip": "2001:0db8:0001:0002:0000:0000:0000:0001" }, env)).toBe(a);
    expect(key({ "x-ip": "2001:db8:1:3::1" }, env)).not.toBe(a);
    expect(key({ "x-ip": "::1" }, env)).not.toBe(a);
  });

  it("IPv4-mapped IPv6 counts as the IPv4 address", () => {
    const env = { CLIENT_IP_HEADER: "x-ip" };
    expect(key({ "x-ip": "::ffff:1.2.3.4" }, env)).toBe(key({ "x-ip": "1.2.3.4" }, env));
  });

  it("the output is a hash: never the raw address, and it depends on the secret", () => {
    const env = { CLIENT_IP_HEADER: "x-ip" };
    const out = key({ "x-ip": "203.0.113.7" }, env);
    expect(out).toMatch(/^[0-9a-f]{64}$/);
    expect(out).not.toContain("203");
    expect(clientKey(new Headers({ "x-ip": "203.0.113.7" }), { ...env, PAYLOAD_SECRET: "other" }, vi.fn())).not.toBe(out);
  });
});
