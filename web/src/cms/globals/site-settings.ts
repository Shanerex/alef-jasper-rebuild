import type { GlobalConfig } from "payload";
import { isStaff } from "../access";
import { refreshGlobalHooks } from "../refresh";

/**
 * Site-wide settings: the public phone number and the footer text. `recipients` is kept but
 * labelled "not used": enquiry notices go to the `ENQUIRY_TO` variable (ALEF-017), so an admin
 * edit can never redirect them. Label only: no schema change, so no migration.
 */
export const SiteSettings: GlobalConfig = {
  slug: "site-settings",
  hooks: refreshGlobalHooks,
  access: { read: isStaff, update: isStaff },
  fields: [
    {
      name: "recipients",
      type: "array",
      label: "Recipients (not used)",
      admin: { description: "Not used. Enquiry notice emails go to the address in the ENQUIRY_TO setting on the server, not to this list." },
      fields: [{ name: "email", type: "email", required: true }],
    },
    { name: "phone", type: "text" },
    { name: "footerText", type: "textarea" },
  ],
};
