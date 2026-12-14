import { pathData } from "./line";
import { metres, printedLength, workingSize } from "./size";
import { setupInstall } from "./install";
import type { DrawRequest } from "./worker";

/** The long side of the picture the line is drawn from, in pixels. */
const WORKING = 420;
/** How long the line takes to draw itself. */
const DRAW_MS = 8000;

const app = document.querySelector<HTMLElement>("#app")!;

// The photo is read and drawn in this page only; nothing is uploaded.
app.innerHTML = `
  <header>
    <div class="brand-row">
      <p class="kicker">One line</p>
      <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
        <picture>
          <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
          <img src="./logo-on-dark.png" alt="" width="22" height="22" />
        </picture>
        @nicoscript
      </a>
    </div>
    <h1>Any picture, drawn in one single line.</h1>
    <p class="lede">The pen never lifts. Pick a photo and it's redrawn right here, on your device.</p>
  </header>
  <section class="card" aria-labelledby="drawing-title">
    <h2 id="drawing-title" class="sr-only">Your drawing</h2>
    <figure class="paper" id="paper" aria-busy="false">
      <svg id="drawing" role="img" aria-label="" hidden>
        <path id="line" />
      </svg>
      <p class="paper-empty" id="empty">Pick a photo, or try the Mona Lisa.</p>
    </figure>
    <div class="pick">
      <label class="button primary" for="photo">Pick a photo</label>
      <input type="file" id="photo" accept="image/*" class="sr-only" />
      <button type="button" id="sample">Try the Mona Lisa</button>
    </div>
    <div class="field">
      <label for="detail">Detail: <output id="detail-out" for="detail">30,000 dots</output></label>
      <input type="range" id="detail" min="5000" max="50000" step="1000" value="30000" />
    </div>
    <p class="stat" id="stat" aria-live="polite"></p>
    <div class="actions">
      <button type="button" id="replay" disabled>Replay</button>
      <button type="button" id="download" disabled>Download PNG</button>
    </div>
  </section>
  <footer>
    <p>Your photo stays on this device. Nothing is uploaded.</p>
    <p class="credit">Mona Lisa by Leonardo da Vinci, public domain, from <a href="https://commons.wikimedia.org/wiki/File:Mona_Lisa,_by_Leonardo_da_Vinci,_from_C2RMF_retouched.jpg" rel="noopener">Wikimedia Commons</a>.</p>
  </footer>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const paper = $("paper");
const svg = document.getElementById("drawing") as unknown as SVGSVGElement;
const line = document.getElementById("line") as unknown as SVGPathElement;
const empty = $("empty");
const photo = $<HTMLInputElement>("photo");
const detail = $<HTMLInputElement>("detail");
const detailOut = $<HTMLOutputElement>("detail-out");
const stat = $("stat");
const replay = $<HTMLButtonElement>("replay");
const download = $<HTMLButtonElement>("download");

// Started up front, so drawing a photo needs nothing more from the network.
const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });

let picture: { rgba: Uint8ClampedArray; w: number; h: number; name: string } | null = null;
let latest = 0;
let animation: Animation | null = null;

const count = () => Number(detail.value);
const showCount = () => (detailOut.value = `${count().toLocaleString("en-US")} dots`);

const setEmpty = (text: string) => {
  empty.textContent = text;
  empty.hidden = false;
};

/** Reads a photo into pixels at the working size, on white so transparent parts count as paper. */
async function load(source: Blob, name: string) {
  const bitmap = await createImageBitmap(source);
  const { w, h } = workingSize(bitmap.width, bitmap.height, WORKING);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  picture = { rgba: ctx.getImageData(0, 0, w, h).data, w, h, name };
  redraw();
}

function redraw() {
  if (!picture) return;
  const id = ++latest;
  paper.setAttribute("aria-busy", "true");
  svg.toggleAttribute("hidden", true);
  setEmpty("Drawing…");
  stat.textContent = "";
  replay.disabled = download.disabled = true;
  const request: DrawRequest = { id, rgba: picture.rgba.slice(), w: picture.w, h: picture.h, dots: count() };
  worker.postMessage(request, [request.rgba.buffer]);
}

worker.onmessage = (event: MessageEvent<{ id: number; w: number; h: number; dots: Float32Array; order: Uint32Array; length: number }>) => {
  const { id, w, h, dots, order, length } = event.data;
  if (id !== latest || !picture) return;
  paper.setAttribute("aria-busy", "false");
  if (order.length === 0) {
    setEmpty("This picture is blank: there's nothing to draw.");
    return;
  }
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("aria-label", `${picture.name}, drawn in one single line through ${order.length.toLocaleString("en-US")} dots`);
  line.setAttribute("d", pathData(dots, order));
  line.setAttribute("stroke-width", String(Math.max(w, h) / 1000));
  empty.hidden = true;
  svg.toggleAttribute("hidden", false);
  const printed = metres(printedLength(length, w, h));
  stat.innerHTML = `One line through ${order.length.toLocaleString("en-US")} dots. Printed on A4, it would be <b>${printed}</b> long.`;
  replay.disabled = download.disabled = false;
  play();
};

/** Draws the line from start to end, unless the visitor prefers less motion. */
function play() {
  animation?.cancel();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const total = line.getTotalLength();
  line.style.strokeDasharray = String(total);
  animation = line.animate([{ strokeDashoffset: total }, { strokeDashoffset: 0 }], { duration: DRAW_MS, easing: "linear" });
  animation.onfinish = () => (line.style.strokeDasharray = "");
}

photo.addEventListener("change", () => {
  const file = photo.files?.[0];
  if (file) void load(file, "Your photo").catch(() => setEmpty("That file isn't a photo this browser can open."));
  photo.value = "";
});

$("sample").addEventListener("click", async () => {
  setEmpty("Drawing…");
  const response = await fetch("./mona-lisa.jpg");
  await load(await response.blob(), "The Mona Lisa");
});

// Dropping a photo on the paper works too.
paper.addEventListener("dragover", (event) => {
  event.preventDefault();
  paper.classList.add("dropping");
});
paper.addEventListener("dragleave", () => paper.classList.remove("dropping"));
paper.addEventListener("drop", (event) => {
  event.preventDefault();
  paper.classList.remove("dropping");
  const file = event.dataTransfer?.files[0];
  if (file) void load(file, "Your photo").catch(() => setEmpty("That file isn't a photo this browser can open."));
});

detail.addEventListener("input", showCount);
detail.addEventListener("change", redraw);
replay.addEventListener("click", play);

download.addEventListener("click", async () => {
  const [, , w, h] = (svg.getAttribute("viewBox") ?? "0 0 1 1").split(" ").map(Number) as [number, number, number, number];
  const width = 2000;
  const height = Math.round((width * h) / w);
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String(height));
  copy.removeAttribute("hidden");
  const copyLine = copy.querySelector("path")!;
  copyLine.removeAttribute("style");
  copyLine.setAttribute("fill", "none");
  copyLine.setAttribute("stroke", "#14161a");
  copyLine.setAttribute("stroke-linejoin", "round");
  copyLine.setAttribute("stroke-linecap", "round");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f7f5ef";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  URL.revokeObjectURL(url);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) return;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(png);
  link.download = "one-line.png";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

showCount();
setupInstall($("install"), "One line");
