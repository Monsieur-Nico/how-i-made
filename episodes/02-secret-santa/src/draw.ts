export type Exclusion = [string, string];

export type DrawResult =
  | { ok: true; pairs: Map<string, string> } // giver -> receiver
  | { ok: false; reason: "too-few" | "duplicate-names" | "impossible"; who?: string };

const key = (name: string) => name.trim().toLowerCase();

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Gives everyone one person to buy for: nobody gets themselves, nobody gets someone
 * they are ruled out from (in either direction), and everyone is bought for exactly once.
 */
export function draw(names: string[], exclusions: Exclusion[], random: () => number = Math.random): DrawResult {
  const people = names.map((n) => n.trim()).filter(Boolean);
  if (people.length < 3) return { ok: false, reason: "too-few" };

  const seen = new Set<string>();
  for (const p of people) {
    if (seen.has(key(p))) return { ok: false, reason: "duplicate-names", who: p };
    seen.add(key(p));
  }

  const blocked = new Set(exclusions.flatMap(([a, b]) => [`${key(a)}|${key(b)}`, `${key(b)}|${key(a)}`]));
  const allowed = (giver: string, receiver: string) =>
    key(giver) !== key(receiver) && !blocked.has(`${key(giver)}|${key(receiver)}`);

  const options = new Map(people.map((g) => [g, shuffle(people.filter((r) => allowed(g, r)), random)]));
  const stuck = people.find((g) => options.get(g)!.length === 0);
  if (stuck) return { ok: false, reason: "impossible", who: stuck };

  // Most constrained giver first, so a dead end is found early instead of after a long search.
  const givers = shuffle(people, random).sort((a, b) => options.get(a)!.length - options.get(b)!.length);
  const pairs = new Map<string, string>();
  const taken = new Set<string>();

  const place = (i: number): boolean => {
    if (i === givers.length) return true;
    const giver = givers[i]!;
    for (const receiver of options.get(giver)!) {
      if (taken.has(receiver)) continue;
      pairs.set(giver, receiver);
      taken.add(receiver);
      if (place(i + 1)) return true;
      pairs.delete(giver);
      taken.delete(receiver);
    }
    return false;
  };

  if (!place(0)) return { ok: false, reason: "impossible" };
  // Back in the order the names were typed, so the organiser's list reads naturally.
  return { ok: true, pairs: new Map(people.map((p) => [p, pairs.get(p)!])) };
}
