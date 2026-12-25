// Nothing the student did is lost, undone or kept against their wish (found in the 2026-12-25 review; design/keep-data-safe.md).
import { test, expect } from "@playwright/test";
import { standIn, openSettings, addOther } from "./helpers/ai.js";
import { openScreen } from "./helpers/nav.js";

const AI_STEPS = "Read the page\nWrite one line\nCheck your work";
const press = (page, name) => page.getByRole("button", { name, exact: true }).click();
const steps = (page) => page.evaluate(async () => (await import("/js/storage.js")).loadWork().work?.steps.map((s) => `${s.text}:${s.done}`) ?? null);

async function withHelper(page, options) {
  await standIn(page);
  await openSettings(page);
  await addOther(page);
  const seen = await standIn(page, options);
  await press(page, "Back to home");
  return seen;
}

// Answers chat requests only when release() is called.
async function slowly(page, content) {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/chat/completions", async (route) => {
    await gate;
    await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }] }) }).catch(() => {});
  });
  return release;
}

async function writeOwn(page, list) {
  await press(page, "I'll write my steps");
  for (let i = 0; i < list.length; i += 1) {
    if (i > 0) await press(page, "Add a step");
    await page.getByLabel(`Step ${i + 1}`, { exact: true }).fill(list[i]);
  }
}

test("leaving a chat about a step by a tab keeps finished steps", async ({ page }) => {
  await page.goto("/");
  await withHelper(page, { content: "What have you tried?" });
  await writeOwn(page, ["one", "two", "three"]);
  await press(page, "Done writing");
  await press(page, "Start");
  await press(page, "Done");
  await page.waitForTimeout(450); // the quick second-tap guard
  await press(page, "Done");
  await press(page, "Stuck");
  await press(page, "Talk about this step");
  await page.locator("#tab-today").click();
  await expect(page.locator("#pickup-step")).toHaveText("three");
  await page.locator("#pickup-start").click();
  expect(await steps(page)).toEqual(["one:true", "two:true", "three:false"]);
});

test("a late AI reply does not replace steps being written", async ({ page }) => {
  await page.goto("/");
  await withHelper(page);
  const release = await slowly(page, AI_STEPS);
  await page.getByLabel("Assignment text").fill("Read page 4 and write about it");
  await press(page, "Reading");
  await press(page, "Suggest some to start");
  await writeOwn(page, ["my own step"]);
  release();
  await page.waitForTimeout(500);
  await expect(page.getByLabel("Step 1", { exact: true })).toHaveValue("my own step");
  await expect(page.locator("#show-steps")).toBeEnabled();
  // Pressing Suggest now asks first.
  await press(page, "Suggest some to start");
  await expect(page.locator("#message")).toContainText("This replaces the steps you wrote");
  await expect(page.getByLabel("Step 1", { exact: true })).toHaveValue("my own step");
  await press(page, "Suggest some to start");
  await expect(page.locator("#steps li").first()).toHaveText("Read the page");
});

test("changing the assignment while the AI thinks stops it", async ({ page }) => {
  await page.goto("/");
  await withHelper(page);
  const release = await slowly(page, AI_STEPS);
  await page.getByLabel("Assignment text").fill("Read page 4");
  await press(page, "Reading");
  await press(page, "Suggest some to start");
  await page.getByLabel("Assignment text").fill("Something else");
  release();
  await expect(page.locator("#message")).toContainText("You changed the assignment, so I stopped.");
  await expect(page.locator("#steps-screen")).toBeHidden();
});

test("the two-minute start keeps every step the student wrote", async ({ page }) => {
  await page.goto("/");
  const eight = Array.from({ length: 8 }, (_, i) => `own ${i + 1}`);
  await writeOwn(page, eight);
  await press(page, "Done writing");
  await press(page, "Give me a two-minute start");
  await expect(page.locator("#steps li")).toHaveCount(9);
  await press(page, "Start");
  expect(await steps(page)).toHaveLength(9);
});

test("a half-finished assignment, its picks and its steps are there after a reload, and gone after Start", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("Read chapter 9 and answer the questions");
  await page.getByLabel("Class (optional)").fill("Biology");
  await press(page, "Reading");
  await page.getByLabel("8 steps").check();
  await page.reload();
  await expect(page.getByLabel("Assignment text")).toHaveValue("Read chapter 9 and answer the questions");
  await expect(page.getByLabel("Class (optional)")).toHaveValue("Biology");
  await expect(page.getByLabel("8 steps")).toBeChecked();
  await expect(page.getByRole("button", { name: "Reading", exact: true })).toHaveAttribute("aria-pressed", "true");
  await press(page, "Suggest some to start");
  const shown = await page.locator("#steps li").allTextContents();
  await page.reload();
  await expect(page.locator("#steps li")).toHaveText(shown);
  await expect(page.locator("#steps-source")).toHaveText("Made without AI");
  await press(page, "Start");
  await press(page, "Back to home");
  await press(page, "New assignment");
  await expect(page.getByLabel("Assignment text")).toHaveValue("");
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(globalThis.localStorage.getItem("focusapp.v1")).draft)).toBeUndefined();
});

test("steps half written in the editor are there after a reload", async ({ page }) => {
  await page.goto("/");
  await writeOwn(page, ["first of mine", "second of mine"]);
  await page.reload();
  await expect(page.getByLabel("Step 1", { exact: true })).toHaveValue("first of mine");
  await expect(page.getByLabel("Step 2", { exact: true })).toHaveValue("second of mine");
  await press(page, "Back to the paste box");
  await page.reload();
  await expect(page.locator("#steps-screen")).toBeHidden();
});

test("words that bring up the trusted-adult line are not kept", async ({ page }) => {
  await page.goto("/");
  await withHelper(page, { content: "TRUSTED_ADULT" });
  await page.getByLabel("Assignment text").fill("something serious");
  await press(page, "Reading");
  await press(page, "Suggest some to start");
  await expect(page.locator("#message")).toContainText("talk to an adult you trust");
  await page.reload();
  await expect(page.getByLabel("Assignment text")).toHaveValue("");
});

test("Delete everything takes the half-finished assignment too", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Assignment text").fill("private words");
  await openScreen(page, "Me and my data");
  await page.getByRole("button", { name: /Delete everything/ }).first().click();
  await page.getByRole("button", { name: /Yes, delete everything/i }).click();
  await expect(page.getByLabel("Assignment text")).toHaveValue("");
  await expect.poll(() => page.evaluate(() => JSON.stringify({ ...globalThis.localStorage })).catch(() => "private words")).not.toContain("private words");
});

test("a chat message waiting for a reply comes back after changing tabs", async ({ page }) => {
  await page.goto("/");
  await withHelper(page);
  await slowly(page, "ok");
  await page.locator("#tab-talk").click();
  await press(page, "Reading");
  await page.getByLabel("Your message").fill("where do I start");
  await press(page, "Send");
  await page.locator("#tab-plan").click();
  await page.locator("#tab-talk").click();
  await expect(page.getByLabel("Your message")).toHaveValue("where do I start");
  // Words not sent yet survive a look at My chats too.
  await page.getByLabel("Your message").fill("half a thought");
  await press(page, "My chats");
  await press(page, "Back to the chat");
  await expect(page.getByLabel("Your message")).toHaveValue("half a thought");
});

test("an AI question arriving does not take the keyboard from a box being typed in", async ({ page }) => {
  await page.goto("/");
  await withHelper(page);
  await writeOwn(page, ["Read chapter 3"]);
  await press(page, "Done writing");
  await press(page, "Start");
  await press(page, "Stuck");
  while (await page.locator("#ask-dont-get").count() === 0) await page.getByRole("button", { name: /another|next|hint/i }).first().click();
  const release = await slowly(page, "What is the first thing you could note in chapter 3?");
  await press(page, "Ask me a question");
  const box = page.locator("#ask-dont-get");
  await box.click();
  await page.keyboard.type("why the ");
  release();
  await expect(page.locator("#coach-status")).toContainText("first thing");
  await expect(box).toBeFocused();
  await page.keyboard.type("author");
  await expect(box).toHaveValue("why the author");
});

test("the line under the AI box names everything that is sent", async ({ page }) => {
  await page.goto("/");
  await withHelper(page);
  await expect(page.locator("#ai-privacy")).toContainText("sends this text and the kind of work to");
  // DECISIONS T6: always said where text goes to an AI.
  await expect(page.locator("#ai-privacy")).toContainText("Suggestions come from an AI, not a person. The app keeps your work only on this device.");
  await page.getByLabel("Class (optional)").fill("Biology");
  await expect(page.locator("#ai-privacy")).toContainText("this text, the kind of work and the class to");
  await page.evaluate(async () => (await import("/js/storage.js")).saveAbout({ how: "tiny steps", example: "", on: true }));
  await page.reload();
  await expect(page.locator("#ai-privacy")).toContainText("the class and what you wrote in About how I work to");
});

test("steps taken from a chat, and an idea added to my own, say where they came from", async ({ page }) => {
  await page.goto("/");
  await withHelper(page, { content: "1. Read the question twice\n2. List what you already know\n3. Write one sentence" });
  await page.locator("#tab-talk").click();
  await press(page, "Reading");
  await page.getByLabel("Your message").fill("help");
  await press(page, "Send");
  await press(page, "Use these as my steps");
  await press(page, "Done writing");
  await expect(page.locator("#steps-source")).toHaveText("Made by AI");
});

test("a profile change left without saving is dropped, not saved later", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const s = await import("/js/storage.js");
    const p = await import("/js/logic/profile.js");
    s.saveProfile(p.addNote(s.loadProfileState().profile, "keep me", "2026-12-25", "n1"));
  });
  await page.reload();
  const open = () => page.evaluate(() => globalThis.document.getElementById("open-profile").click());
  await open();
  await page.locator("#profile-body li").getByRole("button", { name: /Delete/ }).click();
  await page.locator("#profile-body").getByRole("button", { name: "Back to home" }).first().click();
  await page.locator("#profile-body").getByRole("button", { name: "Back to home" }).first().click();
  await open();
  await expect(page.locator("#profile-body")).toContainText("keep me");
});

test("a change to an AI helper that can't be saved says so", async ({ page }) => {
  await page.goto("/");
  await withHelper(page);
  await openSettings(page);
  await page.locator("[id^=manage-]").first().click();
  await page.evaluate(() => { globalThis.Storage.prototype.setItem = () => { throw new Error("full"); }; });
  await page.locator("#rename-open").click();
  await page.locator("#rename-input").fill("New name");
  await press(page, "Save name");
  await expect(page.locator("#settings-screen")).toContainText("Couldn't save on this device");
});
