import { test, expect } from "@playwright/test";

async function openSteps(page, text) {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill(text);
  await page.getByRole("button", { name: "Reading" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#steps li").first()).toBeVisible();
}

// Five plain jobs give five steps. The editor tests then type the steps they need, so they do not depend on how the
// step maker words things.
const FIVE = "1. Find three sources\n2. Take notes\n3. Write a draft\n4. Check the facts\n5. Print the last page";
const TYPED = ["Find sources and take notes", "study for the test", "Write a draft", "Check the facts", "Hand it in today"];

async function openEditor(page) {
  await openSteps(page, FIVE);
  await page.getByRole("button", { name: "Change my steps" }).click();
  for (const [i, step] of TYPED.entries()) {
    await page.getByLabel(`Step ${i + 1}`, { exact: true }).fill(step);
  }
}

test("change, split, move, add Get ready and Put it away, then Start runs the edited steps", async ({ page }) => {
  await openEditor(page);
  await expect(page.getByRole("heading", { name: "Change my steps" })).toBeVisible();

  // Questions, never orders.
  await expect(page.getByText("This looks like more than one step. Split it?")).toBeVisible();
  await expect(page.getByText("What is the first small thing you would do for this step?")).toBeVisible();

  await page.getByRole("button", { name: "Split step 1" }).click();
  await expect(page.getByLabel("Step 1", { exact: true })).toHaveValue("Find sources");
  await expect(page.getByLabel("Step 2", { exact: true })).toHaveValue("Take notes");

  await page.getByLabel("Step 3", { exact: true }).fill("Make a list of the terms I need to know");
  await expect(page.getByText("What is the first small thing you would do for this step?")).toBeHidden();

  await page.getByRole("button", { name: "Move step 4 up" }).click();
  await expect(page.getByLabel("Step 3", { exact: true })).toHaveValue("Write a draft");

  await page.getByRole("button", { name: "Add a Get ready step" }).click();
  await page.getByRole("button", { name: "Add a Put it away step" }).click();
  await expect(page.getByRole("button", { name: "Add a Get ready step" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Add a Put it away step" })).toBeHidden();
  await page.getByRole("button", { name: "Remove step 7" }).click();

  await page.getByRole("button", { name: "Done changing" }).click();
  const steps = page.locator("#steps li");
  await expect(steps).toHaveText([
    "Get ready: gather what you need and clear a space to work",
    "Find sources",
    "Take notes",
    "Write a draft",
    "Make a list of the terms I need to know",
    "Check the facts",
    "Put it away: save your work and put your things away",
  ]);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Step 1 of 7")).toBeVisible();
  await expect(page.locator(".current-step")).toHaveText("Get ready: gather what you need and clear a space to work");
});

test("keep as one hides the question; join puts two steps together", async ({ page }) => {
  await openEditor(page);
  await page.getByRole("button", { name: "Keep step 1 as one" }).click();
  await expect(page.getByText("This looks like more than one step. Split it?")).toBeHidden();
  await page.getByRole("button", { name: "Join step 2 with the next" }).click();
  await expect(page.getByLabel("Step 2", { exact: true })).toHaveValue("study for the test; Write a draft");
});

test("removing every step asks for one; blank steps are dropped; leaving keeps the old steps", async ({ page }) => {
  await openSteps(page, FIVE);
  await page.getByRole("button", { name: "Change my steps" }).click();
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: "Remove step 1" }).click();
  }
  await page.getByRole("button", { name: "Done changing" }).click();
  await expect(page.getByText("Add at least one step to go on.")).toBeVisible();
  await page.getByRole("button", { name: "Add a step" }).click();
  await page.getByRole("button", { name: "Add a step" }).click();
  await page.getByLabel("Step 2", { exact: true }).fill("<b>Just this</b>");
  await page.getByRole("button", { name: "Done changing" }).click();
  await expect(page.locator("#steps li")).toHaveText(["<b>Just this</b>"]);

  await page.getByRole("button", { name: "Change my steps" }).click();
  await page.getByLabel("Step 1", { exact: true }).fill("Something else entirely");
  await page.getByRole("button", { name: "Leave my steps as they were" }).click();
  await expect(page.locator("#steps li")).toHaveText(["<b>Just this</b>"]);
});

test("a step cannot be split when it is too short, and a refresh mid-edit goes back to the paste screen", async ({ page }) => {
  await openSteps(page, "1. Read it\n2. Do it");
  await page.getByRole("button", { name: "Change my steps" }).click();
  await page.getByRole("button", { name: "Split step 1" }).click();
  await expect(page.getByLabel("Step 1", { exact: true })).toHaveValue("Read it");
  await page.reload();
  await expect(page.getByRole("button", { name: "Suggest some to start" })).toBeVisible();
  await expect(page.locator("#steps-editor")).toBeHidden();
});

test("pressing Suggest some to start again closes the editor", async ({ page }) => {
  await openSteps(page, FIVE);
  await page.getByRole("button", { name: "Change my steps" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#steps-editor")).toBeHidden();
  await expect(page.locator("#steps li").first()).toBeVisible();
});

// Found in the 2026-12-01 rerun: after Done changing, the preview still said "Showing N of M" and Show more steps
// added built-in steps the student had not kept.
test("after Done changing the list is the student's own: no Showing line and no Show more steps", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("Read chapter 3.");
  await page.getByRole("button", { name: "Essay" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
  await expect(page.locator("#showing-note")).toContainText("Show more steps adds the rest."); // 2 of 9 to start with
  await page.getByRole("button", { name: "Change my steps" }).click();
  await page.getByLabel("Step 2", { exact: true }).fill("Write one line about courage");
  await page.getByRole("button", { name: "Done changing" }).click();
  await expect(page.locator("#steps li")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Show more steps" })).toBeHidden();
  await expect(page.locator("#showing-note")).not.toContainText("Show more steps");
  await expect(page.locator("#steps li").nth(1)).toHaveText("Write one line about courage");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Step 1 of 2")).toBeVisible();
});
