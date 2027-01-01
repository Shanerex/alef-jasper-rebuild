import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

/**
 * Builds a JPEG that carries a GPS position (and optionally an EXIF rotation),
 * the way a phone photo does. The picture is a flat colour: only its metadata
 * and size matter to the media tests.
 */
export async function gpsJpeg(options: { width: number; height: number; orientation?: number }): Promise<Buffer> {
  return sharp({ create: { width: options.width, height: options.height, channels: 3, background: "#456789" } })
    .withExif({
      IFD3: {
        GPSLatitudeRef: "N",
        GPSLatitude: "25/1 12/1 0/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "55/1 16/1 0/1",
      },
    })
    .withMetadata({ orientation: options.orientation })
    .jpeg()
    .toBuffer();
}

/**
 * Builds an AVIF that carries a GPS position, the AVIF counterpart of `gpsJpeg`. sharp reports
 * AVIF as `heif`, which is the case the media cleaner must not confuse with HEIC.
 */
export async function gpsAvif(options: { width: number; height: number }): Promise<Buffer> {
  return sharp({ create: { width: options.width, height: options.height, channels: 3, background: "#456789" } })
    .withExif({
      IFD3: {
        GPSLatitudeRef: "N",
        GPSLatitude: "25/1 12/1 0/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "55/1 16/1 0/1",
      },
    })
    .avif({ quality: 60 })
    .toBuffer();
}

/**
 * Tells whether an image file holds a GPS block: reads the EXIF bytes and looks for
 * the GPS pointer tag (0x8825) in the first directory. No EXIF at all means no GPS.
 */
export async function hasGps(file: Buffer): Promise<boolean> {
  const { exif } = await sharp(file).metadata();
  if (!exif) return false;
  const tiff = exif.subarray(exif.indexOf("II") === 6 || exif.indexOf("MM") === 6 ? 6 : 0);
  const little = tiff.toString("latin1", 0, 2) === "II";
  const u16 = (at: number) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const u32 = (at: number) => (little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
  const dir = u32(4);
  const count = u16(dir);
  for (let i = 0; i < count; i++) {
    if (u16(dir + 2 + i * 12) === 0x8825) return true;
  }
  return false;
}

/** Reads a stored media file (original or size) from the test media folder. */
export function storedFile(mediaDir: string, filename: string): Buffer {
  return readFileSync(path.join(mediaDir, filename));
}
