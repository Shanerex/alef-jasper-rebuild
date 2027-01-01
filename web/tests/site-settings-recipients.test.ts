import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { deliverOne } from "@/enquiries/deliver";
import { SiteSettings } from "@/cms/globals/site-settings";
import { createEnquiryRow, payloadInstance, resetData } from "./payload-helpers";

beforeAll(resetData);
afterAll(async () => {
  vi.unstubAllEnvs();
  await (await payloadInstance()).destroy();
});

describe("Site settings recipients (AC-12)", () => {
  it("stays in the schema, labelled 'not used' with a description that points to ENQUIRY_TO", () => {
    const field: any = SiteSettings.fields.find((f: any) => f.name === "recipients");
    expect(field.type).toBe("array");
    expect(field.label).toMatch(/not used/i);
    expect(field.admin.description).toContain("ENQUIRY_TO");
  });

  it("a notice goes to ENQUIRY_TO and ignores the list, even when the list holds addresses", async () => {
    const payload = await payloadInstance();
    await payload.updateGlobal({ slug: "site-settings", data: { recipients: [{ email: "listed@example.invalid" }] } });
    vi.stubEnv("ENQUIRY_TO", "staff-inbox@example.invalid");
    const { id } = await createEnquiryRow();
    const send = vi.fn(async () => "sent" as const);
    await deliverOne(payload, id, "notice", { send });
    const message = (send.mock.calls as unknown as [{ to: string }][])[0][0];
    expect(message.to).toBe("staff-inbox@example.invalid");
    expect(JSON.stringify(message)).not.toContain("listed@example.invalid");
  });
});
