import { describe, expect, it } from "vitest";
import { MAP_H, MAP_W, isLand, project, worldDots } from "../src/map";

describe("the offline world map", () => {
  it("puts longitude across and latitude down, on a flat 2:1 map", () => {
    expect(MAP_W).toBe(MAP_H * 2);
    expect(project(0, 0)).toEqual({ x: MAP_W / 2, y: MAP_H / 2 });
    expect(project(90, -180)).toEqual({ x: 0, y: 0 });
    expect(project(-90, 180)).toEqual({ x: MAP_W, y: MAP_H });
    expect(project(40.7813, -73.9665).x).toBeLessThan(MAP_W / 2);
    expect(project(-33.8568, 151.2153).y).toBeGreaterThan(MAP_H / 2);
  });

  it("knows land from sea", () => {
    expect(isLand(23, 10)).toBe(true); // the Sahara
    expect(isLand(-25, 134)).toBe(true); // the middle of Australia
    expect(isLand(55, 90)).toBe(true); // Siberia
    expect(isLand(-33.8568, -160.4321)).toBe(false); // the South Pacific
    expect(isLand(0, -30)).toBe(false); // the Atlantic
    expect(isLand(66, -173)).toBe(true); // the tip of Chukotka, past the 180° line
    // That crossing must not paint a band of land across the oceans at the latitude of any island it cuts (Fiji, at 16° S).
    expect(isLand(-16.5, -120)).toBe(false);
    expect(isLand(-16.5, 80)).toBe(false);
  });

  it("draws the land as one path of dots", () => {
    const d = worldDots();
    const dots = d.match(/M/g)?.length ?? 0;
    expect(dots).toBeGreaterThan(1500);
    expect(dots).toBeLessThan(4000);
    expect(d).toMatch(/^M[\d.]+ [\d.]+h0/);
  });
});
