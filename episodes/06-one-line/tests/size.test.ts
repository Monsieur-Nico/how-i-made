import { describe, expect, it } from "vitest";
import { metres, printedLength, workingSize } from "../src/size";

describe("working size", () => {
  it("shrinks the long side to the limit and keeps the shape", () => {
    expect(workingSize(600, 894, 420)).toEqual({ w: 282, h: 420 });
    expect(workingSize(4000, 3000, 420)).toEqual({ w: 420, h: 315 });
  });

  it("never enlarges a small picture", () => {
    expect(workingSize(200, 100, 420)).toEqual({ w: 200, h: 100 });
  });
});

describe("the line printed on A4", () => {
  it("fits the picture inside the page's margins", () => {
    // A tall picture is limited by the page's height: 277 mm for 277 px, so 1 px = 1 mm.
    expect(printedLength(1000, 100, 277)).toBeCloseTo(1);
    // A wide one by its width: 190 mm for 380 px, so 1 px = 0.5 mm.
    expect(printedLength(1000, 380, 100)).toBeCloseTo(0.5);
  });

  it("reads in metres with one decimal", () => {
    expect(metres(14.237)).toBe("14.2 m");
    expect(metres(3)).toBe("3.0 m");
    expect(metres(1234.5)).toBe("1,234.5 m");
  });
});
