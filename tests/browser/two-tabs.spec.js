// Settings after a new tab, a reload and with two tabs open (design/keep-data-safe.md, "Two tabs").
import { test, expect } from "@playwright/test";

const helper = (id, label) => ({ id, label, url: "https://api.example.com/v1", model: `model-${id}`, keyReady: true, keyHint: "0000", checked: true });

async function open(context) {
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-app-started", "yes");
  return page;
}

// Saves the way another tab's screens do.
const addHelper = (page, item) =>
  page.evaluate(async (one) => {
    const storage = await import("/js/storage.js");
    const keys = await import("/js/keystore.js");
    await keys.saveKey(one.id, "test-only");
    const now = storage.loadAiSettings();
    storage.saveAiSettings({ services: [...now.services, one], chosenId: one.id });
  }, item);
const saved = (page) =>
  page.evaluate(async () => {
    const storage = await import("/js/storage.js");
    const ai = storage.loadAiSettings();
    return { helpers: ai.services.map((s) => s.label), chosen: ai.chosenId, goals: storage.loadProfileState().profile.goals, titles: storage.loadCalendarItems().map((i) => i.title) };
  });
const openGoals = (page) => page.evaluate(() => globalThis.document.getElementById("open-profile").click());

test("an older tab does not wipe a helper added in a newer one", async ({ context }) => {
  const first = await open(context);
  await addHelper(first, helper("h1", "First"));
  await first.reload();
  const second = await open(context);
  await addHelper(second, helper("h2", "Second"));
  const pick = first.locator("#ai-choice");
  await expect(pick.locator("option")).toHaveCount(2);
  await pick.selectOption("h1");
  expect(await saved(second)).toMatchObject({ helpers: ["First", "Second"], chosen: "h1" });
  await second.reload();
  await expect(second.locator("#ai-choice")).toHaveValue("h1");
});

test("goals saved in one tab are kept when another tab saves a different goal", async ({ context }) => {
  const first = await open(context);
  const second = await open(context);
  await openGoals(first);
  await first.fill("#goal-week", "typed first, not saved yet");
  await openGoals(second);
  await second.fill("#goal-today", "from the second tab");
  await second.getByRole("button", { name: "Save", exact: true }).click();
  await expect(first.locator("#goal-today")).toHaveValue("from the second tab");
  await expect(first.locator("#goal-week")).toHaveValue("typed first, not saved yet");
  await first.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved(second)).goals).toMatchObject({ today: "from the second tab", week: "typed first, not saved yet" });
});

test("the switch for AI steps follows the other tab, and stays after a reload", async ({ context }) => {
  const first = await open(context);
  const second = await open(context);
  await second.evaluate(() => {
    const box = globalThis.document.getElementById("ai-use");
    box.checked = false;
    box.dispatchEvent(new Event("change"));
  });
  await expect.poll(() => first.evaluate(() => globalThis.document.getElementById("ai-use").checked)).toBe(false);
  await first.reload();
  expect(await first.evaluate(() => globalThis.document.getElementById("ai-use").checked)).toBe(false);
});

test("a step finished in one tab is finished in the other", async ({ context }) => {
  const first = await open(context);
  await first.evaluate(async () => {
    const storage = await import("/js/storage.js");
    storage.saveWork({ steps: [{ id: 0, text: "Open the book", done: false }, { id: 1, text: "Read page 4", done: false }, { id: 2, text: "Write one line", done: false }], nextId: 3 });
  });
  await first.reload();
  const second = await open(context);
  for (const page of [first, second]) await page.locator("#pickup-start").click();
  await second.getByRole("button", { name: "Done", exact: true }).click();
  await expect(first.locator("#work-screen")).toContainText("Read page 4");
  await first.getByRole("button", { name: "Done", exact: true }).click();
  const done = await second.evaluate(async () => (await import("/js/storage.js")).loadWork().work.steps.map((s) => s.done));
  expect(done).toEqual([true, true, false]);
});

test("what is typed for a new assignment is not hidden by another tab", async ({ context }) => {
  const first = await open(context);
  await first.fill("#assignment-text", "half typed");
  const second = await open(context);
  await second.evaluate(async () => (await import("/js/storage.js")).saveWork({ steps: [{ id: 0, text: "Open the book", done: false }], nextId: 1 }));
  await first.waitForTimeout(300);
  await expect(first.locator("#assignment-text")).toBeVisible();
  await expect(first.locator("#assignment-text")).toHaveValue("half typed");
});
