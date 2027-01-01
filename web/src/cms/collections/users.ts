import type { CollectionConfig } from "payload";
import { isStaff } from "../access";
import { forgotPasswordEndpoint } from "../forgot-password";
import { resetPasswordHTML } from "../reset-email";

/**
 * Staff accounts. One role, so no role field. Login lockout is set explicitly
 * even though 5 attempts and 10 minutes are Payload's defaults, so changing
 * the defaults upstream cannot silently weaken it (R-6, AC-10).
 * Every operation is staff-only (R-8): anonymous visitors cannot read, create
 * or change users. The password-reset email carries a link built from `SITE_URL` (R-13, ALEF-017). The "create first user" screen works through Payload's own
 * first-register endpoint, which refuses once any user exists.
 */
export const Users: CollectionConfig = {
  slug: "users",
  admin: { useAsTitle: "email" },
  endpoints: [forgotPasswordEndpoint],
  auth: {
    maxLoginAttempts: 5,
    lockTime: 600_000,
    forgotPassword: { generateEmailHTML: (args) => resetPasswordHTML(args) },
  },
  access: {
    admin: isStaff,
    read: isStaff,
    create: isStaff,
    update: isStaff,
    delete: isStaff,
    unlock: isStaff,
  },
  fields: [],
};
