import type { GlobalConfig } from "payload";
import { isStaff } from "../access";

/**
 * Site-wide settings: who receives enquiry emails (used by ALEF-017), the
 * public phone number and the footer text.
 */
export const SiteSettings: GlobalConfig = {
  slug: "site-settings",
  access: { read: isStaff, update: isStaff },
  fields: [
    {
      name: "recipients",
      type: "array",
      fields: [{ name: "email", type: "email", required: true }],
    },
    { name: "phone", type: "text" },
    { name: "footerText", type: "textarea" },
  ],
};
