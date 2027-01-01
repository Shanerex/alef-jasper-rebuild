import { defineConfig } from "@playwright/test";
import { BASE_URL } from "./e2e/env";

/**
 * Playwright setup (plan: Tests). Tests run one at a time against one server that the global
 * setup builds and starts on port 3100 with the throwaway database, so tests that edit content
 * cannot disturb each other. Output goes to ignored folders, never to tracked files.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  outputDir: "./test-results/e2e",
  use: { baseURL: BASE_URL, trace: "off" },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
