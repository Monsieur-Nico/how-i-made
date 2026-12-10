import { readInputs, writeInputs } from "./share";
import { visitsLeft } from "./visits";
import { setupInstall } from "./install";

const app = document.querySelector<HTMLElement>("#app")!;
/** Above this many visits the dots stop being readable on a phone, so only the number is shown. */
const MAX_DOTS = 600;

const start = readInputs(location.search);

app.innerHTML = `
  <header>
    <div class="brand-row">
      <p class="kicker">Visits left</p>
      <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
        <picture>
          <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
          <img src="./logo-on-dark.png" alt="" width="22" height="22" />
        </picture>
        @nicoscript
      </a>
    </div>
    <h1>How many more times will you see them?</h1>
    <p class="lede">Their age and how often you visit. That's all it needs.</p>
  </header>
  <div id="results" aria-live="polite"></div>
  <form class="card" id="form" novalidate>
    <div class="row">
      <div class="field">
        <label for="a">Their age</label>
        <input id="a" inputmode="numeric" autocomplete="off" placeholder="e.g. 65" value="${start.ages[0] ?? ""}" />
      </div>
      <div class="field">
        <label for="b">Second parent's age <span class="opt">(optional)</span></label>
        <input id="b" inputmode="numeric" autocomplete="off" placeholder="—" value="${start.ages[1] ?? ""}" />
      </div>
    </div>
    <div class="row">
      <div class="field">
        <label for="v">Visits a year</label>
        <input id="v" inputmode="decimal" autocomplete="off" placeholder="e.g. 3" value="${start.perYear}" />
      </div>
      <div class="field">
        <label for="to">Count to age</label>
        <input id="to" inputmode="numeric" autocomplete="off" placeholder="85" value="${start.toAge}" />
      </div>
    </div>
    <p class="hint">"Count to age" is your own guess, not a prediction. Change it to whatever feels right.</p>
  </form>
  <button type="button" id="copy">Copy link</button>
  <footer>Everything is worked out on this page. Nothing you type is sent anywhere.</footer>`;

const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const num = (id: string) => Number($(id).value.trim().replace(",", "."));

function update() {
  const ages = [num("a"), num("b")].filter((n, i) => i === 0 || n > 0);
  const perYear = num("v");
  const toAge = num("to");
  if (ages.every((a) => a > 0) && perYear > 0 && toAge > 0) {
    history.replaceState(null, "", `${location.pathname}${writeInputs({ ages: ages.map(Math.round), perYear, toAge })}`);
  }

  const results = document.getElementById("results")!;
  results.innerHTML = ages
    .map((age, i) => {
      const who = ages.length > 1 ? `<p class="who">Parent ${i + 1}</p>` : "";
      const r = visitsLeft({ age, perYear, toAge });
      if (!r.ok) {
        const text =
          r.reason === "past-end"
            ? `<h2>Every visit from here is a bonus.</h2><p>They're past the age you're counting to. Go see them.</p>`
            : `<h2>Type their age and how often you visit.</h2>`;
        return `<section class="card result muted" data-testid="result-${i + 1}">${who}${text}</section>`;
      }
      const now = Math.min(r.visits, Math.max(1, Math.round(perYear)));
      const dots =
        r.visits <= MAX_DOTS
          ? `<div class="dots" role="img" aria-label="${r.visits} dots, one per visit. The first ${now} are this year's.">${'<span class="dot now"></span>'.repeat(now)}${'<span class="dot"></span>'.repeat(r.visits - now)}</div>
             <p class="legend"><span class="swatch" aria-hidden="true"></span> this year</p>`
          : "";
      const pace = perYear === 1 ? "once a year" : `${perYear} a year`;
      return `<section class="card result" data-testid="result-${i + 1}">
        ${who}
        <p class="big"><span data-testid="count">${r.visits}</span> <span class="unit">more visits</span></p>
        <p class="pace">${pace} for ${r.years} years, counting to ${toAge}.</p>
        ${dots}
        <p class="more">One more visit a year makes it ${r.oneMore}.</p>
      </section>`;
    })
    .join("");
}

document.getElementById("form")!.addEventListener("input", update);
document.getElementById("form")!.addEventListener("submit", (e) => e.preventDefault());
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

setupInstall(document.getElementById("install")!, "Visits left");
