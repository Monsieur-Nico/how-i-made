import { draw, type Exclusion } from "./draw";
import { giftFromHash, giftLink, type Gift } from "./link";
import { setupInstall } from "./install";

const app = document.querySelector<HTMLElement>("#app")!;

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const brandRow = (kicker: string) => `
  <div class="brand-row">
    <p class="kicker">${kicker}</p>
    <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
      <picture>
        <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
        <img src="./logo-on-dark.png" alt="" width="22" height="22" />
      </picture>
      @nicoscript
    </a>
  </div>`;

/* ---------- Organiser ---------- */

const state = { rules: [] as Exclusion[] };

function renderOrganiser() {
  app.innerHTML = `
    <header>
      ${brandRow("Secret Santa")}
      <h1>Secret Santa, unspoiled.</h1>
      <p class="lede">Draw names, then send each person a link that shows only who they got. Not even you will see the pairs.</p>
    </header>
    <form class="card" id="form" novalidate>
      <div class="field">
        <label for="event">Event name</label>
        <input id="event" value="Secret Santa" autocomplete="off" />
      </div>
      <div class="row">
        <div class="field">
          <label for="budget">Budget <span class="opt">(optional)</span></label>
          <input id="budget" placeholder="$25" autocomplete="off" />
        </div>
        <div class="field">
          <label for="date">Exchange date <span class="opt">(optional)</span></label>
          <input id="date" placeholder="Dec 19" autocomplete="off" />
        </div>
      </div>
      <div class="field">
        <label for="names">Names</label>
        <textarea id="names" rows="5" placeholder="One name per line"></textarea>
      </div>
      <fieldset class="rules">
        <legend>Can't get each other <span class="opt">(couples, roommates…)</span></legend>
        <div class="row rule-pickers">
          <div class="field">
            <label for="rule-a">First person</label>
            <select id="rule-a"></select>
          </div>
          <div class="field">
            <label for="rule-b">Second person</label>
            <select id="rule-b"></select>
          </div>
          <button type="button" id="add-rule">Add rule</button>
        </div>
        <ul class="rule-list" data-testid="rules"></ul>
      </fieldset>
      <p role="alert" class="error" id="error"></p>
      <button type="submit" class="primary">Draw names</button>
    </form>
    <section class="card results" id="results" hidden aria-labelledby="results-title">
      <h2 id="results-title">Done. Send each person their own link.</h2>
      <p class="hint">Don't open the others: that's peeking.</p>
      <ul class="links" data-testid="links"></ul>
      <button type="button" id="again">Draw again</button>
    </section>
    <footer>The draw happens on this page. Nothing is sent anywhere.</footer>`;

  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const namesInput = $<HTMLTextAreaElement>("names");
  const pickA = $<HTMLSelectElement>("rule-a");
  const pickB = $<HTMLSelectElement>("rule-b");
  const error = $<HTMLParagraphElement>("error");
  const results = $<HTMLElement>("results");

  const names = () => namesInput.value.split("\n").map((n) => n.trim()).filter(Boolean);

  function refreshPickers() {
    const list = names();
    for (const [select, fallback] of [[pickA, 0], [pickB, 1]] as const) {
      const keep = select.value;
      select.innerHTML = list.map((n) => `<option>${escape(n)}</option>`).join("");
      select.value = list.includes(keep) ? keep : (list[fallback] ?? "");
    }
  }

  function renderRules() {
    const list = document.querySelector<HTMLUListElement>("[data-testid=rules]")!;
    list.innerHTML = "";
    state.rules.forEach(([a, b], i) => {
      const li = document.createElement("li");
      li.innerHTML = `<span>${escape(a)} and ${escape(b)} can't get each other</span>
        <button type="button" aria-label="Remove rule: ${escape(a)} and ${escape(b)}">×</button>`;
      li.querySelector("button")!.addEventListener("click", () => {
        state.rules.splice(i, 1);
        renderRules();
      });
      list.append(li);
    });
  }
  /** An error replaces any earlier links, so stale links from a previous draw are never left on screen. */
  function showError(message: string) {
    error.textContent = message;
    if (message) results.hidden = true;
  }

  function runDraw() {
    const result = draw(names(), state.rules);
    if (!result.ok) {
      const messages = {
        "too-few": "Add at least 3 names.",
        "duplicate-names": `${result.who} appears twice.`,
        impossible: result.who
          ? `These rules leave ${result.who} with nobody to give to.`
          : "These rules make a draw impossible. Remove one and try again.",
      };
      showError(messages[result.reason]);
      return;
    }
    showError("");
    const base = { event: $<HTMLInputElement>("event").value.trim() || "Secret Santa",
      budget: $<HTMLInputElement>("budget").value.trim(), date: $<HTMLInputElement>("date").value.trim() };
    const links = document.querySelector<HTMLUListElement>("[data-testid=links]")!;
    links.innerHTML = "";
    let n = 0;
    for (const [giver, receiver] of result.pairs) {
      n++;
      const url = giftLink(location.href, { ...base, giver, receiver });
      const li = document.createElement("li");
      li.innerHTML = `
        <label for="link-${n}">${escape(giver)}<span class="sr-only">'s link</span></label>
        <input id="link-${n}" readonly value="${escape(url)}" />
        <div class="link-actions">
          <button type="button" class="copy">Copy link</button>
          ${"share" in navigator ? `<button type="button" class="share">Share</button>` : ""}
        </div>`;
      li.querySelector(".copy")!.addEventListener("click", async (e) => {
        const button = e.currentTarget as HTMLButtonElement;
        try {
          await navigator.clipboard.writeText(url);
          button.textContent = "Copied";
        } catch {
          (li.querySelector("input") as HTMLInputElement).select();
          button.textContent = "Press Ctrl+C";
        }
        setTimeout(() => (button.textContent = "Copy link"), 2000);
      });
      li.querySelector(".share")?.addEventListener("click", () => {
        navigator.share({ title: base.event, text: `${giver}, here's your ${base.event} match:`, url }).catch(() => {});
      });
      links.append(li);
    }
    results.hidden = false;
    $("results-title").focus();
  }

  namesInput.addEventListener("input", refreshPickers);
  $("add-rule").addEventListener("click", () => {
    const a = pickA.value;
    const b = pickB.value;
    if (!a || !b || a === b) return;
    if (!state.rules.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) state.rules.push([a, b]);
    renderRules();
  });
  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    runDraw();
  });
  $("again").addEventListener("click", runDraw);
  $("results-title").tabIndex = -1;

  refreshPickers();
  renderRules();
}

/* ---------- Reveal ---------- */

function renderReveal(gift: Gift) {
  document.title = `${gift.event}: your match`;
  const extras = [gift.budget && `Budget: ${escape(gift.budget)}`, gift.date && `Exchange: ${escape(gift.date)}`]
    .filter(Boolean)
    .map((t) => `<li>${t}</li>`)
    .join("");
  app.innerHTML = `
    <header>
      ${brandRow(escape(gift.event))}
      <h1>Hi ${escape(gift.giver)}!</h1>
      <p class="lede">You're the Secret Santa for…</p>
    </header>
    <section class="card reveal">
      <button type="button" class="primary" id="reveal">Reveal</button>
      <p class="receiver" data-testid="receiver" hidden>${escape(gift.receiver)}</p>
      ${extras ? `<ul class="extras" hidden id="extras">${extras}</ul>` : ""}
    </section>
    <footer>Only you can see this. Nothing was sent anywhere.</footer>`;
  document.getElementById("reveal")!.addEventListener("click", (e) => {
    (e.currentTarget as HTMLElement).hidden = true;
    const name = document.querySelector<HTMLElement>("[data-testid=receiver]")!;
    name.hidden = false;
    name.classList.add("pop");
    document.getElementById("extras")?.removeAttribute("hidden");
  });
}

function renderBroken() {
  app.innerHTML = `
    <header>
      ${brandRow("Secret Santa")}
      <h1>This link doesn't work</h1>
      <p class="lede">It may have been cut off when it was copied. Ask the organiser to send it again.</p>
    </header>
    <footer><a href="./">Start your own draw</a></footer>`;
}

function route() {
  if (!location.hash) return renderOrganiser();
  const gift = giftFromHash(location.hash);
  if (gift) renderReveal(gift);
  else renderBroken();
}

window.addEventListener("hashchange", route);
route();

setupInstall(document.getElementById("install")!, "Secret Santa");
