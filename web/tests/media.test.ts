import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { gpsAvif, gpsJpeg, hasGps, storedFile } from "./media-helpers";
import { api, createStaffAndLogin, payloadInstance, resetData } from "./payload-helpers";

const mediaDir = process.env.MEDIA_DIR!;
const SIZES = ["card", "large", "hero"] as const;
let token = "";

beforeAll(async () => {
  await resetData();
  token = await createStaffAndLogin();
});
beforeEach(async () => {
  const payload = await payloadInstance();
  await payload.delete({ collection: "media", where: { id: { exists: true } } });
});
afterAll(async () => (await payloadInstance()).destroy());

/** Uploads a photo through the REST API as staff and returns the created document. */
async function upload(data: Buffer, fields: Record<string, unknown> = {}, type = "image/jpeg") {
  const form = new FormData();
  form.set("_payload", JSON.stringify({ alt: "A made-up photo", ...fields }));
  form.set("file", new File([new Uint8Array(data)], "photo.jpg", { type }));
  const res = await api("POST", "/api/media", { token, form });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.doc;
}

/** Asserts that the original and all three sizes of a stored photo have no GPS block. */
async function expectNoGps(doc: any) {
  expect(await hasGps(storedFile(mediaDir, doc.filename))).toBe(false);
  for (const name of SIZES) {
    expect(await hasGps(storedFile(mediaDir, doc.sizes[name].filename))).toBe(false);
  }
}

describe("media upload", () => {
  it("the test helper can see a GPS block in a phone-style JPEG", async () => {
    expect(await hasGps(await gpsJpeg({ width: 400, height: 300 }))).toBe(true);
  });

  it("strips GPS from the stored file and from every size (AC-10)", async () => {
    const doc = await upload(await gpsJpeg({ width: 3000, height: 2000 }));
    await expectNoGps(doc);
  });

  it("keeps the original at most 2400px wide and makes the three WebP sizes (AC-11)", async () => {
    const doc = await upload(await gpsJpeg({ width: 3000, height: 2000 }));
    expect(doc.width).toBe(2400);
    const widths = { card: 768, large: 1280, hero: 1920 };
    for (const name of SIZES) {
      const size = doc.sizes[name];
      expect(size.mimeType).toBe("image/webp");
      expect(size.width).toBe(widths[name]);
      expect((await sharp(storedFile(mediaDir, size.filename)).metadata()).width).toBe(widths[name]);
    }
  });

  it("stores a rotated photo upright with no orientation tag", async () => {
    const doc = await upload(await gpsJpeg({ width: 300, height: 200, orientation: 6 }));
    expect(doc.width).toBe(200);
    expect(doc.height).toBe(300);
    const stored = await sharp(storedFile(mediaDir, doc.filename)).metadata();
    expect([stored.width, stored.height]).toEqual([200, 300]);
    expect(stored.orientation ?? 1).toBe(1);
    await expectNoGps(doc);
  });

  it("gives a small photo all three sizes without enlarging it", async () => {
    const doc = await upload(await gpsJpeg({ width: 300, height: 200 }));
    expect(doc.width).toBe(300);
    for (const name of SIZES) {
      expect(doc.sizes[name].filename).toBeTruthy();
      expect(doc.sizes[name].width).toBe(300);
    }
  });

  it("still has no GPS after a focal-point edit, with or without crop data from /admin", async () => {
    const doc = await upload(await gpsJpeg({ width: 3000, height: 2000 }));
    const focal = await api("PATCH", `/api/media/${doc.id}?uploadEdits[focalPoint][x]=20&uploadEdits[focalPoint][y]=30`, {
      token,
      json: { alt: "Edited" },
    });
    expect(focal.status, JSON.stringify(focal.body)).toBe(200);
    expect(focal.body.doc.focalX).toBe(20);
    await expectNoGps(focal.body.doc);
    const crop = await api(
      "PATCH",
      `/api/media/${doc.id}?uploadEdits[focalPoint][x]=60&uploadEdits[focalPoint][y]=40&uploadEdits[crop][x]=0&uploadEdits[crop][y]=0&uploadEdits[crop][width]=100&uploadEdits[crop][height]=100&uploadEdits[widthInPixels]=${focal.body.doc.width}&uploadEdits[heightInPixels]=${focal.body.doc.height}`,
      { token, json: { alt: "Edited again" } },
    );
    expect(crop.status, JSON.stringify(crop.body)).toBe(200);
    await expectNoGps(crop.body.doc);
  });

  it("cleans a replacement file uploaded to an existing photo", async () => {
    const doc = await upload(await gpsJpeg({ width: 800, height: 600 }));
    const form = new FormData();
    form.set("_payload", JSON.stringify({ alt: "Replaced" }));
    form.set("file", new File([new Uint8Array(await gpsJpeg({ width: 900, height: 700 }))], "next.jpg", { type: "image/jpeg" }));
    const res = await api("PATCH", `/api/media/${doc.id}`, { token, form });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    await expectNoGps(res.body.doc);
  });

  it("cleans a photo added through the Local API, as the seed does", async () => {
    const payload = await payloadInstance();
    const data = await gpsJpeg({ width: 500, height: 400 });
    const doc = await payload.create({
      collection: "media",
      data: { alt: "Local" },
      file: { data, mimetype: "image/jpeg", name: "local.jpg", size: data.length },
    });
    await expectNoGps(doc);
  });

  it("accepts an AVIF, keeps it AVIF and strips its GPS (Q-1)", async () => {
    const original = await gpsAvif({ width: 600, height: 400 });
    expect(await hasGps(original)).toBe(true);
    const doc = await upload(original, {}, "image/avif");
    expect(doc.mimeType).toBe("image/avif");
    const stored = await sharp(storedFile(mediaDir, doc.filename)).metadata();
    expect([stored.format, stored.compression]).toEqual(["heif", "av1"]);
    await expectNoGps(doc);
  });

  it("refuses a HEIC (HEVC inside a heif file) while it accepts AVIF", async () => {
    const { cleanImage } = await import("../src/cms/media-clean");
    const avif = await gpsAvif({ width: 100, height: 100 });
    // Same container, but the picture data is declared as HEVC: the cleaner must go by the codec, not the file type.
    const hevc = Buffer.from(avif);
    const at = hevc.indexOf("av01");
    expect(at).toBeGreaterThan(0);
    hevc.write("hvc1", at, "latin1");
    await expect(cleanImage(hevc)).rejects.toMatchObject({ status: 400 });
  });

  it("refuses a file that is not a readable image with 400", async () => {
    const form = new FormData();
    form.set("_payload", JSON.stringify({ alt: "Broken" }));
    form.set("file", new File(["this is not an image"], "broken.png", { type: "image/png" }));
    expect((await api("POST", "/api/media", { token, form })).status).toBe(400);
  });

  it("does no image work for an anonymous upload: it is refused as forbidden, not as a bad image", async () => {
    const form = new FormData();
    form.set("_payload", JSON.stringify({ alt: "Anonymous" }));
    form.set("file", new File(["this is not an image"], "broken.png", { type: "image/png" }));
    expect([401, 403]).toContain((await api("POST", "/api/media", { form })).status);
  });

  it("does not fetch a file from a URL", async () => {
    const res = await api("POST", "/api/media", {
      token,
      json: { alt: "Remote", filename: "x.png", url: "http://127.0.0.1:9/x.png" },
    });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toMatch(/disabled|url/i);
    const payload = await payloadInstance();
    expect((payload.collections.media.config.upload as any).pasteURL).toBe(false);
  });
});
