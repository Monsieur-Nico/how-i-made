import { describe, expect, it } from "vitest";
import { decodeGift, encodeGift, giftLink, type Gift } from "../src/link";

const gift: Gift = { event: "Office party", budget: "$25", date: "Dec 19", giver: "José", receiver: "李雷" };

describe("gift links", () => {
  it("round-trips a gift, including accents and non-Latin names", () => {
    expect(decodeGift(encodeGift(gift))).toEqual(gift);
  });

  it("only uses characters that are safe in a URL", () => {
    expect(encodeGift(gift)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("does not show the receiver's name in the link", () => {
    expect(encodeGift({ ...gift, receiver: "Cleo" })).not.toContain("Cleo");
  });

  it("builds a link on the page's own address, after the #", () => {
    const link = giftLink("https://example.com/santa/?x=1#old", gift);
    expect(link.startsWith("https://example.com/santa/?x=1#gift=")).toBe(true);
    expect(decodeGift(link.split("#gift=")[1]!)).toEqual(gift);
  });

  it("returns null for anything broken", () => {
    expect(decodeGift("")).toBeNull();
    expect(decodeGift("%%%")).toBeNull();
    expect(decodeGift("bm90IGpzb24")).toBeNull(); // "not json"
    expect(decodeGift(encodeGift({ ...gift, giver: "" }))).toBeNull();
  });
});
