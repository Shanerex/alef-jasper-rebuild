import type { APIRequestContext } from "@playwright/test";
import { STAFF } from "../env";

let cached: Promise<string> | undefined;

/**
 * Logs in as the invented e2e staff user through Payload's API and returns the login token.
 * The token is kept for the whole run: Payload stores login sessions on the user row, so
 * several logins at once can overwrite each other and make an earlier token invalid.
 */
export function staffToken(request: APIRequestContext): Promise<string> {
  cached ??= request.post("/api/users/login", { data: STAFF }).then(async (res) => {
    if (res.status() !== 200) throw new Error(`staff login failed: ${res.status()}`);
    return (await res.json()).token as string;
  });
  return cached;
}

/**
 * Sends one authenticated request to Payload's REST API, as a staff member editing in /admin
 * would, and returns the parsed JSON. Throws on any error status so a failed edit cannot pass
 * silently. Use it to change content and then check the next page load shows the change.
 */
export async function staffApi(
  request: APIRequestContext,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  data?: unknown,
): Promise<any> {
  const token = await staffToken(request);
  const res = await request.fetch(path, { method, data, headers: { Authorization: `JWT ${token}` } });
  if (!res.ok()) throw new Error(`${method} ${path} failed: ${res.status()} ${await res.text()}`);
  return res.json();
}

/** Finds the id of the one document in a collection whose `field` equals `value`. */
export async function findId(request: APIRequestContext, collection: string, field: string, value: string): Promise<number> {
  const found = await staffApi(request, "GET", `/api/${collection}?where[${field}][equals]=${encodeURIComponent(value)}&limit=1&depth=0`);
  if (!found.docs[0]) throw new Error(`no ${collection} with ${field}=${value}`);
  return found.docs[0].id;
}
