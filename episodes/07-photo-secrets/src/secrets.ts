// Reads what a photo carries besides its picture: the EXIF block phones write into JPEG, PNG and HEIC files.
// No browser code and no dependencies, so the unit tests run it directly and the page fetches nothing.
// It reads the file through `Reader`, a few kilobytes at a time, so a 12 MB photo is never loaded whole.

/** Reads `length` bytes at `offset`; returns fewer at the end of the file. */
export type Reader = (offset: number, length: number) => Promise<Uint8Array>;

export interface Location {
  /** Decimal degrees: negative is south. */
  lat: number;
  /** Decimal degrees: negative is west. */
  lon: number;
  /** Metres above sea level. */
  altitude?: number;
  /** How far off the phone thought it might be, in metres. */
  accuracy?: number;
}

export interface Device {
  make?: string;
  model?: string;
  software?: string;
  lens?: string;
}

export interface Camera {
  /** Seconds. */
  exposure?: number;
  fNumber?: number;
  iso?: number;
  /** Millimetres. */
  focalLength?: number;
}

export interface Secrets {
  format: "jpeg" | "png" | "heic" | "unknown";
  /** The metadata blocks found, in file order: EXIF, XMP (Adobe's) or IPTC (news agencies'). */
  blocks: ("EXIF" | "XMP" | "IPTC")[];
  location?: Location;
  /** As the phone wrote it: "2026:11:28 16:42:07". */
  taken?: string;
  device?: Device;
  camera?: Camera;
  /** 1 is upright; 6 means the picture is stored on its side. */
  orientation?: number;
}

/** A Reader over bytes already in memory. */
export function bytesReader(bytes: Uint8Array): Reader {
  return async (offset, length) => bytes.subarray(offset, offset + length);
}

/** A Reader over a picked or dropped file: only the slices asked for are read from disk. */
export function blobReader(blob: Blob): Reader {
  return async (offset, length) => new Uint8Array(await blob.slice(offset, offset + length).arrayBuffer());
}

/** Degrees, minutes and seconds to one signed number. */
export function toDegrees([d = 0, m = 0, s = 0]: number[], ref: string): number {
  const deg = d + m / 60 + s / 3600; // in degrees
  // south and west are negative
  return ref === "S" || ref === "W" ? -deg : deg;
}

const ascii = (bytes: Uint8Array) => String.fromCharCode(...bytes);
const startsWith = (bytes: Uint8Array, text: string) => bytes.length >= text.length && ascii(bytes.subarray(0, text.length)) === text;

export async function readSecrets(read: Reader, size: number): Promise<Secrets> {
  const head = await read(0, 16);
  const secrets: Secrets = { format: "unknown", blocks: [] };
  try {
    if (head[0] === 0xff && head[1] === 0xd8) {
      secrets.format = "jpeg";
      await readJpeg(read, size, secrets);
    } else if (startsWith(head, "\x89PNG\r\n\x1a\n")) {
      secrets.format = "png";
      await readPng(read, size, secrets);
    } else if (ascii(head.subarray(4, 8)) === "ftyp" && /^(hei|hev|mif|msf|avi)/.test(ascii(head.subarray(8, 12)))) {
      secrets.format = "heic";
      await readHeic(read, size, secrets);
    }
  } catch {
    // A damaged file: keep whatever was read before the damage.
  }
  return secrets;
}

/** JPEG: a chain of segments, FF marker then a 2-byte length. Metadata sits in APP1 and APP13 before the picture data. */
async function readJpeg(read: Reader, size: number, secrets: Secrets) {
  let offset = 2;
  while (offset + 4 <= size) {
    const head = await read(offset, 4);
    if (head.length < 4 || head[0] !== 0xff) return;
    const marker = head[1]!;
    // Start of scan: the picture data follows, and no metadata comes after it.
    if (marker === 0xda || marker === 0xd9) return;
    const length = (head[2]! << 8) | head[3]!;
    if (length < 2) return;
    if (marker === 0xe1 || marker === 0xed) {
      const body = await read(offset + 4, length - 2);
      if (marker === 0xed && startsWith(body, "Photoshop 3.0")) secrets.blocks.push("IPTC");
      else if (startsWith(body, "http://ns.adobe.com/xap/1.0/")) secrets.blocks.push("XMP");
      else if (startsWith(body, "Exif\0\0")) {
        secrets.blocks.push("EXIF");
        readTiff(body.subarray(6), secrets);
      }
    }
    offset += 2 + length;
  }
}

/** PNG: chunks of length, type, data and checksum. EXIF lives in an eXIf chunk, XMP in an iTXt one. */
async function readPng(read: Reader, size: number, secrets: Secrets) {
  let offset = 8;
  while (offset + 8 <= size) {
    const head = await read(offset, 8);
    if (head.length < 8) return;
    const length = new DataView(head.buffer, head.byteOffset).getUint32(0);
    const type = ascii(head.subarray(4, 8));
    if (type === "IEND") return;
    if (type === "eXIf") {
      secrets.blocks.push("EXIF");
      readTiff(await read(offset + 8, length), secrets);
    } else if (type === "iTXt" && startsWith(await read(offset + 8, 17), "XML:com.adobe.xmp")) {
      secrets.blocks.push("XMP");
    }
    offset += 12 + length;
  }
}

/** HEIC: boxes inside boxes. The meta box lists the items; the one of type "Exif" is found through the item locations. */
async function readHeic(read: Reader, size: number, secrets: Secrets) {
  const meta = await findBox(read, 0, size, "meta");
  if (!meta) return;
  // meta is a "full box": 4 bytes of version and flags before its children.
  const metaBytes = await read(meta.start + 4, Math.min(meta.end - meta.start - 4, 1 << 20));
  const children = boxesIn(metaBytes);
  const iinf = children.find((b) => b.type === "iinf");
  const iloc = children.find((b) => b.type === "iloc");
  if (!iinf || !iloc) return;
  const exifId = exifItemId(metaBytes.subarray(iinf.start, iinf.end));
  if (exifId === undefined) return;
  const extent = itemExtent(metaBytes.subarray(iloc.start, iloc.end), exifId);
  if (!extent) return;
  const item = await read(extent.offset, Math.min(extent.length, 1 << 20));
  if (item.length < 4) return;
  // The item starts with how many bytes to skip to the TIFF header (usually 6, for "Exif\0\0").
  const skip = new DataView(item.buffer, item.byteOffset).getUint32(0);
  secrets.blocks.push("EXIF");
  readTiff(item.subarray(4 + skip), secrets);
}

interface Box {
  type: string;
  /** Where the box's contents start and end. */
  start: number;
  end: number;
}

async function findBox(read: Reader, from: number, to: number, type: string): Promise<Box | undefined> {
  let offset = from;
  for (let i = 0; i < 64 && offset + 8 <= to; i++) {
    const head = await read(offset, 16);
    if (head.length < 8) return;
    const view = new DataView(head.buffer, head.byteOffset);
    let size = view.getUint32(0);
    let header = 8;
    if (size === 1 && head.length >= 16) {
      size = Number(view.getBigUint64(8));
      header = 16;
    } else if (size === 0) size = to - offset;
    if (size < header) return;
    if (ascii(head.subarray(4, 8)) === type) return { type, start: offset + header, end: offset + size };
    offset += size;
  }
}

function boxesIn(bytes: Uint8Array): Box[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const boxes: Box[] = [];
  let offset = 0;
  while (offset + 8 <= bytes.length) {
    const size = view.getUint32(offset);
    if (size < 8) break;
    boxes.push({ type: ascii(bytes.subarray(offset + 4, offset + 8)), start: offset + 8, end: Math.min(offset + size, bytes.length) });
    offset += size;
  }
  return boxes;
}

/** The item ID of the "Exif" entry in the item info box. */
function exifItemId(iinf: Uint8Array): number | undefined {
  const view = new DataView(iinf.buffer, iinf.byteOffset, iinf.byteLength);
  const version = iinf[0];
  const entriesAt = version === 0 ? 6 : 8;
  for (const infe of boxesIn(iinf.subarray(entriesAt))) {
    if (infe.type !== "infe") continue;
    const at = entriesAt + infe.start;
    const v = iinf[at];
    if (v === undefined || v < 2) continue;
    const id = v === 2 ? view.getUint16(at + 4) : view.getUint32(at + 4);
    const typeAt = at + 4 + (v === 2 ? 2 : 4) + 2;
    if (ascii(iinf.subarray(typeAt, typeAt + 4)) === "Exif") return id;
  }
}

/** Where an item's bytes are in the file, from the item location box. Only the first extent is needed for EXIF. */
function itemExtent(iloc: Uint8Array, wanted: number): { offset: number; length: number } | undefined {
  const view = new DataView(iloc.buffer, iloc.byteOffset, iloc.byteLength);
  const version = iloc[0]!;
  const offsetSize = iloc[4]! >> 4;
  const lengthSize = iloc[4]! & 15;
  const baseSize = iloc[5]! >> 4;
  const indexSize = version === 1 || version === 2 ? iloc[5]! & 15 : 0;
  let at = 6;
  const num = (bytes: number) => {
    let value = 0;
    for (let i = 0; i < bytes; i++) value = value * 256 + iloc[at + i]!;
    at += bytes;
    return value;
  };
  const count = num(version < 2 ? 2 : 4);
  for (let i = 0; i < count && at < iloc.length; i++) {
    const id = num(version < 2 ? 2 : 4);
    let method = 0;
    if (version === 1 || version === 2) method = num(2) & 15;
    num(2); // data reference index
    const base = num(baseSize);
    const extents = num(2);
    let first: { offset: number; length: number } | undefined;
    for (let e = 0; e < extents; e++) {
      num(indexSize);
      const offset = num(offsetSize);
      const length = num(lengthSize);
      first ??= { offset: base + offset, length };
    }
    // Method 0 means the offset counts from the start of the file, which is the only one phones use for EXIF.
    if (id === wanted) return method === 0 ? first : undefined;
  }
  void view;
}

const TYPE_SIZES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

type Value = string | number[];

/** Reads one IFD (a list of tags) into a map of tag number to value. */
function readIfd(tiff: Uint8Array, view: DataView, little: boolean, offset: number): Map<number, Value> {
  const tags = new Map<number, Value>();
  if (offset + 2 > tiff.length) return tags;
  const count = Math.min(view.getUint16(offset, little), 512);
  for (let i = 0; i < count; i++) {
    const entry = offset + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    const tag = view.getUint16(entry, little);
    const type = view.getUint16(entry + 2, little);
    const n = view.getUint32(entry + 4, little);
    const unit = TYPE_SIZES[type];
    if (!unit || n > 65536) continue;
    const bytes = unit * n;
    const at = bytes <= 4 ? entry + 8 : view.getUint32(entry + 8, little);
    if (at + bytes > tiff.length) continue;
    if (type === 2) {
      tags.set(tag, ascii(tiff.subarray(at, at + bytes)).replace(/\0.*$/s, "").trim());
      continue;
    }
    const values: number[] = [];
    for (let k = 0; k < n; k++) {
      const p = at + k * unit;
      if (type === 1 || type === 7) values.push(tiff[p]!);
      else if (type === 3) values.push(view.getUint16(p, little));
      else if (type === 4) values.push(view.getUint32(p, little));
      else if (type === 9) values.push(view.getInt32(p, little));
      else if (type === 5) values.push(view.getUint32(p, little) / (view.getUint32(p + 4, little) || 1));
      else if (type === 10) values.push(view.getInt32(p, little) / (view.getInt32(p + 4, little) || 1));
    }
    tags.set(tag, values);
  }
  return tags;
}

const text = (v: Value | undefined) => (typeof v === "string" && v ? v : undefined);
const number = (v: Value | undefined) => (Array.isArray(v) && Number.isFinite(v[0]) ? v[0] : undefined);

/** TIFF, inside every EXIF block: byte order, then IFD0 (the device), which links to the Exif IFD (the shot) and the GPS IFD. */
function readTiff(tiff: Uint8Array, secrets: Secrets) {
  if (tiff.length < 8) return;
  const little = tiff[0] === 0x49;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  if (view.getUint16(2, little) !== 42) return;
  const ifd0 = readIfd(tiff, view, little, view.getUint32(4, little));
  const pointer = (tag: number) => {
    const at = number(ifd0.get(tag));
    // A pointer back into IFD0's own spot would read the same tags again; any other offset is read once.
    return at !== undefined && at !== view.getUint32(4, little) ? readIfd(tiff, view, little, at) : new Map<number, Value>();
  };
  const exif = pointer(0x8769);
  const gps = pointer(0x8825);

  const device: Device = {};
  const make = text(ifd0.get(0x010f));
  const model = text(ifd0.get(0x0110));
  const software = text(ifd0.get(0x0131));
  const lens = text(exif.get(0xa434));
  if (make) device.make = make;
  if (model) device.model = model;
  if (software) device.software = software;
  if (lens) device.lens = lens;
  if (Object.keys(device).length) secrets.device = device;

  const orientation = number(ifd0.get(0x0112));
  if (orientation) secrets.orientation = orientation;

  const taken = text(exif.get(0x9003)) ?? text(exif.get(0x9004)) ?? text(ifd0.get(0x0132));
  if (taken) secrets.taken = taken;

  const camera: Camera = {};
  const exposure = number(exif.get(0x829a));
  const fNumber = number(exif.get(0x829d));
  const iso = number(exif.get(0x8827));
  const focalLength = number(exif.get(0x920a));
  if (exposure) camera.exposure = exposure;
  if (fNumber) camera.fNumber = fNumber;
  if (iso) camera.iso = iso;
  if (focalLength) camera.focalLength = focalLength;
  if (Object.keys(camera).length) secrets.camera = camera;

  const lat = gps.get(2);
  const lon = gps.get(4);
  if (Array.isArray(lat) && Array.isArray(lon) && lat.length === 3 && lon.length === 3) {
    const location: Location = { lat: toDegrees(lat, text(gps.get(1)) ?? "N"), lon: toDegrees(lon, text(gps.get(3)) ?? "E") };
    const altitude = number(gps.get(6));
    if (altitude !== undefined) location.altitude = number(gps.get(5)) === 1 ? -altitude : altitude;
    const accuracy = number(gps.get(31));
    if (accuracy !== undefined) location.accuracy = accuracy;
    // 0, 0 with no reference is an empty GPS block some apps write, not a real spot.
    if (location.lat !== 0 || location.lon !== 0 || gps.has(1)) secrets.location = location;
  }
}
