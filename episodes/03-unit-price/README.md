# Episode 03: Is the bigger pack cheaper?

Everyone assumes the family size is the better deal. Often it is. Sometimes it isn't: a 1.2 kg bag for $6.00 costs 50¢ per 100 g, while the 500 g bag next to it at $2.40 costs 48¢. The big bag is 4% more expensive per gram.

Shelf labels don't always help: one says "per kg", the next "per 100 g", a third "per item", and some leave the unit price out. This page does the sum for you.

**[Try it live](https://monsieur-nico.github.io/how-i-made/03-unit-price/)**

<img src="screenshot.png" alt="The page on a phone: 500 g for $2.40 against 1.2 kg for $6.00. Pack A is cheaper per 100 g, 48¢ against 50¢, and the bigger pack costs 4% more." width="320">

## How it works

1. Type each pack's price and size from its label, and pick the unit: g, kg, oz, lb, ml, l, fl oz or items.
2. For a multipack ("3 × 150 g"), put the number of packs in **How many**.
3. The page shows each pack's price per 100 g (per 100 ml, per item, or per ounce when every pack is in ounces or pounds), marks the cheapest, and says how much more each other pack costs.

The result updates as you type, and the address bar always holds the comparison, so **Copy link** shares exactly what you see:

```
https://monsieur-nico.github.io/how-i-made/03-unit-price/?p=2.40_500g&p=6.00_1.2kg
```

## The rules

- Packs in different units of the same kind are converted before comparing (1 lb = 453.59 g, 1 fl oz = 29.57 ml).
- Weight is never compared with volume: the page says so instead of picking a winner.
- Prices are read in cents, whatever you type: `2.40`, `$2.40`, `2,40` or `1.299,99`.
- When the cheapest packs cost exactly the same per unit, nobody gets the "Cheapest" badge.

The comparison is one function in [`src/compare.ts`](src/compare.ts), with no browser code in it.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # the comparison, price reading and share links
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. The browser tests also check that every piece of text passes 4.5:1 contrast in light and dark mode.

## Files

```
src/compare.ts  units, unit prices and the cheapest pack, no browser code
src/share.ts    packs <-> the link's query string
src/main.ts     the page
src/style.css   light and dark themes
tests/          unit tests (Vitest)
e2e/            browser tests (Playwright)
```

## License

MIT, like the rest of the [series](../../README.md).
