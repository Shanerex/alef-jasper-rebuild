import os from "node:os";
import path from "node:path";
import { loadEnv } from "vite";

/** Port the e2e server listens on. 3000 is the developer's own `npm run dev`, so e2e never uses it. */
export const E2E_PORT = 3100;
export const BASE_URL = `http://localhost:${E2E_PORT}`;

/** Invented staff login the e2e seed creates. Used only against the throwaway test database. */
export const STAFF = { email: "e2e-staff@example.invalid", password: "e2e-password-123" };

/**
 * Settings the e2e run uses, read from `web/.env` (or the real environment), like the vitest ones.
 * It shares the `_test` database with vitest, so the two must never run at the same time.
 * The build goes to its own folder so it cannot disturb a running `npm run dev`.
 */
export function e2eSettings() {
  const env = { ...loadEnv("test", path.resolve(import.meta.dirname, ".."), ""), ...process.env };
  return {
    databaseUrl: env.TEST_DATABASE_URL ?? "",
    secret: "e2e-secret-never-used-outside-tests",
    mediaDir: path.join(os.tmpdir(), "alef-e2e-media"),
    distDir: ".next-e2e",
    webDir: path.resolve(import.meta.dirname, ".."),
  };
}
