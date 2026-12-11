/** The whole bill packed into the part of the link after #, so it can be sent to the group chat. */
import type { Bill, Charge } from "./split";

type Packed = { v: 1; p: string[]; i: [string, number, number[]][]; t: [0 | 1, number]; g: [0 | 1, number]; o: 0 | 1 };

const pack = (c: Charge): [0 | 1, number] => (c.kind === "percent" ? [0, c.value] : [1, c.cents]);
const unpack = ([k, n]: [number, number]): Charge | null => {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  if (k === 0) return { kind: "percent", value: n };
  if (k === 1 && Number.isInteger(n)) return { kind: "amount", cents: n };
  return null;
};

const toBase64Url = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (s: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export function encodeBill(bill: Bill): string {
  const packed: Packed = {
    v: 1,
    p: bill.people,
    i: bill.items.map((i) => [i.name, i.cents, i.who]),
    t: pack(bill.tax),
    g: pack(bill.tip),
    o: bill.tipOnTotal ? 1 : 0,
  };
  return toBase64Url(JSON.stringify(packed));
}

export function decodeBill(text: string): Bill | null {
  try {
    const d = JSON.parse(fromBase64Url(text)) as Packed;
    if (d.v !== 1 || !Array.isArray(d.p) || !Array.isArray(d.i) || !d.p.every((p) => typeof p === "string")) return null;
    const n = d.p.length;
    const items = d.i.map(([name, cents, who]) => {
      const ok =
        typeof name === "string" &&
        Number.isInteger(cents) &&
        cents >= 0 &&
        Array.isArray(who) &&
        who.every((w) => Number.isInteger(w) && w >= 0 && w < n);
      return ok ? { name, cents, who } : null;
    });
    const tax = unpack(d.t);
    const tip = unpack(d.g);
    if (items.includes(null) || !tax || !tip) return null;
    return { people: d.p, items: items as Bill["items"], tax, tip, tipOnTotal: d.o === 1 };
  } catch {
    return null;
  }
}
