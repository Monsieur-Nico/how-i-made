# Episode 07: This photo knows where you live

Phone photos carry more than the picture. Inside the file sit the spot where it was taken, often to within a few metres, the date and time to the second, and the phone that took it. Many social apps strip that out when you post, but a photo sent as a file, by email or by AirDrop usually keeps it.

This page shows what a photo gives away, then saves a clean copy without any of it. It all happens in your browser: the photo never leaves your device.

**[Try it live](https://monsieur-nico.github.io/how-i-made/07-photo-secrets/)**

<img src="screenshot.png" alt="The page on a phone: a world map made of dots with a mint dot on New York, the coordinates 40.78130° N, 73.96650° W, within 5 m, then rows for when it was taken, Saturday, November 28, 2026 at 4:42:07 PM, the phone, Apple iPhone 15, and the camera settings, above a Save a clean copy button." width="320">

## How it works

1. Pick a photo, drop one on the page, or tap **Try the sample photo**.
2. The page reads the details hidden in the file and shows them in plain words: where (coordinates and a dot on a world map), when, which phone, and the camera settings.
3. **Save a clean copy** downloads the picture without any of those details, then reads the copy back to show nothing is left.

Nothing is uploaded, and the map is drawn from data inside the page, so not even the map sees the location. The **Open in maps** link only goes anywhere if you click it. The browser tests check that reading a photo and saving its clean copy make no network request at all.

## Where the details hide

Phones write them in **EXIF**, a small block of tags inside the file. All of the reading is in [`src/secrets.ts`](src/secrets.ts), with no browser code and no dependencies, so the unit tests run it directly.

- **JPEG:** the file is a chain of segments. EXIF sits in the APP1 segment near the start, before the picture data, so the page stops reading as soon as the picture begins.
- **PNG:** EXIF sits in an `eXIf` chunk.
- **HEIC** (iPhone photos): boxes inside boxes. The `meta` box lists the file's items; the one of type `Exif` is found through the item locations and read on its own, without decoding the picture.

Inside, EXIF is a little TIFF file: a list of tags for the device (make, model), one for the shot (time, exposure, aperture, ISO) and one for GPS.

The page reads a file through `blob.slice()`, a few kilobytes at a time, so a 12 MB photo is never loaded whole just to find its details. The tests check it reads less than 256 KB of an 8 MB photo.

## The catch: south and west

GPS stores a position as degrees, minutes and seconds, always positive, with a letter saying which side: N or S, E or W. Turning that into one number is one line, and the sign is the other:

```ts
const deg = d + m / 60 + s / 3600; // in degrees
// south and west are negative
return ref === "S" || ref === "W" ? -deg : deg;
```

Forget the second line and every photo taken in Sydney or New York lands on the wrong side of the world. The tests use spots in the open ocean on both sides of the equator and of Greenwich, and check the result against [exifr](https://github.com/MikeKovarik/exifr), a separate EXIF reader.

## The clean copy

The clean copy is the picture drawn again on a canvas and saved from there. A canvas holds only pixels, so nothing else comes along: no location, no time, no phone, not even a thumbnail.

Phones often store a photo on its side with a tag saying "turn me". `createImageBitmap` applies that tag while decoding (its default, `imageOrientation: "from-image"`), so the copy comes out upright without needing the tag. The browser tests use a photo stored on its side and check the clean copy's size and corner colours.

Chrome and Firefox can't open HEIC pictures, so there the page still reads the details but says plainly that it can't make the clean copy. Safari can.

## The sample photo and the test photos

The sample photo is a drawing ([`scripts/sample.mjs`](scripts/sample.mjs)) with made-up details: an iPhone 15 on the Great Lawn in Central Park, New York, a public park. No real photo is in this repo: the test photos are built in code by [`tests/fixtures.ts`](tests/fixtures.ts), with every location in the open ocean.

The world map is Natural Earth's 1:110m land, made into a grid of dots by [`scripts/world.mjs`](scripts/world.mjs).

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

## Tests

```bash
npm test           # reading JPEG, PNG and HEIC, south and west, big files, broken files, the words and the map
npm run test:e2e   # the page in a real browser (uses the Chrome you already have installed)
npm run verify     # type check, both test suites and a production build
```

The tests were written before the code. The browser tests read the sample photo, check that a picked photo is read and cleaned without any network request, that the clean copy has no EXIF and stays upright, that a PNG stays a PNG, that a photo with nothing hidden says so, that a HEIC photo is read and the page says when it can't clean it, that a dropped photo works, and that every piece of text passes 4.5:1 contrast in light and dark mode.
