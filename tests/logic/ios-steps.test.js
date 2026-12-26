import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bundle, cases, runner, SCRIPT_FILE, CASES_FILE } from "../../scripts/build-ios-steps.mjs";
import { makeSteps } from "../../js/logic/step-maker.js";

const FIX = "run: node scripts/build-ios-steps.mjs";

test("the iPhone app's copy of the step maker is up to date", () => {
  assert.ok(readFileSync(SCRIPT_FILE, "utf8") === bundle(), FIX);
  assert.ok(readFileSync(CASES_FILE, "utf8") === cases(), FIX);
});

test("the packed script gives the web app's steps, with nothing from a browser", () => {
  const make = runner();
  for (const { text, kind, count, pick, as, result } of JSON.parse(readFileSync(CASES_FILE, "utf8")).cases) {
    const web = makeSteps(text, { kind, count, pick: pick ?? null, as: as ?? null });
    assert.deepEqual(make(text, { kind, count, pick, as }), result);
    assert.deepEqual(result.steps, web?.steps);
    assert.deepEqual(result.choice, web?.choice);
    assert.deepEqual(result.choices, web?.choices);
  }
});

test("quotes, line breaks and odd letters survive the trip in and out", () => {
  const text = 'Read "Night"\nthen write 2 paragraphs on Elie\u2019s \u2028 faith \u{1F4A5} </script>';
  assert.deepEqual(runner()(text, { count: 5 }).steps, makeSteps(text, { count: 5 }).steps);
});
