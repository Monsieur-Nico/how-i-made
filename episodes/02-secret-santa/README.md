# Episode 02: Secret Santa, unspoiled

Every Secret Santa gets spoiled somehow. Someone draws their own name, a couple draws each other, or the organiser sees every pair while sending them out.

This page draws the names fairly and gives each person a link that shows only who they got. The organiser only ever sees names and links, never the pairs.

**[Try it live](https://monsieur-nico.github.io/how-i-made/02-secret-santa/)** · Watch the video&nbsp; <a href="https://www.instagram.com/reel/DgvZwUFhMmL/"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/instagram-dark.svg"><img src="../../assets/icons/instagram-light.svg" width="22" height="22" alt="Watch on Instagram" title="Watch on Instagram"></picture></a>&nbsp;&nbsp;<a href="https://youtube.com/shorts/xP1kq2BBt3k"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/youtube-dark.svg"><img src="../../assets/icons/youtube-light.svg" width="22" height="22" alt="Watch on YouTube" title="Watch on YouTube"></picture></a>&nbsp;&nbsp;<a href="https://www.tiktok.com/@nicoscript/video/7717399436204248321"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/tiktok-dark.svg"><img src="../../assets/icons/tiktok-light.svg" width="22" height="22" alt="Watch on TikTok" title="Watch on TikTok"></picture></a>

<img src="screenshot.png" alt="Sofia's private link on a phone: 'Hi Sofia! You're the Secret Santa for… Leo', with a $30 budget and a Dec 24 exchange date." width="320">

## How it works

1. Type the names, one per line, and add rules for people who shouldn't get each other (couples, roommates).
2. **Draw names.** Everyone gives exactly once and receives exactly once, nobody gets themselves, and nobody gets someone they're ruled out from, in either direction.
3. Send each person their own link. They open it, tap **Reveal**, and see who they're buying for, with the budget and date.

If the rules make a draw impossible, for example three people where one is ruled out from both others, the page says who is stuck instead of searching forever.

## How the links stay private without a server

Each person's match travels inside their own link, after the `#`:

```
https://monsieur-nico.github.io/how-i-made/02-secret-santa/#gift=eyJldmVudCI6…
```

Browsers never send the part after `#` to a server, so the site that hosts this page never learns who got whom, and nothing is stored anywhere. The draw itself runs in the organiser's browser.

**Be honest with your group:** the match is *encoded*, not *encrypted*. It keeps the name out of sight, not out of reach. Opening someone else's link spoils it, the same way opening their envelope would.

## The draw

The whole draw is one function in [`src/draw.ts`](src/draw.ts). Shuffling until it works can spin forever when the rules are tight, so it backtracks instead:

1. Every giver gets a shuffled list of people they're allowed to give to.
2. The most constrained giver goes first, so a dead end shows up early.
3. If a giver runs out of options, step back and try the previous giver's next option.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # the draw and the link format
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. `tests/draw.test.ts` runs 200 seeded draws to check that nobody ever gets themselves and that rules hold in both directions. The browser tests check that the organiser's screen never shows who got whom.

## Files

```
src/draw.ts     the draw, no browser code
src/link.ts     a match <-> the part of the link after #
src/main.ts     the organiser screen and the reveal screen
src/style.css   light and dark themes
tests/          unit tests (Vitest)
e2e/            browser tests (Playwright), including a contrast check in light and dark mode
```

## License

MIT, like the rest of the [series](../../README.md).
