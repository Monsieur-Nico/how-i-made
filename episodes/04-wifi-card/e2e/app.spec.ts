import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import jsQR from "jsqr";

const fillGuest = async (page: Page, password = "sunny-otter-42") => {
  await page.getByLabel("Network name").fill("Guest Wi-Fi");
  await page.getByLabel("Password", { exact: true }).fill(password);
};

/** Draws the card's QR code on a canvas in the page and reads it back the way a phone camera would. */
async function scan(page: Page): Promise<string | null> {
  const { data, size } = await page.evaluate(async () => {
    const svg = document.querySelector<SVGSVGElement>("[data-testid=card] svg.qr")!;
    const size = 400;
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await img.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 40, 40, size - 80, size - 80);
    return { data: [...ctx.getImageData(0, 0, size, size).data], size };
  });
  const found = jsQR(new Uint8ClampedArray(data), size, size);
  return found ? new TextDecoder().decode(new Uint8Array(found.binaryData)) : null;
}

test("opens empty, with examples only as placeholders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Network name")).toHaveValue("");
  await expect(page.getByLabel("Network name")).toHaveAttribute("placeholder", "e.g. Guest Wi-Fi");
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  await expect(page.getByTestId("empty")).toContainText("Type your network name");
  await expect(page.getByTestId("card")).toHaveCount(0);
});

test("makes a card whose code joins the network", async ({ page }) => {
  await page.goto("/");
  await fillGuest(page);
  const card = page.getByTestId("card");
  await expect(card.getByTestId("ssid")).toHaveText("Guest Wi-Fi");
  await expect(card.getByTestId("password")).toHaveText("sunny-otter-42");
  await expect(page.getByTestId("payload")).toHaveText("WIFI:T:WPA;S:Guest Wi-Fi;P:sunny-otter-42;;");
  expect(await scan(page)).toBe("WIFI:T:WPA;S:Guest Wi-Fi;P:sunny-otter-42;;");
});

test("escapes a password with ; and \" in it", async ({ page }) => {
  await page.goto("/");
  await fillGuest(page, `sun;ny"otter`);
  await expect(page.getByTestId("card").getByTestId("password")).toHaveText(`sun;ny"otter`);
  await expect(page.getByTestId("payload")).toHaveText(`WIFI:T:WPA;S:Guest Wi-Fi;P:sun\\;ny\\"otter;;`);
  expect(await scan(page)).toBe(`WIFI:T:WPA;S:Guest Wi-Fi;P:sun\\;ny\\"otter;;`);
});

test("an open network needs no password", async ({ page }) => {
  await page.goto("/");
  await fillGuest(page);
  await page.getByLabel("Security").selectOption("nopass");
  await expect(page.getByLabel("Password", { exact: true })).toBeDisabled();
  await expect(page.getByTestId("payload")).toHaveText("WIFI:T:nopass;S:Guest Wi-Fi;;");
  await expect(page.getByTestId("card").getByTestId("password")).toHaveCount(0);
  await expect(page.getByTestId("card")).toContainText("No password needed");
});

test("hidden networks and a card without the password", async ({ page }) => {
  await page.goto("/");
  await fillGuest(page);
  await page.getByLabel("Hidden network").check();
  await expect(page.getByTestId("payload")).toHaveText("WIFI:T:WPA;S:Guest Wi-Fi;P:sunny-otter-42;H:true;;");
  await page.getByLabel("Print the password on the card").uncheck();
  await expect(page.getByTestId("card").getByTestId("password")).toHaveCount(0);
  // The code still carries it: that's how the phone joins.
  expect(await scan(page)).toContain("P:sunny-otter-42;");
});

test("the password never reaches the address bar or any request", async ({ page }) => {
  const secret = "sunny-otter-42";
  const sent: string[] = [];
  page.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));
  await page.addInitScript(() => (window.print = () => {}));
  await page.goto("/");
  await fillGuest(page, secret);
  await page.getByLabel("Network name").press("Enter");
  await page.getByRole("button", { name: "Print" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  await download;
  await page.reload();
  expect(page.url()).not.toContain(secret);
  expect(page.url()).not.toContain("otter");
  expect(sent.filter((s) => s.includes("otter"))).toEqual([]);
});

test("downloads a phone-screen PNG named after the network", async ({ page }) => {
  await page.goto("/");
  await fillGuest(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("wifi-guest-wi-fi.png");
  const png = await readFile((await file.path())!);
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
});

/** Counts print() calls and records what share() is given, instead of opening the real dialogs. */
const watchDialogs = (page: Page) =>
  page.addInitScript(() => {
    const log = { prints: 0, shares: [] as { name: string; type: string; size: number }[][] };
    Object.assign(window, { dialogs: log });
    window.print = () => void log.prints++;
    Object.assign(navigator, {
      canShare: (data: { files?: File[] }) => !!data.files?.length,
      share: async (data: { files: File[] }) => {
        log.shares.push(data.files.map((f) => ({ name: f.name, type: f.type, size: f.size })));
      },
    });
  });
const dialogs = (page: Page) =>
  page.evaluate(() => (window as unknown as { dialogs: { prints: number; shares: { name: string; type: string; size: number }[][] } }).dialogs);

test("on a computer, Print prints the card every time", async ({ page }) => {
  await watchDialogs(page);
  await page.goto("/");
  await fillGuest(page);
  const print = page.getByRole("button", { name: "Print" });
  await print.click();
  await print.click();
  await expect.poll(async () => (await dialogs(page)).prints).toBe(2);
  expect((await dialogs(page)).shares).toEqual([]);
});

test.describe("on an iPhone", () => {
  test.use({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    hasTouch: true,
  });

  test("Print opens the share sheet with the card, every time, and never Safari's print dialog", async ({ page }) => {
    await watchDialogs(page);
    await page.goto("/");
    await fillGuest(page);
    const print = page.getByRole("button", { name: "Print or share" });
    await print.click();
    await print.click();
    await expect.poll(async () => (await dialogs(page)).shares.length).toBe(2);
    const { prints, shares } = await dialogs(page);
    expect(prints).toBe(0);
    expect(shares[0]).toEqual([{ name: "wifi-guest-wi-fi.png", type: "image/png", size: expect.any(Number) }]);
    expect(shares[0]![0]!.size).toBeGreaterThan(1000);
  });

  test("the shared card is the one on screen, after the password changes", async ({ page }) => {
    await watchDialogs(page);
    await page.goto("/");
    await fillGuest(page);
    await page.getByLabel("Network name").fill("Attic");
    await page.getByRole("button", { name: "Print or share" }).click();
    await expect.poll(async () => (await dialogs(page)).shares[0]?.[0]?.name).toBe("wifi-attic.png");
  });
});

test("prints only the card, on an A6 page", async ({ page }) => {
  await page.goto("/");
  await fillGuest(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("card")).toBeVisible();
  await expect(page.locator("form")).toBeHidden();
  await expect(page.locator("h1")).toBeHidden();
  await expect(page.getByTestId("payload")).toBeHidden();
  const width = await page.getByTestId("card").evaluate((el) => el.getBoundingClientRect().width);
  // 105 mm at 96 px per inch, less the page margins.
  expect(width).toBeGreaterThan(300);
  expect(width).toBeLessThanOrEqual(397);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await fillGuest(page);
    const all = await contrastRatios(page);
    expect(all.length).toBeGreaterThan(8);
    for (const { sel, ratio } of all) expect(ratio, sel).toBeGreaterThanOrEqual(4.5);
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
    const selectors = ["h1", "h2", "p", "label", "button", "footer", "input", "select", "code"];
    return selectors.flatMap((sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => (el as HTMLElement).offsetParent !== null && (el.textContent?.trim() || (el as HTMLInputElement).value))
        .map((el) => {
          const a = lum(parse(getComputedStyle(el).color));
          const b = lum(background(el));
          return { sel, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
        }),
    );
  });
}
