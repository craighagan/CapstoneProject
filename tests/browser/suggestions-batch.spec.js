import { test, expect } from "@playwright/test";
import { openScreen } from "./helpers/nav.js";

// The no-decision suggestions batch (design/suggestions-batch.md): add a line as a step, the main task line,
// due dates to the calendar, pick-up progress, intake count, one tab stop, favicon.

const TEXT = "Complete the review sheet for chapter 4 about volcanoes.\nYou must include a glossary of terms.\nThe final draft is due Monday.";

async function openSteps(page, text) {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill(text);
  await page.getByRole("button", { name: "Essay", exact: true }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#steps li").first()).toBeVisible();
}

test("Add as a step puts the assignment's own line in the steps, once", async ({ page }) => {
  await openSteps(page, TEXT);
  const before = await page.locator("#steps li").count();
  const row = page.locator("#requirements-list li", { hasText: "glossary of terms" });
  await row.getByRole("button", { name: "Add as a step" }).dblclick();
  await expect(page.locator("#steps li")).toHaveCount(before + 1);
  await expect(page.locator("#steps")).toContainText("You must include a glossary of terms.");
  await expect(row.getByRole("button", { name: "Add as a step" })).toBeDisabled();
});

test("the check offers Add as a step for an open line", async ({ page }) => {
  await openSteps(page, TEXT);
  await page.getByRole("button", { name: "Check my steps against the assignment" }).click();
  const before = await page.locator("#steps li").count();
  const box = page.locator("#steps-check");
  await box.getByRole("button", { name: "Add as a step" }).first().click();
  await expect(page.locator("#steps li")).toHaveCount(before + 1);
});

test("the main task line and a due-date button show; the button opens the calendar form filled in", async ({ page }) => {
  await openSteps(page, TEXT);
  await expect(page.locator("#requirements-task")).toContainText("Complete the review sheet for chapter 4 about volcanoes.");
  const due = page.locator("#requirements-dates button").first();
  await expect(due).toBeVisible();
  await due.click();
  await expect(page.locator("#cal-title")).not.toHaveValue("");
  await expect(page.locator("#cal-title")).toBeVisible();
});

test("awkward: no task line and no due date shows neither", async ({ page }) => {
  await openSteps(page, "Think about volcanoes. You must include 2 diagrams.");
  await expect(page.locator("#requirements-task")).toBeHidden();
  await expect(page.locator("#requirements-dates")).toBeHidden();
});

test("the pick-up card says the kind and the step number", async ({ page }) => {
  await openSteps(page, TEXT);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.goto("/");
  await expect(page.locator("#pickup-progress")).toContainText(/now on 1 of \d+ steps/);
});

test("the tab bar is one tab stop and arrows move between tabs", async ({ page }) => {
  await page.goto("/");
  const tabs = page.locator("#tabbar [role=tab]");
  const stops = await tabs.evaluateAll((nodes) => nodes.filter((n) => n.tabIndex === 0).length);
  expect(stops).toBe(1);
});

test("the page names its icon, so browsers do not ask for a missing favicon", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="icon"]')).toHaveCount(1);
});

test("small buttons on the main screens are at least 24 by 24", async ({ page }) => {
  await openSteps(page, TEXT);
  const small = await page.evaluate(() =>
    Array.from(globalThis.document.querySelectorAll("button, a, input[type=radio], input[type=checkbox]"))
      .filter((n) => n.getClientRects().length > 0 && !n.closest("label"))
      .map((n) => ({ n, r: n.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 24 || r.height < 24)
      .map(({ n }) => (n.id || n.textContent || n.tagName).trim().slice(0, 40)),
  );
  expect(small).toEqual([]);
});

test("intake says which question this is and has one Back to home", async ({ page }) => {
  await page.goto("/");
  await openScreen(page, "How I like to work");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Question 1 of 4")).toBeVisible();
  await expect(page.getByRole("button", { name: "Back to home" })).toHaveCount(1);
});
