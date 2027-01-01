import { describe, expect, it } from "vitest";
import { buildConfirmation, buildNotice, confirmationContent } from "@/enquiries/emails";

const settings = { from: "ALEF <from@example.invalid>", to: "staff@example.invalid" };
/** Every field holds its own unique marker, so any leak of input into an email is found. */
const markers = {
  name: "MARKERNAME7a1",
  email: "markeremail7a1@example.invalid",
  message: "MARKERMESSAGE7a1",
  phone: "MARKERPHONE7a1",
  company: "MARKERCOMPANY7a1",
  projectType: "MARKERPROJECT7a1",
};
const enquiry = { id: 41, ...markers };

describe("enquiry emails (AC-11, AC-12)", () => {
  it("the confirmation subject and body hold none of the visitor's values", () => {
    const mail = buildConfirmation(markers.email, settings);
    for (const [field, marker] of Object.entries(markers)) {
      if (field === "email") continue; // the address is the recipient, checked below
      expect(mail.subject, field).not.toContain(marker);
      expect(mail.text, field).not.toContain(marker);
    }
    expect(mail.subject).not.toContain("markeremail");
    expect(mail.text).not.toContain("markeremail");
    expect(mail.text.toLowerCase()).not.toContain("marker");
  });

  it("the confirmation content is the same whoever writes in, because it takes no input", () => {
    expect(confirmationContent.length).toBe(0);
    expect(buildConfirmation("a@example.invalid", settings).text).toBe(buildConfirmation("b@example.invalid", settings).text);
  });

  it("the confirmation goes to the visitor from MAIL_FROM", () => {
    const mail = buildConfirmation(markers.email, settings);
    expect(mail.to).toBe(markers.email);
    expect(mail.from).toBe(settings.from);
  });

  it("the notice holds every submitted value, with a fixed subject", () => {
    const mail = buildNotice(enquiry, settings);
    for (const [field, marker] of Object.entries(markers)) expect(mail.text, field).toContain(marker);
    for (const marker of Object.values(markers)) expect(mail.subject).not.toContain(marker);
  });

  it("the notice goes to ENQUIRY_TO from MAIL_FROM, with the visitor as reply-to", () => {
    const mail = buildNotice(enquiry, settings);
    expect(mail.to).toBe("staff@example.invalid");
    expect(mail.from).toBe(settings.from);
    expect(mail.replyTo).toBe(markers.email);
  });

  it("a notice with no optional fields shows dashes, not 'undefined'", () => {
    const mail = buildNotice({ id: 1, name: "N", email: "n@example.invalid", message: "M" }, settings);
    expect(mail.text).not.toMatch(/undefined|null/);
  });
});
