import { describe, expect, it } from "vitest";
import { compare, parsePrice, type Pack } from "../src/compare";

const pack = (priceCents: number, size: number, unit: Pack["unit"], count = 1): Pack => ({ priceCents, size, unit, count });

describe("parsePrice", () => {
  it.each([
    ["2.40", 240],
    ["$2.40", 240],
    ["2,40", 240],
    ["6", 600],
    [" 12.5 ", 1250],
    ["1,299.99", 129999],
    ["1.299,99", 129999],
    ["€3,99", 399],
  ])("reads %s as %i cents", (text, cents) => {
    expect(parsePrice(text)).toBe(cents);
  });

  it.each(["", "abc", "-2", "0", "1.2.3"])("rejects %j", (text) => {
    expect(parsePrice(text)).toBeNull();
  });
});

describe("compare", () => {
  it("finds the smaller pack cheaper in the default comparison", () => {
    const result = compare([pack(240, 500, "g"), pack(600, 1.2, "kg")]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.kind).toBe("weight");
    expect(result.best).toBe(0);
    expect(result.rows[0]!.perCents).toBeCloseTo(48);
    expect(result.rows[1]!.perCents).toBeCloseTo(50);
    expect(result.rows[1]!.morePct).toBeCloseTo(4.1667, 3);
    expect(result.rows[0]!.morePct).toBe(0);
    expect(result.biggest).toBe(1);
  });

  it("counts every pack in a multipack", () => {
    // 3 × 150 g for $3.00 is 450 g: 66.7¢ per 100 g, against 500 g for $3.50: 70¢.
    const result = compare([pack(300, 150, "g", 3), pack(350, 500, "g")]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.best).toBe(0);
    expect(result.biggest).toBe(1);
  });

  it("converts between units of the same kind", () => {
    // 1 lb = 453.6 g for $4.00 is 88.2¢ per 100 g; 500 g for $4.50 is 90¢.
    const result = compare([pack(400, 1, "lb"), pack(450, 500, "g")]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.best).toBe(0);
    expect(result.rows[0]!.perCents).toBeCloseTo(88.18, 2);
  });

  it("compares litres with millilitres", () => {
    const result = compare([pack(199, 1.5, "l"), pack(99, 500, "ml")]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.kind).toBe("volume");
    expect(result.best).toBe(0);
    expect(result.rows[1]!.morePct).toBeCloseTo(49.25, 1);
  });

  it("shows prices per ounce when every pack is in ounces or pounds", () => {
    const result = compare([pack(300, 16, "oz"), pack(500, 2, "lb")]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.per).toBe("oz");
    expect(result.rows[0]!.perCents).toBeCloseTo(18.75);
    expect(result.rows[1]!.perCents).toBeCloseTo(15.625);
    expect(result.best).toBe(1);
  });

  it("compares items one by one", () => {
    const result = compare([pack(450, 12, "item"), pack(1000, 30, "item")]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.per).toBe("item");
    expect(result.best).toBe(1);
  });

  it("has no winner when two packs cost the same per unit", () => {
    const result = compare([pack(200, 500, "g"), pack(400, 1, "kg")]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.best).toBeNull();
    expect(result.rows.map((r) => r?.morePct)).toEqual([0, 0]);
  });

  it("refuses to compare weight with volume", () => {
    expect(compare([pack(200, 500, "g"), pack(200, 500, "ml")])).toEqual({ ok: false, reason: "mixed-kinds" });
  });

  it("needs two complete packs", () => {
    expect(compare([pack(200, 500, "g")])).toEqual({ ok: false, reason: "too-few" });
    expect(compare([pack(200, 500, "g"), pack(0, 500, "g")])).toEqual({ ok: false, reason: "too-few" });
    expect(compare([pack(200, 500, "g"), pack(200, 0, "g")])).toEqual({ ok: false, reason: "too-few" });
  });

  it("skips incomplete packs instead of failing", () => {
    const result = compare([pack(240, 500, "g"), pack(0, 0, "g"), pack(600, 1.2, "kg")]);
    if (!result.ok) throw new Error(result.reason);
    expect(result.rows[1]).toBeNull();
    expect(result.best).toBe(0);
    expect(result.biggest).toBe(2);
  });
});
