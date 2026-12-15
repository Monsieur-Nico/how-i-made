// Builds the test photos in code, so no real photo is ever committed.
// The metadata is written by piexifjs, an independent EXIF writer, and the pixels by jpeg-js.
// Every location is open ocean, nowhere anyone lives.
import { crc32, deflateSync } from "node:zlib";
import jpeg from "jpeg-js";
import piexif from "piexifjs";

export interface FixtureOptions {
  /** Decimal degrees: negative is south or west. */
  lat?: number;
  lon?: number;
  altitude?: number;
  accuracy?: number;
  make?: string;
  model?: string;
  software?: string;
  lens?: string;
  taken?: string;
  orientation?: number;
  exposure?: [number, number];
  fNumber?: [number, number];
  iso?: number;
  focalLength?: [number, number];
}

/** In the South Pacific, far from any coast: tests the south and west signs. */
export const SOUTH_WEST = { lat: -33.8568, lon: -160.4321 };
/** In the Arabian Sea: tests north and east. */
export const NORTH_EAST = { lat: 12.3456, lon: 61.2345 };

export const PHONE: FixtureOptions = {
  ...SOUTH_WEST,
  altitude: 3.5,
  accuracy: 4.7,
  make: "Apple",
  model: "iPhone 15",
  software: "18.1",
  lens: "iPhone 15 back camera 6.1mm f/1.6",
  taken: "2026:11:28 16:42:07",
  orientation: 6,
  exposure: [1, 120],
  fNumber: [16, 10],
  iso: 50,
  focalLength: [61, 10],
};

/** A width×height JPEG, left half red and right half blue, with no metadata at all. */
export function plainJpeg(width = 64, height = 32): Uint8Array {
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const left = x < width / 2;
      data[i] = left ? 230 : 20;
      data[i + 1] = 20;
      data[i + 2] = left ? 20 : 230;
      data[i + 3] = 255;
    }
  }
  return new Uint8Array(jpeg.encode({ data, width, height }, 95).data);
}

/** Degrees as the degrees, minutes and seconds rationals EXIF stores. */
function dms(value: number): [number, number][] {
  const abs = Math.abs(value);
  const d = Math.floor(abs);
  const m = Math.floor((abs - d) * 60);
  const s = Math.round(((abs - d) * 60 - m) * 60 * 10000);
  return [[d, 1], [m, 1], [s, 10000]];
}

/** The EXIF block piexifjs writes: "Exif\0\0" followed by the TIFF structure. */
export function exifBlock(o: FixtureOptions): Uint8Array {
  const zeroth: Record<number, unknown> = {};
  const exif: Record<number, unknown> = {};
  const gps: Record<number, unknown> = {};
  const I = piexif.ImageIFD;
  const E = piexif.ExifIFD;
  const G = piexif.GPSIFD;
  if (o.make) zeroth[I.Make] = o.make;
  if (o.model) zeroth[I.Model] = o.model;
  if (o.software) zeroth[I.Software] = o.software;
  if (o.orientation) zeroth[I.Orientation] = o.orientation;
  if (o.taken) exif[E.DateTimeOriginal] = o.taken;
  if (o.exposure) exif[E.ExposureTime] = o.exposure;
  if (o.fNumber) exif[E.FNumber] = o.fNumber;
  if (o.iso) exif[E.ISOSpeedRatings] = o.iso;
  if (o.focalLength) exif[E.FocalLength] = o.focalLength;
  if (o.lens) exif[E.LensModel] = o.lens;
  if (o.lat !== undefined && o.lon !== undefined) {
    gps[G.GPSVersionID] = [2, 3, 0, 0];
    gps[G.GPSLatitudeRef] = o.lat < 0 ? "S" : "N";
    gps[G.GPSLatitude] = dms(o.lat);
    gps[G.GPSLongitudeRef] = o.lon < 0 ? "W" : "E";
    gps[G.GPSLongitude] = dms(o.lon);
    if (o.altitude !== undefined) {
      gps[G.GPSAltitudeRef] = o.altitude < 0 ? 1 : 0;
      gps[G.GPSAltitude] = [Math.round(Math.abs(o.altitude) * 100), 100];
    }
    if (o.accuracy !== undefined) gps[G.GPSHPositioningError] = [Math.round(o.accuracy * 100), 100];
  }
  const dumped: string = piexif.dump({ "0th": zeroth, Exif: exif, GPS: gps });
  return Buffer.from(dumped, "binary");
}

/** A JPEG carrying the given metadata, built from the plain red and blue picture. */
export function photoJpeg(o: FixtureOptions = PHONE, width = 64, height = 32): Uint8Array {
  const exif = Buffer.from(exifBlock(o)).toString("binary");
  const jpegText = Buffer.from(plainJpeg(width, height)).toString("binary");
  return new Uint8Array(Buffer.from(piexif.insert(exif, jpegText), "binary"));
}

/** Inserts extra bytes right after the start-of-image marker, as an APP segment. */
export function withSegment(jpegBytes: Uint8Array, marker: number, body: Uint8Array): Uint8Array {
  const length = body.length + 2;
  const segment = Buffer.concat([Buffer.from([0xff, marker, length >> 8, length & 0xff]), body]);
  return new Uint8Array(Buffer.concat([jpegBytes.subarray(0, 2), segment, jpegBytes.subarray(2)]));
}

/** An XMP packet, the other place photos keep details. */
export function xmpSegment(): Uint8Array {
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>';
  return Buffer.concat([Buffer.from("http://ns.adobe.com/xap/1.0/\0", "latin1"), Buffer.from(xmp, "utf8")]);
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}

/** A small PNG, with the metadata in an eXIf chunk when given. */
export function photoPng(o?: FixtureOptions, width = 16, height = 8): Uint8Array {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) raw.set([x < width / 2 ? 230 : 20, 20, x < width / 2 ? 20 : 230], y * (width * 3 + 1) + 1 + x * 3);
  }
  const chunks = [pngChunk("IHDR", ihdr)];
  // The eXIf chunk holds the TIFF structure without the "Exif\0\0" prefix.
  if (o) chunks.push(pngChunk("eXIf", exifBlock(o).subarray(6)));
  chunks.push(pngChunk("IDAT", deflateSync(raw)), pngChunk("IEND", new Uint8Array()));
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ...chunks]));
}

function box(type: string, ...parts: Uint8Array[]): Buffer {
  const body = Buffer.concat(parts);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8, 0);
  head.write(type, 4, "latin1");
  return Buffer.concat([head, body]);
}

const u8 = (...v: number[]) => Buffer.from(v);
const u16 = (v: number) => Buffer.from([v >> 8, v & 0xff]);
const u32 = (v: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(v, 0);
  return b;
};

/**
 * The container an iPhone HEIC photo uses (ISO base media file format), holding only the EXIF item:
 * a ftyp box, a meta box whose item list names item 1 "Exif" and whose item locations point into mdat,
 * and the mdat itself. No picture, which is fine: the page reads metadata without decoding pixels.
 * `padding` puts that many bytes in mdat before the EXIF item, like the picture data of a real photo.
 */
export function photoHeic(o: FixtureOptions = PHONE, padding = 0): Uint8Array {
  const exif = Buffer.concat([u32(6), exifBlock(o)]);
  const ftyp = box("ftyp", Buffer.from("heic", "latin1"), u32(0), Buffer.from("mif1heic", "latin1"));
  const hdlr = box("hdlr", u32(0), u32(0), Buffer.from("pict", "latin1"), u32(0), u32(0), u32(0), u8(0));
  const infe = box("infe", u8(2, 0, 0, 0), u16(1), u16(0), Buffer.from("Exif", "latin1"), u8(0));
  const iinf = box("iinf", u32(0), u16(1), infe);
  // Version 1 item locations: 4-byte offsets and lengths, no base offset.
  const ilocBody = (offset: number) => Buffer.concat([u8(1, 0, 0, 0), u8(0x44, 0x00), u16(1), u16(1), u16(0), u16(0), u16(1), u32(offset), u32(exif.length)]);
  const metaFor = (offset: number) => box("meta", u32(0), hdlr, iinf, box("iloc", ilocBody(offset)));
  const before = ftyp.length + metaFor(0).length + 8 + padding;
  const mdat = box("mdat", Buffer.alloc(padding), exif);
  return new Uint8Array(Buffer.concat([ftyp, metaFor(before), mdat]));
}
