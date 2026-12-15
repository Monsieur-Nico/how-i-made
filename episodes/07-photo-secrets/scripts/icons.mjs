// Writes the app icons: one mint location pin on the dark background, inside the middle 60%.
// Run with `npm run icons` (uses the Chrome already installed, through Playwright).
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#0a0e13"/>
  <path d="M50 79 C50 79 29 57 29 42 a21 21 0 0 1 42 0 C71 57 50 79 50 79Z" fill="none" stroke="#00fece" stroke-width="7" stroke-linejoin="round"/>
  <circle cx="50" cy="42" r="7.5" fill="#00fece"/>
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
