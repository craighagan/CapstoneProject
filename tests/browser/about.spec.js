import { test, expect } from "@playwright/test";

test("the about page shows its pictures, fits a phone, and opens the app", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/about/");
  await expect(page.getByRole("heading", { level: 1, name: "Ben's Steps" })).toBeVisible();
  expect(await page.locator("img").evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Open Ben's Steps" }).first().click();
  await expect(page.getByRole("heading", { name: "What's the assignment?" })).toBeVisible();
});
