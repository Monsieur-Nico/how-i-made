import { describe, expect, it } from "vitest";
import { DEFAULTS, readInputs, writeInputs } from "../src/share";

describe("share links", () => {
  it("writes the inputs as short query parameters", () => {
    expect(writeInputs({ ages: [65, 62], perYear: 3, toAge: 85 })).toBe("?a=65&b=62&v=3&to=85");
    expect(writeInputs({ ages: [70], perYear: 0.5, toAge: 90 })).toBe("?a=70&v=0.5&to=90");
  });

  it("reads back what it wrote", () => {
    const inputs = { ages: [65, 62], perYear: 3, toAge: 85 };
    expect(readInputs(writeInputs(inputs))).toEqual(inputs);
  });

  it("falls back to the defaults for anything missing or broken", () => {
    expect(readInputs("")).toEqual(DEFAULTS);
    expect(readInputs("?a=abc&v=-2&to=85")).toEqual(DEFAULTS);
    expect(readInputs("?a=70")).toEqual({ ...DEFAULTS, ages: [70] });
  });

  it("opens on 65, three visits a year, counting to 85", () => {
    expect(DEFAULTS).toEqual({ ages: [65], perYear: 3, toAge: 85 });
  });
});
