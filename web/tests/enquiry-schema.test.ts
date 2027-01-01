import { describe, expect, it } from "vitest";
import { LIMITS, validateEnquiry } from "@/enquiries/schema";

const valid = { name: "Test Person", email: "test.person@example.invalid", message: "An invented enquiry." };

describe("enquiry validation (AC-2)", () => {
  it("accepts the three required fields and trims them", () => {
    const r = validateEnquiry({ ...valid, name: "  Test Person  " });
    expect(r.ok && r.value.name).toBe("Test Person");
  });

  it("keeps optional fields, and turns blank or null ones into undefined", () => {
    const full = validateEnquiry({ ...valid, phone: " +000 ", company: "Example Co", projectType: "Rebar drawings" });
    expect(full.ok && [full.value.phone, full.value.company, full.value.projectType]).toEqual(["+000", "Example Co", "Rebar drawings"]);
    const blank = validateEnquiry({ ...valid, phone: "  ", company: null, projectType: "" });
    expect(blank.ok && [blank.value.phone, blank.value.company, blank.value.projectType]).toEqual([undefined, undefined, undefined]);
  });

  for (const field of ["name", "email", "message"] as const) {
    it(`rejects a missing ${field}, and a blank one`, () => {
      const { [field]: _removed, ...rest } = valid;
      for (const body of [rest, { ...valid, [field]: "   " }]) {
        const r = validateEnquiry(body);
        expect(r.ok).toBe(false);
        expect(!r.ok && Object.keys(r.errors)).toEqual([field]);
      }
    });
  }

  it("rejects a malformed email", () => {
    for (const email of ["nope", "a@b", "a b@example.invalid", "@example.invalid", "a@@example.invalid"]) {
      const r = validateEnquiry({ ...valid, email });
      expect(r.ok, email).toBe(false);
      expect(!r.ok && r.errors.email).toBe("Please enter a valid email address.");
    }
  });

  for (const [field, limit] of Object.entries(LIMITS)) {
    it(`accepts ${field} at ${limit} characters and rejects ${limit + 1}`, () => {
      const make = (n: number) => (field === "email" ? `${"a".repeat(n - "@example.invalid".length)}@example.invalid` : "x".repeat(n));
      const at = validateEnquiry({ ...valid, [field]: make(limit) });
      expect(at.ok, `${field} at limit`).toBe(true);
      const over = validateEnquiry({ ...valid, [field]: make(limit + 1) });
      expect(over.ok).toBe(false);
      expect(!over.ok && Object.keys(over.errors)).toEqual([field]);
    });
  }

  it("rejects control characters, allowing line breaks and tabs only in the message", () => {
    for (const bad of ["a\u0000b", "a\u0007b", "a\u001Fb", "a\u007Fb"]) {
      for (const field of ["name", "phone", "company", "projectType", "message"]) {
        expect(validateEnquiry({ ...valid, [field]: bad }).ok, `${field} ${JSON.stringify(bad)}`).toBe(false);
      }
    }
    for (const field of ["name", "phone", "company", "projectType"]) {
      expect(validateEnquiry({ ...valid, [field]: "a\nb" }).ok, field).toBe(false);
      expect(validateEnquiry({ ...valid, [field]: "a\tb" }).ok, field).toBe(false);
    }
    expect(validateEnquiry({ ...valid, message: "line one\r\nline two\tindented" }).ok).toBe(true);
  });

  it("rejects non-string values and non-object bodies without throwing", () => {
    expect(validateEnquiry({ ...valid, name: 5 }).ok).toBe(false);
    expect(validateEnquiry({ ...valid, message: { a: 1 } }).ok).toBe(false);
    for (const body of [null, "text", 5, [], undefined]) expect(validateEnquiry(body).ok).toBe(false);
  });

  it("drops keys it does not know, so a visitor cannot set status or email state", () => {
    const r = validateEnquiry({ ...valid, status: "handled", noticeState: "sent", ipHash: "x" });
    expect(r.ok).toBe(true);
    expect(r.ok && ["status", "noticeState", "ipHash"].some((k) => k in r.value)).toBe(false);
  });

  it("passes the honeypot value through for the route to check", () => {
    const r = validateEnquiry({ ...valid, website: "http://spam.invalid" });
    expect(r.ok && r.value.website).toBe("http://spam.invalid");
  });
});
