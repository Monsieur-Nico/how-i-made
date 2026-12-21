import { describe, expect, it } from "vitest";
import { formatGain, formatLength } from "../src/format";

describe("words for lengths of time", () => {
  it("writes a day's daylight in hours and minutes", () => {
    expect(formatLength(9 * 3_600_000 + 15 * 60_000 + 20_000)).toBe("9 h 15 min");
    expect(formatLength(45 * 60_000)).toBe("45 min");
    expect(formatLength(0)).toBe("0 min");
  });

  it("writes a gain or a loss with its sign, in minutes and seconds", () => {
    expect(formatGain(151_000)).toBe("+2 min 31 s");
    expect(formatGain(-90_400)).toBe("−1 min 30 s");
    expect(formatGain(40_000)).toBe("+40 s");
    expect(formatGain(120_000)).toBe("+2 min");
  });
});
