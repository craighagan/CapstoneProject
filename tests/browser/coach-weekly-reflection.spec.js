import { test, expect } from "@playwright/test";
import { openScreen } from "./helpers/nav.js";

// Coaching move 6: two questions about the week, fixed reply (design/coach-weekly-reflection.md). No AI.
const KEY = "focusapp.v1";

async function openWhatIDid(page) {
  await page.goto("/");
  await openScreen(page, "What I did");
  await expect(page.getByRole("heading", { name: "What I did" })).toBeVisible();
}

async function saved(page) {
  return page.evaluate((key) => JSON.parse(globalThis.localStorage.getItem(key) || "{}").reflections ?? null, KEY);
}

test("answering both saves two lines, shows the fixed reply, and sends nothing", async ({ page }) => {
  const posts = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await openWhatIDid(page);
  await expect(page.getByRole("heading", { name: "Two questions for this week" })).toBeVisible();
  await page.getByLabel("What helped this week?").fill("The 12 minute timer <b>helped</b>");
  await page.getByLabel("One thing to try next week?").fill("Start before dinner");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("#reflect-reply")).toHaveText("Noted. Same questions next week.");
  await expect(page.getByLabel("What helped this week?")).toHaveValue("");
  const lines = await saved(page);
  expect(lines.map((l) => l.text).sort()).toEqual(["Start before dinner", "The 12 minute timer <b>helped</b>"]);
  expect(posts).toEqual([]);
  // They are listed in What the app remembers, as text, and can be deleted one at a time.
  await page.getByRole("button", { name: "What the app remembers" }).click();
  await expect(page.getByRole("heading", { name: "My answers about my week" })).toBeVisible();
  await expect(page.getByText("What helped this week? The 12 minute timer <b>helped</b>")).toBeVisible();
  await expect(page.locator("#looking-body b")).toHaveCount(0);
  await page.getByRole("button", { name: /^Delete: One thing to try next week\?/ }).click();
  expect(await saved(page)).toHaveLength(1);
});

test("both boxes empty saves nothing and says so; one answer is enough", async ({ page }) => {
  await openWhatIDid(page);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("#reflect-reply")).toContainText("Nothing was written, so nothing was saved.");
  expect(await saved(page)).toBeNull();
  await page.getByLabel("One thing to try next week?").fill("Ask a teacher sooner");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("#reflect-reply")).toHaveText("Noted. Same questions next week.");
  expect(await saved(page)).toHaveLength(1);
});

test("Delete all in What the app remembers removes the answers", async ({ page }) => {
  await openWhatIDid(page);
  await page.getByLabel("What helped this week?").fill("Music");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "What the app remembers" }).click();
  await page.getByRole("button", { name: "Delete all of this" }).first().click();
  await page.getByRole("button", { name: "Yes, delete it all" }).click();
  expect(await saved(page)).toBeNull();
});

test("a damaged saved section does not break the screen", async ({ page }) => {
  await page.addInitScript((key) => {
    globalThis.localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, reflections: [{ id: 1, kind: "helped", text: "fine" }, { id: "x" }, 7] }));
  }, KEY);
  await openWhatIDid(page);
  await page.getByRole("button", { name: "What the app remembers" }).click();
  await expect(page.getByText("What helped this week? fine")).toBeVisible();
});

// Found in the 2026-12-01 manual run: the "Nothing was written" line was still under the questions after going to
// What the app remembers and back.
test("a line left under the questions is gone after going to What the app remembers and back", async ({ page }) => {
  await openWhatIDid(page);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("#reflect-reply")).toContainText("Nothing was written, so nothing was saved.");
  await page.getByRole("button", { name: "What the app remembers" }).click();
  await page.getByRole("button", { name: "Back to What I did" }).first().click();
  await expect(page.getByRole("heading", { name: "Two questions for this week" })).toBeVisible();
  await expect(page.locator("#reflect-reply")).toHaveText("");
});

test("an answer that sounds serious is saved as the student's own, and the adult line shows instead of Noted", async ({ page }) => {
  await openWhatIDid(page);
  await page.getByLabel("What helped this week?").fill("nothing. i hate myself");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("#reflect-reply")).toHaveText("If something serious is going on, please talk to an adult you trust.");
  expect(await saved(page)).toHaveLength(1);
});
