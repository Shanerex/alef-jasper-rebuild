import type { CollectionConfig } from "payload";
import { isStaff } from "../access";
import { refreshCollectionHooks } from "../refresh";

/**
 * One row of the book's project register. `number` is stored as an integer
 * and unique; the book prints it with leading zeros, which ALEF-016 adds when
 * it renders. `owner` and `contractor` are optional because the book prints a
 * dash where the party is not confirmed.
 */
export const RegisterEntries: CollectionConfig = {
  slug: "register-entries",
  admin: { useAsTitle: "name", defaultColumns: ["number", "name", "owner", "contractor"] },
  hooks: refreshCollectionHooks,
  defaultSort: "number",
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isStaff },
  fields: [
    {
      name: "number",
      type: "number",
      required: true,
      unique: true,
      index: true,
      min: 1,
      validate: (value: number | null | undefined) =>
        Number.isInteger(value) ? true : "Enter a whole number",
    },
    { name: "name", type: "text", required: true },
    { name: "owner", type: "text" },
    { name: "contractor", type: "text" },
  ],
};
