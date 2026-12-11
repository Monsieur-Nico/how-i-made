import { describe, expect, it } from "vitest";
import { even, parseMoney, parsePercent, share, split, type Bill } from "../src/split";

/** The dinner the page opens on: Sam had a salad, Alex had steak and three drinks. */
const dinner: Bill = {
  people: ["Sam", "Alex", "Jo", "Kim"],
  items: [
    { name: "Salad", cents: 1200, who: [0] },
    { name: "Steak", cents: 3400, who: [1] },
    { name: "Drinks", cents: 2400, who: [1] },
    { name: "Pasta", cents: 1800, who: [2] },
    { name: "Drink", cents: 800, who: [2] },
    { name: "Burger", cents: 1600, who: [3] },
    { name: "Drink", cents: 800, who: [3] },
  ],
  tax: { kind: "percent", value: 8 },
  tip: { kind: "percent", value: 18 },
  tipOnTotal: false,
};

describe("share", () => {
  it("splits cents in proportion and never loses one", () => {
    expect(share(1000, [1, 1, 1])).toEqual([334, 333, 333]);
    expect(share(100, [1, 3])).toEqual([25, 75]);
    expect(share(7, [0, 0])).toEqual([4, 3]);
  });

  it("gives leftover cents of an even share one each, in list order", () => {
    expect(share(1001, [1, 1, 1, 1])).toEqual([251, 250, 250, 250]);
    expect(share(1003, [1, 1, 1, 1])).toEqual([251, 251, 251, 250]);
  });
});

describe("split", () => {
  it("charges Sam for the salad only, plus tax and tip on it", () => {
    const result = split(dinner);
    expect(result.subtotal).toBe(12000);
    expect(result.tax).toBe(960);
    expect(result.tip).toBe(2160);
    expect(result.total).toBe(15120);
    expect(result.people.map((p) => p.total)).toEqual([1512, 7308, 3276, 3024]);
    expect(result.people.map((p) => p.even)).toEqual([3780, 3780, 3780, 3780]);
    expect(result.people[0]!.total - result.people[0]!.even).toBe(-2268);
  });

  it("splits a shared item only among the people who had it", () => {
    const wine = { ...dinner, items: [...dinner.items, { name: "Wine", cents: 3000, who: [1, 2, 3] }] };
    const result = split(wine);
    expect(result.total).toBe(18900);
    expect(result.people[0]!.total).toBe(1512);
    expect(result.people[0]!.even).toBe(4725);
    expect(result.people[0]!.even - result.people[0]!.total).toBe(3213);
    expect(result.people[1]!.food).toBe(5800 + 1000);
  });

  it("puts the tip on the total when asked", () => {
    const result = split({ ...dinner, tipOnTotal: true });
    expect(result.tip).toBe(Math.round(12960 * 0.18));
  });

  it("takes tax and tip as amounts too", () => {
    const result = split({ ...dinner, tax: { kind: "amount", cents: 1000 }, tip: { kind: "amount", cents: 2001 } });
    expect(result.tax).toBe(1000);
    expect(result.tip).toBe(2001);
    expect(result.people.reduce((s, p) => s + p.total, 0)).toBe(12000 + 1000 + 2001);
  });

  it("shares a fixed tax evenly when nothing is ordered yet", () => {
    const result = split({ ...dinner, items: [], tax: { kind: "amount", cents: 400 } });
    expect(result.people.map((p) => p.tax)).toEqual([100, 100, 100, 100]);
  });

  it("ignores an item nobody had, so it is not charged to anyone", () => {
    const result = split({ ...dinner, items: [{ name: "Bread", cents: 500, who: [] }] });
    expect(result.subtotal).toBe(0);
    expect(result.unassigned).toBe(500);
  });

  it("always adds up to the bill, to the cent, over many random bills", () => {
    let seed = 42;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % n;
    };
    for (let run = 0; run < 2000; run++) {
      const n = 1 + rand(8);
      const people = Array.from({ length: n }, (_, i) => `P${i}`);
      const items = Array.from({ length: rand(12) }, () => {
        const who = people.map((_, i) => i).filter(() => rand(2) === 1);
        return { name: "x", cents: rand(10000), who: who.length ? who : [rand(n)] };
      });
      const bill: Bill = {
        people,
        items,
        tax: rand(2) ? { kind: "percent", value: rand(2000) / 100 } : { kind: "amount", cents: rand(3000) },
        tip: rand(2) ? { kind: "percent", value: rand(3000) / 100 } : { kind: "amount", cents: rand(5000) },
        tipOnTotal: rand(2) === 1,
      };
      const result = split(bill);
      const sum = (k: "food" | "tax" | "tip" | "total" | "even") => result.people.reduce((s, p) => s + p[k], 0);
      expect(result.subtotal).toBe(items.reduce((s, i) => s + i.cents, 0));
      expect(sum("food")).toBe(result.subtotal);
      expect(sum("tax")).toBe(result.tax);
      expect(sum("tip")).toBe(result.tip);
      expect(sum("total")).toBe(result.total);
      expect(sum("even")).toBe(result.total);
      expect(result.total).toBe(result.subtotal + result.tax + result.tip);
      for (const p of result.people) expect(Number.isInteger(p.total) && p.total >= 0).toBe(true);
    }
  });
});

describe("even", () => {
  it("splits evenly, the extra cents going first in the list", () => {
    expect(even(1000, 3)).toEqual([334, 333, 333]);
    expect(even(0, 2)).toEqual([0, 0]);
  });
});

describe("parsing what people type", () => {
  it("reads prices into cents", () => {
    expect(parseMoney("12")).toBe(1200);
    expect(parseMoney("$12.5")).toBe(1250);
    expect(parseMoney(" 8.99 ")).toBe(899);
    expect(parseMoney("12,50")).toBe(1250);
    expect(parseMoney("1,250.00")).toBe(125000);
    expect(parseMoney("0.1")).toBe(10);
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("-3")).toBeNull();
    expect(parseMoney("1.234")).toBeNull();
  });

  it("reads percentages", () => {
    expect(parsePercent("8")).toBe(8);
    expect(parsePercent("8.875%")).toBe(8.875);
    expect(parsePercent("")).toBeNull();
    expect(parsePercent("x")).toBeNull();
  });
});
