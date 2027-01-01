import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { type Browser, type Page, chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { loadEnv } from "vite";

/**
 * `npm run test:budgets`: measures the built site against the numeric budgets in
 * specs/ALEF-016/plan.md (invariant 10) and exits 1 when any is missed.
 *
 * What it does: builds with `next build` and starts `next start` on port 3100 against the
 * database in `web/.env` (the real, seeded one; set BUDGETS_DB=test to use the throwaway e2e
 * database and dataset instead), finds every page by following links from the home page, then
 * for each page runs Lighthouse (default mobile throttling, median of 3 runs) and axe at 375,
 * 768 and 1280px, plus the SEO checks below. An unknown URL is measured too.
 *
 * Budgets (plan.md, Budgets and tests):
 * - Performance: score >= 90, LCP <= 2.5 s, CLS <= 0.1, TBT <= 200 ms, first load compressed:
 *   JS <= 200 KB and total <= 1 MB.
 * - Accessibility: Lighthouse score >= 95 and 0 axe WCAG 2.2 A/AA violations at each width.
 * - SEO: score 100 (skipping `is-crawlable`, which noindex fails by design, and `http-status-code`
 *   for the unknown URL), no duplicate titles, no missing descriptions, exactly one h1.
 *
 * Gotchas: it never prints project names (pages are labelled by route pattern and sample number,
 * since the real data is not public); project detail pages are sampled (first, middle, last)
 * unless BUDGETS_ALL_PROJECTS=1. It builds into `.next-e2e`, which the e2e run also uses, so
 * never run the two at once. The report goes to a folder outside the repo, printed at the end.
 */

const PORT = 3100;
const BASE = `http://localhost:${PORT}`;
const WIDTHS = [375, 768, 1280];
const RUNS = 3;
const BUDGET = { performance: 0.9, lcpMs: 2500, cls: 0.1, tbtMs: 200, jsBytes: 200 * 1024, totalBytes: 1024 * 1024, accessibility: 0.95, seo: 1 };
const DIST = ".next-e2e";

type Env = NodeJS.ProcessEnv;
type PageResult = {
  label: string;
  url: string;
  unknown: boolean;
  performance: number;
  accessibility: number;
  seo: number;
  lcpMs: number;
  cls: number;
  tbtMs: number;
  jsBytes: number;
  totalBytes: number;
  axe: Record<number, string[]>;
  title: string;
  description: string;
  h1: number;
  failures: string[];
};

/** Median of a list of numbers (the middle one after sorting; the mean of the two middle ones for an even count). */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Runs a command to completion in `cwd`, echoing its output, and throws when it fails. */
function run(command: string, args: string[], cwd: string, env: Env): void {
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`${path.basename(command)} ${args.join(" ")} failed (exit ${result.status})`);
}

/** Waits until the site answers on the budget port, or throws after `seconds`. */
async function waitForServer(seconds: number): Promise<void> {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    try {
      await fetch(`${BASE}/`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`The site did not start on port ${PORT}`);
}

/**
 * Finds every internal page reachable from the home page by following links, and returns the
 * list with the project pages sampled. Pages are found by reading the served HTML, so the list
 * is what a visitor can actually reach (AC-18).
 */
async function discoverRoutes(): Promise<{ routes: string[]; projectCount: number }> {
  const seen = new Set<string>();
  const queue = ["/"];
  while (queue.length) {
    const route = queue.shift()!;
    if (seen.has(route)) continue;
    seen.add(route);
    const html = await (await fetch(`${BASE}${route}`)).text();
    for (const match of html.matchAll(/href="(\/[^"#?]*)"/g)) {
      const link = match[1];
      if (!/^\/(admin|api|brand|legacy-api|_next)/.test(link) && !link.startsWith("//") && !seen.has(link)) queue.push(link);
    }
  }
  const all = [...seen].sort();
  const projects = all.filter((r) => r.startsWith("/projects/"));
  const others = all.filter((r) => !r.startsWith("/projects/"));
  const sample = process.env.BUDGETS_ALL_PROJECTS ? projects : [projects[0], projects[Math.floor(projects.length / 2)], projects[projects.length - 1]].filter((p, i, a) => p && a.indexOf(p) === i);
  return { routes: [...others, ...sample], projectCount: projects.length };
}

/** Lighthouse score for a set of audits, recomputed without the audits a budget says to skip. */
function categoryScore(lhr: any, category: string, skip: string[]): number {
  let total = 0;
  let weights = 0;
  for (const ref of lhr.categories[category].auditRefs) {
    const audit = lhr.audits[ref.id];
    if (skip.includes(ref.id) || ref.weight === 0 || audit.score === null || audit.scoreDisplayMode === "notApplicable" || audit.scoreDisplayMode === "manual") continue;
    total += audit.score * ref.weight;
    weights += ref.weight;
  }
  return weights ? total / weights : 1;
}

type Measure = { performance: number; accessibility: number; seo: number; lcpMs: number; cls: number; tbtMs: number; jsBytes: number; totalBytes: number };

/** Runs Lighthouse `RUNS` times on one URL and returns the median of each number the budgets use. */
async function lighthouseMedian(url: string, port: number, unknown: boolean): Promise<Measure> {
  const runs: Measure[] = [];
  for (let i = 0; i < RUNS; i++) {
    const result = await lighthouse(url, { port, output: "json", logLevel: "error", onlyCategories: ["performance", "accessibility", "seo"], ignoreStatusCode: unknown } as any);
    const lhr = result!.lhr;
    if (lhr.runtimeError) throw new Error(`Lighthouse failed on ${url}: ${lhr.runtimeError.message}`);
    const items: any[] = (lhr.audits["network-requests"].details as any)?.items ?? [];
    const sum = (filter: (i: any) => boolean) => items.filter(filter).reduce((n, i) => n + (i.transferSize ?? 0), 0);
    runs.push({
      performance: lhr.categories.performance.score ?? 0,
      accessibility: lhr.categories.accessibility.score ?? 0,
      seo: categoryScore(lhr, "seo", unknown ? ["is-crawlable", "http-status-code"] : ["is-crawlable"]),
      lcpMs: lhr.audits["largest-contentful-paint"].numericValue ?? 0,
      cls: lhr.audits["cumulative-layout-shift"].numericValue ?? 0,
      tbtMs: lhr.audits["total-blocking-time"].numericValue ?? 0,
      jsBytes: sum((i) => i.resourceType === "Script"),
      totalBytes: sum(() => true),
    });
  }
  return Object.fromEntries((Object.keys(runs[0]) as (keyof Measure)[]).map((k) => [k, median(runs.map((r) => r[k]))])) as Measure;
}

/** Runs axe (WCAG 2.0, 2.1 and 2.2 level A and AA) on the open page and returns one line per violation. */
async function axeViolations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return result.violations.map((v) => `${v.id} (${v.nodes.length} node${v.nodes.length === 1 ? "" : "s"})`);
}

/** Formats a number of bytes as KB with one decimal. */
const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

/** Builds, starts, measures, prints and writes the report; exits 1 on any miss. */
async function main(): Promise<void> {
  const webDir = path.resolve(import.meta.dirname, "..");
  const fileEnv = loadEnv("test", webDir, "");
  const useTestDb = process.env.BUDGETS_DB === "test";
  const env: Env = {
    ...process.env,
    NODE_ENV: "production",
    NEXT_DIST_DIR: DIST,
    NEXT_TELEMETRY_DISABLED: "1",
    DATABASE_URL: useTestDb ? fileEnv.TEST_DATABASE_URL : (process.env.DATABASE_URL ?? fileEnv.DATABASE_URL),
    PAYLOAD_SECRET: useTestDb ? "e2e-secret-never-used-outside-tests" : (process.env.PAYLOAD_SECRET ?? fileEnv.PAYLOAD_SECRET),
    ...(useTestDb ? { MEDIA_DIR: path.join(os.tmpdir(), "alef-e2e-media") } : {}),
  };
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set. See .env.example.");
  const bin = (name: string) => path.join(webDir, "node_modules", ".bin", name);

  try {
    await fetch(`${BASE}/`);
    throw new Error(`Port ${PORT} is already in use. Stop whatever runs there (it is not started by this script), then retry.`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Port")) throw error;
  }

  if (useTestDb) run(bin("tsx"), ["e2e/seed-e2e.ts"], webDir, env);
  rmSync(path.join(webDir, DIST), { recursive: true, force: true });
  run(bin("next"), ["build"], webDir, env);
  rmSync(path.join(webDir, DIST, "types"), { recursive: true, force: true });

  const server: ChildProcess = spawn(bin("next"), ["start", "-p", String(PORT)], { cwd: webDir, env, stdio: "ignore" });
  let browser: Browser | undefined;
  const results: PageResult[] = [];
  try {
    await waitForServer(60);
    const { routes, projectCount } = await discoverRoutes();
    const debugPort = 9333;
    browser = await chromium.launch({ args: [`--remote-debugging-port=${debugPort}`] });
    const context = await browser.newContext();
    const page = await context.newPage();

    const targets = [...routes.map((r) => ({ route: r, unknown: false })), { route: "/no-such-page-for-budgets", unknown: true }];
    const titles = new Map<string, string[]>();
    let projectNo = 0;
    for (const { route, unknown } of targets) {
      const label = route.startsWith("/projects/") ? `/projects/[slug] (sample ${++projectNo})` : unknown ? "unknown URL (404)" : route;
      console.log(`measuring ${label} ...`);
      const url = `${BASE}${route}`;
      const lh = await lighthouseMedian(url, debugPort, unknown);

      const axe: Record<number, string[]> = {};
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(url);
        axe[width] = await axeViolations(page);
      }
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(url);
      const title = await page.title();
      const description = (await page.locator("meta[name='description']").getAttribute("content")) ?? "";
      const h1 = await page.locator("h1").count();

      const failures: string[] = [];
      if (lh.performance < BUDGET.performance) failures.push(`performance score ${(lh.performance * 100).toFixed(0)} < 90`);
      if (lh.lcpMs > BUDGET.lcpMs) failures.push(`LCP ${(lh.lcpMs / 1000).toFixed(2)} s > 2.5 s`);
      if (lh.cls > BUDGET.cls) failures.push(`CLS ${lh.cls.toFixed(3)} > 0.1`);
      if (lh.tbtMs > BUDGET.tbtMs) failures.push(`TBT ${lh.tbtMs.toFixed(0)} ms > 200 ms`);
      if (lh.jsBytes > BUDGET.jsBytes) failures.push(`JS ${kb(lh.jsBytes)} > 200 KB`);
      if (lh.totalBytes > BUDGET.totalBytes) failures.push(`total ${kb(lh.totalBytes)} > 1 MB`);
      if (lh.accessibility < BUDGET.accessibility) failures.push(`accessibility score ${(lh.accessibility * 100).toFixed(0)} < 95`);
      if (lh.seo < BUDGET.seo) failures.push(`SEO score ${(lh.seo * 100).toFixed(0)} < 100`);
      for (const width of WIDTHS) for (const v of axe[width]) failures.push(`axe at ${width}px: ${v}`);
      if (h1 !== 1) failures.push(`${h1} h1 elements, expected 1`);
      if (!description.trim()) failures.push("no meta description");
      titles.set(title, [...(titles.get(title) ?? []), label]);
      results.push({ label, url: route, unknown, ...lh, axe, title, description, h1, failures });
    }
    for (const [title, labels] of titles) {
      if (labels.length > 1) for (const r of results.filter((x) => labels.includes(x.label))) r.failures.push("duplicate page title");
      void title;
    }

    const failed = results.filter((r) => r.failures.length);
    const lines = [
      `# Budget measurements`,
      ``,
      `Database: ${useTestDb ? "throwaway test database (invented data)" : "local database from web/.env"}. Lighthouse: default mobile throttling, median of ${RUNS} runs. axe at ${WIDTHS.join(", ")}px. ${projectCount} project pages exist; ${results.filter((r) => r.label.startsWith("/projects/[slug]")).length} sampled.`,
      ``,
      `| Page | Perf | LCP | CLS | TBT | JS | Total | A11y | SEO | axe | Result |`,
      `|---|---|---|---|---|---|---|---|---|---|---|`,
      ...results.map(
        (r) =>
          `| ${r.label} | ${(r.performance * 100).toFixed(0)} | ${(r.lcpMs / 1000).toFixed(2)} s | ${r.cls.toFixed(3)} | ${r.tbtMs.toFixed(0)} ms | ${kb(r.jsBytes)} | ${kb(r.totalBytes)} | ${(r.accessibility * 100).toFixed(0)} | ${(r.seo * 100).toFixed(0)} | ${WIDTHS.reduce((n, w) => n + r.axe[w].length, 0)} | ${r.failures.length ? "FAIL" : "pass"} |`,
      ),
      ``,
      failed.length ? `## Misses` : `All ${results.length} pages are within every budget.`,
      ...failed.flatMap((r) => [`- ${r.label}:`, ...r.failures.map((f) => `  - ${f}`)]),
    ];
    const out = path.join(os.tmpdir(), "alef-budgets");
    mkdirSync(out, { recursive: true });
    writeFileSync(path.join(out, "report.md"), lines.join("\n") + "\n");
    console.log("\n" + lines.join("\n"));
    console.log(`\nReport written to ${path.join(out, "report.md")}`);
    process.exitCode = failed.length ? 1 : 0;
  } finally {
    await browser?.close();
    server.kill("SIGTERM");
  }
}

main().then(
  () => process.exit(process.exitCode ?? 0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
