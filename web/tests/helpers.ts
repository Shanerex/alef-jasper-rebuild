import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Directory holding the invented content used by the seed and checker tests. */
export const fixtureDir = path.resolve(import.meta.dirname, "fixtures/content");

/** Counts matching the invented fixture, in place of the real book's counts. */
export const fixtureCounts = {
  register: 3,
  projects: 2,
  team: 2,
  offices: 2,
  services: 2,
  clients: 3,
} as const;

/**
 * Copies the fixture to a fresh temp directory so a test can break it without
 * touching the committed files. Callers remove it with `rmSync` in `afterEach`.
 */
export function copyFixture(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "alef-content-"));
  cpSync(fixtureDir, dir, { recursive: true });
  return dir;
}

/** Reads one fixture JSON file from `dir`, edits it with `change`, and writes it back. */
export function editJson(dir: string, name: string, change: (data: any) => void): void {
  const file = path.join(dir, `${name}.json`);
  const data = JSON.parse(readFileSync(file, "utf8"));
  change(data);
  writeFileSync(file, JSON.stringify(data));
}

/** Deletes a temp directory made by `copyFixture`. */
export function removeDir(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}
