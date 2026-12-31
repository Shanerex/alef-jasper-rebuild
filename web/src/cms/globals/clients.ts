import type { GlobalConfig } from "payload";
import { isStaff } from "../access";

/** The client name list shown as a directory on the public site. */
export const Clients: GlobalConfig = {
  slug: "clients",
  access: { read: isStaff, update: isStaff },
  fields: [
    {
      name: "names",
      type: "array",
      fields: [{ name: "name", type: "text", required: true }],
    },
  ],
};
