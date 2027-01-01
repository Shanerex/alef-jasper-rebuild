import config from "@payload-config";
import { type Payload, getPayload, handleEndpoints } from "payload";
import pg from "pg";

/** A one-pixel PNG, the smallest valid upload for media tests. */
export const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

/** Returns the shared Payload instance for this test file (one connection pool per file). */
export function payloadInstance(): Promise<Payload> {
  return getPayload({ config });
}

export type ApiResult = { status: number; body: any };

/**
 * Sends a request through Payload's real HTTP handler, so collection access
 * rules apply exactly as they do for a browser. The Local API would skip
 * them (invariant 5), which is why access tests must not use it.
 * `json` sends a JSON body, `form` sends multipart (uploads); `token` logs in as that user.
 */
export async function api(
  method: string,
  path: string,
  options: { json?: unknown; form?: FormData; token?: string; headers?: Record<string, string> } = {},
): Promise<ApiResult> {
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;
  if (options.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(options.json);
  } else if (options.form) {
    body = options.form;
  }
  if (options.token) headers.set("authorization", `JWT ${options.token}`);
  const request = new Request(`http://localhost:3000${path}`, { method, headers, body });
  const response = await handleEndpoints({ config, request });
  const text = await response.text();
  let parsed: any = text;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON: keep the text */
  }
  return { status: response.status, body: parsed };
}

/** Removes every row from every Payload table except the migration log, and resets ids. */
export async function resetData(): Promise<void> {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query(
      "select tablename from pg_tables where schemaname = 'public' and tablename not like 'payload_migrations%'",
    );
    if (rows.length) {
      const names = rows.map((r) => `"${r.tablename}"`).join(", ");
      await client.query(`TRUNCATE ${names} RESTART IDENTITY CASCADE`);
    }
  } finally {
    await client.end();
  }
}

export const staffCredentials = { email: "staff@example.invalid", password: "test-password-123" };

/** Creates a staff user (Local API, which skips access rules by design) and returns a login token. */
export async function createStaffAndLogin(): Promise<string> {
  const payload = await payloadInstance();
  await payload.create({ collection: "users", data: staffCredentials });
  const login = await api("POST", "/api/users/login", { json: staffCredentials });
  if (login.status !== 200) throw new Error(`staff login failed: ${login.status}`);
  return login.body.token as string;
}

/** Builds the multipart body for uploading one photo through the REST API. */
export function photoForm(fields: Record<string, unknown>): FormData {
  const form = new FormData();
  form.set("_payload", JSON.stringify(fields));
  form.set("file", new File([tinyPng], "test.png", { type: "image/png" }));
  return form;
}

/** Slugs of the content collections that are staff-only (everything but `media` and `users`). */
export const privateCollections = ["register-entries", "projects", "team", "offices", "services"] as const;

/** Slugs of every global. */
export const globalSlugs = ["homepage", "company", "clients", "site-settings"] as const;

/**
 * Creates one invented document in every collection, linked together, through the Local API
 * (which skips access rules, so it is only for arranging test data). Returns their ids.
 */
export async function createSampleContent(): Promise<Record<string, number>> {
  const payload = await payloadInstance();
  const media = await payload.create({
    collection: "media",
    data: { alt: "A made-up building", credit: "Example Studio" },
    file: { data: tinyPng, mimetype: "image/png", name: "sample.png", size: tinyPng.length },
  });
  const entry = await payload.create({ collection: "register-entries", data: { number: 1, name: "Sample Tower" } });
  const office = await payload.create({
    collection: "offices",
    data: { name: "Sample Office", company: "Example Co", role: "Head office", address: "1 Example Street", mapUrl: "https://example.invalid/m" },
  });
  const service = await payload.create({ collection: "services", data: { title: "Sample Service", description: "A made-up service." } });
  const member = await payload.create({
    collection: "team",
    data: { name: "Sample Person", title: "Engineer", office: office.id, photo: media.id },
  });
  const project = await payload.create({
    collection: "projects",
    data: {
      slug: "sample-tower",
      name: "Sample Tower",
      sector: "Commercial",
      location: "Testville",
      registerEntries: [entry.id],
      photo: media.id,
    },
  });
  return {
    media: media.id,
    "register-entries": entry.id,
    offices: office.id,
    services: service.id,
    team: member.id,
    projects: project.id,
  };
}

/**
 * Creates one enquiry row through the Local API (which skips access rules, so it is only for
 * arranging test data; real rows come from the form route). `overrides` replaces any field.
 */
export async function createEnquiryRow(overrides: Record<string, unknown> = {}) {
  const payload = await payloadInstance();
  return payload.create({
    collection: "enquiries",
    data: { name: "Test Person", email: "test.person@example.invalid", message: "An invented enquiry.", ipHash: "hash-a", ...overrides } as any,
  });
}
