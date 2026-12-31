import os from "node:os";
import path from "node:path";
import { loadEnv } from "vite";

/**
 * Settings the database tests run with, read from `web/.env` (or the real
 * environment). Kept in one place so the vitest config, the global setup and
 * the test files cannot disagree about which database is used.
 * `databaseUrl` is empty when `TEST_DATABASE_URL` is unset; the global setup
 * turns that into a clear error instead of a confusing connection failure.
 */
export function testEnv() {
  const env = { ...loadEnv("test", path.resolve(import.meta.dirname, ".."), ""), ...process.env };
  return {
    databaseUrl: env.TEST_DATABASE_URL ?? "",
    secret: "test-secret-never-used-outside-tests",
    mediaDir: path.join(os.tmpdir(), "alef-test-media"),
  };
}
