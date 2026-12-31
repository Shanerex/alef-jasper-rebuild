import type { GlobalConfig } from "payload";
import { isStaff } from "../access";

/** Home page content: a hero (heading, text, optional image) and featured projects. */
export const Homepage: GlobalConfig = {
  slug: "homepage",
  access: { read: isStaff, update: isStaff },
  fields: [
    { name: "heroHeading", type: "text", required: true },
    { name: "heroText", type: "textarea", required: true },
    { name: "heroImage", type: "upload", relationTo: "media" },
    { name: "featuredProjects", type: "relationship", relationTo: "projects", hasMany: true },
  ],
};
