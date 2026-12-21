# Episode 07: Sunsets are already getting later

The shortest day of the year in the north is 21 December. Most people expect the evenings to start getting lighter after it, but they started before: in New York the earliest sunset was on 7 December, in London on 12 December. The mornings keep getting darker until early January, which is why it still feels dark.

Pick your city and this page shows when its sunsets turned, its shortest day, its latest sunrise, the daylight won back by New Year and the day you get your first extra hour. South of the equator it tells the mirror story around the longest day. It is free to use and the code is all here.

**[Try it live](https://monsieur-nico.github.io/how-i-made/07-solstice/)** · Watch the video&nbsp; <a href="https://www.instagram.com/reel/DhNlBzvBuen/"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/instagram-dark.svg"><img src="../../assets/icons/instagram-light.svg" width="22" height="22" alt="Watch on Instagram" title="Watch on Instagram"></picture></a>&nbsp;&nbsp;<a href="https://youtube.com/shorts/GAIiC4eaDUk"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/youtube-dark.svg"><img src="../../assets/icons/youtube-light.svg" width="22" height="22" alt="Watch on YouTube" title="Watch on YouTube"></picture></a>&nbsp;&nbsp;<a href="https://www.tiktok.com/@nicoscript/video/7721746951879888136"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/tiktok-dark.svg"><img src="../../assets/icons/tiktok-light.svg" width="22" height="22" alt="Watch on TikTok" title="Watch on TikTok"></picture></a>

<img src="screenshot.png" alt="The page on a phone with New York picked: Sunsets in New York have been getting later since December 7, then rows for today's daylight, 9 h 15 min, the shortest day, the earliest sunset at 4:28 PM, the latest sunrise on January 4 at 7:20 AM, still to come, and the first extra hour on February 5, above the sunset and sunrise curves with the shortest day marked." width="320">

## How it works

1. Pick a city from the list.
2. The page works out sunrise and sunset for every day from mid-November to the end of March, on that city's own clock.
3. It picks out the turns: the earliest sunset, the shortest day and the latest sunrise (in the south: the latest sunset, the longest day and the earliest sunrise), and draws both curves with the shortest day marked.

Nothing is sent anywhere: the cities are a table inside the page, and the browser tests check that picking cities makes no network request.

## Why the sunset turns before the shortest day

The shortest day is about how *long* the daylight is. When the sun sets is also about when midday falls, and in December the sun's midday drifts later on the clock by about half a minute a day, because Earth is near the closest point of its orbit and moving fastest. The daylight shrinks at both ends until the 21st, but in early December the drift wins in the evening: sunsets start getting later while sunrises keep getting later too, for longer.

## The code

The sun maths comes from [suncalc](https://github.com/mourner/suncalc). The page's own part is in [`src/daylight.ts`](src/daylight.ts), with no browser code, so the unit tests run it directly:

- **The city's own clock.** A sunset is "early" or "late" by the city's wall clock, not by UTC, so every time goes through `Intl.DateTimeFormat` with the city's time zone:

  ```ts
  // seconds after midnight on the city's clock
  return w.h * 3600 + w.mi * 60 + w.s;
  ```

- **The turn.** The earliest sunset is the day whose sunset has the smallest clock time, looked for only until the end of January, before daylight saving starts anywhere.
- **Edge cases.** In Tromsø the sun doesn't rise at all for weeks, so the page says when it comes back. Near the equator daylight changes by under half an hour all season, so the page says the days barely change instead of naming a turn.

The chart is drawn as SVG in [`src/chart.ts`](src/chart.ts).

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # sun times on each city's clock, the turns in New York, London and Sydney, Tromsø's dark weeks, the equator
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. The browser tests fix the date at 20 December 2026, then check New York's answer row by row, Sydney's mirror story, Tromsø and Singapore, that picking cities makes no network request, that the page fits a phone, and that every piece of text passes 4.5:1 contrast in light and dark mode.
