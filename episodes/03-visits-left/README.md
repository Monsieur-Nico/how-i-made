# Episode 03: How many more times will you see them?

Grown-up children usually see their parents a few times a year, and nobody counts what that adds up to. If your parents are 65 and you visit three times a year, counting to 85 that's about **60 more visits**.

This page counts yours: their age, how often you visit, and one dot for every visit left.

**[Try it live](https://monsieur-nico.github.io/how-i-made/03-visits-left/)** · Watch the video&nbsp; <a href="https://www.instagram.com/reel/Dgv9EMxuSSZ/"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/instagram-dark.svg"><img src="../../assets/icons/instagram-light.svg" width="22" height="22" alt="Watch on Instagram" title="Watch on Instagram"></picture></a>&nbsp;&nbsp;<a href="https://youtube.com/shorts/kyUSkmXtcCA"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/youtube-dark.svg"><img src="../../assets/icons/youtube-light.svg" width="22" height="22" alt="Watch on YouTube" title="Watch on YouTube"></picture></a>&nbsp;&nbsp;<a href="https://www.tiktok.com/@nicoscript/video/7717478851927919924"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/tiktok-dark.svg"><img src="../../assets/icons/tiktok-light.svg" width="22" height="22" alt="Watch on TikTok" title="Watch on TikTok"></picture></a>

<img src="screenshot.png" alt="The page on a phone: 60 more visits, 3 a year for 20 years, counting to 85, shown as 60 small circles with the first 3 filled in for this year. One more visit a year makes it 80." width="320">

## How it works

1. Type their age, and a second parent's age if you like.
2. Type how many times a year you see them. `0.5` means every other year.
3. **Count to age** starts at 85. It's your own guess, not a prediction: change it to whatever feels right.

The page shows the visits left for each parent, one dot per visit with this year's filled in, and how many more you'd get with one extra visit a year. If someone is already past the age you count to, it says every visit from here is a bonus instead of showing a zero.

The address bar always holds the numbers, so **Copy link** shares exactly what you see. No names or birthdays are needed:

```
https://monsieur-nico.github.io/how-i-made/03-visits-left/?a=65&v=3&to=85
```

## The sum

The whole thing is two lines in [`src/visits.ts`](src/visits.ts):

```ts
const years = toAge - age;
const visits = Math.round(years * perYear);
```

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # the count and the share links
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. The browser tests also check that every piece of text passes 4.5:1 contrast in light and dark mode.

## Files

```
src/visits.ts   the count, no browser code
src/share.ts    the numbers <-> the link's query string
src/main.ts     the page
src/style.css   light and dark themes
tests/          unit tests (Vitest)
e2e/            browser tests (Playwright)
```

## License

MIT, like the rest of the [series](../../README.md).
