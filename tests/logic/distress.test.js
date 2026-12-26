import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { heardDistress, plainWords, SERIOUS, STRAINED } from "../../js/logic/distress.js";

const shared = JSON.parse(readFileSync(new URL("../../ios/Shared/cases/distress.json", import.meta.url), "utf8"));

test("the shared cases: serious, strained, and ordinary school words that say nothing about the student", () => {
  assert.ok(shared.cases.length >= 55);
  for (const { text, result } of shared.cases) {
    assert.equal(heardDistress(text), result, text);
  }
});

test("no made-up assignment sets it off", () => {
  const lines = JSON.parse(readFileSync(new URL("../../scripts/line-sorter/lines.json", import.meta.url), "utf8"));
  for (const assignment of lines) {
    const text = assignment.map((line) => line.t).join("\n");
    assert.equal(heardDistress(text), null, text.slice(0, 80));
  }
  for (const { text } of JSON.parse(readFileSync(new URL("../fixtures/step-maker/open.json", import.meta.url), "utf8"))) {
    assert.equal(heardDistress(text), null, text.slice(0, 80));
  }
});

test("words in quotation marks are the book's, not the student's", () => {
  assert.equal(heardDistress('What does he mean by "I want to die"?'), null);
  assert.equal(heardDistress("Explain \u201cI wish I was dead\u201d in act 2"), null);
  assert.equal(plainWords("  dont \u2019 \n x "), "don't ' x");
});

test("empty, odd and huge input is safe and quick", () => {
  for (const odd of [null, undefined, 42, "", "   ", "\u0000", "💥".repeat(5000), "i really ".repeat(20000), "\"".repeat(50000)]) {
    const start = performance.now();
    assert.equal(heardDistress(odd), null);
    assert.ok(performance.now() - start < 1000);
  }
});

test("the iPhone has the same two lists, word for word", () => {
  const swift = readFileSync(new URL("../../ios/FocusKit/Sources/FocusKit/Logic/Distress.swift", import.meta.url), "utf8");
  const list = (name) => [...new RegExp(`static let ${name}: \\[String\\] = \\[\\n([\\s\\S]*?)\\n  \\]`).exec(swift)[1].matchAll(/#"(.*)"#/g)].map((match) => match[1]);
  assert.deepEqual(list("serious"), SERIOUS);
  assert.deepEqual(list("strained"), STRAINED);
});
