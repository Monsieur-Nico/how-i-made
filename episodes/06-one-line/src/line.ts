// Redraws a picture as one unbroken line, with no browser code, so it runs in a worker and in tests.
//
// 1. darkness: how dark each pixel is, with edges sharpened and the range stretched so a washed-out photo still works.
// 2. placeDots: more dots where it's darker, then spread out evenly (weighted Lloyd relaxation).
// 3. nearestTour: one path through every dot, always walking to the nearest one not yet visited.
// 4. improve: removes the places where that path crosses itself (2-opt).

/** Dots are stored flat: x0, y0, x1, y1, … */
export type Dots = Float32Array;

/** A small seeded random generator (mulberry32), so the same picture always gives the same drawing. */
const random = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** How bright each pixel is, 0 to 255, from RGBA bytes. */
export function luminance(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  const lum = new Float32Array(w * h);
  for (let i = 0; i < lum.length; i++) {
    lum[i] = 0.2126 * rgba[i * 4]! + 0.7152 * rgba[i * 4 + 1]! + 0.0722 * rgba[i * 4 + 2]!;
  }
  return lum;
}

/**
 * Brings out edges and features: each pixel moves away from the average of the square
 * around it (an unsharp mask). A flat area stays as it is.
 */
export function sharpen(lum: Float32Array, w: number, h: number, radius: number, amount: number): Float32Array {
  // Running sums over the picture, so every square's total takes four lookups.
  const sums = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += lum[y * w + x]!;
      sums[(y + 1) * (w + 1) + x + 1] = sums[y * (w + 1) + x + 1]! + row;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h, y + radius + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w, x + radius + 1);
      const total = sums[y1 * (w + 1) + x1]! - sums[y0 * (w + 1) + x1]! - sums[y1 * (w + 1) + x0]! + sums[y0 * (w + 1) + x0]!;
      const mean = total / ((x1 - x0) * (y1 - y0));
      const v = lum[y * w + x]!;
      out[y * w + x] = Math.min(255, Math.max(0, v + amount * (v - mean)));
    }
  }
  return out;
}

/** Turns brightness into darkness, 0 (white) to 1 (black), stretched so a washed-out photo still uses the full range. */
export function stretch(lum: Float32Array): Float32Array {
  const n = lum.length;
  // The 2nd and 98th percentiles become black and white.
  const sorted = Float32Array.from(lum).sort();
  const lo = sorted[Math.floor(0.02 * (n - 1))] ?? 0;
  const hi = sorted[Math.round(0.98 * (n - 1))] ?? 255;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = hi - lo < 1 ? 1 - lum[i]! / 255 : (hi - lum[i]!) / (hi - lo);
    out[i] = Math.min(1, Math.max(0, v));
  }
  return out;
}

/** How dark each pixel is, 0 (white) to 1 (black), from RGBA bytes. */
export const darkness = (rgba: Uint8ClampedArray, w: number, h: number) => stretch(luminance(rgba, w, h));

/** A grid of buckets over the dots, for finding the nearest one quickly. */
class Grid {
  readonly size: number;
  readonly cols: number;
  readonly rows: number;
  /** Dot indexes sorted by cell; cell c holds items[start[c] .. start[c] + count[c]). */
  readonly items: Int32Array;
  readonly start: Int32Array;
  readonly count: Int32Array;
  /** Where each dot sits in `items`, so it can be removed. */
  readonly slot: Int32Array;
  readonly dots: Dots;

  constructor(dots: Dots, w: number, h: number) {
    this.dots = dots;
    const n = dots.length / 2;
    this.size = Math.max(1, Math.sqrt((w * h) / Math.max(1, n)));
    this.cols = Math.max(1, Math.ceil(w / this.size));
    this.rows = Math.max(1, Math.ceil(h / this.size));
    const cells = this.cols * this.rows;
    this.start = new Int32Array(cells + 1);
    this.count = new Int32Array(cells);
    this.items = new Int32Array(n);
    this.slot = new Int32Array(n);
    const cellOf = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      cellOf[i] = this.cell(dots[i * 2]!, dots[i * 2 + 1]!);
      this.count[cellOf[i]!]!++;
    }
    for (let c = 0; c < cells; c++) this.start[c + 1] = this.start[c]! + this.count[c]!;
    const fill = this.start.slice(0, cells);
    for (let i = 0; i < n; i++) {
      const at = fill[cellOf[i]!]!++;
      this.items[at] = i;
      this.slot[i] = at;
    }
  }

  cell(x: number, y: number) {
    const cx = Math.min(this.cols - 1, Math.max(0, Math.floor(x / this.size)));
    const cy = Math.min(this.rows - 1, Math.max(0, Math.floor(y / this.size)));
    return cy * this.cols + cx;
  }

  /** Takes a dot out, so searches no longer find it. */
  remove(i: number) {
    const c = this.cell(this.dots[i * 2]!, this.dots[i * 2 + 1]!);
    const last = this.start[c]! + this.count[c]! - 1;
    const at = this.slot[i]!;
    const moved = this.items[last]!;
    this.items[at] = moved;
    this.slot[moved] = at;
    this.items[last] = i;
    this.slot[i] = last;
    this.count[c]!--;
  }

  /** Calls `visit` for every remaining dot in the ring of cells `r` steps around (x, y)'s cell. */
  ring(x: number, y: number, r: number, visit: (i: number) => void) {
    const c = this.cell(x, y);
    const cx = c % this.cols;
    const cy = (c - cx) / this.cols;
    for (let gy = cy - r; gy <= cy + r; gy++) {
      if (gy < 0 || gy >= this.rows) continue;
      const edge = gy === cy - r || gy === cy + r;
      for (let gx = cx - r; gx <= cx + r; gx += edge || r === 0 ? 1 : 2 * r) {
        if (gx < 0 || gx >= this.cols) continue;
        const cell = gy * this.cols + gx;
        const from = this.start[cell]!;
        for (let k = from, end = from + this.count[cell]!; k < end; k++) visit(this.items[k]!);
      }
    }
  }

  /** The nearest remaining dot to (x, y), or -1 when none is left. */
  nearest(x: number, y: number): number {
    let best = -1;
    let bestD = Infinity;
    const maxR = Math.max(this.cols, this.rows);
    for (let r = 0; r <= maxR; r++) {
      this.ring(x, y, r, (i) => {
        const dx = this.dots[i * 2]! - x;
        const dy = this.dots[i * 2 + 1]! - y;
        const d = dx * dx + dy * dy;
        if (d < bestD || (d === bestD && i < best)) {
          bestD = d;
          best = i;
        }
      });
      // Anything in a farther ring is at least r cells away.
      if (best >= 0 && Math.sqrt(bestD) <= r * this.size) break;
    }
    return best;
  }
}

/**
 * Places `n` dots, more of them where `dark` is higher, then spreads them out so they
 * sit evenly instead of in clumps. Returns no dots for a blank picture.
 */
export function placeDots(dark: Float32Array, w: number, h: number, n: number, seed: number, rounds = 10): Dots {
  const cumulative = new Float64Array(dark.length);
  let total = 0;
  for (let i = 0; i < dark.length; i++) cumulative[i] = total += dark[i]!;
  if (total <= 0 || n <= 0) return new Float32Array(0);

  // Start from a random draw weighted by darkness.
  const rand = random(seed);
  const dots = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) {
    const target = rand() * total;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid]! <= target) lo = mid + 1;
      else hi = mid;
    }
    dots[k * 2] = (lo % w) + rand();
    dots[k * 2 + 1] = Math.floor(lo / w) + rand();
  }

  // Each round moves every dot to the darkness-weighted centre of the pixels closest to it.
  const sx = new Float64Array(n);
  const sy = new Float64Array(n);
  const sw = new Float64Array(n);
  for (let round = 0; round < rounds; round++) {
    sx.fill(0);
    sy.fill(0);
    sw.fill(0);
    const grid = new Grid(dots, w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const weight = dark[y * w + x]!;
        if (weight <= 0) continue;
        const i = grid.nearest(x + 0.5, y + 0.5);
        sx[i]! += (x + 0.5) * weight;
        sy[i]! += (y + 0.5) * weight;
        sw[i]! += weight;
      }
    }
    for (let i = 0; i < n; i++) {
      if (sw[i]! > 0) {
        dots[i * 2] = sx[i]! / sw[i]!;
        dots[i * 2 + 1] = sy[i]! / sw[i]!;
      }
    }
  }
  return dots;
}

const bounds = (dots: Dots) => {
  let w = 1;
  let h = 1;
  for (let i = 0; i < dots.length; i += 2) {
    w = Math.max(w, dots[i]! + 1);
    h = Math.max(h, dots[i + 1]! + 1);
  }
  return { w, h };
};

/** One path through every dot: starts at the first dot and always walks to the nearest unvisited one. */
export function nearestTour(dots: Dots): Uint32Array {
  const n = dots.length / 2;
  const order = new Uint32Array(n);
  if (n === 0) return order;
  const { w, h } = bounds(dots);
  const grid = new Grid(dots, w, h);
  let at = 0;
  grid.remove(at);
  for (let k = 1; k < n; k++) {
    at = grid.nearest(dots[at * 2]!, dots[at * 2 + 1]!);
    grid.remove(at);
    order[k] = at;
  }
  return order;
}

const dist = (dots: Dots, a: number, b: number) =>
  Math.hypot(dots[a * 2]! - dots[b * 2]!, dots[a * 2 + 1]! - dots[b * 2 + 1]!);

/** How long the line is, in pixels of the picture. */
export function tourLength(dots: Dots, order: Uint32Array): number {
  let sum = 0;
  for (let k = 1; k < order.length; k++) sum += dist(dots, order[k - 1]!, order[k]!);
  return sum;
}

/** The `k` nearest dots of every dot. */
function neighbours(dots: Dots, k: number): Int32Array[] {
  const n = dots.length / 2;
  const { w, h } = bounds(dots);
  const grid = new Grid(dots, w, h);
  const want = Math.min(k, n - 1);
  const out: Int32Array[] = [];
  for (let i = 0; i < n; i++) {
    const x = dots[i * 2]!;
    const y = dots[i * 2 + 1]!;
    const found: { j: number; d: number }[] = [];
    for (let r = 0; r <= Math.max(grid.cols, grid.rows); r++) {
      grid.ring(x, y, r, (j) => {
        if (j !== i) found.push({ j, d: dist(dots, i, j) });
      });
      if (found.length >= want) {
        found.sort((a, b) => a.d - b.d || a.j - b.j);
        if (found[want - 1]!.d <= r * grid.size) break;
      }
    }
    found.sort((a, b) => a.d - b.d || a.j - b.j);
    out.push(Int32Array.from(found.slice(0, want), (f) => f.j));
  }
  return out;
}

/**
 * Shortens the line by undoing crossings: whenever swapping two of its segments for two
 * shorter ones helps, the stretch between them is reversed (2-opt on an open path).
 * Never makes the line longer.
 */
export function improve(dots: Dots, tour: Uint32Array, passes = 200): Uint32Array {
  const order = Uint32Array.from(tour);
  const n = order.length;
  if (n < 3) return order;
  const pos = new Int32Array(n);
  for (let k = 0; k < n; k++) pos[order[k]!] = k;
  const near = neighbours(dots, 8);
  const d = (k1: number, k2: number) => dist(dots, order[k1]!, order[k2]!);

  for (let pass = 0; pass < passes; pass++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      for (const c of near[order[i]!]!) {
        const j = pos[c]!;
        if (Math.abs(i - j) < 2) continue;
        const lo = Math.min(i, j);
        const hi = Math.max(i, j);
        // Replace (lo, lo+1) and (hi, hi+1) with (lo, hi) and (lo+1, hi+1); at the end of the line there is no hi+1.
        const gain =
          hi === n - 1 ? d(lo, lo + 1) - d(lo, hi) : d(lo, lo + 1) + d(hi, hi + 1) - d(lo, hi) - d(lo + 1, hi + 1);
        if (gain > 1e-9) {
          for (let a = lo + 1, b = hi; a < b; a++, b--) {
            const t = order[a]!;
            order[a] = order[b]!;
            order[b] = t;
            pos[order[a]!] = a;
            pos[order[b]!] = b;
          }
          changed = true;
          break;
        }
      }
    }
    if (!changed) break;
  }
  return order;
}

/** The SVG path for the line: one move, then a straight segment to every dot in turn. */
export function pathData(dots: Dots, order: Uint32Array): string {
  const fmt = (v: number) => String(Math.round(v * 10) / 10);
  let out = "";
  for (let k = 0; k < order.length; k++) {
    const i = order[k]!;
    out += (k === 0 ? "M" : "L") + fmt(dots[i * 2]!) + " " + fmt(dots[i * 2 + 1]!);
  }
  return out;
}

export interface Drawing {
  dots: Dots;
  order: Uint32Array;
  /** The line's length in pixels of the picture. */
  length: number;
}

/** The whole recipe: picture in, one line out. */
export function draw(rgba: Uint8ClampedArray, w: number, h: number, n: number, seed = 1): Drawing {
  const dark = stretch(sharpen(luminance(rgba, w, h), w, h, 8, 2.2));
  // Extra contrast, so mid-greys don't fill up with dots and the features stand out.
  for (let i = 0; i < dark.length; i++) dark[i] = dark[i]! ** 3;
  const dots = placeDots(dark, w, h, n, seed);
  const order = improve(dots, nearestTour(dots));
  return { dots, order, length: tourLength(dots, order) };
}
