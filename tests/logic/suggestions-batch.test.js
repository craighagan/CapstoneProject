import test from "node:test";
import assert from "node:assert/strict";
import { findTaskLine, findDueDates, findRequirements } from "../../js/logic/heuristics.js";
import { pickupProgress } from "../../js/logic/home.js";

// 2026-12-09 is a Wednesday.
const WED = new Date(2026, 11, 9, 10, 0, 0);

test("findTaskLine: first sentence that starts with a task word", () => {
  assert.equal(findTaskLine("Write a 3-page essay on the causes of the war. Use two sources."), "Write a 3-page essay on the causes of the war.");
});

test("findTaskLine: null when the first line is not a task, or nothing pasted", () => {
  assert.equal(findTaskLine("Hello class, welcome back."), null);
  assert.equal(findTaskLine(""), null);
  assert.equal(findTaskLine("   \n  "), null);
  assert.equal(findTaskLine(null), null);
});

test("findTaskLine: very long first sentence is not shown", () => {
  assert.equal(findTaskLine("Write " + "word ".repeat(100) + "."), null);
});

test("3-page counts as a size requirement", () => {
  const lines = findRequirements("Write a 3-page essay. Be kind to your neighbors.");
  assert.ok(lines.some((line) => line.includes("3-page")));
});

test("findDueDates: a weekday means the next one after today", () => {
  const dates = findDueDates("Essay is due Monday.", WED);
  assert.equal(dates.length, 1);
  assert.equal(dates[0].day, "2026-12-14");
});

test("findDueDates: same weekday as today means next week", () => {
  const dates = findDueDates("Due Wednesday.", WED);
  assert.equal(dates[0].day, "2026-12-16");
});

test("findDueDates: nothing found, empty, or non-text", () => {
  assert.deepEqual(findDueDates("Read chapter 3.", WED), []);
  assert.deepEqual(findDueDates("", WED), []);
  assert.deepEqual(findDueDates(undefined, WED), []);
});

test("findDueDates: at most three, and titles stay short", () => {
  const text = "Draft due Monday, outline due Tuesday, essay due Thursday, notes due Friday.";
  const dates = findDueDates(text, WED);
  assert.ok(dates.length <= 3);
  for (const due of dates) assert.ok(due.title.length <= 80);
});

test("pickupProgress: kind and place", () => {
  const work = { kind: "essay", steps: [{ text: "a", done: true }, { text: "b", done: false }, { text: "c", done: false }] };
  assert.match(pickupProgress(work), /now on 2 of 3 steps$/);
});

test("pickupProgress: all done, no steps, damaged data", () => {
  assert.match(pickupProgress({ kind: "essay", steps: [{ done: true }] }), /now on 1 of 1 steps$/);
  assert.equal(pickupProgress({ kind: "essay", steps: [] }), "");
  assert.equal(pickupProgress(null), "");
  assert.equal(pickupProgress({ steps: "oops" }), "");
});
