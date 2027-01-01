import type { CollectionConfig } from "payload";
import { isStaff } from "../access";
import { refreshCollectionHooks } from "../refresh";

/**
 * A company office. `phones` is an array because the book gives some offices
 * two numbers. `mapUrl` is a plain link (a map search built from the address),
 * not an embed, so the public page loads no third-party script.
 */
export const Offices: CollectionConfig = {
  slug: "offices",
  admin: { useAsTitle: "name", defaultColumns: ["name", "company", "role"] },
  hooks: refreshCollectionHooks,
  defaultSort: "order",
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isStaff },
  fields: [
    { name: "name", type: "text", required: true },
    { name: "company", type: "text", required: true },
    { name: "role", type: "text", required: true },
    { name: "address", type: "textarea", required: true },
    { name: "phones", type: "array", fields: [{ name: "phone", type: "text", required: true }] },
    { name: "email", type: "email" },
    { name: "contact", type: "text" },
    { name: "mapUrl", type: "text", required: true },
    { name: "order", type: "number", defaultValue: 0 },
  ],
};
