import { expect, test } from "@playwright/test";

test("the page can be installed and works offline", async ({ page, context, request }) => {
  await page.goto("/");

  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href!)).json();
  expect(manifest.name).toBe(await page.title());
  expect(manifest.short_name.length).toBeLessThanOrEqual(12);
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("./");
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  for (const icon of manifest.icons) {
    const served = await request.get(icon.src);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toContain("image/png");
  }
  const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect((await request.get(touch!)).status()).toBe(200);

  // The offline worker takes over, then the page still opens with no network.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("h1")).toBeVisible();
  await context.setOffline(false);
});

const offerInstall = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const offer = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => { (window as unknown as { prompted: boolean }).prompted = true; },
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    window.dispatchEvent(offer);
  });

test("a banner and a card offer the install when the browser allows it", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Get the app" });
  const card = page.locator("#install");
  await expect(banner).toBeHidden();
  await expect(card).toBeHidden();

  await offerInstall(page);
  await expect(banner).toBeVisible();
  await expect(banner.locator("img")).toHaveAttribute("src", /icon-192\.png$/);
  await expect(card.getByRole("button", { name: "Install app" })).toBeVisible();

  await banner.getByRole("button", { name: "Install", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted)).toBe(true);
  await expect(banner).toBeHidden();
  await expect(card).toBeHidden();
});

test("closing the banner keeps it closed, and the card stays", async ({ page }) => {
  await page.goto("/");
  await offerInstall(page);
  const banner = page.getByRole("region", { name: "Get the app" });
  await banner.getByRole("button", { name: "Not now" }).click();
  await expect(banner).toBeHidden();
  await expect(page.locator("#install").getByRole("button", { name: "Install app" })).toBeVisible();

  await page.reload();
  await offerInstall(page);
  await expect(page.locator("#install").getByRole("button", { name: "Install app" })).toBeVisible();
  await expect(banner).toBeHidden();
});

test.describe("on an iPhone", () => {
  test.use({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });

  test("shows how to add it to the home screen, with Safari's icons", async ({ page }) => {
    await page.goto("/");
    const banner = page.getByRole("region", { name: "Get the app" });
    await expect(banner).toBeVisible();
    await expect(banner.getByText("Add to Home Screen")).toBeVisible();
    await expect(banner.locator("svg")).toHaveCount(2);
    await expect(page.locator("#install").getByText("Add to Home Screen")).toBeVisible();
    await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0);
  });
});
