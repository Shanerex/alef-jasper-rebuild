import type { CollectionConfig } from "payload";
import { isStaff } from "../access";
import { refreshCollectionHooks } from "../refresh";

/** A service the company offers, shown in `order` on the services page. */
export const Services: CollectionConfig = {
  slug: "services",
  admin: { useAsTitle: "title", defaultColumns: ["title", "order"] },
  hooks: refreshCollectionHooks,
  defaultSort: "order",
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isStaff },
  fields: [
    { name: "title", type: "text", required: true },
    { name: "description", type: "textarea", required: true },
    { name: "order", type: "number", defaultValue: 0 },
  ],
};
