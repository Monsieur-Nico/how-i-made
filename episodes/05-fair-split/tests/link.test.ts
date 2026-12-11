import { describe, expect, it } from "vitest";
import { decodeBill, encodeBill } from "../src/link";
import type { Bill } from "../src/split";

const bill: Bill = {
  people: ["Sam", "Zoë & Ana", "Jo"],
  items: [
    { name: "Salad", cents: 1200, who: [0] },
    { name: "Wine #2", cents: 3000, who: [1, 2] },
  ],
  tax: { kind: "percent", value: 8.875 },
  tip: { kind: "amount", cents: 1500 },
  tipOnTotal: true,
};

describe("the bill in the link", () => {
  it("comes back exactly as it was sent", () => {
    expect(decodeBill(encodeBill(bill))).toEqual(bill);
  });

  it("is safe to put after # in a URL", () => {
    expect(encodeBill(bill)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("ignores a broken or tampered link", () => {
    expect(decodeBill("")).toBeNull();
    expect(decodeBill("not-a-bill")).toBeNull();
    expect(decodeBill(encodeBill(bill).slice(0, 10))).toBeNull();
    const bad = btoa(JSON.stringify({ v: 1, p: ["A"], i: [["x", -5, [0]]], t: [0, 8], g: [0, 18], o: 0 }));
    expect(decodeBill(bad)).toBeNull();
    const outOfRange = btoa(JSON.stringify({ v: 1, p: ["A"], i: [["x", 5, [3]]], t: [0, 8], g: [0, 18], o: 0 }));
    expect(decodeBill(outOfRange)).toBeNull();
  });
});
