import { expect, test, type Page } from "@playwright/test";

test("opens on the bigger pack costing more per gram", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("verdict")).toContainText("Pack A is cheaper per 100 g.");
  await expect(page.getByTestId("verdict")).toContainText("The bigger pack costs 4% more per 100 g.");
  await expect(page.getByTestId("result-A")).toContainText("48¢ per 100 g");
  await expect(page.getByTestId("result-A")).toContainText("Cheapest");
  await expect(page.getByTestId("result-B")).toContainText("50¢ per 100 g");
  await expect(page.getByTestId("result-B")).toContainText("+4%");
});

test("updates as you type", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Pack B price").fill("5.40");
  await expect(page.getByTestId("verdict")).toContainText("Pack B is cheaper per 100 g.");
  await expect(page.getByTestId("verdict")).toContainText("The bigger pack really is the better deal.");
  await expect(page.getByTestId("result-B")).toContainText("45¢ per 100 g");
});

test("counts every pack in a multipack and compares a third pack", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add a pack" }).click();
  await page.getByLabel("Pack C price").fill("6.30");
  await page.getByLabel("Pack C size").fill("500");
  await page.getByLabel("Pack C how many").fill("3");
  // 3 × 500 g for $6.30 is 42¢ per 100 g.
  await expect(page.getByTestId("result-C")).toContainText("42¢ per 100 g");
  await expect(page.getByTestId("verdict")).toContainText("Pack C is the cheapest per 100 g.");
  await page.getByRole("button", { name: "Remove pack C" }).click();
  await expect(page.getByTestId("result-C")).toHaveCount(0);
  await expect(page.getByTestId("verdict")).toContainText("Pack A is cheaper per 100 g.");
});

test("converts pounds and grams, and refuses weight against volume", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Pack B price").fill("4.00");
  await page.getByLabel("Pack B size").fill("1");
  await page.getByLabel("Pack B unit").selectOption("lb");
  await expect(page.getByTestId("result-B")).toContainText("88.2¢ per 100 g");
  await page.getByLabel("Pack B unit").selectOption("ml");
  await expect(page.getByTestId("verdict")).toContainText("Weight and volume can't be compared");
  await expect(page.getByText("Cheapest")).toHaveCount(0);
});

test("the address is a link to the same comparison", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Pack A price").fill("2.10");
  await expect(page).toHaveURL(/\?p=2\.10_500g&p=6\.00_1\.2kg$/);
  await page.goto(page.url());
  await expect(page.getByLabel("Pack A price")).toHaveValue("2.10");
  await expect(page.getByTestId("result-A")).toContainText("42¢ per 100 g");
});

test("asks for two packs when one is empty", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Pack B price").fill("");
  await expect(page.getByTestId("verdict")).toContainText("Fill in a price and a size for at least two packs.");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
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
    const selectors = ["h1", "h2", "p", "label", "legend", "button", "footer", ".badge", ".per", "input", "select"];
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
