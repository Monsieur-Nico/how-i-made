import { describe, expect, it } from "vitest";
import { packsFromSearch, packsToSearch } from "../src/share";

describe("share links", () => {
  it("writes packs as readable query parameters", () => {
    const search = packsToSearch([
      { priceCents: 240, size: 500, unit: "g", count: 1 },
      { priceCents: 600, size: 1.2, unit: "kg", count: 1 },
      { priceCents: 300, size: 150, unit: "g", count: 3 },
    ]);
    expect(search).toBe("?p=2.40_500g&p=6.00_1.2kg&p=3.00_3x150g");
  });

  it("reads back what it wrote", () => {
    const packs = [
      { priceCents: 199, size: 1.5, unit: "l" as const, count: 1 },
      { priceCents: 1000, size: 30, unit: "item" as const, count: 1 },
      { priceCents: 450, size: 12, unit: "floz" as const, count: 6 },
    ];
    expect(packsFromSearch(packsToSearch(packs))).toEqual(packs);
  });

  it("skips incomplete packs when writing", () => {
    expect(packsToSearch([{ priceCents: 240, size: 500, unit: "g", count: 1 }, { priceCents: 0, size: 0, unit: "g", count: 1 }])).toBe(
      "?p=2.40_500g",
    );
  });

  it("returns null without packs, and drops broken ones", () => {
    expect(packsFromSearch("")).toBeNull();
    expect(packsFromSearch("?p=nonsense")).toBeNull();
    expect(packsFromSearch("?p=2.40_500g&p=junk&p=6_1.2kg")).toEqual([
      { priceCents: 240, size: 500, unit: "g", count: 1 },
      { priceCents: 600, size: 1.2, unit: "kg", count: 1 },
    ]);
  });
});
