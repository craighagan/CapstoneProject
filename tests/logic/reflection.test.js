import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addReflections, normalizeReflections, removeReflection, reflectionLine, REFLECT_FIXED_REPLY, MAX_REFLECTIONS, MAX_REFLECTION_LENGTH,
} from "../../js/logic/reflection.js";

const NOW = "2026-12-03T10:00:00.000Z";

test("the fixed reply is the iPhone's fallback line", () => {
  assert.equal(REFLECT_FIXED_REPLY, "Noted. Same questions next week.");
});

test("each answer with words becomes one line, newest first", () => {
  const items = addReflections([], { helped: "  the timer ", tryNext: "start earlier" }, NOW);
  assert.deepEqual(items.map((i) => [i.kind, i.text]), [["tryNext", "start earlier"], ["helped", "the timer"]]);
  assert.deepEqual(items.map((i) => i.id), [2, 1]);
});

test("one answer or none", () => {
  assert.equal(addReflections([], { helped: "x" }, NOW).length, 1);
  const none = [];
  assert.equal(addReflections(none, { helped: "   ", tryNext: "" }, NOW), none);
  assert.equal(addReflections(none, undefined, NOW), none);
});

test("long text is cut, whitespace tidied, the list is capped", () => {
  const [line] = addReflections([], { helped: `a\n\n  b ${"c".repeat(500)}` }, NOW);
  assert.equal(line.text.length, MAX_REFLECTION_LENGTH);
  assert.ok(line.text.startsWith("a b c"));
  let items = [];
  for (let i = 0; i < MAX_REFLECTIONS + 5; i += 1) items = addReflections(items, { helped: `n${i}` }, NOW);
  assert.equal(items.length, MAX_REFLECTIONS);
});

test("student words stay as text and ids are not reused after a delete", () => {
  const items = addReflections([], { helped: "<b>x</b>" }, NOW);
  assert.equal(items[0].text, "<b>x</b>");
  const more = addReflections(removeReflection(addReflections(items, { tryNext: "y" }, NOW), 1), { helped: "z" }, NOW);
  assert.deepEqual(more.map((i) => i.id), [3, 2]);
});

test("damaged saved data is dropped line by line", () => {
  const raw = [
    { id: 1, kind: "helped", text: "ok", date: NOW },
    { id: 1, kind: "helped", text: "same id", date: NOW },
    { id: 2, kind: "other", text: "bad kind", date: NOW },
    { id: 3, kind: "tryNext", text: "   ", date: NOW },
    { id: "4", kind: "tryNext", text: "string id", date: NOW },
    null,
    5,
    { id: 6, kind: "tryNext", text: "bad date", date: "nope" },
  ];
  assert.deepEqual(normalizeReflections(raw).map((i) => i.id), [1, 6]);
  assert.equal(normalizeReflections(raw)[1].date, "");
  assert.deepEqual(normalizeReflections("x"), []);
  assert.deepEqual(normalizeReflections(undefined), []);
});

test("a line reads as the question and the words, with no judging words", () => {
  const [line] = addReflections([], { helped: "the timer" }, NOW);
  assert.equal(reflectionLine(line), "What helped this week? the timer");
  for (const word of ["missed", "behind", "failed", "streak", "attention", "focus"]) {
    assert.ok(!REFLECT_FIXED_REPLY.toLowerCase().includes(word));
  }
});
