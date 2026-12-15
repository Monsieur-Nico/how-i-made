import { describe, expect, it } from "vitest";
import { formatCamera, formatCoordinates, formatDevice, formatTaken, mapsLink } from "../src/format";

describe("the location", () => {
  it("shows five decimals, about a metre, with the hemisphere in words", () => {
    expect(formatCoordinates(40.7813, -73.9665)).toBe("40.78130° N, 73.96650° W");
    expect(formatCoordinates(-33.8568, 151.2153)).toBe("33.85680° S, 151.21530° E");
    expect(formatCoordinates(0, 0)).toBe("0.00000° N, 0.00000° E");
  });

  it("links to a map only when the visitor clicks, with the pin at the spot", () => {
    expect(mapsLink(40.7813, -73.9665)).toBe("https://www.openstreetmap.org/?mlat=40.78130&mlon=-73.96650#map=17/40.78130/-73.96650");
  });
});

describe("the time", () => {
  it("reads like a date, to the second", () => {
    expect(formatTaken("2026:11:28 16:42:07")).toBe("Saturday, November 28, 2026 at 4:42:07 PM");
    expect(formatTaken("2025:01:05 00:03:09")).toBe("Sunday, January 5, 2025 at 12:03:09 AM");
  });

  it("leaves an odd value as it is rather than guessing", () => {
    expect(formatTaken("0000:00:00 00:00:00")).toBeUndefined();
    expect(formatTaken("yesterday")).toBeUndefined();
  });
});

describe("the phone", () => {
  it("names the maker once", () => {
    expect(formatDevice({ make: "Apple", model: "iPhone 15" })).toBe("Apple iPhone 15");
    expect(formatDevice({ make: "Google", model: "Google Pixel 9" })).toBe("Google Pixel 9");
    expect(formatDevice({ make: "samsung", model: "Galaxy S25" })).toBe("Samsung Galaxy S25");
    expect(formatDevice({ model: "Pixel 9" })).toBe("Pixel 9");
    expect(formatDevice({ software: "18.1" })).toBeUndefined();
  });
});

describe("the camera settings", () => {
  it("reads as a photographer would say them, each number kept with its unit", () => {
    const nb = (text: string) => text.replace(/(\d) (s|mm)\b|ISO (\d)/g, (_, n, unit, iso) => (iso ? `ISO\u00a0${iso}` : `${n}\u00a0${unit}`));
    expect(formatCamera({ exposure: 1 / 120, fNumber: 1.6, iso: 50, focalLength: 6.1 })).toBe(nb("1/120 s, f/1.6, ISO 50, 6.1 mm"));
    expect(formatCamera({ exposure: 2 })).toBe(nb("2 s"));
    expect(formatCamera({ exposure: 0.4, iso: 800 })).toBe(nb("0.4 s, ISO 800"));
    expect(formatCamera({})).toBeUndefined();
  });
});
