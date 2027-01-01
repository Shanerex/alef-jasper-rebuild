import type { CollectionConfig, Field } from "payload";
import { isStaff, nobody } from "../access";

/** The states of one email of an enquiry; `logged` means no Resend key, so it was only written to the log. */
export const EMAIL_STATES = ["pending", "sending", "sent", "failed", "logged"] as const;

/**
 * The four system fields that track one email (R-11), flat so the retry claim can update them in
 * one atomic statement. `update: nobody` makes Payload drop a staff change and keep the saved value.
 */
function emailFields(prefix: "notice" | "confirmation"): Field[] {
  const access = { update: nobody };
  const admin = { readOnly: true, position: "sidebar" as const };
  return [
    { name: `${prefix}State`, type: "select", options: [...EMAIL_STATES], defaultValue: "pending", required: true, index: true, access, admin },
    { name: `${prefix}Attempts`, type: "number", defaultValue: 0, required: true, access, admin },
    { name: `${prefix}NextAttemptAt`, type: "date", access, admin: { ...admin, date: { pickerAppearance: "dayAndTime" } } },
    { name: `${prefix}Error`, type: "text", access, admin },
  ];
}

/** A field the visitor submitted: shown to staff but never editable (R-8). */
function submitted(field: Field): Field {
  return { ...field, access: { update: nobody }, admin: { readOnly: true } } as Field;
}

/**
 * Visitor enquiries from the quote form. Staff-only (invariant 5, R-7): read, update and delete
 * need a logged-in user, and nobody can create over HTTP because rows come only from the form
 * route. GraphQL is off for this collection on top of the global switch. Staff change only
 * `status` and `notes` (R-8): every submitted and system field has `update: nobody`, so Payload
 * keeps the saved value and answers 200, which counts as refused. `ipHash` is a keyed hash of the
 * visitor address for the hourly limit; nobody can read it over HTTP, and the raw address is never
 * stored (R-4). Email state lives on the row so the row is the retry queue (R-11).
 */
export const Enquiries: CollectionConfig = {
  slug: "enquiries",
  graphQL: false,
  admin: { useAsTitle: "name", defaultColumns: ["createdAt", "name", "email", "status", "noticeState"] },
  defaultSort: "-createdAt",
  access: { read: isStaff, create: nobody, update: isStaff, delete: isStaff },
  fields: [
    submitted({ name: "name", type: "text", required: true }),
    submitted({ name: "email", type: "email", required: true }),
    submitted({ name: "message", type: "textarea", required: true }),
    submitted({ name: "phone", type: "text" }),
    submitted({ name: "company", type: "text" }),
    submitted({ name: "projectType", type: "text" }),
    { name: "status", type: "select", options: ["new", "handled"], defaultValue: "new", required: true, index: true, admin: { position: "sidebar" } },
    { name: "notes", type: "textarea" },
    { name: "ipHash", type: "text", index: true, access: { read: nobody, update: nobody }, admin: { hidden: true } },
    ...emailFields("notice"),
    ...emailFields("confirmation"),
  ],
};
