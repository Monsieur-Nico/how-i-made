import { expect, test, type Page } from "@playwright/test";

// 20 December 2026, the day before the solstice, mid-afternoon in New York.
const NOW = new Date("2026-12-20T20:00:00Z");

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW);
});

const pick = (page: Page, city: string) => page.getByLabel("Your city").selectOption({ label: city });
const headline = (page: Page) => page.locator("#headline");
const row = (page: Page, label: string) => page.locator(".facts > div").filter({ has: page.locator("dt", { hasText: label }) }).locator("dd");

test("starts empty, waiting for a city", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Sunsets are already getting later.");
  await expect(page.getByLabel("Your city")).toHaveValue("");
  await expect(page.locator("#result")).toBeHidden();
});

test("New York: sunsets have been getting later since early December", async ({ page }) => {
  await page.goto("/");
  await pick(page, "New York, USA");
  await expect(headline(page)).toHaveText("Sunsets in New York have been getting later since December 7.");
  await expect(headline(page).locator("b")).toHaveText("December 7");
  await expect(row(page, "Daylight today")).toHaveText("9 h 15 min");
  await expect(row(page, "Shortest day")).toContainText("Tomorrow, December 21");
  await expect(row(page, "Earliest sunset")).toContainText("December 7, 4:28 PM");
  await expect(row(page, "Latest sunrise")).toContainText("January 4, 7:20 AM");
  await expect(row(page, "Latest sunrise")).toContainText("still to come");
  await expect(row(page, "Won back by New Year")).toHaveText("+3 min 57 s");
  await expect(row(page, "First extra hour")).toHaveText("February 5");
  await expect(page.locator("#chart")).toBeVisible();
});

test("Sydney: the mirror story, with the longest day", async ({ page }) => {
  await page.goto("/");
  await pick(page, "Sydney, Australia");
  await expect(headline(page)).toHaveText("Sunsets in Sydney keep getting later until January 7.");
  await expect(row(page, "Longest day")).toContainText("December 22");
  await expect(row(page, "Lost by New Year")).toHaveText(/^−2 min/);
});

test("Tromsø: the sun doesn't rise until January", async ({ page }) => {
  await page.goto("/");
  await pick(page, "Tromsø, Norway");
  await expect(headline(page)).toHaveText("The sun doesn't rise in Tromsø until January 15.");
  await expect(row(page, "Daylight today")).toHaveText("None: the sun stays down");
  await expect(page.locator("#chart")).toBeHidden();
});

test("Singapore: the days barely change", async ({ page }) => {
  await page.goto("/");
  await pick(page, "Singapore, Singapore");
  await expect(headline(page)).toContainText("Days in Singapore barely change");
  await expect(page.locator("#chart")).toBeHidden();
});

test("picking cities makes no network request", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  for (const city of ["New York, USA", "Sydney, Australia", "Tromsø, Norway", "London, UK"]) {
    await pick(page, city);
    await expect(page.locator("#result")).toBeVisible();
  }
  expect(requests).toEqual([]);
});

test("the page fits a phone with no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await pick(page, "New York, USA");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    for (const { sel, text, ratio } of await contrastRatios(page)) expect(ratio, `${sel} "${text}"`).toBeGreaterThanOrEqual(4.5);

    await pick(page, "New York, USA");
    await expect(page.locator("#result")).toBeVisible();
    const all = await contrastRatios(page);
    expect(all.length).toBeGreaterThan(15);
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
    const color = (el: Element) => {
      const style = getComputedStyle(el);
      return el instanceof SVGElement ? parse(style.fill) : parse(style.color);
    };
    const selectors = ["h1", "h2", "p", "label", "select", "footer", "dt", "dd", "a", "b", "span", "svg text"];
    return selectors.flatMap((sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden" && el.textContent?.trim())
        .map((el) => {
          const a = lum(color(el));
          const b = lum(background(el));
          return { sel, text: (el.textContent ?? "").trim().slice(0, 30), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
        }),
    );
  });
}
