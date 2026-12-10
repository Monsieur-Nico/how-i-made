import { describe, expect, it } from "vitest";
import { visitsLeft } from "../src/visits";

describe("visitsLeft", () => {
  it("counts 60 visits for a 65-year-old seen 3 times a year, counting to 85", () => {
    expect(visitsLeft({ age: 65, perYear: 3, toAge: 85 })).toEqual({ ok: true, years: 20, visits: 60, oneMore: 80 });
  });

  it("handles visits less often than once a year", () => {
    // Every other year for 30 years: 15 visits; once more a year makes it 1.5 a year: 45.
    expect(visitsLeft({ age: 55, perYear: 0.5, toAge: 85 })).toEqual({ ok: true, years: 30, visits: 15, oneMore: 45 });
  });

  it("rounds to whole visits", () => {
    expect(visitsLeft({ age: 70, perYear: 2.5, toAge: 85 })).toMatchObject({ visits: 38 });
  });

  it("has nothing to count at or past the end age, and says so instead of 0", () => {
    expect(visitsLeft({ age: 85, perYear: 3, toAge: 85 })).toEqual({ ok: false, reason: "past-end" });
    expect(visitsLeft({ age: 90, perYear: 3, toAge: 85 })).toEqual({ ok: false, reason: "past-end" });
  });

  it("needs an age and at least some visits", () => {
    expect(visitsLeft({ age: 0, perYear: 3, toAge: 85 })).toEqual({ ok: false, reason: "missing" });
    expect(visitsLeft({ age: 65, perYear: 0, toAge: 85 })).toEqual({ ok: false, reason: "missing" });
    expect(visitsLeft({ age: Number.NaN, perYear: 3, toAge: 85 })).toEqual({ ok: false, reason: "missing" });
  });
});
