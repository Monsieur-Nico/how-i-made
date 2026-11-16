import { describe, expect, it } from "vitest";
import { draw, type Exclusion } from "../src/draw";

/** A small seeded generator, so a failing draw can be replayed. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const six = ["Ana", "Ben", "Cleo", "Dev", "Eli", "Fay"];

function pairsOf(names: string[], exclusions: Exclusion[] = [], seed = 1) {
  const result = draw(names, exclusions, seeded(seed));
  if (!result.ok) throw new Error(`draw failed: ${result.reason}`);
  return result.pairs;
}

describe("draw", () => {
  it("never gives anyone their own name, and everyone gives and receives exactly once", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const pairs = pairsOf(six, [], seed);
      expect([...pairs.keys()].sort()).toEqual([...six].sort());
      expect([...pairs.values()].sort()).toEqual([...six].sort());
      for (const [giver, receiver] of pairs) expect(receiver).not.toBe(giver);
    }
  });

  it("never pairs two people who can't get each other, in either direction", () => {
    const rules: Exclusion[] = [
      ["Ana", "Ben"],
      ["Cleo", "Dev"],
    ];
    for (let seed = 1; seed <= 200; seed++) {
      const pairs = pairsOf(six, rules, seed);
      for (const [a, b] of rules) {
        expect(pairs.get(a)).not.toBe(b);
        expect(pairs.get(b)).not.toBe(a);
      }
    }
  });

  it("names who is stuck when the rules make a draw impossible", () => {
    const result = draw(["Ana", "Ben", "Cleo"], [["Ana", "Ben"], ["Ana", "Cleo"]], seeded(1));
    expect(result).toEqual({ ok: false, reason: "impossible", who: "Ana" });
  });

  it("refuses fewer than 3 names", () => {
    expect(draw(["Ana", "Ben"], [], seeded(1))).toEqual({ ok: false, reason: "too-few" });
  });

  it("refuses the same name twice, whatever the case or spacing", () => {
    expect(draw(["Ana", " ana ", "Ben"], [], seeded(1))).toEqual({ ok: false, reason: "duplicate-names", who: "ana" });
  });

  it("ignores blank lines and trims names", () => {
    const pairs = pairsOf(["  Ana ", "", "Ben", "Cleo  "]);
    expect([...pairs.keys()].sort()).toEqual(["Ana", "Ben", "Cleo"]);
  });

  it("gives the same draw for the same seed", () => {
    expect([...pairsOf(six, [], 42)]).toEqual([...pairsOf(six, [], 42)]);
  });

  it("works with a rule that names someone not in the list", () => {
    expect(pairsOf(["Ana", "Ben", "Cleo"], [["Ana", "Zed"]]).size).toBe(3);
  });
});
