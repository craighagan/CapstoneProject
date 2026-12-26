import { test, expect } from "@playwright/test";
import { WITHOUT_AI, CHOICE_LINE, MADE_LINE, SHORT_LINE } from "../../js/logic/step-words.js";

const ASSIGNMENT = [
  "Your task:",
  "1. Find three sources",
  "2) Take notes on each one",
  "- Write a draft",
  "Due Friday.",
].join("\n");

// Main path: paste, pick a kind, see the steps, ask for more, press Start.
// The steps come from the assignment (design/step-maker.md); the kind's starter steps wait under Show more steps.
test("paste, pick a kind, see steps from the assignment, show more, and press Start", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill(ASSIGNMENT);
  await page.getByRole("button", { name: "Essay" }).click();
  await expect(page.getByRole("button", { name: "Essay" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Suggest some to start" }).click();

  const steps = page.locator("#steps li");
  await expect(steps).toHaveText(["Find three sources", "Take notes on each one", "Write a draft"]);
  await expect(page.locator("#message")).toHaveText(MADE_LINE);
  await expect(page.locator("#steps-source")).toHaveText(WITHOUT_AI);

  await page.getByRole("button", { name: "Show more steps" }).click();
  // Three items from the paste plus seven essay starter steps.
  await expect(steps).toHaveCount(10);
  await expect(page.getByRole("button", { name: "Show more steps" })).toBeHidden();

  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Work" })).toBeVisible();
  await expect(page.getByText("Step 1 of 10")).toBeVisible();
  await expect(page.locator(".current-step")).toHaveText("Find three sources");
});

// Awkward path 1: nothing pasted. A gentle message, no steps, no red text.
test("pressing Suggest some to start with nothing pasted asks for text", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Essay" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.getByText("Paste something to start.")).toBeVisible();
  await expect(page.locator("#steps-screen")).toBeHidden();
});

// Awkward path 2: text pasted but no kind picked.
test("pasting without picking a kind asks the student to pick one", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("Read chapter 4.");
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.getByText("Tap the kind of work it is")).toBeVisible();
  await expect(page.locator("#steps-screen")).toBeHidden();
});

// Awkward path 3: text that looks like HTML is shown as plain text, never run.
test("pasted HTML is shown as text and does not run", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill('- <img src=x onerror="window.hacked = true"> <b>bold</b>');
  await page.getByRole("button", { name: "Reading" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#steps li").first()).toContainText("<img src=x onerror=");
  await expect(page.locator("#steps img, #steps b")).toHaveCount(0);
  expect(await page.evaluate(() => globalThis.hacked)).toBeUndefined();
});

// Awkward path 4: a very long paste is cut, and the student is told.
test("a paste over 6,000 characters is cut and the student is told", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("Read this. ".repeat(600));
  await page.getByRole("button", { name: "Problem set" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.getByText("The first 6,000 characters are kept.")).toBeVisible();
  await expect(page.locator("#steps li")).toHaveText(["Read this"]); // said 600 times, one step
});

// The two-minute start puts a short first step at the top, and Start begins with it.
test("the two-minute start goes first and the work screen begins with it", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("Read chapter 4.");
  await page.getByRole("button", { name: "Essay" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await page.getByRole("button", { name: "Give me a two-minute start" }).click();
  await expect(page.locator("#steps li").first()).toContainText("Set a timer for 2 minutes");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.locator(".current-step")).toContainText("Set a timer for 2 minutes");
});

// No job in the text: the starter steps for the kind, and no line saying they came from the assignment.
test("text with nothing to do in it gives the starter steps", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("Our class is about volcanoes this week.");
  await page.getByRole("button", { name: "Reading" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#steps li")).toHaveCount(5);
  await expect(page.locator("#steps li").first()).toHaveText("Skim the headings and the first and last paragraphs");
  await expect(page.locator("#message")).toBeEmpty();
});

// Two kinds of finished work: the app asks which, and no steps show until the student picks.
test("a poster or a video: the app asks which one, then gives the steps for that one", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("Make a poster or a 2-minute video about the water cycle. Use at least 3 sources.");
  await page.getByRole("button", { name: "Project" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.getByText(CHOICE_LINE)).toBeVisible();
  await expect(page.getByText(CHOICE_LINE)).toBeFocused();
  await expect(page.locator("#steps-screen")).toBeHidden();
  await page.getByRole("button", { name: "2-minute video" }).click();
  await expect(page.getByText(CHOICE_LINE)).toBeHidden();
  await expect(page.locator("#steps")).toContainText("Record the rest");
  await expect(page.locator("#steps")).not.toContainText("poster");
});

// The question is about the text on screen, so it goes away when the text changes.
test("changing the text takes the which-one question away", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("Make a poster or a short video about the water cycle.");
  await page.getByRole("button", { name: "Project" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.getByText(CHOICE_LINE)).toBeVisible();
  await page.getByLabel("Assignment text").fill("Read chapter 4.");
  await expect(page.getByText(CHOICE_LINE)).toBeHidden();
});

// A vague ask: small first steps, only as many as picked, and a line that asks for more details.
test("a vague ask gets a small start and a line that asks for more details", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("write an essay about the color blue");
  await page.getByRole("button", { name: "Essay" }).click();
  await page.getByLabel("3 steps").check();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#steps li")).toHaveCount(3);
  await expect(page.locator("#steps li").first()).toHaveText("List 3 things you know or wonder about the color blue");
  await expect(page.locator("#message")).toHaveText(SHORT_LINE);
  await page.getByRole("button", { name: "Show more steps" }).click();
  await expect(page.locator("#steps")).toContainText("Write the rest");
});

// Turned off once, the AI switch stays off after the page is opened again.
test("the AI switch is always there, and remembers that it was turned off", async ({ page }) => {
  await page.goto("/");
  const box = page.locator("#ai-use");
  await expect(box).toBeChecked();
  await page.getByRole("switch", { name: "Use AI to suggest steps" }).uncheck();
  await page.reload();
  await expect(box).not.toBeChecked();
});
