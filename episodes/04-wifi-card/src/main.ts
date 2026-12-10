import { wifiPayload, type Security } from "./wifi";
import { qrMatrix, qrPath } from "./qr";
import { cardImage } from "./card-image";
import { setupInstall } from "./install";
import { printMethod } from "./print";

const app = document.querySelector<HTMLElement>("#app")!;

// Nothing typed here is saved, put in the address or sent anywhere: the page has no state but the form.
app.innerHTML = `
  <header>
    <div class="brand-row">
      <p class="kicker">Wi-Fi card</p>
      <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
        <picture>
          <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
          <img src="./logo-on-dark.png" alt="" width="22" height="22" />
        </picture>
        @nicoscript
      </a>
    </div>
    <h1>Never spell your Wi-Fi password again.</h1>
    <p class="lede">Make a card your guests scan to join. The password never leaves this page.</p>
  </header>
  <form class="card" id="form" novalidate autocomplete="off">
    <div class="field">
      <label for="ssid">Network name</label>
      <input id="ssid" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="e.g. Guest Wi-Fi" />
    </div>
    <div class="field">
      <label for="pass">Password</label>
      <input id="pass" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="e.g. sunny-otter-42" />
    </div>
    <div class="field">
      <label for="sec">Security</label>
      <select id="sec">
        <option value="WPA">WPA / WPA2 / WPA3</option>
        <option value="WEP">WEP (old routers)</option>
        <option value="nopass">None (open network)</option>
      </select>
    </div>
    <label class="check"><input type="checkbox" id="hidden" /> Hidden network</label>
    <label class="check"><input type="checkbox" id="show" checked /> Print the password on the card</label>
  </form>
  <div id="results" aria-live="polite"></div>
  <footer>Everything is made on this page. Your password is never sent anywhere or put in the address.</footer>`;

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const results = $<HTMLDivElement>("results");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

let current: { matrix: boolean[][]; ssid: string; password: string | null } | null = null;
/** The card as a PNG file, drawn as soon as the card changes so the share sheet can open straight from the tap. */
let cardFile: Promise<File> | null = null;

const canShareFiles = (() => {
  try {
    return navigator.canShare?.({ files: [new File([""], "card.png", { type: "image/png" })] }) ?? false;
  } catch {
    return false;
  }
})();
const method = printMethod({ ua: navigator.userAgent, touchPoints: navigator.maxTouchPoints, canShareFiles });

const fileName = (ssid: string) =>
  `wifi-${ssid.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "network"}.png`;

function update() {
  const security = $<HTMLSelectElement>("sec").value as Security;
  const pass = $("pass");
  pass.disabled = security === "nopass";
  const network = { ssid: $("ssid").value, password: pass.value, security, hidden: $("hidden").checked };
  const payload = wifiPayload(network);

  if (!payload) {
    current = null;
    cardFile = null;
    results.innerHTML = `<section class="card result muted" data-testid="empty"><h2>Type your network name to make the card.</h2></section>`;
    return;
  }

  const matrix = qrMatrix(payload);
  const password = security === "nopass" ? null : $("show").checked ? network.password : undefined;
  current = { matrix, ssid: network.ssid, password: password ?? null };
  const card = current;
  cardFile = cardImage(card.matrix, card.ssid, card.password).then((blob) => new File([blob], fileName(card.ssid), { type: "image/png" }));
  const size = matrix.length;
  const passwordLine =
    password === null
      ? `<p class="wifi-label">No password needed</p>`
      : password === undefined
        ? ""
        : `<p class="wifi-label">Password</p><p class="wifi-value" data-testid="password">${esc(password) || "—"}</p>`;

  results.innerHTML = `
    <section class="wifi-card" data-testid="card">
      <p class="wifi-kicker">Scan to join the Wi-Fi</p>
      <svg class="qr" viewBox="-2 -2 ${size + 4} ${size + 4}" role="img" aria-label="QR code that joins ${esc(network.ssid)}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
        <rect x="-2" y="-2" width="${size + 4}" height="${size + 4}" fill="#fff" />
        <path d="${qrPath(matrix)}" fill="#0a0e13" />
      </svg>
      <p class="wifi-label">Network</p>
      <p class="wifi-value" data-testid="ssid">${esc(network.ssid)}</p>
      ${passwordLine}
    </section>
    <div class="actions">
      <button type="button" class="primary" id="print">${method === "share" ? "Print or share" : "Print"}</button>
      <button type="button" id="png">Download PNG</button>
    </div>
    <p class="payload">Inside the code: <code data-testid="payload">${esc(payload)}</code></p>`;
}

const form = $<HTMLFormElement>("form");
form.addEventListener("input", update);
form.addEventListener("submit", (e) => e.preventDefault());

results.addEventListener("click", async (e) => {
  const button = (e.target as HTMLElement).closest("button");
  if (!button || !cardFile) return;
  if (button.id === "print") {
    if (method === "print") return window.print();
    try {
      await navigator.share({ files: [await cardFile] });
    } catch {
      // Closing the share sheet without picking anything lands here; there is nothing to undo.
    }
  }
  if (button.id === "png") {
    const file = await cardFile;
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement("a"), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});

update();

setupInstall($("install"), "Wi-Fi card");
