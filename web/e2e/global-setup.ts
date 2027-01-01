import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";
import { E2E_PORT, e2eSettings } from "./env";

/**
 * Runs `command` to completion in `cwd`, echoing its output, and throws if it fails.
 * Used for the seed and the build, which must both succeed before any test can mean anything.
 */
function run(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): void {
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`${path.basename(command)} ${args.join(" ")} failed (exit ${result.status})`);
}

/** Waits until the server answers on the e2e port, or throws after `seconds`. */
async function waitForServer(seconds: number): Promise<void> {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    try {
      await fetch(`http://localhost:${E2E_PORT}/api/media?limit=1`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`The e2e server did not start on port ${E2E_PORT} within ${seconds}s`);
}

/**
 * Playwright global setup: resets and seeds the throwaway database with the invented dataset,
 * builds the site, and starts it on port 3100 (plan: Tests). `E2E_SKIP_BUILD=1` reuses the last build, for quick reruns.
 * Gotcha: the database is shared with vitest, so never run both at once. The returned function
 * stops only the server this setup started, never anything else on the machine.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const s = e2eSettings();
  if (!s.databaseUrl) throw new Error("TEST_DATABASE_URL is not set. Copy .env.example to web/.env and start `docker compose up db`.");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    DATABASE_URL: s.databaseUrl,
    PAYLOAD_SECRET: s.secret,
    MEDIA_DIR: s.mediaDir,
    NEXT_DIST_DIR: s.distDir,
    NEXT_TELEMETRY_DISABLED: "1",
    // The e2e run must never send real email or depend on the developer's .env (ALEF-017 plan: Risks).
    RESEND_API_KEY: "",
    MAIL_FROM: "",
    ENQUIRY_TO: "",
    CLIENT_IP_HEADER: "",
    CRON_SECRET: "e2e-cron-secret",
  };
  const bin = (name: string) => path.join(s.webDir, "node_modules", ".bin", name);

  try {
    await fetch(`http://localhost:${E2E_PORT}/`);
    throw new Error(`Port ${E2E_PORT} is already in use. Stop whatever runs there (it is not started by this setup), then retry.`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Port")) throw error;
  }

  run(bin("tsx"), ["e2e/seed-e2e.ts"], s.webDir, env);
  if (!process.env.E2E_SKIP_BUILD) {
    // A fresh folder, so no old build output is mixed in. Its generated `types` are removed after
    // the build: they list the routes that existed at build time and would make `tsc --noEmit`
    // fail after a route is deleted. The server does not need them.
    rmSync(path.join(s.webDir, s.distDir), { recursive: true, force: true });
    run(bin("next"), ["build"], s.webDir, env);
    rmSync(path.join(s.webDir, s.distDir, "types"), { recursive: true, force: true });
  }

  const server: ChildProcess = spawn(bin("next"), ["start", "-p", String(E2E_PORT)], { cwd: s.webDir, env, stdio: "inherit" });
  await waitForServer(60);
  return async () => {
    server.kill("SIGTERM");
  };
}
