import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readSuggestReply } from "../../js/logic/step-coach.js";
import { readIdeaReply } from "../../js/logic/coach-move.js";

const { cases } = JSON.parse(readFileSync(new URL("../../ios/Shared/cases/ai-replies.json", import.meta.url), "utf8"));

test("the same AI replies are used as on the iPhone (cases/ai-replies.json)", () => {
  for (const one of cases) {
    assert.deepEqual(readSuggestReply(one.reply, 8).steps ?? null, one.steps, one.reply);
  }
});

test("Give me an idea reads a reply the same way, and takes one step", () => {
  assert.deepEqual(readIdeaReply("Here is one idea:\n1. **Read the prompt**: look for key words"), { idea: "Read the prompt" });
  assert.deepEqual(readIdeaReply("First, search for two sources"), { idea: "Search for two sources" });
  assert.deepEqual(readIdeaReply("Explain that courage is acting despite fear"), { fallback: true });
});
