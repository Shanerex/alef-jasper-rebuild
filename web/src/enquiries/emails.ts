import type { MailSettings } from "../email/adapter";

/** The fields of an enquiry the notice email shows staff. */
export type NoticeEnquiry = {
  id: number;
  name: string;
  email: string;
  message: string;
  phone?: string | null;
  company?: string | null;
  projectType?: string | null;
};

/** A message ready for `payload.sendEmail`. */
export type OutgoingMail = { from: string; to: string; subject: string; text: string; replyTo?: string };

/** Fixed subject: visitor input never reaches a subject line, so it cannot inject headers or spam filters' attention. */
export const NOTICE_SUBJECT = "New enquiry from the ALEF website";
export const CONFIRMATION_SUBJECT = "We have received your enquiry";

/**
 * Builds the notice staff get for a new enquiry (R-9). Plain text, a fixed subject, the visitor as
 * reply-to so staff can answer directly, and every submitted field in the body, because the
 * notice is for staff. Gotcha: the email address was already validated to hold no line breaks, so
 * it is safe as a header value.
 */
export function buildNotice(enquiry: NoticeEnquiry, settings: MailSettings): OutgoingMail {
  const lines = [
    `Name: ${enquiry.name}`,
    `Email: ${enquiry.email}`,
    `Phone: ${enquiry.phone || "-"}`,
    `Company: ${enquiry.company || "-"}`,
    `Project type: ${enquiry.projectType || "-"}`,
    "",
    "Message:",
    enquiry.message,
    "",
    `Enquiry number ${enquiry.id}. Set its status and notes in the admin under Enquiries.`,
  ];
  return { from: settings.from, to: settings.to, replyTo: enquiry.email, subject: NOTICE_SUBJECT, text: lines.join("\n") };
}

/**
 * The confirmation's subject and text. It takes no arguments on purpose (R-10, invariant 6): what
 * the visitor typed cannot reach it, so it cannot echo their words back, which would let the form
 * be used to send arbitrary text to a stranger's address.
 */
export function confirmationContent(): { subject: string; text: string } {
  return {
    subject: CONFIRMATION_SUBJECT,
    text: [
      "Thank you for contacting ALEF.",
      "",
      "We have received your enquiry and a member of the team will reply to you soon.",
      "If it is urgent, please call the Dubai office on +971 4 2513840.",
      "",
      "If you did not send an enquiry, you can ignore this email.",
    ].join("\n"),
  };
}

/**
 * Addresses the confirmation to the visitor. `to` is used only as the recipient; the body comes
 * from `confirmationContent`, which never sees it.
 */
export function buildConfirmation(to: string, settings: MailSettings): OutgoingMail {
  return { from: settings.from, to, ...confirmationContent() };
}
