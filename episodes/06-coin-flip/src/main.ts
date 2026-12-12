import { FAIR, STUDY, count, cryptoRng, extraSameSide, fairCall, flip, percent, run, type Run, type Side } from "./coin";
import { setupInstall } from "./install";

const app = document.querySelector<HTMLElement>("#app")!;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const Title = (side: Side) => (side === "heads" ? "Heads" : "Tails");

// Every flip happens in this page with the browser's own random numbers; nothing is sent anywhere.
app.innerHTML = `
  <header>
    <div class="brand-row">
      <p class="kicker">Coin flip</p>
      <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
        <picture>
          <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
          <img src="./logo-on-dark.png" alt="" width="22" height="22" />
        </picture>
        @nicoscript
      </a>
    </div>
    <h1>A coin flip isn't 50/50.</h1>
    <p class="lede">Flipped by hand, a coin lands on the side it started on <strong class="lede-rate">50.8%</strong> of the time. ${STUDY.people} people flipped ${count(STUDY.flips)} coins to find out.</p>
  </header>
  <section class="card" aria-labelledby="many-title">
    <h2 id="many-title">Flip it thousands of times</h2>
    <div class="tallies">
      <div class="tally study">
        <span class="tally-name">The study's coin</span>
        <strong class="tally-rate" id="study-rate" data-testid="study-rate">–</strong>
        <span class="tally-label">same side</span>
        <span class="tally-count" id="study-count" data-testid="study-count">0 flips</span>
      </div>
      <div class="tally fair">
        <span class="tally-name">A perfect coin</span>
        <strong class="tally-rate" id="fair-rate" data-testid="fair-rate">–</strong>
        <span class="tally-label">same side</span>
        <span class="tally-count" id="fair-count" data-testid="fair-count">0 flips</span>
      </div>
    </div>
    <svg class="chart" id="chart" viewBox="0 0 300 130" role="img" aria-label="The share of flips landing on their starting side, as the flips add up"></svg>
    <p class="extra" id="extra" data-testid="extra" aria-live="polite" hidden></p>
    <div class="actions">
      <button type="button" class="primary" id="run-small">Flip 10,000 times</button>
      <button type="button" id="run-study">Flip 350,757 times, like the study</button>
    </div>
  </section>
  <section class="card" aria-labelledby="one-title">
    <h2 id="one-title">Flip one</h2>
    <fieldset class="start">
      <legend>It starts</legend>
      <label><input type="radio" name="start" value="heads" checked /> Heads up</label>
      <label><input type="radio" name="start" value="tails" /> Tails up</label>
    </fieldset>
    <div class="coin-row">
      <div class="coin" id="coin" aria-hidden="true">H</div>
      <p class="flip-result" id="flip-result" data-testid="flip-result" aria-live="polite">Pick how it starts, then flip.</p>
    </div>
    <button type="button" class="primary" id="flip">Flip it</button>
  </section>
  <section class="card" aria-labelledby="fair-title">
    <h2 id="fair-title">Call it fairly</h2>
    <p class="note">If you can see how the coin starts, call that side. To make it truly 50/50, this flip picks the starting side at random and never shows it.</p>
    <div class="coin-row">
      <div class="coin" id="fair-coin" aria-hidden="true">?</div>
      <output class="fair-result" id="fair-result" data-testid="fair-result" aria-live="polite"></output>
    </div>
    <button type="button" class="primary" id="call">Call it fairly</button>
  </section>
  <footer>
    <p>The 50.8% is from <a href="${STUDY.link}" rel="noopener">Bartoš et al., 2023, “Fair coins tend to land on the same side they started”</a>.</p>
    <p>Random numbers come from your browser's <code>crypto.getRandomValues</code>. Nothing is sent anywhere.</p>
  </footer>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Spins a coin, then shows `face`; with reduced motion it just shows it. */
function spin(coin: HTMLElement, face: string, done: () => void) {
  coin.classList.remove("spinning");
  if (still()) {
    coin.textContent = face;
    done();
    return;
  }
  void coin.offsetWidth; // restart the animation
  coin.classList.add("spinning");
  setTimeout(() => {
    coin.textContent = face;
    done();
  }, 450);
}

function startSide(): Side {
  return document.querySelector<HTMLInputElement>('input[name="start"]:checked')!.value as Side;
}

app.addEventListener("change", (e) => {
  if ((e.target as HTMLInputElement).name !== "start") return;
  $("coin").textContent = startSide() === "heads" ? "H" : "T";
  $("flip-result").textContent = "Pick how it starts, then flip.";
});

$("flip").addEventListener("click", () => {
  const start = startSide();
  const side = flip(start, cryptoRng);
  $("flip-result").textContent = "…";
  spin($("coin"), side === "heads" ? "H" : "T", () => {
    $("flip-result").textContent = side === start ? `${Title(side)}, the side it started on.` : `${Title(side)}: it turned over.`;
  });
});

$("call").addEventListener("click", () => {
  const side = fairCall(cryptoRng);
  $("fair-result").textContent = "";
  spin($("fair-coin"), side === "heads" ? "H" : "T", () => ($("fair-result").textContent = Title(side)));
});

// The chart: the running same-side rate of both coins, 48.5% to 53%, with the study's 50.8% and 50% marked.
// The labels sit at the right, where the lines have settled; early flips swing wide and are clipped to the edges.
const W = 300, H = 130, LOW = 0.485, HIGH = 0.53;
const y = (rate: number) => (H - ((Math.min(HIGH, Math.max(LOW, rate)) - LOW) / (HIGH - LOW)) * H).toFixed(1);
const line = (points: number[], of: number, cls: string) =>
  `<polyline class="${cls}" points="${points.map((p, i) => `${(((i + 1) / of) * W).toFixed(1)},${y(p)}`).join(" ")}" />`;
const guides = `
  <line class="guide" x1="0" x2="${W}" y1="${y(FAIR)}" y2="${y(FAIR)}" /><text class="guide-label" x="${W}" y="${Number(y(FAIR)) + 16}" text-anchor="end">50%, a perfect coin</text>
  <line class="guide study-guide" x1="0" x2="${W}" y1="${y(STUDY.sameSide)}" y2="${y(STUDY.sameSide)}" /><text class="guide-label study-label" x="${W}" y="${Number(y(STUDY.sameSide)) - 8}" text-anchor="end">50.8%, Bartoš et al. 2023</text>`;
$("chart").innerHTML = guides;

let frame = 0;

function show(study: Run, fair: Run, shown: number) {
  const k = Math.max(1, Math.round((shown / study.total) * study.points.length));
  const flips = Math.round((k / study.points.length) * study.total);
  const final = k === study.points.length;
  $("study-rate").textContent = final ? percent(study.same, study.total) : percent(study.points[k - 1]!, 1);
  $("fair-rate").textContent = final ? percent(fair.same, fair.total) : percent(fair.points[k - 1]!, 1);
  $("study-count").textContent = $("fair-count").textContent = `${count(final ? study.total : flips)} flips`;
  $("chart").innerHTML = guides + line(fair.points.slice(0, k), fair.points.length, "fair-line") + line(study.points.slice(0, k), study.points.length, "study-line");
  if (final) {
    const extra = $("extra");
    extra.textContent = `At 50.8%, ${count(study.total)} flips land the way they started about ${count(extraSameSide(study.total, STUDY.sameSide))} more times than a 50/50 coin would give.`;
    extra.hidden = false;
  }
}

function flipMany(total: number) {
  cancelAnimationFrame(frame);
  $("extra").hidden = true;
  const study = run(total, cryptoRng, STUDY.sameSide, 200);
  const fair = run(total, cryptoRng, FAIR, 200);
  if (still()) return show(study, fair, total);
  const begin = performance.now();
  const length = 1600;
  const step = (now: number) => {
    const t = Math.min(1, (now - begin) / length);
    // Fast at first, slowing as the rate settles.
    show(study, fair, Math.max(1, (1 - (1 - t) ** 3) * total));
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

$("run-small").addEventListener("click", () => flipMany(10_000));
$("run-study").addEventListener("click", () => flipMany(STUDY.flips));

setupInstall($("install"), "Coin flip");
