import type { PayloadRequest } from "payload";

/**
 * Allows any logged-in staff user. There is exactly one role (R-6), so "has a
 * user" is the whole rule. Every collection and global names this (or `anyone`)
 * for every operation instead of relying on Payload's defaults, so a missing
 * line is visible in review. Typed as plain booleans (not `Access`) because the
 * `admin` access slot accepts only booleans. Gotcha: the Local API skips access rules unless
 * `overrideAccess: false`, so these rules only guard the HTTP API.
 */
export const isStaff = ({ req }: { req: PayloadRequest }): boolean => Boolean(req.user);

/**
 * Allows everyone, including anonymous requests. Used only for reading
 * `media`, because the public site shows its photos (R-7). Never use it for
 * anything that writes or for `users`.
 */
export const anyone = (): boolean => true;

/**
 * Allows nobody over HTTP. Used for creating `enquiries` (rows come only from the public form
 * route, through the Local API) and for fields staff may never change or see. Gotcha: the Local
 * API skips access rules by default, so our own code can still write these fields.
 */
export const nobody = (): boolean => false;
