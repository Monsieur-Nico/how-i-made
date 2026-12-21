import { describe, expect, it } from "vitest";
import { installMode } from "../src/install";

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ipad = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const android = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

describe("install offer", () => {
  it("shows nothing once the page is running as an installed app", () => {
    expect(installMode({ ua: android, standalone: true, touchPoints: 5 })).toBe("hidden");
    expect(installMode({ ua: iphone, standalone: true, touchPoints: 5 })).toBe("hidden");
  });

  it("explains Add to Home Screen on iPhone and iPad, which have no install prompt", () => {
    expect(installMode({ ua: iphone, standalone: false, touchPoints: 5 })).toBe("ios-hint");
    // iPadOS reports itself as a Mac, but a Mac has no touch screen.
    expect(installMode({ ua: ipad, standalone: false, touchPoints: 5 })).toBe("ios-hint");
    expect(installMode({ ua: ipad, standalone: false, touchPoints: 0 })).toBe("prompt");
  });

  it("waits for the browser's own install prompt everywhere else", () => {
    expect(installMode({ ua: android, standalone: false, touchPoints: 5 })).toBe("prompt");
  });
});
