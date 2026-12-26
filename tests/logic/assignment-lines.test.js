import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { coreTask, findDueDates, findRequirements } from "../../js/logic/heuristics.js";
import { isProcessStep } from "../../js/logic/chat-steps.js";
import { readSuggestReply, explainRejection } from "../../js/logic/step-coach.js";
import { readIdeaReply, hasColonSentence } from "../../js/logic/coach-move.js";
import { pickupWhere } from "../../js/logic/home.js";
import { KINDS, starterStepsFor } from "../../js/logic/starter-steps.js";
import { noteFor } from "../../js/logic/step-editor.js";

const cases = (name) => JSON.parse(readFileSync(new URL(`../../ios/Shared/cases/${name}.json`, import.meta.url), "utf8")).cases;
const WED = new Date(2026, 11, 9, 10); // Wednesday, December 9
const days = (text, now = WED) => findDueDates(text, now).map((due) => due.day);

test("the same lines as the iPhone (cases/assignment-lines.json)", () => {
  for (const one of cases("assignment-lines")) {
    assert.equal(coreTask(one.text), one.main, one.text);
    assert.deepEqual(findRequirements(one.text), one.lines, one.text);
  }
  assert.equal(coreTask(null), null);
  assert.equal(coreTask(`Write ${"word ".repeat(100)}. Then stop.`), null);
});

test("the same check on AI steps as the iPhone (cases/process-steps.json)", () => {
  for (const one of cases("process-steps")) assert.equal(isProcessStep(one.step), one.isStep, one.step);
});

test("an AI reply that repeats a step is not used, and says why", () => {
  const loop = "Read the prompt\nWrite one sentence\nread the prompt.";
  assert.deepEqual(readSuggestReply(loop, 5), { fallback: "repeats" });
  assert.equal(explainRejection(loop), "Line 3 said the same thing as an earlier line.");
  assert.equal(readSuggestReply("Read the prompt\nWrite one sentence\nList three points", 5).steps.length, 3);
  assert.deepEqual(readIdeaReply("Develop the thesis that courage is acting"), { fallback: true });
});

test("a colon with four words after it is a sentence; a time is not", () => {
  assert.equal(hasColonSentence("Which first: the intro or the end?"), true);
  assert.equal(hasColonSentence("Can you start at 3:30 today after school?"), false);
});

test("the same due dates as the iPhone (cases/due-dates.json)", () => {
  for (const one of cases("due-dates")) assert.deepEqual(findDueDates(one.text, WED).map((due) => [due.title, due.day]), one.found, one.text);
});

test("due dates: a weekday is the next one after today", () => {
  assert.deepEqual(findDueDates("The rough draft is due Monday.", WED), [{ title: "The rough draft is due Monday", day: "2026-12-14" }]);
  assert.deepEqual(days("Due Wednesday."), ["2026-12-16"]);
  assert.deepEqual(days("Outline due Thurs, essay due on Tuesday."), ["2026-12-10", "2026-12-15"]);
  assert.deepEqual(days("Draft due Monday and the final is due Friday."), ["2026-12-14", "2026-12-11"]);
});

test("due dates: a written date wins over the weekday beside it", () => {
  assert.deepEqual(days("Essay due Monday, December 21."), ["2026-12-21"]);
  assert.deepEqual(days("Essay due Friday 12/18"), ["2026-12-18"]);
  assert.deepEqual(days("Due date: Dec. 18th"), ["2026-12-18"]);
  assert.deepEqual(days("due by 1/8"), ["2027-01-08"]);
  assert.deepEqual(days("due 11/30/2026"), ["2026-11-30"]);
  assert.deepEqual(days("due May 3, 2027"), ["2027-05-03"]);
});

test("due dates: nothing is offered when no day can be told", () => {
  for (const text of ["Due to the war, prices rose.", "due next week", "due 2/30", "due 13/40", "due soon", "Read chapter 3.", "", undefined, "due maybe", "due months later"]) {
    assert.deepEqual(findDueDates(text, WED), [], String(text));
  }
  assert.equal(findDueDates("a due Monday, b due Tuesday, c due Thursday, d due Friday.", WED).length, 3);
});

test("pickupWhere: the kind and the place, never how long away", () => {
  const steps = [{ done: true }, { done: false }, { done: false }];
  assert.equal(pickupWhere({ kind: "essay", steps }), "Essay, step 2 of 3");
  assert.equal(pickupWhere({ kind: "other", steps }), "Step 2 of 3");
  assert.equal(pickupWhere({ steps }), "Step 2 of 3");
  for (const work of [null, { steps: "oops" }, { steps: [] }, { kind: "essay", steps: [{ done: true }] }]) assert.equal(pickupWhere(work), "");
});

test("the app's own starter steps never get a note about splitting", () => {
  for (const kind of KINDS) {
    assert.ok(starterStepsFor(kind.id).length > 0);
    for (const step of starterStepsFor(kind.id)) assert.equal(noteFor(step), null, step);
  }
});
