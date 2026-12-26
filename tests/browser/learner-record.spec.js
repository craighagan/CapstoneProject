import { test, expect } from "@playwright/test";
import { openScreen } from "./helpers/nav.js";

// The learner record (design/memory-0-record.md): each My profile note is mirrored as one line, on this device only.
const learner = (page) => page.evaluate(() => JSON.parse(globalThis.localStorage.getItem("focusapp.v1") || "{}").learner ?? null);

async function addAndSaveNote(page, text) {
  await openScreen(page, "My profile");
  await page.getByLabel("Note").fill(text);
  await page.getByRole("button", { name: "Add note" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved on this device.")).toBeVisible();
}

test("a saved note gets one record line, a long note is cut, and deleting the note removes the line", async ({ page }) => {
  await page.goto("/");
  await addAndSaveNote(page, "Phone kept buzzing");
  let record = await learner(page);
  expect(record.entries).toHaveLength(1);
  expect(record.entries[0]).toMatchObject({ kind: "obstacle", text: "Phone kept buzzing", source: "student" });
  expect(record.entries[0].id.startsWith("note-")).toBe(true);

  await page.getByLabel("Note").fill("word ".repeat(90));
  await page.getByRole("button", { name: "Add note" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved on this device.")).toBeVisible();
  record = await learner(page);
  expect(record.entries).toHaveLength(2);
  const lengths = record.entries.map((e) => e.text.length).sort((a, b) => a - b);
  expect(lengths[0]).toBe("Phone kept buzzing".length);
  expect(lengths[1]).toBeGreaterThan(290);
  expect(lengths[1]).toBeLessThanOrEqual(300);

  await page.reload();
  await openScreen(page, "What the app remembers");
  await page.locator("#looking-body li", { hasText: "Phone kept buzzing" }).getByRole("button", { name: /^Delete/ }).click();
  await expect(page.getByText("Deleted.")).toBeVisible();
  record = await learner(page);
  expect(record.entries).toHaveLength(1);
  expect(JSON.stringify(record)).not.toContain("Phone kept buzzing");
});

test("a note saved before the record existed gets its line at the next launch; Delete everything removes the record", async ({ page }) => {
  await page.goto("/");
  await addAndSaveNote(page, "Noise at home");
  await page.evaluate(() => {
    const data = JSON.parse(globalThis.localStorage.getItem("focusapp.v1"));
    delete data.learner;
    globalThis.localStorage.setItem("focusapp.v1", JSON.stringify(data));
  });
  expect(await learner(page)).toBeNull();
  await page.reload();
  expect((await learner(page)).entries[0].text).toBe("Noise at home");
  await page.getByRole("tab", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: "Delete everything", exact: true }).click();
  const reloaded = page.waitForEvent("load"); // the app starts again after deleting: look only once it has
  await page.getByRole("button", { name: "Yes, delete everything" }).click();
  await reloaded;
  await expect.poll(() => page.evaluate(() => Object.keys(globalThis.localStorage).filter((k) => k.startsWith("focusapp")).length)).toBe(0);
  expect(await learner(page)).toBeNull();
});

test("awkward: a damaged record loads as empty, the app still works, and the note keeps its line afterwards", async ({ page }) => {
  await page.goto("/");
  await addAndSaveNote(page, "Tired");
  await page.evaluate(() => {
    const data = JSON.parse(globalThis.localStorage.getItem("focusapp.v1"));
    data.learner = { entries: [null, 5, { id: "x", kind: "mood", date: "2026-11-01T00:00:00.000Z", text: "hm", source: "app" }], deleted: "oops" };
    globalThis.localStorage.setItem("focusapp.v1", JSON.stringify(data));
  });
  await page.reload();
  await openScreen(page, "What the app remembers");
  await expect(page.getByRole("heading", { name: "What the app remembers", level: 2 })).toBeVisible();
  await expect(page.locator("#looking-body li", { hasText: "Tired" })).toHaveCount(1);
  expect((await learner(page)).entries.map((e) => e.text)).toEqual(["Tired"]);
});
