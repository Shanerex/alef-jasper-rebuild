import { copyFile, mkdir, mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { type Payload, getPayload } from "payload";
import sharp from "sharp";
import { MAX_ORIGINAL_WIDTH } from "../cms/media-clean";

export type RefreshResult = {
  /** Photos that now have their sizes and a cleaned original. */
  refreshed: number;
  /** Photos that were already clean and had their sizes, and were left alone. */
  skipped: number;
  /**
   * Photos that could not be refreshed. Each is back to exactly its old file, unless `backup`
   * is set: then the restore failed too and `backup` is the copy of the original to put back by hand.
   */
  failed: { id: number | string; filename: string; error: string; backup?: string }[];
};

/**
 * Tells whether a stored original still needs the upload cleaning: it carries metadata
 * (EXIF with GPS, XMP, IPTC, a colour profile), is turned by an orientation tag, or is wider
 * than the limit.
 *
 * Decisions: this reads the file itself, not the database row, because a photo that got its
 * sizes through an edit or a duplicate before this command ran still has its original bytes,
 * GPS included. A file this function calls clean is what `cleanImage` would produce, so a
 * second run finds nothing to do. Gotcha: a file sharp cannot read is reported as needing
 * cleaning, so the save path then refuses it with its own message.
 */
export async function needsCleaning(file: Buffer): Promise<boolean> {
  try {
    const meta = await sharp(file).metadata();
    const carriesMetadata = Boolean(meta.exif || meta.xmp || meta.iptc || meta.icc || meta.tifftagPhotoshop);
    return carriesMetadata || (meta.orientation ?? 1) > 1 || (meta.width ?? 0) > MAX_ORIGINAL_WIDTH;
  } catch {
    return true;
  }
}

/**
 * Gives every photo saved before ALEF-016 its image sizes and strips its metadata, by saving
 * the stored file through the same path an upload takes (`cleanUpload`, then the three sizes).
 *
 * Decisions: a photo is touched when it has no `card` size or its file still carries metadata
 * (`needsCleaning`), so a second run changes nothing; the update sends no field data, so `alt`,
 * `credit` and `isRendering` stay as staff set them (invariant 9: a credit is never invented or
 * lost); the file is sent with `overwriteExistingFiles` so its name, and every link to it, stays
 * the same. Gotcha: Payload deletes the old files before it writes the new ones, so a copy of the
 * original is kept in `backupDir` (by default a new folder under the system temp folder, never
 * the public media folder) until the row is saved, and put back if the save fails. The copy is
 * deleted only after a successful save or a successful restore; if the restore fails too, it
 * stays and its path is in the result. One bad photo never stops the others.
 */
export async function refreshMedia(payload: Payload, options: { backupDir?: string } = {}): Promise<RefreshResult> {
  const staticDir = payload.collections.media.config.upload.staticDir as string;
  const { docs } = await payload.find({
    collection: "media",
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  const result: RefreshResult = { refreshed: 0, skipped: 0, failed: [] };
  let backupDir = options.backupDir;
  let madeBackupDir = false;

  for (const doc of docs) {
    const filename = doc.filename ?? "";
    const filePath = path.join(staticDir, filename);
    try {
      if (!filename) throw new Error("the row has no file name");
      const data = await readFile(filePath).catch(() => {
        throw new Error("file not found on disk");
      });
      if (doc.sizes?.card?.filename && !(await needsCleaning(data))) {
        result.skipped += 1;
        continue;
      }
      if (!backupDir) {
        backupDir = await mkdtemp(path.join(os.tmpdir(), "alef-media-refresh-"));
        madeBackupDir = true;
      }
      await mkdir(backupDir, { recursive: true });
      const backup = path.join(backupDir, `${doc.id}-${path.basename(filename)}`);
      await copyFile(filePath, backup);
      try {
        await payload.update({
          collection: "media",
          id: doc.id,
          data: {},
          file: { data, mimetype: doc.mimeType ?? "image/jpeg", name: filename, size: data.length },
          overwriteExistingFiles: true,
          depth: 0,
          overrideAccess: true,
        });
      } catch (error) {
        try {
          await copyFile(backup, filePath);
        } catch (restoreError) {
          // Keep the copy: it is now the only one.
          const reason = restoreError instanceof Error ? restoreError.message : String(restoreError);
          const original = error instanceof Error ? error.message : String(error);
          throw Object.assign(new Error(`${original}; restoring the original failed (${reason}); the original is kept at ${backup}`), { backup });
        }
        await rm(backup, { force: true });
        throw error;
      }
      await rm(backup, { force: true });
      result.refreshed += 1;
    } catch (error) {
      const kept = (error as { backup?: string }).backup;
      result.failed.push({
        id: doc.id,
        filename,
        error: error instanceof Error ? error.message : String(error),
        ...(kept ? { backup: kept } : {}),
      });
    }
  }
  // A folder this run made is removed when it is empty; a kept backup keeps its folder.
  if (madeBackupDir && backupDir) await rmdir(backupDir).catch(() => undefined);
  return result;
}

/**
 * Command line entry for `npm run media:refresh`. Prints counts and the name of any photo that
 * failed (file names only, never content) and exits 1 when something failed, so a script can tell.
 */
async function main(): Promise<void> {
  const { default: config } = await import("../payload.config");
  const payload = await getPayload({ config });
  try {
    const result = await refreshMedia(payload);
    console.log(`refreshed: ${result.refreshed}`);
    console.log(`already clean, with sizes: ${result.skipped}`);
    console.log(`failed: ${result.failed.length}`);
    for (const f of result.failed) {
      console.log(`  ${f.filename} (id ${f.id}): ${f.error}`);
      if (f.backup) console.log(`  KEEP THIS FILE, the original of ${f.filename}: ${f.backup}`);
    }
    process.exitCode = result.failed.length ? 1 : 0;
  } finally {
    await payload.destroy();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    () => process.exit(process.exitCode ?? 0),
    (error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    },
  );
}
