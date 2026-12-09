import { expect, test, type Page } from "@playwright/test";
import { decodeGift } from "../src/link";

async function setUp(page: Page, names: string[], rules: [string, string][] = []) {
  await page.goto("/");
  await page.getByLabel("Names").fill(names.join("\n"));
  for (const [a, b] of rules) {
    await page.getByLabel("First person").selectOption(a);
    await page.getByLabel("Second person").selectOption(b);
    await page.getByRole("button", { name: "Add rule" }).click();
  }
}

test("draws names and gives each person a link, without showing the pairs", async ({ page }) => {
  await setUp(page, ["Ana", "Ben", "Cleo", "Dev"], [["Ana", "Ben"]]);
  await expect(page.getByTestId("rules")).toHaveText(/Ana and Ben can't get each other/);
  await page.getByRole("button", { name: "Draw names" }).click();

  const rows = page.getByTestId("links").getByRole("listitem");
  await expect(rows).toHaveCount(4);

  for (const giver of ["Ana", "Ben", "Cleo", "Dev"]) {
    const link = await page.getByLabel(`${giver}'s link`).inputValue();
    const gift = decodeGift(link.split("#gift=")[1]!);
    expect(gift?.giver).toBe(giver);
    // The receiver's name never appears on the giver's row.
    await expect(rows.filter({ hasText: giver })).not.toContainText(gift!.receiver);
  }
});

test("a link reveals only that person's match", async ({ page }) => {
  await setUp(page, ["Ana", "Ben", "Cleo", "Dev"], [["Ana", "Ben"]]);
  await page.getByRole("button", { name: "Draw names" }).click();
  const link = await page.getByLabel("Ana's link").inputValue();

  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hi Ana!");
  await expect(page.getByTestId("receiver")).toBeHidden();
  await page.getByRole("button", { name: "Reveal" }).click();
  const receiver = (await page.getByTestId("receiver").textContent())?.trim();
  expect(["Cleo", "Dev"]).toContain(receiver);
});

test("says who is stuck when the rules make a draw impossible", async ({ page }) => {
  await setUp(page, ["Ana", "Ben", "Cleo"], [["Ana", "Ben"], ["Ana", "Cleo"]]);
  await page.getByRole("button", { name: "Draw names" }).click();
  await expect(page.getByRole("alert")).toHaveText("These rules leave Ana with nobody to give to.");
  await expect(page.getByTestId("links")).toBeHidden();
});

test("asks for at least 3 names", async ({ page }) => {
  await setUp(page, ["Ana", "Ben"]);
  await page.getByRole("button", { name: "Draw names" }).click();
  await expect(page.getByRole("alert")).toHaveText("Add at least 3 names.");
});

test("a broken link says so instead of showing a blank page", async ({ page }) => {
  await page.goto("/#gift=broken");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This link doesn't work");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await setUp(page, ["Ana", "Ben", "Cleo", "Dev"], [["Ana", "Ben"]]);
    await page.getByRole("button", { name: "Draw names" }).click();
    const organiser = await contrastRatios(page);
    await page.goto(await page.getByLabel("Ana's link").inputValue());
    await page.getByRole("button", { name: "Reveal" }).click();
    const reveal = await contrastRatios(page);
    const all = [...organiser, ...reveal];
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
    const selectors = ["h1", "p", "label", "button", "li", "footer", "[data-testid=receiver]"];
    return selectors.flatMap((sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => (el as HTMLElement).offsetParent !== null && el.textContent?.trim())
        .map((el) => {
          const a = lum(parse(getComputedStyle(el).color));
          const b = lum(background(el));
          return { sel, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
        }),
    );
  });
}
