# Episode 06: A coin flip isn't 50/50

In 2023, 48 people flipped coins 350,757 times. A coin flipped by hand landed on the side it started on 50.8% of the time ([Bartoš et al., "Fair coins tend to land on the same side they started"](https://arxiv.org/abs/2310.04153)). Small, but real: if you can see how the coin starts, calling that side wins a little more often than it loses.

This page flips a coin with that bias, side by side with a perfect one.

**[Try it live](https://monsieur-nico.github.io/how-i-made/06-coin-flip/)**

<img src="screenshot.png" alt="The page on a phone: A coin flip isn't 50/50. After 350,757 flips, the study's coin lands on its starting side 50.8% of the time and a perfect coin 50.1%, the two lines settling apart on a chart." width="320">

## How it works

1. **Flip it thousands of times.** **Flip 10,000 times** or **Flip 350,757 times, like the study** flips two coins: the study's, and a perfect 50/50 one. Each tally shows how often its coin landed on the side it started on, and the chart draws that rate as the flips add up. At 10,000 flips the study's coin still wobbles around 50.8% by about half a point; at 350,757 it settles.
2. **Flip one.** Pick heads up or tails up, then flip. The page says whether it landed on the side it started on.
3. **Call it fairly.** This flip picks the starting side at random and never shows it, so neither heads nor tails has the edge: it really is 50/50.

The page uses the study's published 50.8%, not a rounded 51%.

## The math

One flip is one random number between 0 and 1. Under the same-side rate, the coin lands the way it started; otherwise it turns over. That's one line in [`src/coin.ts`](src/coin.ts):

```ts
return rng() < sameSide ? start : other(start);
```

with `sameSide` at 0.508 for the study's coin and 0.5 for a perfect one. Over the study's 350,757 flips, that 0.8-point edge is about 2,806 more coins landing the way they started than a 50/50 coin would give:

```
350,757 × (50.8% − 50%) ≈ 2,806
```

The fair call works because a hidden start is heads half the time and tails half the time, so the bias toward the start points both ways equally.

The random numbers come from the browser's `crypto.getRandomValues`. The unit tests use a seeded generator instead, so they flip the same million coins every run.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # one flip, a million flips per coin within a tight band of 50.8% and 50%, the fair call, the numbers on the page
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. The browser tests flip one coin from each side, run 10,000 and 350,757 flips and check each coin's rate against how far chance can move it at that count, check that reduced motion fills the tallies at once and stops the coin spinning, check that nothing is sent anywhere, and check that every piece of text passes 4.5:1 contrast in light and dark mode.

## Files

```
src/coin.ts    flips, the study's rate, the fair call, no browser code
src/main.ts    the page
src/style.css  light and dark themes
tests/         unit tests (Vitest)
e2e/           browser tests (Playwright)
```

## License

MIT, like the rest of the [series](../../README.md).
