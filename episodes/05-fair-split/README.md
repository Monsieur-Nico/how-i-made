# Episode 05: Split the bill by who had what

Dinner for four. Sam had a $12 salad; Alex had a $34 steak and three drinks. With 8% tax and 18% tip the bill comes to $151.20, so splitting it evenly charges everyone $37.80, and Sam pays for Alex's steak.

This page splits it by who had what. Each person pays for what they ordered, plus their share of the tax and tip, next to what an even split would have charged them.

**[Try it live](https://monsieur-nico.github.io/how-i-made/05-fair-split/)** · Watch the video&nbsp; <a href="https://www.instagram.com/reel/Dg20x2Wv0DO/"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/instagram-dark.svg"><img src="../../assets/icons/instagram-light.svg" width="22" height="22" alt="Watch on Instagram" title="Watch on Instagram"></picture></a>&nbsp;&nbsp;<a href="https://youtube.com/shorts/uFgwdaMuwk0"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/youtube-dark.svg"><img src="../../assets/icons/youtube-light.svg" width="22" height="22" alt="Watch on YouTube" title="Watch on YouTube"></picture></a>&nbsp;&nbsp;<a href="https://www.tiktok.com/@nicoscript/video/7718469211445579029"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/tiktok-dark.svg"><img src="../../assets/icons/tiktok-light.svg" width="22" height="22" alt="Watch on TikTok" title="Watch on TikTok"></picture></a>

<img src="screenshot.png" alt="The page on a phone: Who pays what. Sam $15.12, Sam saves $22.68; Alex $73.08, Alex pays $35.28 more; Jo $32.76; Kim $30.24; each next to an even split of $37.80, and the bill of $151.20 broken into food, tax and tip." width="320">

## How it works

1. Add the people at the table.
2. Add each item with its price, and tap who had it: one person, a few, or **Everyone**. A shared item is split only among the people who had it.
3. Set the tax and the tip, as a percentage or an amount. The tip is on the amount before tax unless you tick **Tip on the total, after tax**.

Each person's total updates as you type, with what they'd pay on an even split and the difference ("Sam saves $22.68"). It opens on the dinner above, so the point is made before you type anything; **New bill** starts from empty.

The whole bill lives in the address, after the `#`. **Copy link** copies it, so the group chat opens the same bill. Nothing is saved or sent anywhere.

## The math

Sam's share is the salad plus tax and tip on the salad:

```
$12 × (1 + 8% + 18%) = $15.12
```

Tax and tip are shared in proportion to what each person ordered. That's two lines in [`src/split.ts`](src/split.ts):

```ts
const taxes = share(tax, food);
const tips = share(tip, food);
```

Every amount is counted in whole cents. `share` rounds each part down, then hands the cents left over one each to the biggest remainders, earlier people first on a tie. So a $10.01 item shared four ways is $2.51, $2.50, $2.50, $2.50, and the totals always add up to the bill to the cent. The unit tests check that over 2,000 random bills.

Add a $30 bottle of wine shared by everyone but Sam, and Sam still pays $15.12, while the even split climbs to $47.25: Sam now saves $32.13.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # the split, cent rounding over random bills, prices as people type them, the link
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. The browser tests type the dinner in from an empty bill, reopen a shared link, check that nothing is sent anywhere, and check that every piece of text passes 4.5:1 contrast in light and dark mode.

## Files

```
src/split.ts   who pays what, in cents, no browser code
src/link.ts    the bill packed into the link and read back
src/main.ts    the page
src/style.css  light and dark themes
tests/         unit tests (Vitest)
e2e/           browser tests (Playwright)
```

## License

MIT, like the rest of the [series](../../README.md).
