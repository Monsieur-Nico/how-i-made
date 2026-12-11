import { expect, test, type Page } from "@playwright/test";

const person = (page: Page, name: string) => page.getByTestId("person").filter({ hasText: name });

test("opens on a dinner where the even split overcharges the salad eater", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("total")).toContainText("$151.20");
  await expect(person(page, "Sam").getByTestId("pays")).toHaveText("$15.12");
  await expect(person(page, "Sam").getByTestId("diff")).toHaveText("Sam saves $22.68");
  await expect(person(page, "Sam")).toContainText("Even split $37.80");
  await expect(person(page, "Alex").getByTestId("diff")).toHaveText("Alex pays $35.28 more");
});

test("New bill starts empty, with examples only as placeholders", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New bill" }).click();
  await expect(page.getByLabel("Add a person")).toHaveValue("");
  await expect(page.getByLabel("Add a person")).toHaveAttribute("placeholder", "e.g. Sam");
  await expect(page.getByLabel("Tax", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Tip", { exact: true })).toHaveValue("");
  await expect(page.getByTestId("person")).toHaveCount(0);
  await expect(page.getByTestId("empty")).toBeVisible();
});

/** Types the opening dinner into an empty bill, the way someone at the table would. */
async function typeDinner(page: Page) {
  await page.getByRole("button", { name: "New bill" }).click();
  for (const name of ["Sam", "Alex", "Jo", "Kim"]) {
    await page.getByLabel("Add a person").fill(name);
    await page.getByLabel("Add a person").press("Enter");
  }
  const items: [string, string, string[]][] = [
    ["Salad", "12", ["Sam"]],
    ["Steak", "34", ["Alex"]],
    ["3 drinks", "24", ["Alex"]],
    ["Pasta", "18", ["Jo"]],
    ["Burger", "16", ["Kim"]],
    ["2 drinks", "16", ["Jo", "Kim"]],
  ];
  for (const [i, [name, price, who]] of items.entries()) {
    await page.getByRole("button", { name: "Add an item" }).click();
    await page.getByLabel(`Item ${i + 1} name`).fill(name);
    await page.getByLabel(`Item ${i + 1} price`).fill(price);
    const chips = page.getByRole("group", { name: `Who had item ${i + 1}` });
    for (const w of who) await chips.getByRole("button", { name: w, exact: true }).click();
  }
  await page.getByLabel("Tax", { exact: true }).fill("8");
  await page.getByLabel("Tip", { exact: true }).fill("18");
}

test("typing the dinner in gives each person's share", async ({ page }) => {
  await page.goto("/");
  await typeDinner(page);
  await expect(page.getByTestId("total")).toContainText("$151.20");
  await expect(person(page, "Sam").getByTestId("diff")).toHaveText("Sam saves $22.68");
  await expect(person(page, "Jo").getByTestId("pays")).toHaveText("$32.76");
  await expect(person(page, "Kim").getByTestId("pays")).toHaveText("$30.24");
});

test("a bottle shared by everyone but Sam doesn't touch Sam's share", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add an item" }).click();
  await page.getByLabel("Item 7 name").fill("Wine");
  await page.getByLabel("Item 7 price").fill("30");
  const chips = page.getByRole("group", { name: "Who had item 7" });
  await chips.getByRole("button", { name: "Everyone" }).click();
  await chips.getByRole("button", { name: "Sam", exact: true }).click();
  await expect(chips.getByRole("button", { name: "Sam", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(person(page, "Sam").getByTestId("pays")).toHaveText("$15.12");
  await expect(person(page, "Sam")).toContainText("Even split $47.25");
  await expect(person(page, "Sam").getByTestId("diff")).toHaveText("Sam saves $32.13");
});

test("an item nobody had is flagged and left out", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add an item" }).click();
  await page.getByLabel("Item 7 name").fill("Bread");
  await page.getByLabel("Item 7 price").fill("5");
  await expect(page.getByTestId("warning")).toContainText("Tick who had Bread");
  await expect(page.getByTestId("total")).toContainText("$151.20");
});

test("tip on the total, and tax and tip as amounts", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Tip on the total, after tax").check();
  await expect(page.getByTestId("total")).toContainText("$152.93");
  await page.getByLabel("Tip on the total, after tax").uncheck();
  await page.getByLabel("Tax unit").selectOption("amount");
  await page.getByLabel("Tax", { exact: true }).fill("10");
  await page.getByLabel("Tip unit").selectOption("amount");
  await page.getByLabel("Tip", { exact: true }).fill("20");
  await expect(page.getByTestId("total")).toContainText("$150.00");
});

test("removing a person takes them off every item", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Remove Kim" }).click();
  await expect(page.getByTestId("person")).toHaveCount(3);
  // The 2 drinks Jo and Kim shared are now Jo's alone.
  await expect(person(page, "Jo").getByTestId("pays")).toHaveText(`$${((26 + 8) * 1.26).toFixed(2)}`);
  await expect(page.getByTestId("warning")).toContainText("Tick who had Burger");
});

test("a shared link reopens the same bill", async ({ page, context }) => {
  await page.goto("/");
  await page.getByLabel("Item 1 price").fill("14.50");
  await page.getByLabel("Tip", { exact: true }).fill("20");
  await expect(person(page, "Sam").getByTestId("pays")).not.toHaveText("$15.12");
  const pays = await person(page, "Sam").getByTestId("pays").textContent();
  const url = page.url();
  expect(url).toContain("#");

  const other = await context.newPage();
  await other.goto(url);
  await expect(other.getByLabel("Item 1 price")).toHaveValue("14.50");
  await expect(person(other, "Sam").getByTestId("pays")).toHaveText(pays!);
});

test("Copy link puts this bill's link on the clipboard", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test("nothing is sent anywhere", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1")) sent.push(r.url());
  });
  await page.goto("/");
  await typeDinner(page);
  expect(sent).toEqual([]);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await page.getByRole("button", { name: "Add an item" }).click();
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
    const selectors = ["h1", "h2", "p", "label", "legend", "button", "footer", "input", "select", "span", "strong"];
    return selectors.flatMap((sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => (el as HTMLElement).offsetParent !== null && (el.textContent?.trim() || (el as HTMLInputElement).value))
        .map((el) => {
          const a = lum(parse(getComputedStyle(el).color));
          const b = lum(background(el));
          return { sel, text: (el.textContent ?? "").trim().slice(0, 30), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
        }),
    );
  });
}
