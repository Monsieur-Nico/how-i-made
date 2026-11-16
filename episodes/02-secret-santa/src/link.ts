export type Gift = { event: string; budget: string; date: string; giver: string; receiver: string };

const PREFIX = "gift=";

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/** Encoded, not encrypted: it keeps the name out of sight, not out of reach. */
export function encodeGift(gift: Gift): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(gift)));
}

export function decodeGift(encoded: string): Gift | null {
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(fromBase64Url(encoded)));
    if (typeof value !== "object" || value === null) return null;
    const g = value as Record<string, unknown>;
    const fields = ["event", "budget", "date", "giver", "receiver"] as const;
    if (!fields.every((f) => typeof g[f] === "string")) return null;
    if (!(g.giver as string).trim() || !(g.receiver as string).trim()) return null;
    return { event: g.event, budget: g.budget, date: g.date, giver: g.giver, receiver: g.receiver } as Gift;
  } catch {
    return null;
  }
}

/** The page's own address with the gift after the #, which browsers never send to a server. */
export function giftLink(pageUrl: string, gift: Gift): string {
  return `${pageUrl.split("#")[0]}#${PREFIX}${encodeGift(gift)}`;
}

/** Reads a gift from a location hash such as "#gift=...". */
export function giftFromHash(hash: string): Gift | null {
  const body = hash.replace(/^#/, "");
  return body.startsWith(PREFIX) ? decodeGift(body.slice(PREFIX.length)) : null;
}
