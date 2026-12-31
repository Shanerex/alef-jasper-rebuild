import type { GlobalConfig } from "payload";
import { isStaff } from "../access";

/**
 * Company facts (label and value pairs) and the company history. History is
 * plain text, not rich text, so staff cannot break the page layout and no
 * editor package is needed.
 */
export const Company: GlobalConfig = {
  slug: "company",
  access: { read: isStaff, update: isStaff },
  fields: [
    {
      name: "facts",
      type: "array",
      fields: [
        { name: "label", type: "text", required: true },
        { name: "value", type: "text", required: true },
      ],
    },
    { name: "history", type: "textarea", required: true },
  ],
};
