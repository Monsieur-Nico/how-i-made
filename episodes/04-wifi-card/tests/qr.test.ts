import { describe, expect, it } from "vitest";
import jsQR from "jsqr";
import { qrMatrix, qrPath } from "../src/qr";

/** Draws the matrix as black and white pixels with a quiet zone, the way a camera would see it, and reads it back. */
function decode(matrix: boolean[][]): string | null {
  const scale = 4;
  const quiet = 4;
  const size = (matrix.length + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  matrix.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (!dark) return;
      for (let y = 0; y < scale; y++)
        for (let x = 0; x < scale; x++) {
          const i = (((r + quiet) * scale + y) * size + (c + quiet) * scale + x) * 4;
          pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
        }
    }),
  );
  const found = jsQR(pixels, size, size);
  return found ? new TextDecoder().decode(new Uint8Array(found.binaryData)) : null;
}

describe("the QR code", () => {
  it("reads back exactly what was put in", () => {
    const text = "WIFI:T:WPA;S:Guest Wi-Fi;P:sunny-otter-42;;";
    expect(decode(qrMatrix(text))).toBe(text);
  });

  it("keeps escaped characters", () => {
    const text = `WIFI:T:WPA;S:Guest Wi-Fi;P:sun\\;ny\\"otter;;`;
    expect(decode(qrMatrix(text))).toBe(text);
  });

  it("keeps accents and emoji, as UTF-8", () => {
    const text = "WIFI:T:WPA;S:Café 🏠;P:crème-brûlée;;";
    expect(decode(qrMatrix(text))).toBe(text);
  });

  it("is square, and grows with the text", () => {
    const small = qrMatrix("WIFI:T:nopass;S:A;;");
    const big = qrMatrix(`WIFI:T:WPA;S:${"n".repeat(32)};P:${"p".repeat(63)};;`);
    expect(small.every((row) => row.length === small.length)).toBe(true);
    expect(big.length).toBeGreaterThan(small.length);
  });

  it("draws one square per dark module as an SVG path", () => {
    const matrix = [
      [true, false],
      [false, true],
    ];
    expect(qrPath(matrix)).toBe("M0 0h1v1h-1zM1 1h1v1h-1z");
  });
});
