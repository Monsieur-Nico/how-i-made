import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import jpeg from "jpeg-js";
import { PHONE, photoHeic, photoJpeg, photoPng, plainJpeg } from "../tests/fixtures";
import { bytesReader, readSecrets } from "../src/secrets";

const pick = (page: Page, name: string, mimeType: string, bytes: Uint8Array) =>
  page.locator("#photo").setInputFiles({ name, mimeType, buffer: Buffer.from(bytes) });

const location = (page: Page) => page.locator("#coords");

test("opens empty, asking for a photo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Drop a photo here, or pick one.")).toBeVisible();
  await expect(page.locator("#found")).toBeHidden();
  await expect(page.getByRole("button", { name: "Save a clean copy" })).toBeHidden();
});

test("the sample photo gives away where, when and on what phone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the sample photo" }).click();
  await expect(location(page)).toHaveText("40.78130° N, 73.96650° W");
  await expect(page.locator("#found")).toContainText("Saturday, November 28, 2026 at 4:42:07 PM");
  await expect(page.locator("#found")).toContainText("Apple iPhone 15");
  await expect(page.locator("#found")).toContainText("1/120\u00a0s, f/1.6, ISO\u00a050, 6.1\u00a0mm");
  await expect(page.locator("#found")).toContainText("within 5 m");

  // The dot sits on the offline map where New York is: x = lon + 180, y = 90 − lat.
  const dot = page.locator("#pin");
  await expect(dot).toBeVisible();
  expect(Number(await dot.getAttribute("cx"))).toBeCloseTo(106.0335, 3);
  expect(Number(await dot.getAttribute("cy"))).toBeCloseTo(49.2187, 3);

  const maps = page.getByRole("link", { name: "Open in maps" });
  await expect(maps).toHaveAttribute("href", "https://www.openstreetmap.org/?mlat=40.78130&mlon=-73.96650#map=17/40.78130/-73.96650");
  await expect(maps).toHaveAttribute("rel", /noopener/);
});

test("reading a photo and cleaning it send nothing over the network", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await pick(page, "beach.jpg", "image/jpeg", photoJpeg(PHONE));
  await expect(location(page)).toHaveText("33.85680° S, 160.43210° W");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a clean copy" }).click()]);
  await download.path();
  await expect(page.locator("#clean")).toContainText("Nothing left");
  // blob: addresses are the photo's own bytes in this tab (its preview and the download), never sent anywhere.
  expect(requests.filter((url) => !url.startsWith("blob:"))).toEqual([]);
});

test("the clean copy has no metadata and stays upright", async ({ page }) => {
  await page.goto("/");
  // The fixture is 64×32, red on the left, stored on its side (Orientation 6): it shows as 32×64, red on top.
  await pick(page, "beach.jpg", "image/jpeg", photoJpeg(PHONE));
  await expect(location(page)).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a clean copy" }).click()]);
  expect(download.suggestedFilename()).toBe("beach-clean.jpg");
  const bytes = new Uint8Array(readFileSync((await download.path())!));

  expect(Buffer.from(bytes).includes("Exif")).toBe(false);
  const secrets = await readSecrets(bytesReader(bytes), bytes.length);
  expect(secrets.format).toBe("jpeg");
  expect(secrets.blocks).toEqual([]);
  expect(secrets.location).toBeUndefined();

  const image = jpeg.decode(bytes, { useTArray: true });
  expect([image.width, image.height]).toEqual([32, 64]);
  const at = (x: number, y: number) => [...image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)];
  const [r1, , b1] = at(2, 2) as [number, number, number];
  const [r2, , b2] = at(2, 61) as [number, number, number];
  expect(r1).toBeGreaterThan(180);
  expect(b1).toBeLessThan(80);
  expect(r2).toBeLessThan(80);
  expect(b2).toBeGreaterThan(180);

  // The page reads its own copy back and finds nothing.
  const clean = page.locator("#clean");
  await expect(clean).toContainText("Nothing left");
  for (const name of ["Location", "Taken", "Phone"]) await expect(clean.getByText(name, { exact: true })).toBeVisible();
  await expect(clean.getByText("None", { exact: true })).toHaveCount(4);
});

test("a PNG's clean copy is a PNG without its eXIf chunk", async ({ page }) => {
  await page.goto("/");
  await pick(page, "screenshot.png", "image/png", photoPng(PHONE));
  await expect(location(page)).toHaveText("33.85680° S, 160.43210° W");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a clean copy" }).click()]);
  expect(download.suggestedFilename()).toBe("screenshot-clean.png");
  const bytes = readFileSync((await download.path())!);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  expect(bytes.includes("eXIf")).toBe(false);
});

test("a photo with nothing hidden says so", async ({ page }) => {
  await page.goto("/");
  await pick(page, "plain.jpg", "image/jpeg", plainJpeg());
  await expect(page.getByText("Nothing hidden in this photo: no location, no time, no phone.")).toBeVisible();
  await expect(location(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Save a clean copy" })).toBeHidden();
});

test("a HEIC photo is read, and the page says plainly when it can't clean it", async ({ page }) => {
  await page.goto("/");
  await pick(page, "IMG_0001.HEIC", "image/heic", photoHeic(PHONE));
  await expect(location(page)).toHaveText("33.85680° S, 160.43210° W");
  await expect(page.getByText("This browser can't open HEIC pictures, so it can't make a clean copy here. Safari can.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save a clean copy" })).toBeHidden();
});

test("a photo dropped on the page is read too", async ({ page }) => {
  await page.goto("/");
  const bytes = [...photoJpeg(PHONE)];
  const transfer = await page.evaluateHandle((data) => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(data)], "drop.jpg", { type: "image/jpeg" }));
    return dt;
  }, bytes);
  await page.locator("#drop").dispatchEvent("drop", { dataTransfer: transfer });
  await expect(location(page)).toHaveText("33.85680° S, 160.43210° W");
});

test("a file that isn't a photo gets a plain message", async ({ page }) => {
  await page.goto("/");
  await pick(page, "notes.txt", "text/plain", new TextEncoder().encode("hello"));
  await expect(page.getByText("That file isn't a photo. Try a JPEG, PNG or HEIC.")).toBeVisible();
  await expect(page.locator("#found")).toBeHidden();
});

test("a second photo replaces the first, clean copy included", async ({ page }) => {
  await page.goto("/");
  await pick(page, "beach.jpg", "image/jpeg", photoJpeg(PHONE));
  await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a clean copy" }).click()]);
  await expect(page.locator("#clean")).toBeVisible();
  await pick(page, "plain.jpg", "image/jpeg", plainJpeg());
  await expect(page.getByText("Nothing hidden in this photo: no location, no time, no phone.")).toBeVisible();
  await expect(page.locator("#clean")).toBeHidden();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    for (const { sel, text, ratio } of await contrastRatios(page)) expect(ratio, `${sel} "${text}"`).toBeGreaterThanOrEqual(4.5);

    await page.getByRole("button", { name: "Try the sample photo" }).click();
    await expect(location(page)).toBeVisible();
    await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a clean copy" }).click()]);
    await expect(page.locator("#clean")).toContainText("Nothing left");
    const all = await contrastRatios(page);
    expect(all.length).toBeGreaterThan(20);
    for (const { sel, text, ratio } of all) expect(ratio, `${sel} "${text}"`).toBeGreaterThanOrEqual(4.5);
  });
}

function contrastRatios(page: Page) {
  return page.evaluate(() => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r = 0, g = 0, b = 0]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const background = (el: Element | null): number[] => {
      while (el) {
        const c = parse(getComputedStyle(el).backgroundColor);
        if (c.length === 3 || (c[3] ?? 0) > 0) return c;
        el = el.parentElement;
      }
      return [255, 255, 255];
    };
    const selectors = ["h1", "h2", "p", "label", "button", "footer", "dt", "dd", "a", "b", "span"];
    return selectors.flatMap((sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => (el as HTMLElement).offsetParent !== null && el.textContent?.trim())
        .map((el) => {
          const a = lum(parse(getComputedStyle(el).color));
          const b = lum(background(el));
          return { sel, text: (el.textContent ?? "").trim().slice(0, 30), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
        }),
    );
  });
}
