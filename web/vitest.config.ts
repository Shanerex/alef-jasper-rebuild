import path from "node:path";
import { defineConfig } from "vitest/config";
import { testEnv } from "./tests/env.ts";

const env = testEnv();

/**
 * Vitest setup. Files run one after another because the database tests share
 * one test database (plan: Tests). `@/` matches the tsconfig alias. Test
 * workers get the TEST database as `DATABASE_URL`, so the app's own config
 * can never point a test at the development database.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@payload-config": path.resolve(import.meta.dirname, "src/payload.config.ts"),
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    globalSetup: ["tests/global-setup.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL: env.databaseUrl,
      PAYLOAD_SECRET: env.secret,
      MEDIA_DIR: env.mediaDir,
      // Tests must never send real email, whatever web/.env holds (ALEF-017 plan: Risks).
      RESEND_API_KEY: "",
      MAIL_FROM: "",
      ENQUIRY_TO: "",
      CLIENT_IP_HEADER: "",
      CRON_SECRET: "",
    },
  },
});
