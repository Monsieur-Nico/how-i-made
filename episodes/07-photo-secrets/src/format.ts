// Turns what a photo carries into plain words. No browser code, so the unit tests run it directly.
import type { Camera, Device } from "./secrets";

const fixed = (n: number) => Math.abs(n).toFixed(5);

/** "40.78130° N, 73.96650° W": five decimals is about a metre. */
export function formatCoordinates(lat: number, lon: number): string {
  return `${fixed(lat)}° ${lat < 0 ? "S" : "N"}, ${fixed(lon)}° ${lon < 0 ? "W" : "E"}`;
}

/** A map link the visitor can choose to open; the page itself never sends the location anywhere. */
export function mapsLink(lat: number, lon: number): string {
  const a = lat.toFixed(5);
  const o = lon.toFixed(5);
  return `https://www.openstreetmap.org/?mlat=${a}&mlon=${o}#map=17/${a}/${o}`;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * EXIF's "2026:11:28 16:42:07" as "Saturday, November 28, 2026 at 4:42:07 PM".
 * The time is the phone's own clock where it was taken, so it's shown as it is, never shifted to this time zone.
 */
export function formatTaken(raw: string): string | undefined {
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(raw);
  if (!m) return undefined;
  const [year, month, day, hour, minute, second] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 60) return undefined;
  const weekday = DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const h12 = hour % 12 || 12;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${weekday}, ${MONTHS[month - 1]} ${day}, ${year} at ${h12}:${pad(minute)}:${pad(second)} ${hour < 12 ? "AM" : "PM"}`;
}

/** "Apple iPhone 15": the maker once, even when the model repeats it. */
export function formatDevice(device: Device): string | undefined {
  const make = device.make?.trim();
  const model = device.model?.trim();
  if (!model) return make || undefined;
  if (!make || model.toLowerCase().startsWith(make.toLowerCase())) return model;
  return `${make[0]!.toUpperCase()}${make.slice(1)} ${model}`;
}

const trim = (n: number) => String(Number(n.toFixed(1)));

/** "1/120 s, f/1.6, ISO 50, 6.1 mm", with no-break spaces so a number never wraps away from its unit. */
export function formatCamera(camera: Camera): string | undefined {
  const parts: string[] = [];
  const { exposure, fNumber, iso, focalLength } = camera;
  if (exposure) parts.push(exposure < 0.25 ? `1/${Math.round(1 / exposure)}\u00a0s` : `${trim(exposure)}\u00a0s`);
  if (fNumber) parts.push(`f/${trim(fNumber)}`);
  if (iso) parts.push(`ISO\u00a0${iso}`);
  if (focalLength) parts.push(`${trim(focalLength)}\u00a0mm`);
  return parts.length ? parts.join(", ") : undefined;
}
