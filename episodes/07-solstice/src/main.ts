import { CITIES, cityId, type City } from "./cities";
import { chartSvg } from "./chart";
import { dayAt, season, today, type Day } from "./daylight";
import { formatGain, formatLength } from "./format";
import { setupInstall } from "./install";

const app = document.querySelector<HTMLElement>("#app")!;

// Every number is worked out in this page from the city's position; nothing is sent anywhere.
app.innerHTML = `
  <header>
    <div class="brand-row">
      <p class="kicker">Longer days</p>
      <a class="handle" href="https://www.instagram.com/nicoscript/" rel="noopener">
        <picture>
          <source srcset="./logo-on-light.png" media="(prefers-color-scheme: light)" />
          <img src="./logo-on-dark.png" alt="" width="22" height="22" />
        </picture>
        @nicoscript
      </a>
    </div>
    <h1>Sunsets are already getting later.</h1>
    <p class="lede">The shortest day is 21 December, but in most of the north the evenings started getting lighter before it. See it for your city.</p>
  </header>
  <section class="card">
    <label class="field" for="city">Your city</label>
    <select id="city">
      <option value="">Pick your city</option>
      ${CITIES.map((c) => `<option>${cityId(c)}</option>`).join("")}
    </select>
  </section>
  <section class="card result" id="result" aria-live="polite" hidden>
    <p class="headline" id="headline"></p>
    <dl class="facts" id="facts"></dl>
    <figure class="chart" id="chart">
      <div id="chart-svg"></div>
      <figcaption id="chart-desc"></figcaption>
    </figure>
  </section>
  <footer>
    <p>Sun times are worked out in your browser from each city's position. Nothing is sent anywhere.</p>
    <p class="credit">Free and open source: <a href="https://github.com/Monsieur-Nico/how-i-made/tree/main/episodes/07-solstice">the code on GitHub</a>.</p>
  </footer>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const select = $<HTMLSelectElement>("city");
const result = $("result");
const headline = $("headline");
const facts = $("facts");
const chart = $("chart");

const date = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: "UTC", ...options });
const dayMonth = (iso: string) => date(iso, { month: "long", day: "numeric" });
const shortDay = (iso: string) => date(iso, { month: "short", day: "numeric" });
const time = (at: Date, tz: string) => at.toLocaleTimeString(undefined, { timeZone: tz, hour: "numeric", minute: "2-digit" });

/** "Tomorrow, December 21", "Today, …", or just the date. */
function whenDay(iso: string, now: string) {
  const next = new Date(Date.parse(`${now}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const prefix = iso === now ? "Today, " : iso === next ? "Tomorrow, " : "";
  return prefix + dayMonth(iso);
}

type Row = [label: string, value: string, note?: string];

function fill(rows: Row[]) {
  facts.replaceChildren(
    ...rows.map(([label, value, note]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      if (note) {
        const small = document.createElement("span");
        small.className = "note";
        small.textContent = note;
        dd.append(small);
      }
      row.append(dt, dd);
      return row;
    }),
  );
}

/** The headline, with the one date that matters in bold. */
function say(before: string, bold: string, after = ".") {
  const b = document.createElement("b");
  b.textContent = bold;
  headline.replaceChildren(before, b, after);
}

const daylight = (d: Day) => (d.polar === "night" ? "None: the sun stays down" : d.polar === "day" ? "All day: the sun stays up" : formatLength(d.length));

function show(city: City) {
  const now = today(city);
  const s = season(city, now);
  const todayDay = dayAt(now, city);
  const north = s.side === "north";
  result.hidden = false;
  chart.hidden = true;

  if (s.darkUntil && s.darkUntil > now) {
    say(`The sun doesn't rise in ${city.name} until `, dayMonth(s.darkUntil));
    fill([["Daylight today", daylight(todayDay)], ["Sun back", whenDay(s.darkUntil, now)]]);
    return;
  }
  if (s.flat) {
    say(`Days in ${city.name} barely change: about `, formatLength(s.shortest.length), " of daylight all season.");
    fill([["Daylight today", daylight(todayDay)]]);
    return;
  }

  const turnPast = s.sunsetTurn.date <= now;
  if (north) say(`Sunsets in ${city.name} ${turnPast ? "have been getting later since" : "keep getting earlier until"} `, dayMonth(s.sunsetTurn.date));
  else say(`Sunsets in ${city.name} ${turnPast ? "have been getting earlier since" : "keep getting later until"} `, dayMonth(s.sunsetTurn.date));

  const riseAhead = s.sunriseTurn.date > now;
  const rows: Row[] = [
    ["Daylight today", daylight(todayDay)],
    [north ? "Shortest day" : "Longest day", whenDay(s.shortest.date, now), formatLength(s.shortest.length) + " of daylight"],
    [north ? "Earliest sunset" : "Latest sunset", `${dayMonth(s.sunsetTurn.date)}, ${time(s.sunsetTurn.at, city.tz)}`],
    [
      north ? "Latest sunrise" : "Earliest sunrise",
      `${dayMonth(s.sunriseTurn.date)}, ${time(s.sunriseTurn.at, city.tz)}`,
      riseAhead ? (north ? "still to come, so mornings stay dark a while" : "still to come") : undefined,
    ],
    [north ? "Won back by New Year" : "Lost by New Year", formatGain(s.byNewYear)],
  ];
  if (s.hour) rows.push([north ? "First extra hour" : "An hour less by", dayMonth(s.hour.date)]);
  fill(rows);

  $("chart-svg").innerHTML = chartSvg(s, city.tz, shortDay);
  $("chart-desc").textContent = north
    ? `The earliest sunset comes before the shortest day, and the latest sunrise after it.`
    : `The latest sunset comes after the longest day, and the earliest sunrise before it.`;
  chart.hidden = false;
}

select.addEventListener("change", () => {
  const city = CITIES.find((c) => cityId(c) === select.value);
  if (city) show(city);
  else result.hidden = true;
});

setupInstall($("install"), "Longer days");
