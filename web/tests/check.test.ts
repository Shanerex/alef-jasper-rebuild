import { rmSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkContent } from "@/seed/check";
import { copyFixture, editJson, fixtureCounts, removeDir } from "./helpers";

const dirs: string[] = [];
function fresh(): string {
  const dir = copyFixture();
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  while (dirs.length) removeDir(dirs.pop()!);
});

const options = { expected: fixtureCounts };

describe("content:check", () => {
  it("accepts a well-formed content directory and lists rows with no credit", () => {
    const result = checkContent(fresh(), options);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.noCredit).toEqual(["hall (page 3)", "portrait-a (page 1)"]);
  });

  it("rejects a file with the wrong shape", () => {
    const dir = fresh();
    editJson(dir, "register", (rows) => {
      rows[0].number = "one";
    });
    const result = checkContent(dir, options);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("register.json at 0.number");
  });

  it("rejects a project that points at a register number that does not exist", () => {
    const dir = fresh();
    editJson(dir, "projects", (rows) => {
      rows[0].registerNumbers = [99];
    });
    const result = checkContent(dir, options);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("register number 99");
  });

  it("rejects a reference to an unknown photo, office or featured project", () => {
    const dir = fresh();
    editJson(dir, "projects", (rows) => {
      rows[0].photo = "nope";
    });
    editJson(dir, "team", (rows) => {
      rows[0].office = "Nowhere";
    });
    editJson(dir, "homepage", (page) => {
      page.featuredProjects = ["missing-slug"];
    });
    const text = checkContent(dir, options).errors.join("\n");
    expect(text).toContain("photo key");
    expect(text).toContain("team[0] office");
    expect(text).toContain("featured project");
  });

  it("rejects a media row whose file is not on disk", () => {
    const dir = fresh();
    rmSync(path.join(dir, "media", "tower.png"));
    const result = checkContent(dir, options);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("media tower: file not found");
  });

  it("rejects a media file path that leaves the media directory", () => {
    const dir = fresh();
    editJson(dir, "media", (rows) => {
      rows[0].file = "../register.json";
    });
    expect(checkContent(dir, options).errors.join("\n")).toContain("outside the media directory");
  });

  it("reports a missing credit without failing the check", () => {
    const dir = fresh();
    editJson(dir, "media", (rows) => {
      rows[0].credit = null;
    });
    const result = checkContent(dir, options);
    expect(result.ok).toBe(true);
    expect(result.noCredit).toContain("tower (page 2)");
  });

  it("rejects a count that differs from the expected one", () => {
    const result = checkContent(fresh(), { expected: { ...fixtureCounts, clients: 99 } });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("clients: expected 99, found 3");
  });

  it("rejects a missing content file", () => {
    const dir = fresh();
    rmSync(path.join(dir, "clients.json"));
    expect(checkContent(dir, options).errors).toContain("clients.json: file is missing");
  });
});
