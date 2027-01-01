import type { CollectionConfig } from "payload";
import { isStaff } from "../access";
import { refreshCollectionHooks } from "../refresh";

/**
 * A team member. `active` defaults to true: hiding someone is an edit, not a
 * delete (DEC-020). `office` links to an office row so renaming an office
 * updates every member.
 */
export const Team: CollectionConfig = {
  slug: "team",
  admin: { useAsTitle: "name", defaultColumns: ["name", "title", "office", "active"] },
  hooks: refreshCollectionHooks,
  defaultSort: "order",
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isStaff },
  fields: [
    { name: "name", type: "text", required: true },
    { name: "title", type: "text", required: true },
    { name: "office", type: "relationship", relationTo: "offices", required: true },
    { name: "department", type: "text" },
    { name: "photo", type: "upload", relationTo: "media", required: true },
    { name: "order", type: "number", defaultValue: 0 },
    { name: "active", type: "checkbox", defaultValue: true },
  ],
};
