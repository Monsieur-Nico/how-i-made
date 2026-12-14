import { describe, expect, it } from "vitest";
import { darkness, draw, improve, nearestTour, pathData, placeDots, sharpen, tourLength } from "../src/line";

/** A w×h RGBA image filled by a function of the pixel position. */
const image = (w: number, h: number, grey: (x: number, y: number) => number) => {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      rgba[i] = rgba[i + 1] = rgba[i + 2] = grey(x, y);
      rgba[i + 3] = 255;
    }
  return rgba;
};

const pts = (...xy: number[]) => Float32Array.from(xy);

describe("darkness", () => {
  it("is 1 on black and 0 on white", () => {
    const d = darkness(image(2, 1, (x) => (x === 0 ? 0 : 255)), 2, 1);
    expect(d[0]).toBeCloseTo(1);
    expect(d[1]).toBeCloseTo(0);
  });

  it("stretches a washed-out photo to the full range", () => {
    // Greys from 100 to 160 only: the darkest pixel still counts as fully dark.
    const d = darkness(image(61, 1, (x) => 100 + x), 61, 1);
    expect(Math.max(...d)).toBeCloseTo(1, 1);
    expect(Math.min(...d)).toBeCloseTo(0, 1);
  });
});

describe("sharpening", () => {
  it("leaves a flat picture as it is", () => {
    const flat = new Float32Array(25).fill(120);
    expect([...sharpen(flat, 5, 5, 2, 1.5)]).toEqual([...flat]);
  });

  it("makes an edge stand out: the dark side darker, the light side lighter", () => {
    // A 6×1 strip: three dark pixels, then three light ones.
    const strip = Float32Array.from([60, 60, 60, 180, 180, 180]);
    const out = sharpen(strip, 6, 1, 1, 1);
    expect(out[2]).toBeLessThan(60);
    expect(out[3]).toBeGreaterThan(180);
    expect(out[0]).toBe(60);
  });

  it("stays between black and white", () => {
    const out = sharpen(Float32Array.from([0, 255, 0, 255]), 4, 1, 1, 5);
    for (const v of out) expect(v >= 0 && v <= 255).toBe(true);
  });
});

describe("placing the dots", () => {
  it("puts them only where the picture is dark", () => {
    const w = 40;
    const h = 20;
    const dark = darkness(image(w, h, (x) => (x < 20 ? 0 : 255)), w, h);
    const dots = placeDots(dark, w, h, 300, 1);
    expect(dots.length).toBe(600);
    for (let i = 0; i < dots.length; i += 2) expect(dots[i]).toBeLessThan(20);
  });

  it("puts more dots in darker areas", () => {
    const w = 40;
    const h = 20;
    // Black on the left, mid grey in the middle and a white strip on the right.
    const dark = darkness(image(w, h, (x) => (x < 20 ? 0 : x < 36 ? 170 : 255)), w, h);
    const dots = placeDots(dark, w, h, 400, 2);
    let left = 0;
    for (let i = 0; i < dots.length; i += 2) if (dots[i]! < 20) left++;
    expect(left).toBeGreaterThan(400 * 0.6);
  });

  it("gives no dots for a blank white picture", () => {
    const dark = darkness(image(10, 10, () => 255), 10, 10);
    expect(placeDots(dark, 10, 10, 100, 1).length).toBe(0);
  });

  it("spreads the dots out instead of letting them clump", () => {
    const w = 60;
    const h = 60;
    const dark = darkness(image(w, h, () => 0), w, h);
    const dots = placeDots(dark, w, h, 100, 3);
    // 100 dots on an even 60×60 field sit about 6 px apart; none should be on top of another.
    let closest = Infinity;
    for (let i = 0; i < dots.length; i += 2)
      for (let j = i + 2; j < dots.length; j += 2)
        closest = Math.min(closest, Math.hypot(dots[i]! - dots[j]!, dots[i + 1]! - dots[j + 1]!));
    expect(closest).toBeGreaterThan(2);
  });
});

describe("the one line", () => {
  it("visits every dot exactly once", () => {
    const dark = darkness(image(50, 50, (x, y) => (x * y) % 255), 50, 50);
    const dots = placeDots(dark, 50, 50, 500, 4);
    const order = nearestTour(dots);
    expect(order.length).toBe(500);
    expect(new Set(order).size).toBe(500);
  });

  it("always walks to the nearest dot it hasn't visited", () => {
    // Dots at x = 0, 10, 1 and 3: from 0 the nearest is x=1, then x=3, then x=10.
    expect([...nearestTour(pts(0, 0, 10, 0, 1, 0, 3, 0))]).toEqual([0, 2, 3, 1]);
  });

  it("untangles a crossing", () => {
    // The corners of a square, visited so the line crosses itself in the middle.
    const square = pts(0, 0, 10, 10, 10, 0, 0, 10);
    const crossed = Uint32Array.from([0, 1, 2, 3]);
    const before = tourLength(square, crossed);
    const fixed = improve(square, crossed);
    expect(tourLength(square, fixed)).toBeCloseTo(30);
    expect(tourLength(square, fixed)).toBeLessThan(before);
    expect(new Set(fixed).size).toBe(4);
  });

  it("never makes the line longer", () => {
    const dark = darkness(image(80, 80, (x, y) => (Math.sin(x / 7) * Math.cos(y / 5) + 1) * 127), 80, 80);
    const dots = placeDots(dark, 80, 80, 800, 5);
    const order = nearestTour(dots);
    const better = improve(dots, order);
    expect(tourLength(dots, better)).toBeLessThanOrEqual(tourLength(dots, order) + 1e-6);
    expect(new Set(better).size).toBe(800);
  });
});

describe("the drawing", () => {
  it("is one path that starts with a single move", () => {
    const d = pathData(pts(0, 0, 10, 0, 10, 5), Uint32Array.from([0, 1, 2]));
    expect(d).toBe("M0 0L10 0L10 5");
    expect(d.match(/M/g)).toHaveLength(1);
  });

  it("comes out the same every time for the same picture", () => {
    const rgba = image(40, 40, (x, y) => (x + y) * 3);
    const a = draw(rgba, 40, 40, 300, 7);
    const b = draw(rgba, 40, 40, 300, 7);
    expect([...a.order]).toEqual([...b.order]);
    expect([...a.dots]).toEqual([...b.dots]);
    expect(a.length).toBeCloseTo(tourLength(a.dots, a.order));
  });
});
