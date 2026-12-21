import { describe, expect, it } from "vitest";
import { CITIES, findCity } from "../src/cities";
import { clock, dayAt, season } from "../src/daylight";

const city = (name: string) => {
  const found = findCity(name);
  if (!found) throw new Error(`no city ${name}`);
  return found;
};

describe("one day", () => {
  it("gives New York about 9 h 15 min of daylight on the shortest day", () => {
    const d = dayAt("2026-12-21", city("New York"));
    expect(d.polar).toBeUndefined();
    expect(d.length / 60_000).toBeGreaterThan(9 * 60 + 10);
    expect(d.length / 60_000).toBeLessThan(9 * 60 + 20);
  });

  it("reads sunrise and sunset on the city's own clock", () => {
    const ny = city("New York");
    const d = dayAt("2026-12-21", ny);
    // Sunrise around 7:17 AM and sunset around 4:32 PM in New York.
    expect(clock(d.rise!, ny.tz) / 3600).toBeCloseTo(7.3, 0);
    expect(clock(d.set!, ny.tz) / 3600).toBeCloseTo(16.5, 0);
  });

  it("knows the sun doesn't rise in Tromsø on 21 December", () => {
    const d = dayAt("2026-12-21", city("Tromsø"));
    expect(d.polar).toBe("night");
    expect(d.length).toBe(0);
    expect(d.rise).toBeUndefined();
  });
});

describe("the season around the December solstice", () => {
  it("puts New York's earliest sunset in early December, before the shortest day", () => {
    const s = season(city("New York"), "2026-12-20");
    expect(s.side).toBe("north");
    expect(s.sunsetTurn.date >= "2026-12-07" && s.sunsetTurn.date <= "2026-12-10").toBe(true);
    expect(s.shortest.date >= "2026-12-20" && s.shortest.date <= "2026-12-22").toBe(true);
  });

  it("puts New York's latest sunrise in January, after the shortest day", () => {
    const s = season(city("New York"), "2026-12-20");
    expect(s.sunriseTurn.date >= "2027-01-02" && s.sunriseTurn.date <= "2027-01-06").toBe(true);
  });

  it("puts London's earliest sunset around 12 December", () => {
    const s = season(city("London"), "2026-12-20");
    expect(s.sunsetTurn.date >= "2026-12-10" && s.sunsetTurn.date <= "2026-12-14").toBe(true);
  });

  it("finds the day New York gets its first extra hour back", () => {
    const s = season(city("New York"), "2026-12-20");
    expect(s.hour?.date && s.hour.date >= "2027-01-20" && s.hour.date <= "2027-02-05").toBe(true);
    // An hour more than the shortest day, give or take the last day's step.
    expect(s.hour!.length - s.shortest.length).toBeGreaterThanOrEqual(3_600_000);
  });

  it("counts the daylight New York has won back by 1 January", () => {
    const s = season(city("New York"), "2026-12-20");
    expect(s.byNewYear / 1000).toBeGreaterThan(90);
    expect(s.byNewYear / 1000).toBeLessThan(240);
  });

  it("tells the mirror story in Sydney: the longest day, and the latest sunset in January", () => {
    const s = season(city("Sydney"), "2026-12-20");
    expect(s.side).toBe("south");
    expect(s.shortest.date >= "2026-12-20" && s.shortest.date <= "2026-12-22").toBe(true);
    expect(s.sunsetTurn.date.startsWith("2027-01")).toBe(true);
    expect(s.byNewYear).toBeLessThan(0);
  });

  it("says when the sun comes back in Tromsø", () => {
    const s = season(city("Tromsø"), "2026-12-20");
    expect(s.darkUntil && s.darkUntil >= "2027-01-12" && s.darkUntil <= "2027-01-18").toBe(true);
  });

  it("finds no hour to win back near the equator, where the days barely change", () => {
    const s = season(city("Singapore"), "2026-12-20");
    expect(s.hour).toBeUndefined();
    expect(s.flat).toBe(true);
    expect(season(city("New York"), "2026-12-20").flat).toBe(false);
    expect(season(city("Bangkok"), "2026-12-20").flat).toBe(false);
  });

  it("looks at the coming solstice in November and the last one in January", () => {
    expect(season(city("London"), "2026-11-20").shortest.date.startsWith("2026-12")).toBe(true);
    expect(season(city("London"), "2027-01-10").shortest.date.startsWith("2026-12")).toBe(true);
  });
});

describe("the city list", () => {
  it("has every city once, with a real time zone", () => {
    const names = CITIES.map((c) => `${c.name}, ${c.country}`);
    expect(new Set(names).size).toBe(names.length);
    for (const c of CITIES) expect(() => new Intl.DateTimeFormat("en", { timeZone: c.tz })).not.toThrow();
  });

  it("works out every city's season without a gap", () => {
    for (const c of CITIES) {
      const s = season(c, "2026-12-20");
      expect(s.days.length, c.name).toBeGreaterThan(60);
    }
  });
});
