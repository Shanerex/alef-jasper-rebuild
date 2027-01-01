import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";

/**
 * Prepares the throwaway e2e database: drops it, migrates it, and seeds the invented dataset.
 * Run by the Playwright global setup in its own process with DATABASE_URL, PAYLOAD_SECRET and
 * MEDIA_DIR set, because the Payload config reads them when it is first imported.
 *
 * Decisions: refuses any database whose name does not end in `_test`, like the vitest setup,
 * since it drops the database; uses the real `runSeed`, so the e2e data goes through the same
 * path, hooks and photo cleaning as the real content.
 */
async function main(): Promise<void> {
  const url = process.env.DATABASE_URL ?? "";
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!/^[a-z0-9_]+_test$/.test(name)) throw new Error(`Refusing to drop database "${name}": a test database name must end in _test.`);
  const mediaDir = process.env.MEDIA_DIR!;
  rmSync(mediaDir, { recursive: true, force: true });
  mkdirSync(mediaDir, { recursive: true });

  const admin = new pg.Client({ connectionString: url.replace(/\/[^/?]+(\?|$)/, "/postgres$1") });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  } finally {
    await admin.end();
  }

  const { getPayload } = await import("payload");
  const { default: config } = await import("../src/payload.config");
  const { runSeed } = await import("../src/seed");
  const { writeDataset, datasetCounts } = await import("./dataset");
  const { STAFF } = await import("./env");
  const payload = await getPayload({ config });
  const dir = mkdtempSync(path.join(os.tmpdir(), "alef-e2e-content-"));
  try {
    await payload.db.migrate();
    await writeDataset(dir);
    const result = await runSeed(payload, {
      contentDir: dir,
      env: { SEED_ADMIN_EMAIL: STAFF.email, SEED_ADMIN_PASSWORD: STAFF.password },
      expected: datasetCounts,
    });
    if (result.content !== "loaded") throw new Error(`e2e seed did not load content: ${result.content}`);
    console.log("e2e database ready:", JSON.stringify(result.counts));
  } finally {
    rmSync(dir, { recursive: true, force: true });
    await payload.destroy();
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
