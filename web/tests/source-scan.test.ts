import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const webDir = path.resolve(import.meta.dirname, "..");

/** Every file under `dir` (relative to web/) with one of the given extensions, as paths relative to web/. */
function files(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  const walk = (abs: string) => {
    for (const name of readdirSync(abs)) {
      const full = path.join(abs, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (extensions.includes(path.extname(name))) out.push(path.relative(webDir, full));
    }
  };
  walk(path.join(webDir, dir));
  return out;
}

const read = (file: string) => readFileSync(path.join(webDir, file), "utf8");
const sourceFiles = files("src", [".ts", ".tsx", ".css"]).filter((f) => !f.includes("src/migrations/") && f !== "src/payload-types.ts");
const publicFiles = [
  ...files("src/app/(site)", [".ts", ".tsx", ".css"]),
  ...files("src/components", [".ts", ".tsx", ".css"]),
  "src/lib/cms.ts",
  "src/lib/history.ts",
  "src/lib/photo.ts",
  "src/lib/register.ts",
  "src/lib/statement.ts",
];

describe("source scan: what the public site may and may not contain", () => {
  it("no public page imports the old API client, and none names the Spring address", () => {
    const pages = files("src/app/(site)", [".ts", ".tsx"]);
    expect(pages.length).toBeGreaterThan(10);
    for (const file of pages) {
      const text = read(file);
      expect(text, file).not.toMatch(/lib\/api|API_BASE_URL|localhost:8080/);
    }
  });

  it("AC-15: only the mobile menu, the register search and the quote form are client code", () => {
    const clients = sourceFiles.filter((f) => /^\s*["']use client["']/m.test(read(f))).sort();
    expect(clients).toEqual([
      "src/components/contact/quote-form.tsx",
      "src/components/site/mobile-menu.tsx",
      "src/components/site/register-search.tsx",
    ]);
  });

  it("AC-15: no Tailwind or shadcn anywhere: no config, no directives, no imports, no packages", () => {
    const pkg = JSON.parse(read("package.json"));
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const name of ["tailwindcss", "postcss", "autoprefixer", "tailwind-merge", "class-variance-authority", "clsx", "lucide-react"]) {
      expect(all[name], name).toBeUndefined();
    }
    expect(Object.keys(all).filter((n) => n.startsWith("@radix-ui/"))).toEqual([]);
    const sources = files("", [".ts", ".tsx", ".css", ".mjs"]).filter((f) => !f.startsWith("node_modules") && !f.startsWith(".next") && !f.startsWith("test-results"));
    expect(sources.filter((f) => /tailwind\.config|postcss\.config/.test(f))).toEqual([]);
    for (const file of sourceFiles) {
      const text = read(file);
      expect(text, file).not.toMatch(/@tailwind|@apply|tailwind-merge|class-variance-authority|lucide-react|@radix-ui|from ["']clsx["']|@\/components\/ui|@\/lib\/utils/);
    }
  });

  it("ALEF-017 AC-9 (016 AC-16): no public page, component or read names the enquiries or users collection", () => {
    for (const file of publicFiles) {
      expect(read(file), file).not.toMatch(/["'`]enquiries["'`]|["'`]users["'`]/);
    }
  });

  it("no old page component, placeholder image or old API client is left", () => {
    expect(files("src/components", [".tsx"]).sort()).toEqual(
      [
        "src/components/contact/quote-form.tsx",
        "src/components/site/footer.tsx",
        "src/components/site/header.tsx",
        "src/components/site/hero.tsx",
        "src/components/site/light.tsx",
        "src/components/site/mobile-menu.tsx",
        "src/components/site/next-project.tsx",
        "src/components/site/page-intro.tsx",
        "src/components/site/photo.tsx",
        "src/components/site/project-card.tsx",
        "src/components/site/project-index.tsx",
        "src/components/site/quote-band.tsx",
        "src/components/site/register-search.tsx",
      ].sort(),
    );
    // The old Spring client and its types are gone (ALEF-017), and so is the rewrite that reached Spring.
    expect(existsSync(path.join(webDir, "src/lib/api"))).toBe(false);
    expect(existsSync(path.join(webDir, "src/lib/types"))).toBe(false);
    expect(read("next.config.ts")).not.toMatch(/legacy-api|API_BASE_URL|localhost:8080|rewrites/);
    expect(files("public", [".png", ".jpg", ".jpeg", ".webp", ".svg"]).filter((f) => f.startsWith("public/img"))).toEqual([]);
  });
});
