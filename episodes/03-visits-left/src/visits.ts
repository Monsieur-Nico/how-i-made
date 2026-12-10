/** How many more visits, at the visitor's own pace, until the age they chose to count to. No browser code. */

export interface Inputs {
  /** The parent's age now, in whole years. */
  age: number;
  /** Visits a year; 0.5 means every other year. */
  perYear: number;
  /** The age to count to: the visitor's own assumption, not a prediction. */
  toAge: number;
}

export type Visits =
  | { ok: true; years: number; visits: number; /** Visits left with one more visit a year. */ oneMore: number }
  | { ok: false; reason: "missing" | "past-end" };

export function visitsLeft({ age, perYear, toAge }: Inputs): Visits {
  if (!(age > 0) || !(perYear > 0) || !(toAge > 0)) return { ok: false, reason: "missing" };
  const years = toAge - age;
  if (years <= 0) return { ok: false, reason: "past-end" };
  return { ok: true, years, visits: Math.round(years * perYear), oneMore: Math.round(years * (perYear + 1)) };
}
