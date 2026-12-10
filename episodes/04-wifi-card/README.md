# Episode 04: Never spell your Wi-Fi password again

Every time guests come over, someone reads out a 20-character Wi-Fi password, gets a letter wrong, and starts again. Phones can join a network straight from a QR code, but most sites that make one send your password to their server.

This page makes the card on your own device: a QR code, the network name and the password in large type. Print it, or save it as an image to show from a phone or tablet.

**[Try it live](https://monsieur-nico.github.io/how-i-made/04-wifi-card/)** · Watch the video&nbsp; <a href="https://www.instagram.com/reel/DgxMHu_tNng/"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/instagram-dark.svg"><img src="../../assets/icons/instagram-light.svg" width="22" height="22" alt="Watch on Instagram" title="Watch on Instagram"></picture></a>&nbsp;&nbsp;<a href="https://youtube.com/shorts/luC4k2KstcQ"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/youtube-dark.svg"><img src="../../assets/icons/youtube-light.svg" width="22" height="22" alt="Watch on YouTube" title="Watch on YouTube"></picture></a>&nbsp;&nbsp;<a href="https://www.tiktok.com/@nicoscript/video/7717657350559108373"><picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/icons/tiktok-dark.svg"><img src="../../assets/icons/tiktok-light.svg" width="22" height="22" alt="Watch on TikTok" title="Watch on TikTok"></picture></a>

<img src="screenshot.png" alt="The page on a phone: a white card that says Scan to join the Wi-Fi, a large QR code, the network Guest Wi-Fi and the password sunny-otter-42, with Print and Download PNG buttons and the text inside the code underneath." width="320">

## How it works

1. Type the network name and the password.
2. Pick the security type: **WPA / WPA2 / WPA3** (almost every home network), **WEP** (old routers) or **None** for an open network.
3. Tick **Hidden network** if your router doesn't broadcast its name, and untick **Print the password on the card** if you only want the code.

The card updates as you type. **Print** prints only the card, sized for an A6 sheet (105 × 148 mm). **Download PNG** saves a 1080 × 1920 image, the shape of a phone screen. On an iPhone or iPad the first button is **Print or share**: it opens the share sheet with that image, where Print, AirDrop and Photos are, because Safari blocks a page that opens its print dialog twice.

Nothing is saved, put in the address bar or sent anywhere. The QR code is drawn by [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), bundled into the page, so nothing is fetched while you type.

## The catch

A Wi-Fi QR code is just text:

```
WIFI:T:WPA;S:Guest Wi-Fi;P:sunny-otter-42;;
```

`;` ends a field, so a password like `sun;ny"otter` would cut the code short. Five characters, `\ ; , : "`, need a backslash in front. That's one line in [`src/wifi.ts`](src/wifi.ts):

```ts
value.replace(/[\\;,:"]/g, (c) => `\\${c}`)
```

So the code for that password says `P:sun\;ny\"otter;`, and phones read it back correctly.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # the payload, every escaped character, and a QR code read back with a decoder
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. The browser tests scan the card's own QR code, check that the password never appears in the address bar or in any request, and check that every piece of text passes 4.5:1 contrast in light and dark mode.

Checked by hand on real phones (December 2026): a printed card joins a real network from an iPhone and from an Android phone, and on the iPhone **Print or share** opens the share sheet every time it is tapped.

## Files

```
src/wifi.ts         the text inside the code, with the escaping, no browser code
src/qr.ts           text -> QR code squares, and the SVG path that draws them
src/card-image.ts   the phone-screen PNG
src/print.ts        print, or the share sheet on iPhone and iPad
src/main.ts         the page
src/style.css       light and dark themes, and the A6 print layout
tests/              unit tests (Vitest)
e2e/                browser tests (Playwright)
```

## License

MIT, like the rest of the [series](../../README.md).
