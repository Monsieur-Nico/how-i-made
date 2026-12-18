# Episode 06: Any picture, drawn in one single line

This Mona Lisa is one line. The pen never lifts: one path runs through 30,000 dots, from the first to the last. Printed on A4, it would be 30 metres long.

This page redraws any photo that way, right in your browser. Your photo never leaves your device.

**[Try it live](https://monsieur-nico.github.io/how-i-made/06-one-line/)** · Watch the video&nbsp; <a href="https://www.instagram.com/reel/Dg7S_FBB135/"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/instagram-dark.svg"><img src="../../assets/icons/instagram-light.svg" width="22" height="22" alt="Watch on Instagram" title="Watch on Instagram"></picture></a>&nbsp;&nbsp;<a href="https://youtube.com/shorts/ST4ud6Vdbbo"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/youtube-dark.svg"><img src="../../assets/icons/youtube-light.svg" width="22" height="22" alt="Watch on YouTube" title="Watch on YouTube"></picture></a>&nbsp;&nbsp;<a href="https://www.tiktok.com/@nicoscript/video/7718964104681114900"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/tiktok-dark.svg"><img src="../../assets/icons/tiktok-light.svg" width="22" height="22" alt="Watch on TikTok" title="Watch on TikTok"></picture></a>

<img src="screenshot.png" alt="The page on a phone: the Mona Lisa drawn as one unbroken black line on cream paper, with Pick a photo and Try the Mona Lisa buttons, a detail slider at 30,000 dots, and the line: one line through 30,000 dots, printed on A4 it would be 30.0 m long." width="320">

## How it works

1. Pick a photo, drop one on the paper, or tap **Try the Mona Lisa**.
2. The page redraws it as one line and animates it, from the first dot to the last.
3. **Detail** sets the number of dots, from 5,000 to 50,000. **Download PNG** saves the drawing.

The heavy part runs in a Web Worker, so the page stays responsive while it draws. Nothing is uploaded: the tests check that picking a photo makes no network request at all.

## The recipe

All of it is in [`src/line.ts`](src/line.ts), with no browser code, so the unit tests run it directly.

1. **How dark is each pixel?** Brightness from red, green and blue, with the darkest and lightest 2% stretched to black and white.
2. **Dots, more where it's darker.** Random dots weighted by darkness, then ten rounds of moving every dot to the darkness-weighted centre of the pixels closest to it (weighted Lloyd relaxation). The dots end up evenly spread, with density following the picture.
3. **One path.** Start at the first dot and always walk to the nearest dot not yet visited. A grid of buckets keeps that search fast.
4. **Untangle it.** Wherever two stretches of the line can be swapped for two shorter ones, the part between them is reversed (2-opt). That removes the places where the line crosses itself, and the tests check it never makes the line longer.

The line is drawn as a single SVG `<path>`: one `M` (move) and then an `L` (line) to every dot.

## The catch: my first Mona Lisa was a maze

The first version came out as an even maze with a blank hole for a face. The Mona Lisa's tones sit close together, so dark hair, mid-grey sky and a lighter face all got about the same number of dots.

The fix is two lines: sharpen the picture first (each pixel moves away from the average of the square around it), then raise darkness to the power of 3, so mid-greys get far fewer dots than true darks:

```ts
const dark = stretch(sharpen(luminance(rgba, w, h), w, h, 8, 2.2));
for (let i = 0; i < dark.length; i++) dark[i] = dark[i]! ** 3;
```

That brought out the eyes, nose, mouth and hair. More dots helped too: 30,000 instead of 5,000.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # darkness, sharpening, dot placement, the path and the untangling, the A4 length
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. The browser tests draw the Mona Lisa and check it's one path with a single move through all 30,000 dots, that a picked photo is drawn without any network request, that the detail slider and the PNG download work, that reduced motion skips the animation, and that every piece of text passes 4.5:1 contrast in light and dark mode.

## Files

```
src/line.ts    picture in, one line out, no browser code
src/size.ts    the working size, and the line's length printed on A4
src/worker.ts  runs line.ts off the main thread
src/main.ts    the page
src/style.css  light and dark themes
tests/         unit tests (Vitest)
e2e/           browser tests (Playwright)
```

## Credits

The sample is the Mona Lisa by Leonardo da Vinci (public domain), from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mona_Lisa,_by_Leonardo_da_Vinci,_from_C2RMF_retouched.jpg), cropped to the head and shoulders.

## License

MIT, like the rest of the [series](../../README.md).
