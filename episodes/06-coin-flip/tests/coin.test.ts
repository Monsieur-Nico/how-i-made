import { describe, expect, it } from "vitest";
import { FAIR, STUDY, cryptoRng, extraSameSide, fairCall, flip, percent, run, seededRng, type Side } from "../src/coin";

describe("one flip", () => {
  it("lands on the side it started on when the draw is under the same-side rate", () => {
    expect(flip("heads", () => 0.5)).toBe("heads");
    expect(flip("tails", () => 0.5)).toBe("tails");
    expect(flip("heads", () => 0.509)).toBe("tails");
    expect(flip("tails", () => 0.99)).toBe("heads");
    // A fair coin turns over at 0.5, the study's coin only at 0.508.
    expect(flip("heads", () => 0.505, FAIR)).toBe("tails");
    expect(flip("heads", () => 0.505)).toBe("heads");
  });

  it("uses the study's published rate, not a rounded 51%", () => {
    expect(STUDY.sameSide).toBe(0.508);
    expect(STUDY.flips).toBe(350_757);
  });
});

describe("many flips", () => {
  const flips = 1_000_000;
  // One standard error at a million flips is 0.05 points; the band is four of them.
  const band = 0.002;

  it("the study's coin lands the way it started about 50.8% of the time", () => {
    const { same, total } = run(flips, seededRng(1), STUDY.sameSide);
    expect(total).toBe(flips);
    expect(Math.abs(same / total - 0.508)).toBeLessThan(band);
  });

  it("a fair coin lands the way it started half the time", () => {
    const { same, total } = run(flips, seededRng(2), FAIR);
    expect(Math.abs(same / total - 0.5)).toBeLessThan(band);
  });

  it("the same seed gives the same flips, different seeds different ones", () => {
    const draws = (seed: number) => {
      const rng = seededRng(seed);
      return Array.from({ length: 20 }, rng);
    };
    expect(draws(7)).toEqual(draws(7));
    expect(draws(7)).not.toEqual(draws(8));
    expect(run(5000, seededRng(7)).same).toBe(run(5000, seededRng(7)).same);
  });

  it("keeps the running rate at evenly spaced points, ending on the last flip", () => {
    const { points, same, total } = run(10_000, seededRng(3), STUDY.sameSide, 100);
    expect(points).toHaveLength(100);
    expect(points.at(-1)).toBe(same / total);
    expect(points.every((p) => p >= 0 && p <= 1)).toBe(true);
  });
});

describe("the fair call", () => {
  it("hides a random start, so heads comes up half the time even on the study's coin", () => {
    const rng = seededRng(4);
    let heads = 0;
    const calls = 1_000_000;
    for (let i = 0; i < calls; i++) if (fairCall(rng) === "heads") heads++;
    expect(Math.abs(heads / calls - 0.5)).toBeLessThan(0.002);
  });

  it("returns a side", () => {
    const sides: Side[] = ["heads", "tails"];
    expect(sides).toContain(fairCall(cryptoRng));
  });
});

describe("numbers on the page", () => {
  it("the study's count gives about 2,806 more same-side landings than 50/50", () => {
    expect(extraSameSide(STUDY.flips, STUDY.sameSide)).toBe(2806);
    expect(extraSameSide(10_000, STUDY.sameSide)).toBe(80);
  });

  it("shows rates to one decimal", () => {
    expect(percent(508, 1000)).toBe("50.8%");
    expect(percent(1, 3)).toBe("33.3%");
    expect(percent(0, 0)).toBe("–");
  });

  it("draws from the browser's crypto in [0, 1)", () => {
    for (let i = 0; i < 1000; i++) {
      const x = cryptoRng();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
