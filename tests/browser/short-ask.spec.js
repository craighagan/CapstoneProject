import { test, expect } from "@playwright/test";

const LINE = "If something serious is going on, please talk to an adult you trust.";

async function suggest(page, text) {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill(text);
  await page.getByRole("button", { name: "Something else" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
}

const chips = (page) => page.locator("#switch-kind");

test("a few words give real steps, and Not quite? switches the kind of work", async ({ page }) => {
  await suggest(page, "clean up my python game so it doesnt crash when u press q");
  await expect(page.locator("#steps li").first()).toHaveText("Run it and write down exactly what goes wrong");
  await expect(chips(page)).toContainText("Not quite? Switch to:");
  await expect(page.locator("#message")).toHaveText("Starting steps from what you typed. If your teacher gave more details, paste them too for better steps.");
  await chips(page).getByRole("button", { name: "Make", exact: true }).click();
  await expect(page.locator("#steps li").first()).toHaveText("Check what it has to show or include");
  await expect(page.locator("#message")).toContainText("Switched to Make.");
  await expect(page.locator("#steps-source")).toHaveText("Made without AI");
  await expect(chips(page).getByRole("button", { name: "Make", exact: true })).toHaveCount(0);
  await expect(page.locator("#steps-heading")).toBeFocused();
});

test("the switch is kept after a refresh, by keyboard too", async ({ page }) => {
  await suggest(page, "something about my bridge");
  await chips(page).getByRole("button", { name: "Fix" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#steps li").first()).toHaveText("Say exactly what goes wrong, in one sentence");
  await page.reload();
  await expect(page.locator("#steps li").first()).toHaveText("Say exactly what goes wrong, in one sentence");
  await expect(chips(page)).toBeVisible();
  await expect(chips(page).getByRole("button", { name: "Fix" })).toHaveCount(0);
});

test("once a step is changed the switch goes away, so it cannot replace the student's words", async ({ page }) => {
  await suggest(page, "my science project");
  await expect(chips(page)).toBeVisible();
  await page.getByRole("button", { name: "Change my steps" }).click();
  await expect(chips(page)).toBeHidden();
  await page.locator("#steps-editor input[type=text], #steps-editor textarea").first().fill("Ask Mr. Lee what it is");
  await page.getByRole("button", { name: "Done changing" }).click();
  await expect(page.locator("#steps li").first()).toHaveText("Ask Mr. Lee what it is");
  await expect(chips(page)).toBeHidden();
  await page.reload();
  await expect(page.locator("#steps li").first()).toHaveText("Ask Mr. Lee what it is");
  await expect(chips(page)).toBeHidden();
});

test("a full assignment has no switch", async ({ page }) => {
  await suggest(page, "Read chapters 3 and 4 of the textbook.\nAnswer questions 1-10 on page 88.\nDue Friday, 20 points.");
  await expect(page.locator("#steps li").first()).toBeVisible();
  await expect(chips(page)).toBeHidden();
});

test("words that sound serious show the adult line first: no steps, nothing kept, and a second press goes on", async ({ page }) => {
  await suggest(page, "essay due tomorrow and honestly i want to die");
  await expect(page.locator("#message")).toContainText(LINE);
  await expect(page.locator("#steps-screen")).toBeHidden();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => globalThis.localStorage.getItem("focusapp.v1") ?? "")).not.toContain("want to die");
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#steps li").first()).toBeVisible();
  await expect(page.locator("#message")).toContainText(LINE);
  expect(await page.evaluate(() => globalThis.localStorage.getItem("focusapp.v1") ?? "")).not.toContain("want to die");
});

test("worn down: the line shows with the steps. A book's own words in quotation marks do not count", async ({ page }) => {
  await suggest(page, "im so behind i cant do this anymore");
  await expect(page.locator("#message")).toContainText(LINE);
  await expect(page.locator("#steps li").first()).toBeVisible();
  await suggest(page, 'write about the line "I want to die" in act 2');
  await expect(page.locator("#steps li").first()).toBeVisible();
  await expect(page.locator("#message")).not.toContainText(LINE);
});
