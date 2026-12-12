// Coin flips with the same-side bias measured by Bartoš et al. (2023), and a call that cancels it. No browser code.

export type Side = "heads" | "tails";
/** A random number in [0, 1). */
export type Rng = () => number;

/** "Fair coins tend to land on the same side they started": 350,757 flips, 50.8% on the starting side. */
export const STUDY = {
  sameSide: 0.508,
  flips: 350_757,
  people: 48,
  link: "https://arxiv.org/abs/2310.04153",
} as const;

/** A coin with no bias at all. */
export const FAIR = 0.5;

export const other = (side: Side): Side => (side === "heads" ? "tails" : "heads");

/** One flip that starts with `start` facing up. */
export function flip(start: Side, rng: Rng, sameSide: number = STUDY.sameSide): Side {
  return rng() < sameSide ? start : other(start);
}

/** Calling it fairly: the starting side is picked at random and never shown, so the bias can't help either caller. */
export function fairCall(rng: Rng, sameSide: number = STUDY.sameSide): Side {
  const start: Side = rng() < 0.5 ? "heads" : "tails";
  return flip(start, rng, sameSide);
}

export interface Run {
  /** Flips that landed on the side they started on. */
  same: number;
  total: number;
  /** The running same-side rate at `samples` evenly spaced flips, the last one after the final flip. */
  points: number[];
}

/** Flips a coin `total` times and counts how often it lands on the side it started on. */
export function run(total: number, rng: Rng, sameSide: number = STUDY.sameSide, samples = 0): Run {
  const points: number[] = [];
  let same = 0;
  let next = 1;
  for (let i = 0; i < total; i++) {
    if (rng() < sameSide) same++;
    if (samples && i + 1 >= Math.round((next * total) / samples)) {
      points.push(same / (i + 1));
      next++;
    }
  }
  return { same, total, points };
}

/** How many more flips land on their starting side than a 50/50 coin would give, at `sameSide`. */
export const extraSameSide = (flips: number, sameSide: number) => Math.round(flips * (sameSide - 0.5));

export const percent = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : "–");

export const count = (n: number) => n.toLocaleString("en-US");

/** Randomness from the browser's own cryptographic generator. */
export const cryptoRng: Rng = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/** A repeatable generator (mulberry32), for tests. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
