import { describe, expect, it } from "vitest";
import { escapeField, wifiPayload } from "../src/wifi";

describe("the Wi-Fi QR payload", () => {
  it("writes a WPA network the way phone cameras read it", () => {
    expect(wifiPayload({ ssid: "Guest Wi-Fi", password: "sunny-otter-42", security: "WPA", hidden: false })).toBe(
      "WIFI:T:WPA;S:Guest Wi-Fi;P:sunny-otter-42;;",
    );
  });

  it("escapes every character that has a meaning in the format", () => {
    expect(escapeField(`a\\b;c,d:e"f`)).toBe(`a\\\\b\\;c\\,d\\:e\\"f`);
    expect(escapeField("plain-text 42")).toBe("plain-text 42");
  });

  it("escapes the password and the network name", () => {
    expect(wifiPayload({ ssid: "Café;Bar", password: `sun;ny"otter`, security: "WPA", hidden: false })).toBe(
      `WIFI:T:WPA;S:Café\\;Bar;P:sun\\;ny\\"otter;;`,
    );
  });

  it("escapes the backslash first, so an escape is never escaped twice", () => {
    expect(escapeField(`\\;`)).toBe(`\\\\\\;`);
  });

  it("leaves the password out of an open network", () => {
    expect(wifiPayload({ ssid: "Lobby", password: "ignored", security: "nopass", hidden: false })).toBe(
      "WIFI:T:nopass;S:Lobby;;",
    );
  });

  it("writes WEP networks", () => {
    expect(wifiPayload({ ssid: "Old router", password: "12345", security: "WEP", hidden: false })).toBe(
      "WIFI:T:WEP;S:Old router;P:12345;;",
    );
  });

  it("marks a hidden network, and only then", () => {
    expect(wifiPayload({ ssid: "Attic", password: "pass-word", security: "WPA", hidden: true })).toBe(
      "WIFI:T:WPA;S:Attic;P:pass-word;H:true;;",
    );
  });

  it("makes nothing without a network name", () => {
    expect(wifiPayload({ ssid: "", password: "x", security: "WPA", hidden: false })).toBeNull();
    expect(wifiPayload({ ssid: "   ", password: "x", security: "WPA", hidden: false })).toBeNull();
  });
});
