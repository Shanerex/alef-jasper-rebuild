import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..", "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

/** Words that name the retired Spring stack and its datastores. */
const OLD_STACK = /\b(spring|redis|qdrant|ollama|worker|api_base_url|legacy-api|anthropic_api_key|groq_api_key|gemini_api_key)\b/i;

describe("the old stack is gone (AC-16)", () => {
  it("compose has exactly one service, the database, created as alef_cms, with no alias or old volume", () => {
    const compose = read("docker-compose.yml");
    const body = compose.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
    const services = [...body.matchAll(/^ {2}([a-z][\w-]*):\s*$/gm)].map((m) => m[1]);
    expect(services).toEqual(["db"]);
    expect(body).toMatch(/POSTGRES_DB: alef_cms\b/);
    expect(body).not.toMatch(/POSTGRES_DB: alef\s*$/m);
    expect(body).not.toMatch(/aliases|alef-uploads|^volumes:|-d alef\b(?!_)/m);
    expect(body).not.toMatch(OLD_STACK);
  });

  it("there is no api directory, no infra README and no old Makefile target", () => {
    expect(existsSync(path.join(root, "api"))).toBe(false);
    expect(existsSync(path.join(root, "infra/README.md"))).toBe(false);
    const make = read("Makefile");
    expect(make).not.toMatch(OLD_STACK);
    expect(make).not.toMatch(/infra-up|pull-models/);
  });

  it("the env example names no old-stack variable and the web app reads none", () => {
    expect(read(".env.example")).not.toMatch(OLD_STACK);
    expect(read("web/next.config.ts")).not.toMatch(OLD_STACK);
  });
});

describe("README and TODO (AC-18)", () => {
  it("README.md, web/README.md and docs/TODO.md have no old-stack lines", () => {
    for (const file of ["README.md", "web/README.md", "docs/TODO.md"]) {
      const lines = read(file).split("\n").filter((l) => OLD_STACK.test(l));
      expect(lines, file).toEqual([]);
    }
  });

  it("TODO lists the retention gap and the ALEF-018 host steps", () => {
    const todo = read("docs/TODO.md");
    expect(todo).toMatch(/No retention limit on `enquiries`/);
    for (const item of ["CLIENT_IP_HEADER", "CRON_SECRET", "SITE_URL", "vercel.json", "authenticates"]) expect(todo).toContain(item);
  });
});
