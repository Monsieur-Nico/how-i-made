import { expect, test } from "@playwright/test";

const live = "https://monsieur-nico.github.io/how-i-made/01-discount-calculator/";

test("shared links get a preview with this episode's cover", async ({ page, request }) => {
  await page.goto("/");
  const meta = (attr: string, name: string) =>
    page.locator(`meta[${attr}="${name}"]`).getAttribute("content");

  expect(await meta("property", "og:url")).toBe(live);
  expect(await meta("property", "og:title")).toBeTruthy();
  expect(await meta("property", "og:description")).toBeTruthy();
  expect(await meta("name", "twitter:card")).toBe("summary_large_image");

  const image = await meta("property", "og:image");
  expect(image).toMatch(/^https:\/\//);
  expect(image!.startsWith(live)).toBe(true);

  const served = await request.get("./" + image!.slice(live.length));
  expect(served.status()).toBe(200);
  expect(served.headers()["content-type"]).toContain("image/png");
});
