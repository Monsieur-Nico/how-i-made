// Builds public/sample.jpg, the page's sample photo: a drawing of a big public lawn at dusk, with
// the details a phone would write into a real photo. The spot is the middle of Central Park's
// Great Lawn in New York, a public park, so the sample points at nobody's home.
// Run with `npm run sample` (uses the Chrome already installed, through Playwright).
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import jpeg from "jpeg-js";
import piexif from "piexifjs";

const W = 1200;
const H = 900;

// A small seeded random, so the drawing comes out the same every run.
let seed = 8;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function skyline() {
  let x = -10;
  let towers = "";
  let windows = "";
  while (x < W + 10) {
    const w = 26 + rand() * 54;
    const h = 60 + rand() ** 2 * 230;
    const top = 520 - h;
    towers += `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${h + 10}" />`;
    if (rand() > 0.82) towers += `<rect x="${(x + w / 2 - 1.5).toFixed(1)}" y="${(top - 26).toFixed(1)}" width="3" height="28" />`;
    for (let wy = top + 10; wy < 505; wy += 11) {
      for (let wx = x + 5; wx < x + w - 6; wx += 9) {
        if (rand() > 0.72) windows += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="4" height="5" />`;
      }
    }
    x += w + rand() * 6;
  }
  return { towers, windows };
}

function treeLine() {
  let blobs = "";
  for (let x = -40; x < W + 40; x += 14 + rand() * 18) {
    const r = 22 + rand() * 30;
    blobs += `<circle cx="${x.toFixed(1)}" cy="${(548 - rand() * 26).toFixed(1)}" r="${r.toFixed(1)}" />`;
  }
  return blobs;
}

function people() {
  let out = "";
  for (let i = 0; i < 14; i++) {
    const x = 60 + rand() * (W - 120);
    const y = 640 + rand() * 200;
    const s = 0.45 + ((y - 640) / 200) * 0.9;
    out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})"><circle cx="0" cy="-34" r="6"/><rect x="-6" y="-27" width="12" height="27" rx="5"/></g>`;
    if (rand() > 0.6) out += `<ellipse cx="${(x + 18 * s).toFixed(1)}" cy="${(y + 2).toFixed(1)}" rx="${(22 * s).toFixed(1)}" ry="${(5 * s).toFixed(1)}" fill="#c9533d" opacity="0.9"/>`;
  }
  return out;
}

const { towers, windows } = skyline();
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b3a67"/><stop offset="0.45" stop-color="#b86b77"/><stop offset="0.8" stop-color="#f2a65a"/><stop offset="1" stop-color="#ffd59a"/>
    </linearGradient>
    <linearGradient id="lawn" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4f6b3a"/><stop offset="1" stop-color="#26381f"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.72" cy="0.55" r="0.35">
      <stop offset="0" stop-color="#fff3c4" stop-opacity="0.9"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/>
    </radialGradient>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.09 0"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <rect width="${W}" height="${H}" fill="url(#sun)"/>
  <g fill="#4a3f5c" opacity="0.55">${towers}</g>
  <g fill="#3a3150">${towers}</g>
  <g fill="#ffd98a" opacity="0.85">${windows}</g>
  <g fill="#2f4226">${treeLine()}</g>
  <rect y="560" width="${W}" height="${H - 560}" fill="url(#lawn)"/>
  <path d="M0 560 Q600 600 1200 560 L1200 590 Q600 630 0 590Z" fill="#6f8a45" opacity="0.5"/>
  <g fill="#1a2417">${people()}</g>
  <rect width="${W}" height="${H}" filter="url(#grain)"/>
</svg>`;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(`<body style="margin:0">${svg}</body>`);
const png = await page.screenshot({ type: "png" });
// Raw pixels from the screenshot, then a plain JPEG from jpeg-js, so the file starts with no metadata of its own.
const pixels = await page.evaluate(async (b64) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  return Array.from(ctx.getImageData(0, 0, c.width, c.height).data);
}, png.toString("base64"));
await browser.close();

const plain = jpeg.encode({ data: Buffer.from(pixels), width: W, height: H }, 86).data;

const I = piexif.ImageIFD;
const E = piexif.ExifIFD;
const G = piexif.GPSIFD;
const dms = (v) => {
  const a = Math.abs(v);
  const d = Math.floor(a);
  const m = Math.floor((a - d) * 60);
  return [[d, 1], [m, 1], [Math.round(((a - d) * 60 - m) * 60 * 10000), 10000]];
};
const exif = piexif.dump({
  "0th": { [I.Make]: "Apple", [I.Model]: "iPhone 15", [I.Software]: "18.1", [I.Orientation]: 1 },
  Exif: {
    [E.DateTimeOriginal]: "2026:11:28 16:42:07",
    [E.ExposureTime]: [1, 120],
    [E.FNumber]: [16, 10],
    [E.ISOSpeedRatings]: 50,
    [E.FocalLength]: [61, 10],
    [E.LensModel]: "iPhone 15 back camera 6.1mm f/1.6",
  },
  GPS: {
    [G.GPSVersionID]: [2, 3, 0, 0],
    [G.GPSLatitudeRef]: "N",
    [G.GPSLatitude]: dms(40.7813),
    [G.GPSLongitudeRef]: "W",
    [G.GPSLongitude]: dms(-73.9665),
    [G.GPSAltitudeRef]: 0,
    [G.GPSAltitude]: [3410, 100],
    [G.GPSHPositioningError]: [470, 100],
  },
});
const out = Buffer.from(piexif.insert(exif, Buffer.from(plain).toString("binary")), "binary");
writeFileSync(new URL("../public/sample.jpg", import.meta.url), out);
console.log(`public/sample.jpg: ${W}×${H}, ${(out.length / 1024).toFixed(0)} KB`);
