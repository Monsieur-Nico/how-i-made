/** Compare packs by what you pay per 100 g, 100 ml, ounce or item. No browser code. */

export type Unit = "g" | "kg" | "oz" | "lb" | "ml" | "l" | "floz" | "item";
export type Kind = "weight" | "volume" | "count";
/** What the unit price is shown per. */
export type Per = "100g" | "100ml" | "oz" | "floz" | "item";

export interface Pack {
  /** Price of the whole pack, in cents. 0 means not filled in. */
  priceCents: number;
  /** Size of one pack in `unit`. */
  size: number;
  unit: Unit;
  /** Packs in a multipack ("3 × 150 g"); 1 for a single pack. */
  count: number;
}

export const UNITS: Record<Unit, { kind: Kind; base: number; label: string }> = {
  g: { kind: "weight", base: 1, label: "g" },
  kg: { kind: "weight", base: 1000, label: "kg" },
  oz: { kind: "weight", base: 28.349523125, label: "oz" },
  lb: { kind: "weight", base: 453.59237, label: "lb" },
  ml: { kind: "volume", base: 1, label: "ml" },
  l: { kind: "volume", base: 1000, label: "l" },
  floz: { kind: "volume", base: 29.5735295625, label: "fl oz" },
  item: { kind: "count", base: 1, label: "items" },
};

/** Size of one "per" in base units (grams, millilitres, items). */
const PER_BASE: Record<Per, number> = { "100g": 100, "100ml": 100, oz: UNITS.oz.base, floz: UNITS.floz.base, item: 1 };

export interface Row {
  /** Price per `per`, in cents (not rounded). */
  perCents: number;
  /** How much more this pack costs per unit than the cheapest, in percent. 0 for the cheapest. */
  morePct: number;
}

export type Comparison =
  | {
      ok: true;
      kind: Kind;
      per: Per;
      /** One row per pack, null for a pack that isn't filled in. */
      rows: (Row | null)[];
      /** Index of the cheapest pack per unit, or null when the cheapest ones tie. */
      best: number | null;
      /** Index of the pack with the most in it. */
      biggest: number;
    }
  | { ok: false; reason: "too-few" | "mixed-kinds" };

/** Two unit prices this close count as the same (float noise from unit conversions). */
const SAME = 1e-9;

export function compare(packs: Pack[]): Comparison {
  const filled = packs.map((p) => p.priceCents > 0 && p.size > 0 && p.count >= 1 && Number.isFinite(p.size));
  const used = packs.filter((_, i) => filled[i]);
  if (used.length < 2) return { ok: false, reason: "too-few" };

  const kinds = new Set(used.map((p) => UNITS[p.unit].kind));
  if (kinds.size > 1) return { ok: false, reason: "mixed-kinds" };
  const kind = [...kinds][0]!;

  const per: Per =
    kind === "count"
      ? "item"
      : kind === "weight"
        ? used.every((p) => p.unit === "oz" || p.unit === "lb")
          ? "oz"
          : "100g"
        : used.every((p) => p.unit === "floz")
          ? "floz"
          : "100ml";

  const amount = (p: Pack) => p.size * p.count * UNITS[p.unit].base;
  const perCents = packs.map((p, i) => (filled[i] ? (p.priceCents / amount(p)) * PER_BASE[per] : Infinity));

  const lowest = Math.min(...perCents);
  const atLowest = perCents.filter((c) => Math.abs(c - lowest) <= lowest * SAME).length;

  let biggest = -1;
  packs.forEach((p, i) => {
    if (filled[i] && (biggest < 0 || amount(p) > amount(packs[biggest]!))) biggest = i;
  });

  return {
    ok: true,
    kind,
    per,
    rows: perCents.map((c, i) => {
      if (!filled[i]) return null;
      const more = ((c - lowest) / lowest) * 100;
      return { perCents: c, morePct: Math.abs(c - lowest) <= lowest * SAME ? 0 : more };
    }),
    best: atLowest === 1 ? perCents.indexOf(lowest) : null,
    biggest,
  };
}

/**
 * Reads a price as typed on a phone: "2.40", "$2.40", "2,40", "1,299.99", "1.299,99".
 * The last separator is the decimal point when one or two digits follow it.
 */
export function parsePrice(text: string): number | null {
  const s = text.replace(/[^\d.,-]/g, "");
  if (!s || s.includes("-")) return null;
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let whole = s;
  let frac = "";
  if (last >= 0 && /^\d{1,2}$/.test(s.slice(last + 1))) {
    whole = s.slice(0, last);
    frac = s.slice(last + 1);
  }
  // Thousands separators: groups of exactly three digits.
  if (!/^\d{1,3}([.,]\d{3})*$|^\d+$/.test(whole)) return null;
  const cents = Number(whole.replace(/[.,]/g, "")) * 100 + Number(frac.padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

/** Reads a size: "500", "1.2", "1,5". */
export function parseSize(text: string): number {
  const n = Number(text.trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
