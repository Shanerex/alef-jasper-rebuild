import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { refreshMedia } from "../src/seed/media-refresh";
import { gpsJpeg, hasGps, storedFile } from "./media-helpers";
import { payloadInstance, resetData } from "./payload-helpers";

const mediaDir = process.env.MEDIA_DIR!;
/** A fresh folder for one test's backups, standing in for the folder the command would pick. */
const newBackupDir = () => mkdtempSync(path.join(os.tmpdir(), "alef-test-backup-"));

beforeAll(async () => {
  await resetData();
});
beforeEach(async () => {
  const payload = await payloadInstance();
  await payload.delete({ collection: "media", where: { id: { exists: true } } });
  for (const name of readdirSync(mediaDir)) rmSync(path.join(mediaDir, name), { recursive: true, force: true });
});
afterAll(async () => (await payloadInstance()).destroy());

/**
 * Adds a photo the way ALEF-015 stored it: the raw file on disk and a row with no sizes, so
 * the refresh has real "old" data to work on. Goes around Payload because Payload now
 * cleans every upload.
 */
async function legacyPhoto(
  filename: string,
  data: Buffer,
  fields: { alt: string; credit?: string; isRendering?: boolean; withSizes?: boolean },
) {
  writeFileSync(path.join(mediaDir, filename), data);
  const meta = await sharp(data).metadata();
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query(
      `insert into media (alt, credit, is_rendering, url, filename, mime_type, filesize, width, height)
       values ($1, $2, $3, $4, $5, 'image/jpeg', $6, $7, $8) returning id`,
      [fields.alt, fields.credit ?? null, fields.isRendering ?? false, `/api/media/file/${filename}`, filename, data.length, meta.width, meta.height],
    );
    // A photo that got its sizes through an edit or a duplicate: the row has sizes, the original's bytes are still untouched.
    if (fields.withSizes) {
      await client.query("update media set sizes_card_filename = $1, sizes_card_width = 10, sizes_card_height = 10 where id = $2", [`card-${filename}`, rows[0].id]);
    }
    return rows[0].id as number;
  } finally {
    await client.end();
  }
}

describe("media:refresh", () => {
  it("gives old photos their sizes and strips GPS, and leaves the text fields alone", async () => {
    const id = await legacyPhoto("old.jpg", await gpsJpeg({ width: 3000, height: 2000 }), {
      alt: "An old photo",
      credit: "Example Studio",
      isRendering: true,
    });
    const payload = await payloadInstance();
    const result = await refreshMedia(payload, { backupDir: newBackupDir() });
    expect(result).toMatchObject({ refreshed: 1, skipped: 0, failed: [] });

    const doc: any = await payload.findByID({ collection: "media", id });
    expect(doc.filename).toBe("old.jpg");
    expect([doc.alt, doc.credit, doc.isRendering]).toEqual(["An old photo", "Example Studio", true]);
    expect(doc.width).toBe(2400);
    expect(await hasGps(storedFile(mediaDir, doc.filename))).toBe(false);
    for (const name of ["card", "large", "hero"]) {
      expect(doc.sizes[name].filename).toBeTruthy();
      expect(await hasGps(storedFile(mediaDir, doc.sizes[name].filename))).toBe(false);
    }
    expect(readdirSync(mediaDir).filter((f) => f.includes(".bak"))).toEqual([]);
  });

  it("does nothing on a second run", async () => {
    await legacyPhoto("old.jpg", await gpsJpeg({ width: 1000, height: 800 }), { alt: "Old" });
    const payload = await payloadInstance();
    await refreshMedia(payload, { backupDir: newBackupDir() });
    const before = readdirSync(mediaDir).map((f) => [f, statSync(path.join(mediaDir, f)).mtimeMs]);
    const again = await refreshMedia(payload, { backupDir: newBackupDir() });
    expect(again).toMatchObject({ refreshed: 0, failed: [] });
    expect(readdirSync(mediaDir).map((f) => [f, statSync(path.join(mediaDir, f)).mtimeMs])).toEqual(before);
  });

  it("restores the original and reports the photo when saving fails", async () => {
    const original = await gpsJpeg({ width: 900, height: 600 });
    const id = await legacyPhoto("keep.jpg", original, { alt: "Keep me", credit: "Someone" });
    const payload = await payloadInstance();
    const backupDir = newBackupDir();
    // A payload whose update removes the stored file, as Payload does before writing the new one, then fails.
    const failing = new Proxy(payload, {
      get(target, prop, receiver) {
        if (prop === "update") {
          return async () => {
            rmSync(path.join(mediaDir, "keep.jpg"));
            throw new Error("disk full");
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    const result = await refreshMedia(failing, { backupDir });
    expect(result.refreshed).toBe(0);
    expect(result.failed).toEqual([{ id, filename: "keep.jpg", error: "disk full" }]);
    expect(existsSync(path.join(mediaDir, "keep.jpg"))).toBe(true);
    expect(storedFile(mediaDir, "keep.jpg").equals(original)).toBe(true);
    expect(readdirSync(mediaDir).filter((f) => f.includes(".bak"))).toEqual([]);
    // The restore worked, so the backup is gone (S-3: deleted only after a successful restore).
    expect(readdirSync(backupDir)).toEqual([]);
    const doc: any = await payload.findByID({ collection: "media", id });
    expect([doc.alt, doc.credit]).toEqual(["Keep me", "Someone"]);
  });

  it("keeps the backup, and says where it is, when the restore fails too (S-3)", async () => {
    const original = await gpsJpeg({ width: 900, height: 600 });
    const id = await legacyPhoto("lost.jpg", original, { alt: "Lost" });
    const payload = await payloadInstance();
    const backupDir = newBackupDir();
    const failing = new Proxy(payload, {
      get(target, prop, receiver) {
        if (prop === "update") {
          return async () => {
            // The file is gone and a folder now sits in its place, so copying the backup back cannot work.
            rmSync(path.join(mediaDir, "lost.jpg"));
            mkdirSync(path.join(mediaDir, "lost.jpg"));
            throw new Error("disk full");
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    const result = await refreshMedia(failing, { backupDir });
    expect(result.failed).toHaveLength(1);
    const failed = result.failed[0];
    expect(failed).toMatchObject({ id, filename: "lost.jpg" });
    expect(failed.error).toContain("disk full");
    expect(failed.backup).toBeTruthy();
    expect(failed.error).toContain(failed.backup!);
    expect(path.dirname(failed.backup!)).toBe(backupDir);
    expect(storedFile(backupDir, path.basename(failed.backup!)).equals(original)).toBe(true);
    rmSync(path.join(mediaDir, "lost.jpg"), { recursive: true, force: true }); // so the next test can clear its row
  });

  it("keeps the backup outside the media folder and deletes it after a successful save (S-4)", async () => {
    const original = await gpsJpeg({ width: 900, height: 600 });
    await legacyPhoto("safe.jpg", original, { alt: "Safe" });
    const payload = await payloadInstance();
    const backupDir = newBackupDir();
    const seen: { media: string[]; backups: Buffer[] } = { media: [], backups: [] };
    const watching = new Proxy(payload, {
      get(target, prop, receiver) {
        if (prop === "update") {
          return async (...args: any[]) => {
            seen.media = readdirSync(mediaDir);
            seen.backups = readdirSync(backupDir).map((f) => storedFile(backupDir, f));
            return (target as any).update(...args);
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    const result = await refreshMedia(watching, { backupDir });
    expect(result).toMatchObject({ refreshed: 1, failed: [] });
    // While the save ran: the media folder held no copy, and the backup held the untouched original.
    expect(seen.media.filter((f) => f.includes(".bak"))).toEqual([]);
    expect(seen.backups).toHaveLength(1);
    expect(seen.backups[0].equals(original)).toBe(true);
    // Afterwards nothing is left in either place.
    expect(readdirSync(backupDir)).toEqual([]);
    expect(readdirSync(mediaDir).filter((f) => f.includes(".bak"))).toEqual([]);
  });

  it("also cleans an old photo that already has sizes but still carries GPS (S-2)", async () => {
    const id = await legacyPhoto("edited.jpg", await gpsJpeg({ width: 1200, height: 800 }), { alt: "Edited", credit: "Studio", withSizes: true });
    const payload = await payloadInstance();
    const result = await refreshMedia(payload, { backupDir: newBackupDir() });
    expect(result).toMatchObject({ refreshed: 1, skipped: 0, failed: [] });
    const doc: any = await payload.findByID({ collection: "media", id });
    expect(await hasGps(storedFile(mediaDir, doc.filename))).toBe(false);
    expect([doc.alt, doc.credit]).toEqual(["Edited", "Studio"]);
    expect(doc.sizes.card.filename).not.toBe("card-edited.jpg");
    // And a second run leaves it alone.
    const again = await refreshMedia(payload, { backupDir: newBackupDir() });
    expect(again).toMatchObject({ refreshed: 0, skipped: 1, failed: [] });
  });

  it("also cleans a photo with sizes that is turned on its side by an EXIF tag", async () => {
    await legacyPhoto("tilted.jpg", await gpsJpeg({ width: 300, height: 200, orientation: 6 }), { alt: "Tilted", withSizes: true });
    const payload = await payloadInstance();
    expect(await refreshMedia(payload, { backupDir: newBackupDir() })).toMatchObject({ refreshed: 1, failed: [] });
  });

  it("skips a row whose file is missing and carries on with the rest", async () => {
    const payload = await payloadInstance();
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query("insert into media (alt, filename, mime_type) values ('Ghost', 'ghost.jpg', 'image/jpeg')");
    await client.end();
    await legacyPhoto("real.jpg", await gpsJpeg({ width: 400, height: 300 }), { alt: "Real" });
    const result = await refreshMedia(payload, { backupDir: newBackupDir() });
    expect(result.refreshed).toBe(1);
    expect(result.failed.map((f) => f.filename)).toEqual(["ghost.jpg"]);
  });
});
