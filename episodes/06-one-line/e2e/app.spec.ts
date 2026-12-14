import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const drawing = (page: Page) => page.getByRole("img", { name: /drawn in one single line/ });
const lineData = (page: Page) => page.locator("#line").getAttribute("d");

test("opens empty, with nothing to replay or download yet", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Pick a photo, or try the Mona Lisa.")).toBeVisible();
  await expect(page.locator("#drawing")).toBeHidden();
  await expect(page.getByRole("button", { name: "Replay" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Download PNG" })).toBeDisabled();
});

test("the Mona Lisa comes out as one single line through every dot", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the Mona Lisa" }).click();
  await expect(drawing(page)).toBeVisible({ timeout: 20_000 });
  await expect(drawing(page)).toHaveAccessibleName("The Mona Lisa, drawn in one single line through 30,000 dots");

  // One path, one move command: the pen never lifts.
  await expect(page.locator("#drawing path")).toHaveCount(1);
  const d = (await lineData(page))!;
  expect(d.match(/M/g)).toHaveLength(1);
  expect(d.match(/L/g)).toHaveLength(29999);

  await expect(page.locator("#stat")).toHaveText(/^One line through 30,000 dots\. Printed on A4, it would be [\d,]+\.\d m long\.$/);
  await expect(page.getByRole("button", { name: "Replay" })).toBeEnabled();
});

test("the line draws itself, and Replay draws it again", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the Mona Lisa" }).click();
  await expect(drawing(page)).toBeVisible({ timeout: 20_000 });
  const running = () => page.locator("#line").evaluate((el) => el.getAnimations().filter((a) => a.playState === "running").length);
  expect(await running()).toBe(1);
  await page.locator("#line").evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
  expect(await running()).toBe(0);
  await page.getByRole("button", { name: "Replay" }).click();
  expect(await running()).toBe(1);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the drawing appears at once", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Try the Mona Lisa" }).click();
    await expect(drawing(page)).toBeVisible({ timeout: 20_000 });
    expect(await page.locator("#line").evaluate((el) => el.getAnimations().length)).toBe(0);
  });
});

test("a picked photo is drawn without sending anything over the network", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await page.locator("#photo").setInputFiles({
    name: "photo.jpg",
    mimeType: "image/jpeg",
    buffer: readFileSync("public/mona-lisa.jpg"),
  });
  await expect(drawing(page)).toHaveAccessibleName(/^Your photo, drawn in one single line/, { timeout: 20_000 });
  expect(requests).toEqual([]);
});

test("more detail means more dots", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the Mona Lisa" }).click();
  await expect(drawing(page)).toBeVisible({ timeout: 20_000 });
  await page.getByLabel(/Detail/).fill("10000");
  await expect(page.locator("#detail-out")).toHaveText("10,000 dots");
  await expect(page.locator("#stat")).toContainText("One line through 10,000 dots", { timeout: 20_000 });
  expect((await lineData(page))!.match(/L/g)).toHaveLength(9999);
});

test("the drawing downloads as a PNG", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the Mona Lisa" }).click();
  await expect(drawing(page)).toBeVisible({ timeout: 20_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  expect(download.suggestedFilename()).toBe("one-line.png");
  const bytes = readFileSync((await download.path())!);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
});

test("a file that isn't a photo gets a plain message", async ({ page }) => {
  await page.goto("/");
  await page.locator("#photo").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByText("That file isn't a photo this browser can open.")).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    const empty = await contrastRatios(page);
    for (const { sel, text, ratio } of empty) expect(ratio, `${sel} "${text}"`).toBeGreaterThanOrEqual(4.5);

    await page.getByRole("button", { name: "Try the Mona Lisa" }).click();
    await expect(drawing(page)).toBeVisible({ timeout: 20_000 });
    const all = await contrastRatios(page);
    expect(all.length).toBeGreaterThan(12);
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
    const selectors = ["h1", "p", "label", "button", "footer", "output", "a", "b", "span"];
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
