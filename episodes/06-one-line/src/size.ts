/** The size the picture is drawn from: the long side at most `longSide` pixels, never enlarged. */
export function workingSize(w: number, h: number, longSide: number) {
  const scale = Math.min(1, longSide / Math.max(w, h));
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}

/** An A4 page (210 × 297 mm) less a 10 mm margin all round. */
const PAGE = { w: 190, h: 277 };

/** How long the line would be, in metres, with the picture printed as large as fits on A4. */
export function printedLength(lengthPx: number, w: number, h: number): number {
  const mmPerPx = Math.min(PAGE.w / w, PAGE.h / h);
  return (lengthPx * mmPerPx) / 1000;
}

export const metres = (m: number) =>
  m.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " m";
