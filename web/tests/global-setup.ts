import { mkdirSync, rmSync } from "node:fs";
import pg from "pg";
import { testEnv } from "./env";

/**
 * Prepares the test database once per run: drops it, lets the Payload adapter
 * create it, and applies the committed migrations (what a real deploy does).
 *
 * Decisions: it never calls `migrate:fresh` (that asks for confirmation and
 * would hang a non-interactive run); it refuses any database whose name does
 * not end in `_test`, because it drops that database; it uses `payload.db.migrate()`
 * so the committed migration files, not a schema push, define the test schema.
 */
export default async function setup(): Promise<void> {
  const { databaseUrl, secret, mediaDir } = testEnv();
  if (!databaseUrl) {
    throw new Error("TEST_DATABASE_URL is not set. Copy .env.example to web/.env and start `docker compose up db`.");
  }
  const url = new URL(databaseUrl);
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!/^[a-z0-9_]+_test$/.test(name)) {
    throw new Error(`Refusing to drop database "${name}": a test database name must end in _test.`);
  }

  const admin = new pg.Client({ connectionString: databaseUrl.replace(/\/[^/?]+(\?|$)/, "/postgres$1") });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  } finally {
    await admin.end();
  }

  rmSync(mediaDir, { recursive: true, force: true });
  mkdirSync(mediaDir, { recursive: true });

  process.env.DATABASE_URL = databaseUrl;
  process.env.PAYLOAD_SECRET = secret;
  process.env.MEDIA_DIR = mediaDir;
  process.env.RESEND_API_KEY = ""; // never send real email from a test run
  // Payload loads migration files with a plain dynamic import. Registering tsx lets Node read
  // the generated .ts files the same way the `payload migrate` command does.
  const { register } = await import("tsx/esm/api");
  register();
  const { getPayload } = await import("payload");
  const { default: config } = await import("../src/payload.config");
  const payload = await getPayload({ config });
  try {
    await payload.db.migrate();
  } finally {
    await payload.destroy();
  }
}
