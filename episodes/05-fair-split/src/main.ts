import { money, parseMoney, parsePercent, split, type Bill, type Charge } from "./split";
import { decodeBill, encodeBill } from "./link";
import { setupInstall } from "./install";

/** The dinner the page opens on: Sam had a salad, Alex had steak and three drinks. Made up. */
const dinner = (): Bill => ({
  people: ["Sam", "Alex", "Jo", "Kim"],
  items: [
    { name: "Salad", cents: 1200, who: [0] },
    { name: "Steak", cents: 3400, who: [1] },
    { name: "3 drinks", cents: 2400, who: [1] },
    { name: "Pasta", cents: 1800, who: [2] },
    { name: "Burger", cents: 1600, who: [3] },
    { name: "2 drinks", cents: 1600, who: [2, 3] },
  ],
  tax: { kind: "percent", value: 8 },
  tip: { kind: "percent", value: 18 },
  tipOnTotal: false,
});

const empty = (): Bill => ({
  people: [],
  items: [],
  tax: { kind: "percent", value: 0 },
  tip: { kind: "percent", value: 0 },
  tipOnTotal: false,
});

const app = document.querySelector<HTMLElement>("#app")!;

// The bill is kept only in this page and its address; nothing is sent anywhere.
app.innerHTML = `
  <header>
    <div class="brand-row">
      <p class="kicker">Fair split</p>
      <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
        <picture>
          <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
          <img src="./logo-on-dark.png" alt="" width="22" height="22" />
        </picture>
        @nicoscript
      </a>
    </div>
    <h1>Split the bill by who had what.</h1>
    <p class="lede">Everyone pays for what they ordered, plus their share of tax and tip. Next to it: what an even split would charge them.</p>
  </header>
  <section class="card" aria-labelledby="people-title">
    <h2 id="people-title">Who's eating</h2>
    <ul class="people" id="people"></ul>
    <form class="row" id="add-person" autocomplete="off">
      <div class="field">
        <label for="new-person">Add a person</label>
        <input id="new-person" placeholder="e.g. Sam" autocapitalize="words" />
      </div>
      <button type="submit">Add</button>
    </form>
  </section>
  <section class="card" aria-labelledby="items-title">
    <h2 id="items-title">What you ordered</h2>
    <ol class="items" id="items"></ol>
    <button type="button" id="add-item">Add an item</button>
  </section>
  <section class="card" aria-labelledby="extras-title">
    <h2 id="extras-title">Tax and tip</h2>
    <div class="row">
      <div class="field">
        <label for="tax">Tax</label>
        <input id="tax" inputmode="decimal" placeholder="e.g. 8" />
      </div>
      <select id="tax-unit" aria-label="Tax unit"><option value="percent">%</option><option value="amount">$</option></select>
    </div>
    <div class="row">
      <div class="field">
        <label for="tip">Tip</label>
        <input id="tip" inputmode="decimal" placeholder="e.g. 18" />
      </div>
      <select id="tip-unit" aria-label="Tip unit"><option value="percent">%</option><option value="amount">$</option></select>
    </div>
    <label class="check"><input type="checkbox" id="tip-on-total" /> Tip on the total, after tax</label>
  </section>
  <section id="results" aria-live="polite"></section>
  <div class="actions">
    <button type="button" class="primary" id="copy">Copy link</button>
    <button type="button" id="new">New bill</button>
  </div>
  <p class="hint" id="link-fallback" hidden><label>Copy this link: <input id="link" readonly /></label></p>
  <footer>The bill lives in the link, so the group chat sees the same one. Nothing is sent anywhere.</footer>`;

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const nameOf = (i: number) => bill.people[i]?.trim() || `Person ${i + 1}`;
const priceText = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
const chargeText = (c: Charge) =>
  c.kind === "percent" ? (c.value ? String(c.value) : "") : c.cents ? priceText(c.cents) : "";

let bill: Bill = decodeBill(location.hash.slice(1)) ?? dinner();

function save() {
  history.replaceState(null, "", `#${encodeBill(bill)}`);
}

function chipsHtml(i: number) {
  const who = bill.items[i]!.who;
  const all = bill.people.length > 0 && bill.people.every((_, p) => who.includes(p));
  return (
    bill.people
      .map((_, p) => `<button type="button" class="chip" data-p="${p}" aria-pressed="${who.includes(p)}">${esc(nameOf(p))}</button>`)
      .join("") + `<button type="button" class="chip all" data-p="all" aria-pressed="${all}">Everyone</button>`
  );
}

function renderEditors() {
  $("people").innerHTML = bill.people
    .map(
      (name, i) => `
      <li>
        <input data-person="${i}" value="${esc(name)}" aria-label="Person ${i + 1} name" placeholder="Person ${i + 1}" autocapitalize="words" />
        <button type="button" class="remove" data-remove-person="${i}" aria-label="Remove ${esc(nameOf(i))}">×</button>
      </li>`,
    )
    .join("");
  $("items").innerHTML = bill.items
    .map(
      (item, i) => `
      <li class="item">
        <div class="row">
          <input class="item-name" data-item="${i}" data-key="name" value="${esc(item.name)}" aria-label="Item ${i + 1} name" placeholder="e.g. Salad" />
          <input class="price" data-item="${i}" data-key="price" value="${item.cents ? priceText(item.cents) : ""}" aria-label="Item ${i + 1} price" inputmode="decimal" placeholder="0.00" />
          <button type="button" class="remove" data-remove-item="${i}" aria-label="Remove item ${i + 1}">×</button>
        </div>
        <div class="chips" role="group" aria-label="Who had item ${i + 1}" data-chips="${i}">${chipsHtml(i)}</div>
      </li>`,
    )
    .join("");
  $("tax").value = chargeText(bill.tax);
  $<HTMLSelectElement>("tax-unit").value = bill.tax.kind;
  $("tip").value = chargeText(bill.tip);
  $<HTMLSelectElement>("tip-unit").value = bill.tip.kind;
  $("tip-on-total").checked = bill.tipOnTotal;
}

function renderChips() {
  document.querySelectorAll<HTMLElement>("[data-chips]").forEach((el) => (el.innerHTML = chipsHtml(Number(el.dataset.chips))));
}

function renderResults() {
  const results = $<HTMLElement>("results");
  if (!bill.people.length) {
    results.innerHTML = `<div class="card result muted" data-testid="empty"><h2>Add the people at the table, then what each of them had.</h2></div>`;
    return;
  }
  const s = split(bill);
  const nobody = bill.items.filter((i) => i.cents > 0 && !i.who.some((w) => w < bill.people.length));
  const warning = nobody.length
    ? `<p class="warning" data-testid="warning">Tick who had ${nobody.map((i) => esc(i.name.trim() || "the unnamed item")).join(", ")}: it isn't counted yet.</p>`
    : "";
  results.innerHTML = `
    <div class="card result">
      <h2>Who pays what</h2>
      <ul class="shares">
        ${s.people
          .map((p, i) => {
            const d = p.total - p.even;
            const who = esc(nameOf(i));
            const diff =
              d < 0 ? `${who} saves ${money(-d)}` : d > 0 ? `${who} pays ${money(d)} more` : `${who} pays the same`;
            return `
          <li class="share" data-testid="person">
            <div class="share-top"><span class="share-name">${who}</span><strong class="share-total" data-testid="pays">${money(p.total)}</strong></div>
            <div class="share-bottom"><span class="diff ${d < 0 ? "saves" : ""}" data-testid="diff">${diff}</span><span class="even">Even split ${money(p.even)}</span></div>
          </li>`;
          })
          .join("")}
      </ul>
      ${warning}
      <p class="sum" data-testid="total">Bill <b>${money(s.total)}</b> = food ${money(s.subtotal)} + tax ${money(s.tax)} + tip ${money(s.tip)}</p>
    </div>`;
}

function readCharge(input: string, unit: string): Charge {
  if (unit === "amount") return { kind: "amount", cents: parseMoney($(input).value) ?? 0 };
  return { kind: "percent", value: parsePercent($(input).value) ?? 0 };
}

function update() {
  save();
  renderResults();
}

app.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.person) {
    bill.people[Number(el.dataset.person)] = el.value;
    renderChips();
  } else if (el.dataset.item) {
    const item = bill.items[Number(el.dataset.item)]!;
    if (el.dataset.key === "name") item.name = el.value;
    else {
      const cents = parseMoney(el.value);
      el.setAttribute("aria-invalid", String(cents === null && el.value.trim() !== ""));
      item.cents = cents ?? 0;
    }
  } else if (["tax", "tax-unit", "tip", "tip-unit", "tip-on-total"].includes(el.id)) {
    bill.tax = readCharge("tax", $<HTMLSelectElement>("tax-unit").value);
    bill.tip = readCharge("tip", $<HTMLSelectElement>("tip-unit").value);
    bill.tipOnTotal = $("tip-on-total").checked;
  } else return;
  update();
});
$<HTMLFormElement>("add-person").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $("new-person");
  bill.people.push(input.value.trim());
  input.value = "";
  renderEditors();
  update();
  input.focus();
});

app.addEventListener("click", async (e) => {
  const button = (e.target as HTMLElement).closest("button");
  if (!button) return;
  const d = button.dataset;
  if (d.removePerson) {
    const gone = Number(d.removePerson);
    bill.people.splice(gone, 1);
    for (const item of bill.items) item.who = item.who.filter((w) => w !== gone).map((w) => (w > gone ? w - 1 : w));
    renderEditors();
  } else if (d.removeItem) {
    bill.items.splice(Number(d.removeItem), 1);
    renderEditors();
  } else if (d.p) {
    const item = bill.items[Number(button.closest<HTMLElement>("[data-chips]")!.dataset.chips)]!;
    const everyone = bill.people.map((_, p) => p);
    if (d.p === "all") item.who = item.who.length === everyone.length ? [] : everyone;
    else {
      const p = Number(d.p);
      item.who = item.who.includes(p) ? item.who.filter((w) => w !== p) : [...item.who, p].sort((a, b) => a - b);
    }
    renderChips();
  } else if (button.id === "add-item") {
    bill.items.push({ name: "", cents: 0, who: [] });
    renderEditors();
    document.querySelector<HTMLInputElement>(`[data-item="${bill.items.length - 1}"][data-key="name"]`)?.focus();
  } else if (button.id === "new") {
    bill = empty();
    renderEditors();
    $("new-person").focus();
  } else if (button.id === "copy") {
    save();
    try {
      await navigator.clipboard.writeText(location.href);
      button.textContent = "Link copied";
      setTimeout(() => (button.textContent = "Copy link"), 2000);
    } catch {
      // No clipboard access: show the link to copy by hand.
      $("link").value = location.href;
      $("link-fallback").hidden = false;
      $("link").select();
    }
    return;
  } else return;
  update();
});

window.addEventListener("hashchange", () => {
  const shared = decodeBill(location.hash.slice(1));
  if (!shared) return;
  bill = shared;
  renderEditors();
  renderResults();
});

renderEditors();
update();

setupInstall($("install"), "Fair split");
