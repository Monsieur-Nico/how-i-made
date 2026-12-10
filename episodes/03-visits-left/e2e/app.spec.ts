import { expect, test, type Page } from "@playwright/test";

test("opens on 60 visits, one dot each, with this year's 3 marked", async ({ page }) => {
  await page.goto("/");
  const result = page.getByTestId("result-1");
  await expect(result.getByTestId("count")).toHaveText("60");
  await expect(result).toContainText("more visits");
  await expect(result).toContainText("3 a year for 20 years, counting to 85.");
  await expect(result.locator(".dot")).toHaveCount(60);
  await expect(result.locator(".dot.now")).toHaveCount(3);
  await expect(result).toContainText("One more visit a year makes it 80.");
});

test("updates as you type", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Their age").fill("70");
  await expect(page.getByTestId("result-1").getByTestId("count")).toHaveText("45");
  await page.getByLabel("Visits a year").fill("4");
  await expect(page.getByTestId("result-1").getByTestId("count")).toHaveText("60");
  await expect(page.getByTestId("result-1").locator(".dot")).toHaveCount(60);
});

test("counts a second parent separately", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Second parent's age").fill("62");
  await expect(page.getByTestId("result-2").getByTestId("count")).toHaveText("69");
  await expect(page.getByTestId("result-1")).toContainText("Parent 1");
  await expect(page.getByTestId("result-2")).toContainText("Parent 2");
});

test("is kind when they're already past the age counted to", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Their age").fill("88");
  await expect(page.getByTestId("result-1")).toContainText("Every visit from here is a bonus.");
  await expect(page.getByTestId("result-1").locator(".dot")).toHaveCount(0);
});

test("the address is a link to the same count", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Visits a year").fill("2");
  await expect(page).toHaveURL(/\?a=65&v=2&to=85$/);
  await page.goto(page.url());
  await expect(page.getByLabel("Visits a year")).toHaveValue("2");
  await expect(page.getByTestId("result-1").getByTestId("count")).toHaveText("40");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/?a=65&b=62&v=3&to=85");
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
    const selectors = ["h1", "h2", "p", "label", "button", "footer", "input", "[data-testid=count]"];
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
