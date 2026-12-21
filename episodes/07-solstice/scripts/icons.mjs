// Writes the app icons: one mint sun on the horizon on the dark background, inside the middle 60%.
// Run with `npm run icons` (uses the Chrome already installed, through Playwright).
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const rays = [-60, -30, 0, 30, 60]
  .map((a) => {
    const r = (a * Math.PI) / 180;
    const p = (d) => [50 + d * Math.sin(r), 60 - d * Math.cos(r)].map((v) => v.toFixed(1));
    const [x1, y1] = p(20);
    const [x2, y2] = p(28);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  })
  .join("");

const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#0a0e13"/>
  <g stroke="#00fece" stroke-width="6" stroke-linecap="round" fill="none">
    <path d="M36 60 a14 14 0 0 1 28 0"/>
    ${rays}
    <line x1="22" y1="68" x2="78" y2="68"/>
  </g>
</svg>`;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
for (const [file, size] of [["icon-512.png", 512], ["icon-192.png", 192], ["apple-touch-icon.png", 180]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0">${svg(size)}</body>`);
  writeFileSync(new URL(`../public/${file}`, import.meta.url), await page.screenshot({ type: "png" }));
}
await browser.close();
console.log("public/icon-512.png, icon-192.png, apple-touch-icon.png");
