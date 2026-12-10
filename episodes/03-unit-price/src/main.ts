import { compare, parsePrice, parseSize, UNITS, type Pack, type Per, type Unit } from "./compare";
import { packsFromSearch, packsToSearch } from "./share";

const app = document.querySelector<HTMLElement>("#app")!;
const MAX_PACKS = 6;
const letter = (i: number) => String.fromCharCode(65 + i);

/** What the inputs hold, as typed. */
interface Draft {
  price: string;
  size: string;
  unit: Unit;
  count: string;
}

const toDraft = (p: Pack): Draft => ({
  price: (p.priceCents / 100).toFixed(2),
  size: String(p.size),
  unit: p.unit,
  count: p.count > 1 ? String(p.count) : "",
});

const toPack = (d: Draft): Pack => ({
  priceCents: parsePrice(d.price) ?? 0,
  size: parseSize(d.size),
  unit: d.unit,
  count: Math.max(1, Math.floor(Number(d.count) || 1)),
});

// Opens on the point of the episode: the bigger bag costs more per gram.
const DEFAULT: Pack[] = [
  { priceCents: 240, size: 500, unit: "g", count: 1 },
  { priceCents: 600, size: 1.2, unit: "kg", count: 1 },
];

const drafts: Draft[] = (packsFromSearch(location.search) ?? DEFAULT).map(toDraft);
while (drafts.length < 2) drafts.push({ price: "", size: "", unit: "g", count: "" });

const PER_LABEL: Record<Per, string> = { "100g": "100\u00a0g", "100ml": "100\u00a0ml", oz: "oz", floz: "fl\u00a0oz", item: "item" };

function money(cents: number) {
  if (cents < 1) return `${cents.toFixed(2)}¢`;
  if (cents < 100) {
    const rounded = Math.round(cents * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}¢`;
  }
  return `$${(cents / 100).toFixed(2)}`;
}

function percent(p: number) {
  return p >= 1 ? `${Math.round(p)}%` : `${Math.max(0.1, Math.round(p * 10) / 10)}%`;
}

const unitOptions = (selected: Unit) =>
  (Object.keys(UNITS) as Unit[])
    .map((u) => `<option value="${u}"${u === selected ? " selected" : ""}>${UNITS[u].label}</option>`)
    .join("");

function render() {
  app.innerHTML = `
    <header>
      <div class="brand-row">
        <p class="kicker">Unit price</p>
        <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
          <picture>
            <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
            <img src="./logo-on-dark.png" alt="" width="22" height="22" />
          </picture>
          @nicoscript
        </a>
      </div>
      <h1>Is the bigger pack cheaper?</h1>
      <p class="lede">Type the price and size from each label. See what you really pay per 100 g.</p>
    </header>
    <section class="card verdict" data-testid="verdict" role="status" aria-live="polite"></section>
    <form class="packs" id="packs" novalidate>
      ${drafts
        .map((d, i) => {
          const L = letter(i);
          const id = (f: string) => `${L.toLowerCase()}-${f}`;
          const sr = `<span class="sr-only">Pack ${L} </span>`;
          return `
          <fieldset class="card pack" data-index="${i}">
            <legend>Pack ${L}</legend>
            ${drafts.length > 2 ? `<button type="button" class="remove" aria-label="Remove pack ${L}">×</button>` : ""}
            <div class="row">
              <div class="field price">
                <label for="${id("price")}">${sr}Price</label>
                <input id="${id("price")}" data-f="price" inputmode="decimal" autocomplete="off" placeholder="2.40" value="${d.price}" />
              </div>
              <div class="field">
                <label for="${id("size")}">${sr}Size</label>
                <input id="${id("size")}" data-f="size" inputmode="decimal" autocomplete="off" placeholder="500" value="${d.size}" />
              </div>
              <div class="field unit">
                <label for="${id("unit")}">${sr}Unit</label>
                <select id="${id("unit")}" data-f="unit">${unitOptions(d.unit)}</select>
              </div>
              <div class="field count">
                <label for="${id("count")}">${sr}How many</label>
                <input id="${id("count")}" data-f="count" inputmode="numeric" autocomplete="off" placeholder="1" value="${d.count}" />
              </div>
            </div>
            <div class="result" data-testid="result-${L}"></div>
          </fieldset>`;
        })
        .join("")}
    </form>
    <div class="actions">
      ${drafts.length < MAX_PACKS ? `<button type="button" id="add">Add a pack</button>` : ""}
      <button type="button" id="copy">Copy link</button>
    </div>
    <footer>Everything is worked out on this page. Nothing is sent anywhere.</footer>`;

  document.querySelectorAll<HTMLFieldSetElement>(".pack").forEach((fs) => {
    const i = Number(fs.dataset.index);
    fs.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement | HTMLSelectElement;
      const f = el.dataset.f as keyof Draft;
      (drafts[i] as unknown as Record<string, string>)[f] = el.value;
      update();
    });
    fs.querySelector(".remove")?.addEventListener("click", () => {
      drafts.splice(i, 1);
      render();
      document.querySelector<HTMLElement>(".pack:last-of-type input")?.focus();
    });
  });

  document.getElementById("add")?.addEventListener("click", () => {
    drafts.push({ price: "", size: "", unit: "g", count: "" });
    render();
    document.getElementById(`${letter(drafts.length - 1).toLowerCase()}-price`)?.focus();
  });

  document.getElementById("copy")!.addEventListener("click", async (e) => {
    const button = e.currentTarget as HTMLButtonElement;
    try {
      await navigator.clipboard.writeText(location.href);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Copy it from the address bar";
    }
    setTimeout(() => (button.textContent = "Copy link"), 2000);
  });

  update();
}

function update() {
  const packs = drafts.map(toPack);
  history.replaceState(null, "", `${location.pathname}${packsToSearch(packs)}`);

  const verdict = document.querySelector<HTMLElement>("[data-testid=verdict]")!;
  const results = [...document.querySelectorAll<HTMLElement>(".result")];
  results.forEach((r) => (r.innerHTML = ""));

  const result = compare(packs);
  if (!result.ok) {
    verdict.className = "card verdict muted";
    verdict.innerHTML =
      result.reason === "mixed-kinds"
        ? `<h2>Weight and volume can't be compared.</h2><p>Use grams, kilos, ounces or pounds for every pack, or millilitres, litres or fl oz for every pack.</p>`
        : `<h2>Fill in a price and a size for at least two packs.</h2>`;
    return;
  }

  const per = PER_LABEL[result.per];
  result.rows.forEach((row, i) => {
    if (!row) return;
    const badge =
      result.best === i
        ? `<span class="badge best">Cheapest</span>`
        : row.morePct > 0
          ? `<span class="badge more">+${percent(row.morePct)}</span>`
          : `<span class="badge same">Same</span>`;
    results[i]!.innerHTML = `<p class="per"><strong>${money(row.perCents)}</strong> per ${per}</p>${badge}`;
  });

  const filled = result.rows.filter(Boolean).length;
  if (result.best === null) {
    const tied = result.rows.flatMap((r, i) => (r && r.morePct === 0 ? [letter(i)] : []));
    verdict.className = "card verdict";
    verdict.innerHTML =
      tied.length === filled
        ? `<h2>Same price per ${per}.</h2><p>Buy the size you'll actually finish.</p>`
        : `<h2>Packs ${tied.slice(0, -1).join(", ")} and ${tied.at(-1)} tie for cheapest per ${per}.</h2>`;
    return;
  }
  const name = `Pack ${letter(result.best)}`;
  const headline = filled === 2 ? `${name} is cheaper per ${per}.` : `${name} is the cheapest per ${per}.`;
  const big = result.rows[result.biggest]!;
  const line =
    result.biggest === result.best
      ? "The bigger pack really is the better deal."
      : `The bigger pack costs ${percent(big.morePct)} more per ${per}.`;
  verdict.className = `card verdict${result.biggest === result.best ? "" : " surprise"}`;
  verdict.innerHTML = `<h2>${headline}</h2><p>${line}</p>`;
}

render();
