import { describe, expect, it } from "vitest";
import exifr from "exifr";
import { bytesReader, readSecrets, toDegrees, type Reader } from "../src/secrets";
import { NORTH_EAST, PHONE, SOUTH_WEST, photoHeic, photoJpeg, photoPng, plainJpeg, withSegment, xmpSegment } from "./fixtures";

const read = (bytes: Uint8Array) => readSecrets(bytesReader(bytes), bytes.length);

/** A reader that adds up how many bytes were asked for. */
function counting(bytes: Uint8Array) {
  const seen = { bytes: 0 };
  const inner = bytesReader(bytes);
  const reader: Reader = async (offset, length) => {
    seen.bytes += length;
    return inner(offset, length);
  };
  return { reader, seen };
}

describe("degrees, minutes and seconds", () => {
  it("adds minutes and seconds as fractions of a degree", () => {
    expect(toDegrees([40, 46, 52.68], "N")).toBeCloseTo(40.7813, 6);
  });

  it("makes south and west negative", () => {
    expect(toDegrees([33, 51, 24.48], "S")).toBeCloseTo(-33.8568, 6);
    expect(toDegrees([160, 25, 55.56], "W")).toBeCloseTo(-160.4321, 6);
    expect(toDegrees([61, 14, 4.2], "E")).toBeCloseTo(61.2345, 6);
  });
});

describe("a phone photo (JPEG)", () => {
  const photo = photoJpeg(PHONE);

  it("gives away where it was taken, south and west included", async () => {
    const secrets = await read(photo);
    expect(secrets.format).toBe("jpeg");
    expect(secrets.location?.lat).toBeCloseTo(SOUTH_WEST.lat, 6);
    expect(secrets.location?.lon).toBeCloseTo(SOUTH_WEST.lon, 6);
    expect(secrets.location?.altitude).toBeCloseTo(3.5, 6);
    expect(secrets.location?.accuracy).toBeCloseTo(4.7, 6);
  });

  it("reads north and east as positive", async () => {
    const secrets = await read(photoJpeg({ ...PHONE, ...NORTH_EAST }));
    expect(secrets.location?.lat).toBeCloseTo(NORTH_EAST.lat, 6);
    expect(secrets.location?.lon).toBeCloseTo(NORTH_EAST.lon, 6);
  });

  it("agrees with exifr, an independent reader", async () => {
    const theirs = await exifr.gps(photo);
    const ours = await read(photo);
    expect(ours.location?.lat).toBeCloseTo(theirs.latitude, 9);
    expect(ours.location?.lon).toBeCloseTo(theirs.longitude, 9);
  });

  it("gives away the time to the second, the phone and the camera settings", async () => {
    const secrets = await read(photo);
    expect(secrets.taken).toBe("2026:11:28 16:42:07");
    expect(secrets.device).toEqual({ make: "Apple", model: "iPhone 15", software: "18.1", lens: "iPhone 15 back camera 6.1mm f/1.6" });
    expect(secrets.camera).toEqual({ exposure: 1 / 120, fNumber: 1.6, iso: 50, focalLength: 6.1 });
    expect(secrets.orientation).toBe(6);
    expect(secrets.blocks).toEqual(["EXIF"]);
  });

  it("keeps out what isn't there", async () => {
    const secrets = await read(photoJpeg({ model: "Pixel 9" }));
    expect(secrets.location).toBeUndefined();
    expect(secrets.taken).toBeUndefined();
    expect(secrets.camera).toBeUndefined();
    expect(secrets.device).toEqual({ model: "Pixel 9" });
  });

  it("notices an XMP packet, which can hold details too", async () => {
    const secrets = await read(withSegment(photo, 0xe1, xmpSegment()));
    expect(secrets.blocks).toEqual(["XMP", "EXIF"]);
    expect(secrets.location?.lat).toBeCloseTo(SOUTH_WEST.lat, 6);
  });
});

describe("a photo with nothing hidden", () => {
  it("says so", async () => {
    const secrets = await read(plainJpeg());
    expect(secrets.format).toBe("jpeg");
    expect(secrets.blocks).toEqual([]);
    expect(secrets.location).toBeUndefined();
    expect(secrets.taken).toBeUndefined();
    expect(secrets.device).toBeUndefined();
  });
});

describe("other formats", () => {
  it("reads the eXIf chunk of a PNG", async () => {
    const secrets = await read(photoPng(PHONE));
    expect(secrets.format).toBe("png");
    expect(secrets.location?.lat).toBeCloseTo(SOUTH_WEST.lat, 6);
    expect(secrets.device?.model).toBe("iPhone 15");
    expect((await read(photoPng())).blocks).toEqual([]);
  });

  it("reads the EXIF item of a HEIC photo without its picture", async () => {
    const heic = photoHeic(PHONE);
    const secrets = await read(heic);
    expect(secrets.format).toBe("heic");
    expect(secrets.location?.lat).toBeCloseTo(SOUTH_WEST.lat, 6);
    expect(secrets.location?.lon).toBeCloseTo(SOUTH_WEST.lon, 6);
    expect(secrets.taken).toBe("2026:11:28 16:42:07");
    // The container is real enough for exifr to read the same spot.
    const theirs = await exifr.gps(heic);
    expect(secrets.location?.lat).toBeCloseTo(theirs.latitude, 9);
  });

  it("calls anything else unknown, without throwing", async () => {
    const secrets = await read(new TextEncoder().encode("hello, not a photo"));
    expect(secrets.format).toBe("unknown");
    expect(secrets.blocks).toEqual([]);
  });
});

describe("big photos", () => {
  const eightMb = 8 * 1024 * 1024;

  it("reads only the start of a large JPEG, not the picture data", async () => {
    const photo = photoJpeg(PHONE);
    const big = new Uint8Array(photo.length + eightMb);
    big.set(photo);
    const { reader, seen } = counting(big);
    const secrets = await readSecrets(reader, big.length);
    expect(secrets.location?.lat).toBeCloseTo(SOUTH_WEST.lat, 6);
    expect(seen.bytes).toBeLessThan(256 * 1024);
  });

  it("jumps straight to the EXIF item of a large HEIC", async () => {
    const heic = photoHeic(PHONE, eightMb);
    const { reader, seen } = counting(heic);
    const secrets = await readSecrets(reader, heic.length);
    expect(secrets.location?.lon).toBeCloseTo(SOUTH_WEST.lon, 6);
    expect(seen.bytes).toBeLessThan(256 * 1024);
  });
});

describe("broken files", () => {
  it("returns what it can from a cut-off photo", async () => {
    const photo = photoJpeg(PHONE);
    for (const length of [1, 3, 20, 60, 200, 400]) {
      await expect(read(photo.subarray(0, length))).resolves.toBeTruthy();
    }
  });

  it("ignores a next-IFD link that points back at itself", async () => {
    const photo = photoJpeg({ model: "Loop" });
    // Find the TIFF header after "Exif\0\0" and point IFD0's next-IFD link back at IFD0.
    const tiff = Buffer.from(photo).indexOf("Exif\0\0", 0, "latin1") + 6;
    const view = new DataView(photo.buffer, photo.byteOffset);
    const little = photo[tiff] === 0x49;
    const ifd0 = view.getUint32(tiff + 4, little);
    const count = view.getUint16(tiff + ifd0, little);
    view.setUint32(tiff + ifd0 + 2 + count * 12, ifd0, little);
    const secrets = await read(photo);
    expect(secrets.device?.model).toBe("Loop");
  });
});
