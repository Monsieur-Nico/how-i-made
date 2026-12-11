/**
 * Who pays what. Every amount is in whole cents, so the shares always add up
 * to the bill exactly: no float ever rounds a cent away.
 */
export type Charge = { kind: "percent"; value: number } | { kind: "amount"; cents: number };

export interface Item {
  name: string;
  cents: number;
  /** The people who shared it, as positions in `people`. */
  who: number[];
}

export interface Bill {
  people: string[];
  items: Item[];
  tax: Charge;
  tip: Charge;
  /** Tip on the amount after tax instead of before it. */
  tipOnTotal: boolean;
}

export interface Share {
  name: string;
  food: number;
  tax: number;
  tip: number;
  total: number;
  /** What this person would pay if the bill were split evenly. */
  even: number;
}

export interface Split {
  people: Share[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
  /** Items nobody is marked as having, left out of the bill. */
  unassigned: number;
}

/**
 * Splits `cents` in proportion to `weights`. Each share is rounded down, then the
 * cents left over go one each to the largest remainders, earlier people first on a tie.
 * With equal weights that means: one each, in list order. All-zero weights split evenly.
 */
export function share(cents: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const w = sum > 0 ? weights : weights.map(() => 1);
  const total = sum > 0 ? sum : weights.length;
  const exact = w.map((x) => (cents * x) / total);
  const out = exact.map(Math.floor);
  let left = cents - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    out[i]! += 1;
    left -= 1;
  }
  return out;
}

export const even = (cents: number, people: number) => share(cents, Array(people).fill(1));

const charge = (c: Charge, base: number) =>
  c.kind === "amount" ? c.cents : Math.round((base * c.value) / 100 + 1e-9);

export function split(bill: Bill): Split {
  const n = bill.people.length;
  const food = Array(n).fill(0) as number[];
  let unassigned = 0;
  for (const item of bill.items) {
    const who = [...new Set(item.who)].filter((i) => i >= 0 && i < n).sort((a, b) => a - b);
    if (!who.length) {
      unassigned += item.cents;
      continue;
    }
    share(item.cents, who.map(() => 1)).forEach((c, k) => (food[who[k]!]! += c));
  }
  const subtotal = food.reduce((a, b) => a + b, 0);
  const tax = charge(bill.tax, subtotal);
  const tip = charge(bill.tip, bill.tipOnTotal ? subtotal + tax : subtotal);
  const total = subtotal + tax + tip;
  const taxes = share(tax, food);
  const tips = share(tip, food);
  const evens = even(total, n);
  return {
    people: bill.people.map((name, i) => {
      const t = food[i]! + taxes[i]! + tips[i]!;
      return { name, food: food[i]!, tax: taxes[i]!, tip: tips[i]!, total: t, even: evens[i]! };
    }),
    subtotal,
    tax,
    tip,
    total,
    unassigned,
  };
}

/** "12", "$12.5", "12,50" or "1,250.00" → cents; null when it isn't a price. */
export function parseMoney(text: string): number | null {
  let s = text.trim().replace(/^\$/, "").trim();
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(",", ".");
  else s = s.replace(/,(?=\d{3}\b)/g, "");
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** "8" or "8.875%" → 8.875; null when it isn't a number. */
export function parsePercent(text: string): number | null {
  const s = text.trim().replace(/%$/, "").trim();
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : null;
}

export const money = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
