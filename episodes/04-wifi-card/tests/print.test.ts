import { describe, expect, it } from "vitest";
import { printMethod } from "../src/print";

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ipad = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const android = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

describe("the Print button", () => {
  it("opens the share sheet on iPhone and iPad, where Safari blocks a page that prints twice", () => {
    expect(printMethod({ ua: iphone, touchPoints: 5, canShareFiles: true })).toBe("share");
    expect(printMethod({ ua: ipad, touchPoints: 5, canShareFiles: true })).toBe("share");
  });

  it("prints the A6 card everywhere else", () => {
    expect(printMethod({ ua: android, touchPoints: 5, canShareFiles: true })).toBe("print");
    // A Mac has no touch screen.
    expect(printMethod({ ua: ipad, touchPoints: 0, canShareFiles: true })).toBe("print");
  });

  it("falls back to printing on an iPhone too old to share files", () => {
    expect(printMethod({ ua: iphone, touchPoints: 5, canShareFiles: false })).toBe("print");
  });
});
