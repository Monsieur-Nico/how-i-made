// The sunset and sunrise curves from mid-November to the end of January, as an SVG string.
// The turn of each curve gets a dot, and the shortest (or longest) day a dashed line,
// so the picture shows the surprise: the sunset turns before that line, the sunrise after it.
import { clock, type Season } from "./daylight";

export const CHART_W = 320;
const PANEL_H = 72;
const GAP = 34;
const LEFT = 8;
const RIGHT = 8;
const TOP = 22;

type Panel = { title: string; values: { date: string; s: number }[]; turn: string; label: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function chartSvg(season: Season, tz: string, short: (date: string) => string): string {
  const end = `${Number(season.days[0]!.date.slice(0, 4)) + 1}-02-01`;
  const winter = season.days.filter((d) => d.date < end && d.rise && d.set);
  const x = (i: number) => LEFT + (i / (winter.length - 1)) * (CHART_W - LEFT - RIGHT);
  const index = (date: string) => winter.findIndex((d) => d.date === date);

  const panels: Panel[] = [
    {
      title: "Sunset",
      values: winter.map((d) => ({ date: d.date, s: clock(d.set!, tz) })),
      turn: season.sunsetTurn.date,
      label: short(season.sunsetTurn.date),
    },
    {
      title: "Sunrise",
      values: winter.map((d) => ({ date: d.date, s: clock(d.rise!, tz) })),
      turn: season.sunriseTurn.date,
      label: short(season.sunriseTurn.date),
    },
  ];

  const solsticeX = x(Math.max(0, index(season.shortest.date)));
  const height = TOP + panels.length * PANEL_H + (panels.length - 1) * GAP + 22;
  const parts: string[] = [];

  panels.forEach((p, n) => {
    const top = TOP + n * (PANEL_H + GAP);
    const min = Math.min(...p.values.map((v) => v.s));
    const max = Math.max(...p.values.map((v) => v.s));
    const span = Math.max(max - min, 60);
    // Later clock times sit higher.
    const y = (s: number) => top + 8 + (1 - (s - min) / span) * (PANEL_H - 16);
    const path = p.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v.s).toFixed(1)}`).join(" ");
    const t = Math.max(0, index(p.turn));
    const tx = x(t);
    const ty = y(p.values[t]!.s);
    const anchor = tx > CHART_W - 60 ? "end" : tx < 60 ? "start" : "middle";
    const below = ty < top + PANEL_H / 2;
    parts.push(
      `<text class="chart-title" x="${LEFT}" y="${top - 6}">${p.title}</text>`,
      `<path class="curve" d="${path}"/>`,
      `<circle class="turn" cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="5"/>`,
      `<text class="turn-label" x="${tx.toFixed(1)}" y="${(below ? ty + 20 : ty - 10).toFixed(1)}" text-anchor="${anchor}">${esc(p.label)}</text>`,
    );
  });

  const bottom = height - 22;
  parts.push(
    `<line class="solstice" x1="${solsticeX.toFixed(1)}" x2="${solsticeX.toFixed(1)}" y1="${TOP - 2}" y2="${bottom}"/>`,
    `<text class="axis" x="${solsticeX.toFixed(1)}" y="${bottom + 16}" text-anchor="middle">${season.side === "north" ? "Shortest day" : "Longest day"}</text>`,
  );

  return `<svg viewBox="0 0 ${CHART_W} ${height}" role="img" aria-labelledby="chart-desc">${parts.join("")}</svg>`;
}
