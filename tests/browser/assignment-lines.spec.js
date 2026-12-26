import { test, expect } from "@playwright/test";
import { openScreen } from "./helpers/nav.js";

// Add as a step, the main thing, due dates, the pick-up place, and the small fixes (design/suggestions-batch.md).
const TEXT = "Complete the review sheet about volcanoes.\nYou must include a glossary of terms.\nThe final draft is due Monday.";

async function openSteps(page, text = TEXT) {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill(text);
  await page.getByRole("button", { name: "Essay", exact: true }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#steps li").first()).toBeVisible();
}
const row = (page) => page.locator("#requirements-list li", { hasText: "glossary of terms" });
const addTo = (scope) => scope.getByRole("button", { name: /^Add as a step/ });

test("Add as a step puts the assignment's own line in the steps, once", async ({ page }) => {
  await openSteps(page);
  const before = await page.locator("#steps li").count();
  await addTo(row(page)).dblclick();
  await expect(page.locator("#steps li")).toHaveCount(before + 1);
  await expect(page.locator("#steps li").last()).toHaveText("You must include a glossary of terms.");
  await expect(row(page)).toContainText("Added");
});

test("from the keyboard, focus stays on the line that was added", async ({ page }) => {
  await openSteps(page);
  await addTo(row(page)).press("Enter");
  await expect(row(page).locator("span")).toBeFocused();
});

test("an added step is kept by the two-minute start, a refresh, and a second Suggest", async ({ page }) => {
  await openSteps(page);
  await addTo(row(page)).click();
  await page.locator("#two-minute").click();
  await expect(page.locator("#steps")).toContainText("glossary of terms");
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator("#steps")).toContainText("glossary of terms");
  await expect(row(page)).toContainText("Added");
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#message")).toContainText("replaces the steps you wrote");
  await expect(page.locator("#steps")).toContainText("glossary of terms");
});

test("adding while the editor is open keeps the changes being made", async ({ page }) => {
  await openSteps(page);
  await page.locator("#change-steps").click();
  await page.getByLabel("Step 1", { exact: true }).fill("My own first step");
  await addTo(row(page)).click();
  await expect(page.locator("#steps-editor")).toBeVisible();
  await expect(page.getByLabel("Step 1", { exact: true })).toHaveValue("My own first step");
  await expect(row(page)).toContainText("Added");
  await expect(page.locator("#steps-editor input[type=text]").last()).toHaveValue("You must include a glossary of terms.");
  await page.getByRole("button", { name: "Leave my steps as they were" }).click();
  await expect(addTo(row(page))).toBeVisible(); // it is not a step any more
});

test("writing my own steps: an added line fills the empty box", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill(TEXT);
  await page.getByRole("button", { name: "I'll write my steps" }).click();
  await addTo(row(page)).click();
  await expect(page.locator("#steps-editor input[type=text]")).toHaveCount(1);
  await expect(page.getByLabel("Step 1", { exact: true })).toHaveValue("You must include a glossary of terms.");
});

test("the check offers Add as a step for an open line, then checks again", async ({ page }) => {
  await openSteps(page);
  await page.locator("#check-steps").click();
  const before = await page.locator("#steps li").count();
  const open = await addTo(page.locator("#steps-check")).count();
  await addTo(page.locator("#steps-check")).first().click();
  await expect(page.locator("#steps li")).toHaveCount(before + 1);
  await expect(addTo(page.locator("#steps-check"))).toHaveCount(open - 1);
  await expect(page.locator("#steps-check")).not.toBeEmpty();
});

test("the main thing and a due date show; the date opens the calendar form filled in", async ({ page }) => {
  await openSteps(page);
  await expect(page.locator("#requirements-main")).toHaveText("The main thing: Complete the review sheet about volcanoes.");
  await page.getByRole("button", { name: 'Put "The final draft is due Monday" on my calendar' }).click();
  await expect(page.locator("#cal-title")).toHaveValue("The final draft is due Monday");
  const day = await page.locator("#cal-day").inputValue();
  expect(new Date(`${day}T12:00`).getDay()).toBe(1);
  await page.getByRole("button", { name: "Add to my calendar" }).click(); // a day is enough: it saves as it is
  const item = page.locator("li[data-id]", { hasText: "The final draft is due Monday" });
  await expect(item).toHaveCount(1);
  await expect(item.getByRole("link", { name: /^Add to Google Calendar/ })).toHaveAttribute("href", new RegExp(`dates=${day.replace(/-/g, "")}%2F`));
  await page.getByRole("button", { name: "Back to home" }).first().click();
  await expect(page.locator("#steps li").first()).toBeVisible(); // the steps waited
});

test("Add to Google Calendar is a filled-in link in a new tab, and nothing is sent before it is pressed", async ({ page, context }) => {
  const asked = [];
  await context.route(/google\.com/, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ body: "ok" });
  });
  await openSteps(page);
  const link = page.locator("#requirements-dates a");
  await expect(link).toHaveText("Add to Google Calendar");
  await expect(page.locator("#requirements-dates")).toContainText("Google gets those when you press it");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  expect(asked).toEqual([]);
  const opening = context.waitForEvent("page");
  await link.click();
  await (await opening).waitForLoadState();
  expect(new URL(asked[0]).searchParams.get("text")).toBe("The final draft is due Monday");
  await expect(page.locator("#steps li").first()).toBeVisible();
});

test("a due date never replaces something half typed in the calendar", async ({ page }) => {
  await openSteps(page);
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.locator("#cal-open").click();
  await page.locator("#cal-title").fill("Dentist");
  await page.getByRole("button", { name: "Back to home" }).first().click();
  await page.locator("#requirements-dates button").click();
  await expect(page.locator("#cal-title")).toHaveValue("Dentist");
  await expect(page.locator("#cal-message")).toContainText("already adding something");
});

test("a one-line prompt shows no card about what the assignment says", async ({ page }) => {
  for (const text of ["build an iphone app", "i need to build an iphone app"]) {
    await openSteps(page, text);
    await expect(page.locator("#requirements")).toBeHidden();
    await page.evaluate(() => globalThis.localStorage.clear());
  }
});

test("the pick-up card says the kind and the step number", async ({ page }) => {
  await openSteps(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.goto("/");
  await expect(page.locator("#pickup-where")).toHaveText(/^Essay, step 1 of \d+$/);
});

test("the tab bar is one stop for the Tab key, and the page names its icon", async ({ page }) => {
  await page.goto("/");
  const stops = await page.locator("#tabbar [role=tab]").evaluateAll((nodes) => nodes.filter((node) => node.tabIndex === 0).length);
  expect(stops).toBe(1);
  await expect(page.locator('link[rel="icon"]')).toHaveCount(1);
});

test("How I like to work says which question this is and has one Back to home", async ({ page }) => {
  await page.goto("/");
  await openScreen(page, "How I like to work");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Question 1 of 4")).toBeVisible();
  await expect(page.getByRole("button", { name: "Back to home" })).toHaveCount(1);
});
