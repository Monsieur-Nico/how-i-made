/** The inputs <-> the page's query string, so a count can be shared: ?a=65&b=62&v=3&to=85 */

export interface Shared {
  /** One or two parents' ages. */
  ages: number[];
  perYear: number;
  toAge: number;
}

// Opens on the point of the episode: 65, three visits a year, counting to 85 is 60 visits.
export const DEFAULTS: Shared = { ages: [65], perYear: 3, toAge: 85 };

const positive = (value: string | null) => {
  const n = Number(value);
  return value !== null && value !== "" && Number.isFinite(n) && n > 0 ? n : null;
};

export function readInputs(search: string): Shared {
  const q = new URLSearchParams(search);
  const ages = [positive(q.get("a")), positive(q.get("b"))].filter((n): n is number => n !== null).map(Math.round);
  return {
    ages: ages.length ? ages : DEFAULTS.ages,
    perYear: positive(q.get("v")) ?? DEFAULTS.perYear,
    toAge: positive(q.get("to")) ?? DEFAULTS.toAge,
  };
}

export function writeInputs({ ages, perYear, toAge }: Shared): string {
  const q = new URLSearchParams();
  ages.slice(0, 2).forEach((age, i) => q.set(i === 0 ? "a" : "b", String(age)));
  q.set("v", String(perYear));
  q.set("to", String(toAge));
  return `?${q}`;
}
