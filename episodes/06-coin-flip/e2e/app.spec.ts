import { expect, test, type Page } from "@playwright/test";

/** The rate a tally shows, as a number: "50.8%" → 50.8. */
async function rate(page: Page, coin: "study" | "fair") {
  const text = await page.getByTestId(`${coin}-rate`).textContent();
  return Number(text!.replace("%", ""));
}

test("opens on the claim, with empty tallies", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A coin flip isn't 50/50.");
  await expect(page.getByTestId("study-rate")).toHaveText("–");
  await expect(page.getByTestId("fair-rate")).toHaveText("–");
  await expect(page.getByTestId("study-count")).toHaveText("0 flips");
  await expect(page.getByRole("link", { name: /Bartoš et al/ })).toHaveAttribute("href", "https://arxiv.org/abs/2310.04153");
});

test("one flip from heads up lands heads or tails, and says whether that's the side it started on", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("radio", { name: "Heads up" }).check();
  await page.getByRole("button", { name: "Flip it" }).click();
  await expect(page.getByTestId("flip-result")).toHaveText(/^(Heads, the side it started on\.|Tails: it turned over\.)$/);
  await page.getByRole("radio", { name: "Tails up" }).check();
  await page.getByRole("button", { name: "Flip it" }).click();
  await expect(page.getByTestId("flip-result")).toHaveText(/^(Tails, the side it started on\.|Heads: it turned over\.)$/);
});

test("10,000 flips: both coins counted, each near its own rate", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Flip 10,000 times" }).click();
  await expect(page.getByTestId("study-count")).toHaveText("10,000 flips");
  await expect(page.getByTestId("fair-count")).toHaveText("10,000 flips");
  // Four standard errors at 10,000 flips is 2 points either way.
  expect(Math.abs((await rate(page, "study")) - 50.8)).toBeLessThan(2);
  expect(Math.abs((await rate(page, "fair")) - 50)).toBeLessThan(2);
  await expect(page.locator(".chart polyline")).toHaveCount(2);
});

test("the study's 350,757 flips settle on 50.8%, about 2,806 more than a fair coin", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Flip 350,757 times, like the study" }).click();
  await expect(page.getByTestId("study-count")).toHaveText("350,757 flips");
  // Four standard errors at 350,757 flips is a third of a point.
  expect(Math.abs((await rate(page, "study")) - 50.8)).toBeLessThan(0.34);
  expect(Math.abs((await rate(page, "fair")) - 50)).toBeLessThan(0.34);
  await expect(page.getByTestId("extra")).toContainText("2,806");
});

test("with reduced motion, the tallies fill at once and the coin doesn't spin", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Flip 10,000 times" }).click();
  // No animation frames to wait for: the count is final straight after the click.
  expect(await page.getByTestId("study-count").textContent()).toBe("10,000 flips");
  await page.getByRole("button", { name: "Flip it" }).click();
  const spin = () => page.locator("#coin").evaluate((el) => getComputedStyle(el).animationName);
  expect(await spin()).toBe("none");
  // Without the setting, the same click spins the coin.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("button", { name: "Flip it" }).click();
  expect(await spin()).toBe("coin-spin");
});

test("the fair call comes out heads or tails, from a hidden start", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Call it fairly" }).click();
  await expect(page.getByTestId("fair-result")).toHaveText(/^(Heads|Tails)$/);
});

test("nothing is sent anywhere", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1")) sent.push(r.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Flip it" }).click();
  await page.getByRole("button", { name: "Flip 10,000 times" }).click();
  await page.getByRole("button", { name: "Call it fairly" }).click();
  await expect(page.getByTestId("study-count")).toHaveText("10,000 flips");
  expect(sent).toEqual([]);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`text passes 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Flip it" }).click();
    await page.getByRole("button", { name: "Flip 350,757 times, like the study" }).click();
    await page.getByRole("button", { name: "Call it fairly" }).click();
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
    const selectors = ["h1", "h2", "p", "label", "legend", "button", "footer", "a", "span", "strong", "output"];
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
