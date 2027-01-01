import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { runSeed } from "@/seed";
import { api, payloadInstance, resetData, staffCredentials } from "./payload-helpers";
import { copyFixture, editJson, fixtureCounts, fixtureDir, removeDir } from "./helpers";

const mediaDir = process.env.MEDIA_DIR!;
const env = { SEED_ADMIN_EMAIL: staffCredentials.email, SEED_ADMIN_PASSWORD: staffCredentials.password };
const dirs: string[] = [];

/** A fixture copy the test may damage; removed after the test. */
function fresh(): string {
  const dir = copyFixture();
  dirs.push(dir);
  return dir;
}

/** Row counts of the users and content collections, to compare before and after a run. */
async function counts() {
  const payload = await payloadInstance();
  const out: Record<string, number> = {};
  for (const slug of ["users", "register-entries", "projects", "team", "offices", "services", "media"] as const) {
    out[slug] = (await payload.count({ collection: slug })).totalDocs;
  }
  return out;
}

beforeEach(async () => {
  await resetData();
  rmSync(mediaDir, { recursive: true, force: true });
  mkdirSync(mediaDir, { recursive: true });
});
afterAll(async () => {
  while (dirs.length) removeDir(dirs.pop()!);
  await (await payloadInstance()).destroy();
});

const options = { expected: fixtureCounts };

describe("seed: staff user", () => {
  it("with no content directory it creates the staff user and nothing else", async () => {
    const result = await runSeed(await payloadInstance(), { contentDir: path.join(fixtureDir, "does-not-exist"), env, ...options });
    expect(result.user).toBe("created");
    expect(result.content).toBe("no-content-dir");
    expect(await counts()).toEqual({
      users: 1, "register-entries": 0, projects: 0, team: 0, offices: 0, services: 0, media: 0,
    });
    expect((await api("POST", "/api/users/login", { json: staffCredentials })).status).toBe(200);
  });

  it("leaves an existing user alone and never resets the password", async () => {
    const payload = await payloadInstance();
    await payload.create({ collection: "users", data: { email: "kept@example.invalid", password: "original-password-1" } });
    const result = await runSeed(payload, { contentDir: path.join(fixtureDir, "none"), env, ...options });
    expect(result.user).toBe("exists");
    expect((await counts()).users).toBe(1);
    const login = await api("POST", "/api/users/login", { json: { email: "kept@example.invalid", password: "original-password-1" } });
    expect(login.status).toBe(200);
    expect((await api("POST", "/api/users/login", { json: staffCredentials })).status).toBe(401);
  });

  it("fails clearly when a user must be created and the env vars are missing", async () => {
    const payload = await payloadInstance();
    await expect(runSeed(payload, { contentDir: fixtureDir, env: {}, ...options })).rejects.toThrow(/SEED_ADMIN_EMAIL/);
    await expect(
      runSeed(payload, { contentDir: fixtureDir, env: { SEED_ADMIN_EMAIL: "a@example.invalid" }, ...options }),
    ).rejects.toThrow(/SEED_ADMIN_PASSWORD/);
    expect((await counts()).users).toBe(0);
  });
});

describe("seed: content", () => {
  it("loads every collection and global, linked together", async () => {
    const payload = await payloadInstance();
    const result = await runSeed(payload, { contentDir: fixtureDir, env, ...options });
    expect(result.content).toBe("loaded");
    expect(await counts()).toEqual({
      users: 1, "register-entries": 3, projects: 2, team: 2, offices: 2, services: 2, media: 4,
    });

    const hall: any = (await payload.find({ collection: "projects", where: { slug: { equals: "sample-hall" } }, depth: 1 })).docs[0];
    expect(hall.registerEntries.map((e: any) => e.number).sort()).toEqual([2, 3]);
    expect(hall.photo.alt).toBe("A made-up hall");
    expect(hall.photo.credit).toBeFalsy();

    const tower: any = (await payload.find({ collection: "projects", where: { slug: { equals: "sample-tower" } }, depth: 1 })).docs[0];
    expect(tower.photo.credit).toBe("Example Studio");
    expect(tower.photo.isRendering).toBe(true);
    expect(hall.photo.isRendering).toBe(false);

    const member: any = (await payload.find({ collection: "team", where: { name: { equals: "Test Person Two" } }, depth: 1 })).docs[0];
    expect(member.office.name).toBe("Test Office Two");
    expect(member.active).toBe(true);

    const home: any = await payload.findGlobal({ slug: "homepage", depth: 1 });
    expect(home.heroHeading).toBe("Test heading");
    expect(home.heroImage.alt).toBe("A made-up tower");
    expect(home.featuredProjects).toHaveLength(1);
    expect((await payload.findGlobal({ slug: "clients" })).names).toHaveLength(3);
    expect((await payload.findGlobal({ slug: "company" })).history).toMatch(/made-up history/);
    expect((await payload.findGlobal({ slug: "site-settings" })).recipients).toHaveLength(1);

    const offices: any = await payload.find({ collection: "offices", sort: "order" });
    expect(offices.docs[0].phones).toEqual([expect.objectContaining({ phone: "+000 0 000 0001" })]);
    // Four originals, plus one WebP per photo: the three sizes of a 1px fixture have the same name.
    expect(readdirSync(mediaDir)).toHaveLength(8);
  });

  it("lists exactly the photos that have no credit and never invents one", async () => {
    const result = await runSeed(await payloadInstance(), { contentDir: fixtureDir, env, ...options });
    expect(result.noCredit).toEqual(["hall (page 3)", "portrait-a (page 1)"]);
    const payload = await payloadInstance();
    const withoutCredit = (await payload.find({ collection: "media", where: { credit: { exists: false } } })).docs.map((d) => d.alt);
    expect(withoutCredit.sort()).toEqual(["A made-up hall", "Test Person One"]);
  });

  it("does nothing on a second run", async () => {
    const payload = await payloadInstance();
    await runSeed(payload, { contentDir: fixtureDir, env, ...options });
    const before = await counts();
    const files = readdirSync(mediaDir).sort();
    const again = await runSeed(payload, { contentDir: fixtureDir, env, ...options });
    expect(again.content).toBe("skipped-has-content");
    expect(await counts()).toEqual(before);
    expect(readdirSync(mediaDir).sort()).toEqual(files);
  });

  it("loads nothing when staff have already saved a global, so their edit survives", async () => {
    const payload = await payloadInstance();
    await payload.updateGlobal({ slug: "homepage", data: { heroHeading: "Edited by staff", heroText: "Staff text" } });
    const result = await runSeed(payload, { contentDir: fixtureDir, env, ...options });
    expect(result.content).toBe("skipped-has-content");
    expect((await payload.findGlobal({ slug: "homepage" })).heroHeading).toBe("Edited by staff");
    expect((await counts())["register-entries"]).toBe(0);
  });

  it("loads nothing when any content collection already has a row", async () => {
    const payload = await payloadInstance();
    await payload.create({ collection: "services", data: { title: "Existing", description: "Kept." } });
    const result = await runSeed(payload, { contentDir: fixtureDir, env, ...options });
    expect(result.content).toBe("skipped-has-content");
    expect((await counts()).projects).toBe(0);
  });

  it("refuses content that fails the checks, before writing anything", async () => {
    const dir = fresh();
    editJson(dir, "projects", (rows) => {
      rows[0].registerNumbers = [99];
    });
    await expect(runSeed(await payloadInstance(), { contentDir: dir, env, ...options })).rejects.toThrow(/register number 99/);
    expect((await counts())["register-entries"]).toBe(0);
  });

  it("a failed run leaves no rows, removes its own files and keeps files that were already there", async () => {
    const dir = fresh();
    writeFileSync(path.join(dir, "media", "hall.png"), "this is not an image");
    writeFileSync(path.join(mediaDir, "existing.png"), "pre-existing file");

    await expect(runSeed(await payloadInstance(), { contentDir: dir, env, ...options })).rejects.toThrow();

    expect(await counts()).toEqual({
      users: 1, "register-entries": 0, projects: 0, team: 0, offices: 0, services: 0, media: 0,
    });
    expect(readdirSync(mediaDir)).toEqual(["existing.png"]);
    expect(existsSync(path.join(mediaDir, "existing.png"))).toBe(true);

    // The user step committed on its own, and a clean retry now works.
    writeFileSync(path.join(dir, "media", "hall.png"), Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
    const retry = await runSeed(await payloadInstance(), { contentDir: dir, env, ...options });
    expect(retry.content).toBe("loaded");
  });
});
