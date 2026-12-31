import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readContent } from "./content-schema";

/**
 * Row counts the real book is expected to yield (ALEF-015 AC-2). The book prints
 * 51 client names where AC-2 says 50; the book is the source, so 51.
 */
export const bookCounts = {
  register: 144,
  projects: 20,
  team: 11,
  offices: 3,
  services: 6,
  clients: 51,
} as const;

export type ExpectedCounts = Record<keyof typeof bookCounts, number>;

export type CheckResult = {
  ok: boolean;
  errors: string[];
  /** Media rows with no credit, as `key (page N)`. Informational, never an error. */
  noCredit: string[];
};

/**
 * Checks a content directory: shapes, cross-references, media files on disk
 * and row counts.
 *
 * Decisions: a missing credit is reported, not failed, because the book prints
 * none for many photos and the seed must never invent one (R-15). Counts are
 * a parameter so tests can use a small invented fixture. The function only
 * reads; it never repairs data. Messages name keys and numbers, not book text.
 */
export function checkContent(
  dir: string,
  options: { expected?: ExpectedCounts } = {},
): CheckResult {
  const expected = options.expected ?? bookCounts;
  const read = readContent(dir);
  if (!read.ok) return { ok: false, errors: read.errors, noCredit: [] };

  const { content: c } = read;
  const errors: string[] = [];

  for (const [name, want] of Object.entries(expected) as [keyof ExpectedCounts, number][]) {
    const found = c[name].length;
    if (found !== want) errors.push(`${name}: expected ${want}, found ${found}`);
  }

  const dupes = (label: string, values: (string | number)[]) => {
    const seen = new Set<string | number>();
    for (const v of values) {
      if (seen.has(v)) errors.push(`${label} ${v} appears more than once`);
      seen.add(v);
    }
  };
  dupes("register number", c.register.map((r) => r.number));
  dupes("project slug", c.projects.map((p) => p.slug));
  dupes("office name", c.offices.map((o) => o.name));
  dupes("media key", c.media.map((m) => m.key));

  const numbers = new Set(c.register.map((r) => r.number));
  const mediaKeys = new Set(c.media.map((m) => m.key));
  const slugs = new Set(c.projects.map((p) => p.slug));
  const offices = new Set(c.offices.map((o) => o.name));

  c.projects.forEach((p, i) => {
    for (const n of p.registerNumbers) {
      if (!numbers.has(n)) errors.push(`projects[${i}]: register number ${n} does not exist`);
    }
    if (!mediaKeys.has(p.photo)) errors.push(`projects[${i}]: photo key ${p.photo} not in media`);
  });
  c.team.forEach((t, i) => {
    if (!offices.has(t.office)) errors.push(`team[${i}] office is not an office name`);
    if (!mediaKeys.has(t.photo)) errors.push(`team[${i}]: photo key ${t.photo} not in media`);
  });
  if (c.homepage.heroImage && !mediaKeys.has(c.homepage.heroImage)) {
    errors.push(`homepage: heroImage key ${c.homepage.heroImage} not in media`);
  }
  for (const slug of c.homepage.featuredProjects) {
    if (!slugs.has(slug)) errors.push(`homepage: featured project ${slug} does not exist`);
  }

  const mediaDir = path.resolve(dir, "media");
  for (const m of c.media) {
    const full = path.resolve(mediaDir, m.file);
    if (!full.startsWith(mediaDir + path.sep)) {
      errors.push(`media ${m.key}: file path is outside the media directory`);
    } else if (!existsSync(full)) {
      errors.push(`media ${m.key}: file not found`);
    }
  }

  const noCredit = c.media.filter((m) => !m.credit).map((m) => `${m.key} (page ${m.page})`);
  return { ok: errors.length === 0, errors, noCredit };
}

/**
 * Command line entry for `npm run content:check`. Prints every problem and
 * the rows with no credit, and exits 1 when anything is wrong. The directory
 * defaults to the repo's ignored `docs/content/` and can be given as an
 * argument or `CONTENT_DIR`.
 */
function main(): void {
  const dir = path.resolve(process.argv[2] ?? process.env.CONTENT_DIR ?? "../docs/content");
  const result = checkContent(dir);
  for (const e of result.errors) console.error(`error: ${e}`);
  console.log(`media rows with no credit: ${result.noCredit.length}`);
  for (const n of result.noCredit) console.log(`  ${n}`);
  console.log(result.ok ? "content ok" : "content has errors");
  process.exit(result.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
