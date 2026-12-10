/** Text -> QR code modules, encoded on the page by qrcode-generator. Nothing is fetched. */
import qrcode from "qrcode-generator";

/** One row per line of the code; true is a dark square. Text goes in as UTF-8 bytes, so accents and emoji survive. */
export function qrMatrix(text: string): boolean[][] {
  // The library takes a string of byte values (one character per byte) in Byte mode.
  const bytes = String.fromCharCode(...new TextEncoder().encode(text));
  // Level M: still scans with about 15% of the code smudged or folded.
  const qr = qrcode(0, "M");
  qr.addData(bytes, "Byte");
  qr.make();
  const size = qr.getModuleCount();
  return Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => qr.isDark(r, c)));
}

/** An SVG path with a 1×1 square for each dark module, for a viewBox of the matrix's size. */
export function qrPath(matrix: boolean[][]): string {
  let d = "";
  matrix.forEach((row, r) => row.forEach((dark, c) => dark && (d += `M${c} ${r}h1v1h-1z`)));
  return d;
}
