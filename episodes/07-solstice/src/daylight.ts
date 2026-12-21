// Sunrise, sunset and daylight for a city, and what they do around the December solstice.
// No browser code here, so the unit tests run it directly. Sun times come from suncalc.
import { getTimes } from "suncalc";
import type { City } from "./cities";

const DAY = 86_400_000;

export type Day = {
  /** The city's own calendar date, YYYY-MM-DD. */
  date: string;
  rise?: Date;
  set?: Date;
  /** Daylight in milliseconds: 0 when the sun stays down, a whole day when it stays up. */
  length: number;
  polar?: "night" | "day";
};

export type Turn = { date: string; at: Date };

export type Season = {
  /** North: the solstice is the shortest day. South: it is the longest. */
  side: "north" | "south";
  /** The shortest day in the north, the longest in the south. */
  shortest: Day;
  /** North: the earliest sunset. South: the latest sunset. */
  sunsetTurn: Turn;
  /** North: the latest sunrise. South: the earliest sunrise. */
  sunriseTurn: Turn;
  /** Daylight on 1 January minus the solstice's: won back in the north, lost in the south. */
  byNewYear: number;
  /** North: the first day with an hour more than the shortest. South: an hour less than the longest. */
  hour?: Day;
  /** Near the equator: daylight changes by under half an hour all season, so there is no story to tell. */
  flat: boolean;
  /** The first day the sun rises again, after days when it doesn't. */
  darkUntil?: string;
  /** Every day looked at, mid-November to the end of March. */
  days: Day[];
};

const pad = (n: number) => String(n).padStart(2, "0");
const isoDate = (t: number) => {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const dateMs = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** The city's wall clock at an instant, as numbers. */
function wall(at: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), mo: get("month"), d: get("day"), h: get("hour"), mi: get("minute"), s: get("second") };
}

/** Seconds after midnight on the city's clock: how "late" a sunrise or sunset is. */
export function clock(at: Date, tz: string): number {
  const w = wall(at, tz);
  return w.h * 3600 + w.mi * 60 + w.s;
}

/** The city's offset from UTC in minutes at an instant (positive east), daylight saving included. */
function offset(at: Date, tz: string): number {
  const w = wall(at, tz);
  return Math.round((Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s) - at.getTime()) / 60_000);
}

/** One calendar day in the city. */
export function dayAt(date: string, city: City): Day {
  const noon = new Date(dateMs(date) + DAY / 2 - (city.lon / 360) * DAY);
  const t = getTimes(noon, city.lat, city.lon, 0, offset(noon, city.tz));
  if (t.sunrise && t.sunset) return { date, rise: t.sunrise, set: t.sunset, length: t.sunset.getTime() - t.sunrise.getTime() };
  return t.alwaysUp ? { date, length: DAY, polar: "day" } : { date, length: 0, polar: "night" };
}

/** Today's date in the city. */
export function today(city: City, now = new Date()): string {
  const w = wall(now, city.tz);
  return `${w.y}-${pad(w.mo)}-${pad(w.d)}`;
}

/** The days around the December solstice nearest to `date`: the coming one until July, the last one after. */
export function season(city: City, date: string): Season {
  const year = Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 7 ? 1 : 0);
  const days: Day[] = [];
  for (let t = Date.UTC(year, 10, 15); t <= Date.UTC(year + 1, 2, 31); t += DAY) days.push(dayAt(isoDate(t), city));

  const side = city.lat >= 0 ? "north" : "south";
  // North looks for the smallest numbers (shortest day, earliest sunset), south for the largest.
  const sign = side === "north" ? 1 : -1;
  const pick = <T>(items: T[], score: (item: T) => number) =>
    items.reduce((best, item) => (sign * score(item) < sign * score(best) ? item : best));

  // Sunrise and sunset clocks only count until the end of January, before daylight saving starts anywhere.
  const winter = days.filter((d) => d.date < `${year + 1}-02-01` && d.rise && d.set);
  const lit = winter.length ? winter : days.filter((d) => d.rise && d.set);
  const sunset = pick(lit, (d) => clock(d.set!, city.tz));
  const sunrise = pick(lit, (d) => -clock(d.rise!, city.tz));
  const solstice = days.filter((d) => d.date >= `${year}-12-18` && d.date <= `${year}-12-24`);
  const shortest = pick(solstice, (d) => d.length);
  const newYear = days.find((d) => d.date === `${year + 1}-01-01`)!;
  const hour = days.find((d) => d.date > shortest.date && sign * (d.length - shortest.length) >= 3_600_000);
  const lastDark = [...days].reverse().find((d) => d.polar === "night");
  const darkUntil = lastDark ? isoDate(dateMs(lastDark.date) + DAY) : undefined;

  const lengths = days.map((d) => d.length);
  const flat = Math.max(...lengths) - Math.min(...lengths) < 1_800_000;

  return {
    side,
    flat,
    shortest,
    sunsetTurn: { date: sunset.date, at: sunset.set! },
    sunriseTurn: { date: sunrise.date, at: sunrise.rise! },
    byNewYear: newYear.length - shortest.length,
    hour,
    darkUntil,
    days,
  };
}
