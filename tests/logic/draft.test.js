import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDraft, MAX_DRAFT_TEXT } from "../../js/logic/draft.js";
import { loadDraft, saveDraft, importSections, loadUseAiForSteps, saveUseAiForSteps, workStamp, saveWork } from "../../js/storage.js";

function memory() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), key: (i) => [...map.keys()][i], get length() { return map.size; } };
}

test("an empty or damaged draft is nothing", () => {
  for (const raw of [null, undefined, 3, [], "x", {}, { text: "  ", count: 5 }, { text: 4, steps: "no" }]) assert.equal(normalizeDraft(raw), null);
});

test("a draft keeps the words, picks and steps, within limits", () => {
  const draft = normalizeDraft({ text: "x".repeat(MAX_DRAFT_TEXT + 5), className: "Bio", kind: "nope", count: 8, steps: ["a", "", 3, "b"], shown: 99, source: "<b>" });
  assert.equal(draft.text.length, MAX_DRAFT_TEXT);
  assert.equal(draft.kind, null);
  assert.equal(draft.count, 8);
  assert.deepEqual(draft.steps, ["a", "b"]);
  assert.equal(draft.shown, 2);
  assert.equal(draft.source, "");
  // A box left empty while writing keeps its place.
  assert.deepEqual(normalizeDraft({ steps: ["a", ""], writing: true }).steps, ["a", ""]);
});

test("loading a copy leaves the AI switch and the half-finished work on this device alone", () => {
  const storage = memory();
  saveUseAiForSteps(false, storage);
  saveDraft({ text: "half typed" }, storage);
  assert.equal(importSections({}, undefined, storage), true);
  assert.equal(loadUseAiForSteps(storage), false);
  assert.equal(loadDraft(storage).text, "half typed");
  assert.equal(saveDraft(null, storage), true);
  assert.equal(loadDraft(storage), null);
});

test("workStamp changes when the saved steps do", () => {
  const storage = memory();
  assert.equal(workStamp(storage), workStamp(memory()));
  const before = workStamp(storage);
  saveWork({ steps: [{ id: 0, text: "a", done: false }], nextId: 1 }, "2026-12-25T00:00:00.000Z", storage);
  assert.notEqual(workStamp(storage), before);
});
