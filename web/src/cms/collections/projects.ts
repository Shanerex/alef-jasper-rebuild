import type { CollectionConfig } from "payload";
import { isStaff } from "../access";
import { refreshCollectionHooks } from "../refresh";

/**
 * A portfolio project. `sector` is free text so a new sector needs no
 * migration (DEC-009). Each project points at one or more register entries
 * (R-4) and has a required photo; both are enforced here so staff cannot save
 * a half-filled project.
 */
export const Projects: CollectionConfig = {
  slug: "projects",
  admin: { useAsTitle: "name", defaultColumns: ["name", "sector", "location", "order"] },
  hooks: refreshCollectionHooks,
  defaultSort: "order",
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isStaff },
  fields: [
    { name: "slug", type: "text", required: true, unique: true, index: true },
    { name: "name", type: "text", required: true },
    { name: "sector", type: "text", required: true },
    { name: "location", type: "text", required: true },
    { name: "summary", type: "textarea" },
    { name: "order", type: "number", defaultValue: 0 },
    {
      name: "registerEntries",
      type: "relationship",
      relationTo: "register-entries",
      hasMany: true,
      required: true,
      minRows: 1,
    },
    { name: "photo", type: "upload", relationTo: "media", required: true },
  ],
};
