import { blobReader, readSecrets, type Secrets } from "./secrets";
import { formatCamera, formatCoordinates, formatDevice, formatTaken, mapsLink } from "./format";
import { MAP_H, MAP_W, project, worldDots } from "./map";

// The map leaves out the empty Arctic Ocean and Antarctica: from 84° N down to 60° S.
const MAP_TOP = 6;
const MAP_BOTTOM = 30;
import { setupInstall } from "./install";

const app = document.querySelector<HTMLElement>("#app")!;

// The photo is read in this page only; nothing is uploaded, and the map is drawn from data inside the page.
app.innerHTML = `
  <header>
    <div class="brand-row">
      <p class="kicker">Photo secrets</p>
      <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
        <picture>
          <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
          <img src="./logo-on-dark.png" alt="" width="22" height="22" />
        </picture>
        @nicoscript
      </a>
    </div>
    <h1>This photo knows where you live.</h1>
    <p class="lede">Phones write where, when and on what a photo was taken into the file itself. See what yours gives away, then save a clean copy.</p>
  </header>
  <section class="card" aria-labelledby="photo-title">
    <h2 id="photo-title" class="sr-only">Your photo</h2>
    <figure class="drop" id="drop">
      <img id="preview" alt="" hidden />
      <p class="drop-empty" id="empty">Drop a photo here, or pick one.</p>
    </figure>
    <div class="pick">
      <label class="button primary" for="photo">Pick a photo</label>
      <input type="file" id="photo" accept="image/*,.heic,.heif" class="sr-only" />
      <button type="button" id="sample">Try the sample photo</button>
    </div>
    <p class="status" id="status" aria-live="polite"></p>
  </section>
  <section class="card found" id="found" aria-labelledby="found-title" hidden>
    <h2 id="found-title">What this photo gives away</h2>
    <div class="where" id="where">
      <svg class="map" id="map" viewBox="0 ${MAP_TOP} ${MAP_W} ${MAP_H - MAP_TOP - MAP_BOTTOM}" role="img" aria-label="">
        <path class="land" d="${worldDots()}" />
        <circle class="pin-ring" id="pin-ring" r="5" />
        <circle class="pin" id="pin" r="5" />
      </svg>
      <p class="coords" id="coords"></p>
      <p class="where-meta">
        <span id="accuracy"></span>
        <a id="maps" target="_blank" rel="noopener noreferrer">Open in maps</a>
      </p>
    </div>
    <dl class="facts" id="facts"></dl>
    <p class="none-found" id="none" hidden>Nothing hidden in this photo: no location, no time, no phone.</p>
    <button type="button" class="primary" id="clean-button">Save a clean copy</button>
    <p class="status" id="cant-clean"></p>
  </section>
  <section class="card clean" id="clean" aria-labelledby="clean-title" aria-live="polite" hidden>
    <h2 id="clean-title"></h2>
    <p class="clean-lede" id="clean-lede"></p>
    <dl class="facts" id="clean-facts"></dl>
  </section>
  <footer>
    <p>Your photo stays on this device. Nothing is uploaded.</p>
    <p class="credit">The sample photo is a drawing with made-up details, set on a public lawn in New York.</p>
  </footer>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const drop = $("drop");
const preview = $<HTMLImageElement>("preview");
const empty = $("empty");
const photo = $<HTMLInputElement>("photo");
const status = $("status");
const found = $("found");
const where = $("where");
const map = document.getElementById("map") as unknown as SVGSVGElement;
const pin = document.getElementById("pin") as unknown as SVGCircleElement;
const ring = document.getElementById("pin-ring") as unknown as SVGCircleElement;
const coords = $("coords");
const accuracy = $("accuracy");
const maps = $<HTMLAnchorElement>("maps");
const facts = $("facts");
const none = $("none");
const cleanButton = $<HTMLButtonElement>("clean-button");
const cantClean = $("cant-clean");
const clean = $("clean");

let current: { file: Blob; name: string; secrets: Secrets } | null = null;
let latest = 0;

const setStatus = (text: string, error = false) => {
  status.textContent = text;
  status.classList.toggle("error", error);
};

/** Fills a list of label and value rows; an empty value reads "None". */
function fill(list: HTMLElement, rows: [string, string | undefined][]) {
  list.replaceChildren(
    ...rows.map(([label, value]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value ?? "None";
      dd.classList.toggle("gone", value === undefined);
      row.append(dt, dd);
      return row;
    }),
  );
}

/** Whether this browser can open the picture itself, which a clean copy needs. */
async function canDecode(file: Blob): Promise<boolean> {
  try {
    const bitmap = await createImageBitmap(file);
    bitmap.close();
    return true;
  } catch {
    return false;
  }
}

async function show(file: Blob, name: string) {
  const id = ++latest;
  clean.hidden = true;
  setStatus("Reading…");
  const secrets = await readSecrets(blobReader(file), file.size);
  // HEIC and unknown files: check the browser can open them before offering anything that needs the pixels.
  const decodable = secrets.format === "jpeg" || secrets.format === "png" || (await canDecode(file));
  if (id !== latest) return;

  if (secrets.format === "unknown" && !decodable) {
    current = null;
    found.hidden = true;
    preview.hidden = true;
    empty.hidden = false;
    empty.textContent = "Drop a photo here, or pick one.";
    setStatus("That file isn't a photo. Try a JPEG, PNG or HEIC.", true);
    return;
  }
  current = { file, name, secrets };
  setStatus("");
  if (preview.src) URL.revokeObjectURL(preview.src);
  preview.src = URL.createObjectURL(file);
  preview.alt = `${name}, the photo being read`;
  preview.hidden = false;
  empty.hidden = true;
  empty.textContent = "Drop a photo here, or pick one.";
  preview.onerror = () => {
    preview.hidden = true;
    empty.hidden = false;
    empty.textContent = "This browser can't show this picture, but its details are below.";
  };

  const { location, taken, device, camera } = secrets;
  if (location) {
    const { x, y } = project(location.lat, location.lon);
    for (const c of [pin, ring]) {
      c.setAttribute("cx", String(x));
      c.setAttribute("cy", String(y));
    }
    const text = formatCoordinates(location.lat, location.lon);
    coords.textContent = text;
    map.setAttribute("aria-label", `World map with a dot at ${text}`);
    accuracy.textContent = location.accuracy ? `within ${Math.max(1, Math.round(location.accuracy))} m` : "";
    accuracy.hidden = !location.accuracy;
    maps.href = mapsLink(location.lat, location.lon);
    // Replays the one landing ring for each new photo.
    map.classList.remove("landed");
    void map.getBoundingClientRect();
    map.classList.add("landed");
  }
  where.hidden = !location;

  const rows: [string, string | undefined][] = [];
  if (!location) rows.push(["Location", undefined]);
  rows.push(["Taken", taken ? (formatTaken(taken) ?? taken) : undefined], ["Phone", device ? formatDevice(device) : undefined]);
  rows.push(["Camera", camera ? formatCamera(camera) : undefined]);
  const nothing = !location && !taken && !device && !camera;
  fill(facts, nothing ? [] : rows);
  facts.hidden = nothing;
  none.hidden = !nothing;
  found.hidden = false;

  const hasBlocks = secrets.blocks.length > 0;
  cleanButton.hidden = !hasBlocks || !decodable;
  cantClean.textContent =
    hasBlocks && !decodable
      ? secrets.format === "heic"
        ? "This browser can't open HEIC pictures, so it can't make a clean copy here. Safari can."
        : "This browser can't open this picture, so it can't make a clean copy here."
      : "";
}

/** Draws the picture again on a canvas: the copy holds pixels only, with no metadata. */
async function saveClean() {
  if (!current) return;
  const { file, name, secrets } = current;
  cleanButton.disabled = true;
  try {
    // The default imageOrientation, "from-image", turns a sideways photo upright before it's drawn,
    // so the copy doesn't need the Orientation tag it loses.
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d")!;
    const png = secrets.format === "png";
    if (!png) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const copy = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, png ? "image/png" : "image/jpeg", 0.92));
    if (!copy || current?.file !== file) return;

    const link = document.createElement("a");
    link.href = URL.createObjectURL(copy);
    link.download = `${name.replace(/\.[^.]+$/, "") || "photo"}-clean.${png ? "png" : "jpg"}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);

    // Read the copy back with the same reader, to show it's clean rather than say so.
    const left = await readSecrets(blobReader(copy), copy.size);
    const { location, taken, device, camera } = left;
    const empty = left.blocks.length === 0 && !location && !taken && !device && !camera;
    $("clean-title").textContent = empty ? "Nothing left" : "Some details are still there";
    $("clean-lede").textContent = empty
      ? `${link.download} is saved. Read back by this page, it gives away nothing:`
      : `${link.download} is saved, but this page still finds:`;
    fill($("clean-facts"), [
      ["Location", location ? formatCoordinates(location.lat, location.lon) : undefined],
      ["Taken", taken ? (formatTaken(taken) ?? taken) : undefined],
      ["Phone", device ? formatDevice(device) : undefined],
      ["Camera", camera ? formatCamera(camera) : undefined],
    ]);
    clean.hidden = false;
  } catch {
    cantClean.textContent = "This browser couldn't open the picture, so it can't make a clean copy here.";
  } finally {
    cleanButton.disabled = false;
  }
}

const open = (file: File | Blob, name: string) => void show(file, name).catch(() => setStatus("That file couldn't be read. Try another photo.", true));

photo.addEventListener("change", () => {
  const file = photo.files?.[0];
  if (file) open(file, file.name);
  photo.value = "";
});

$("sample").addEventListener("click", async () => {
  setStatus("Reading…");
  const response = await fetch("./sample.jpg");
  open(await response.blob(), "sample.jpg");
});

// Dropping a photo anywhere on the drop area works too.
drop.addEventListener("dragover", (event) => {
  event.preventDefault();
  drop.classList.add("dropping");
});
drop.addEventListener("dragleave", () => drop.classList.remove("dropping"));
drop.addEventListener("drop", (event) => {
  event.preventDefault();
  drop.classList.remove("dropping");
  const file = event.dataTransfer?.files[0];
  if (file) open(file, file.name);
});

cleanButton.addEventListener("click", () => void saveClean());

setupInstall($("install"), "Photo check");
