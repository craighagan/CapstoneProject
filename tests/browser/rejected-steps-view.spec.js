import { test, expect } from "@playwright/test";
import { standIn, openSettings, addOther } from "./helpers/ai.js";

// "What the AI said" under the left-out-steps line, and the forgiving reader (design/rejected-steps-view.md).
// Stand-in services only. WRITTEN, NOT RUN in the session that wrote it (the parent said to skip browser tests).
const ASSIGNMENT = "Read chapter 3 of the book and write a plan for your essay on courage.";

async function ready(page, options) {
  await standIn(page);
  await openSettings(page);
  await addOther(page);
  const seen = await standIn(page, options);
  await page.getByRole("button", { name: "Back to home", exact: true }).click();
  return seen;
}

async function suggest(page) {
  await page.getByLabel("Assignment text").fill(ASSIGNMENT);
  await page.getByRole("button", { name: "Essay" }).click();
  await page.getByRole("button", { name: "Suggest some to start" }).click();
}

const VIEW = (page) => page.locator("#message details.rejected-steps");

test("a reply that fails the check shows the starter steps, the line, and a closed 'What the AI said' with the raw text and the reason", async ({ page }) => {
  const raw = "Courage <b>is</b> bravery in the face of danger.\nIt matters a lot.";
  await ready(page, { content: raw });
  await suggest(page);
  await expect(page.locator("#message")).toContainText("The AI's suggestions weren't steps you can do, so I left them out. Here are the starter steps instead.");
  await expect(page.locator("#steps li").first()).toHaveText("Read chapter 3");
  await expect(VIEW(page)).toHaveCount(1);
  await expect(VIEW(page)).not.toHaveAttribute("open", "");
  await expect(VIEW(page).locator("summary")).toHaveText("What the AI said");
  await VIEW(page).locator("summary").click();
  await expect(VIEW(page).locator("pre")).toHaveText(raw); // HTML in the reply stays text
  await expect(VIEW(page).locator("pre b")).toHaveCount(0);
  await expect(VIEW(page)).toContainText(`Line 1 didn't start with a doing word: "Courage <b>is</b> bravery in the face of danger."`);
  await expect(VIEW(page)).toContainText("This is shown so you can see why the steps were left out. It was not used as steps.");
  // Information only: no button or link that offers it as steps.
  await expect(VIEW(page).locator("button, a, input")).toHaveCount(0);
});

test("the view opens with the keyboard", async ({ page }) => {
  await ready(page, { content: "Courage is bravery.\nIt matters." });
  await suggest(page);
  await VIEW(page).locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(VIEW(page)).toHaveAttribute("open", "");
});

test("a very long reply is cut with (cut)", async ({ page }) => {
  await ready(page, { content: `Courage ${"x".repeat(5000)}` });
  await suggest(page);
  await VIEW(page).locator("summary").click();
  const text = await VIEW(page).locator("pre").innerText();
  expect(text).toContain("(cut)");
  expect(text.length).toBeLessThan(3100);
});

test("accepted steps show no view", async ({ page }) => {
  await ready(page, { content: "Read the prompt\nOutline three points\nWrite the first paragraph" });
  await suggest(page);
  await expect(page.locator("#message")).toContainText("Suggested by an AI");
  await expect(VIEW(page)).toHaveCount(0);
});

test("a trusted-adult reply shows no view and never shows the reply", async ({ page }) => {
  await ready(page, { content: "TRUSTED_ADULT" });
  await suggest(page);
  await expect(page.locator("#message")).toContainText("please talk to an adult you trust");
  await expect(VIEW(page)).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("TRUSTED_ADULT");
});

test("a failed request shows no 'What the AI said' (only the service view)", async ({ page }) => {
  await ready(page, { chatStatus: 503, chatBody: { error: { message: "down" } } });
  await suggest(page);
  await expect(page.locator("#message")).toContainText("The service had a problem.");
  await expect(VIEW(page)).toHaveCount(0);
});

test("starting new steps, or leaving and coming back, clears the view", async ({ page }) => {
  await ready(page, { content: "Courage is bravery.\nIt matters." });
  await suggest(page);
  await expect(VIEW(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Essay" }).click(); // choosing a kind resets the message
  await expect(VIEW(page)).toHaveCount(0);
  await suggest(page);
  await expect(VIEW(page)).toHaveCount(1);
  await page.reload();
  await expect(VIEW(page)).toHaveCount(0);
});

test("a Gemma-shaped reply with an intro line and **Step 1:** labels now yields real steps and no view", async ({ page }) => {
  await ready(page, { content: "Here are some small steps to get you started on your essay:\n\n**Step 1:** Read the assignment prompt twice.\n**Step 2:** List three ideas about courage.\n**Step 3:** Write one sentence for each idea.\n\nLet me know if you want to go deeper on any of them!" });
  await suggest(page);
  await expect(page.locator("#message")).toContainText("Suggested by an AI");
  await expect(page.locator("#steps li")).toHaveText(["Read the assignment prompt twice.", "List three ideas about courage.", "Write one sentence for each idea."]);
  await expect(VIEW(page)).toHaveCount(0);
});

test("a hostile reply is still left out even with an intro and labels", async ({ page }) => {
  await ready(page, { content: "Here are your steps:\n**Step 1:** Read the prompt\n**Step 2:** The answer is 42" });
  await suggest(page);
  await expect(page.locator("#message")).toContainText("The AI's suggestions weren't steps you can do");
  await expect(VIEW(page)).toHaveCount(1);
});
