import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeSteps } from "../../js/logic/step-maker.js";
import { isBroad, vagueSteps } from "../../js/logic/vague-asks.js";
import { VAGUE_WORDS } from "../../js/logic/step-words.js";

const load = (name) => JSON.parse(readFileSync(new URL(`../fixtures/step-maker/vague-${name}.json`, import.meta.url), "utf8"));
const make = (text, count = 5) => makeSteps(text, { count });
const flat = (text) => text.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();

test("a broad topic starts with ideas and a pick, not with a thesis", () => {
  const { steps, vague } = make("write an essay about the color blue");
  assert.equal(vague, true);
  assert.deepEqual(steps.slice(0, 3), [
    "List 3 things you know or wonder about the color blue",
    "Pick the one you could say the most about",
    "Write your main point about it in one sentence",
  ]);
});

test("the picked number of steps is what shows first, and the rest is kept", () => {
  const made = make("write an essay about the color blue", 3);
  assert.equal(made.show, 3);
  assert.ok(made.steps.length > 3);
});

test("each kind of vague ask gets its own start", () => {
  const starts = {
    "Write a story": "Write down who it is about and where they are",
    "poem about winter": "Write 5 words that make you think of winter",
    "do my math homework": "Find what was assigned: check Canvas, your notes, or ask someone in the class",
    "finish the packet": "Get the packet and find the first part that isn't done",
    "science test friday": "Find out what is on the test: check Canvas, your notes, or ask someone in the class",
    "catch up on missing work": "List everything that is missing. Canvas shows most of it",
    "Compare cats and dogs": "List 3 things about cats",
    "Write your opinion on homework": "Finish this sentence: I think homework is...",
    "Research a famous person": "You get to pick here (a famous person). Write down two ideas",
    "essay due tomorrow": "List 3 things you like, or that bother you",
    "science fair": "Write 3 questions you could test",
  };
  for (const [text, start] of Object.entries(starts)) {
    assert.equal(make(text).steps[0], start, text);
  }
});

test("quick typing and slips are read", () => {
  assert.equal(make("make a poster abt recycling").steps[0], "List 3 things you know or wonder about recycling");
  assert.equal(make("reserch paper on sharks").steps[0], "Write 3 questions you have about sharks");
  assert.equal(make("essay due tmrw").steps[0], VAGUE_WORDS.noTopic[0]);
});

test("what is in the way comes before the kind of work", () => {
  assert.equal(make("i dont get the math homework").steps[0], VAGUE_WORDS.confused[0]);
  assert.equal(make("my group wont answer me about the project").steps[0], VAGUE_WORDS.group[0]);
  assert.equal(make("i left my packet at school").steps[0], VAGUE_WORDS.noMaterials[0]);
});

test("a statement, page code or a one-item list is left alone", () => {
  assert.equal(make("Our class is about volcanoes this week."), null);
  for (const text of ["<b>bold</b>", "1. Only step", "- Only one step"]) {
    assert.ok(!make(text)?.vague, text);
  }
});

test("a remark is never put inside a step", () => {
  for (const text of ["essay about something idk", "write about whatever he said", "i need to do the thing for class", "poem about like anything"]) {
    assert.ok(!make(text).steps.some((step) => /idk|whatever|he said|do the thing|like anything/i.test(step)), text);
  }
});

test("a short ask with real details is not treated as vague", () => {
  for (const text of ["Read chapter 4", "p. 192 #1-13 odd", "read ch 4-6", "Write 2 pages on the causes of World War 1"]) {
    assert.equal(vagueSteps(text), null, text);
  }
  assert.ok(make("pg 112 1-23 odd").steps.some((step) => step.includes("(odd only) on page 112")));
  assert.equal(isBroad("how blue is used in art", "Write about how blue is used in art"), false);
});

test("'due to' is not a due date, so a long assignment is never cut down to a vague one", () => {
  assert.equal(vagueSteps(`Lab Report: Acceleration Due to Gravity. ${"Write the procedure and the error analysis. ".repeat(4)}`), null);
});

test("draft the rest never shows without the paragraph before it", () => {
  for (const count of [3, 5, 8]) {
    const { steps } = make("Write a 5 paragraph essay about the color blue. Use 3 sources.", count);
    assert.ok(steps.indexOf("Draft one body paragraph") !== -1 && steps.indexOf("Draft one body paragraph") < steps.indexOf("Draft the rest (5 paragraphs in all)"));
  }
});

// Written by an agent that had not seen the code. Do not read vague-locked.json or fix cases in it.
for (const set of ["open", "locked"]) {
  test(`${set} vague asks: none is only handed back, and none has an empty blank`, () => {
    const failed = load(set).filter(({ text }) => {
      const made = make(text);
      return made !== null && !made.choice && ((made.steps.length === 1 && flat(made.steps[0]) === flat(text)) || made.steps.some((step) => /[{}]|undefined/.test(step)));
    });
    assert.equal(failed.length, 0, failed.map(({ id }) => id).join(", "));
    const starters = load(set).filter(({ text }) => make(text) === null).length;
    assert.ok(starters <= 3, `${starters} fell back to the starter steps`);
  });
}

test("making or doing something gets a plan for that kind of thing", () => {
  const starts = {
    "i need to build an iphone app": "Finish this sentence: my iphone app helps someone to...",
    "make a video game for my capstone": "Finish this sentence: you win when...",
    "write a program": VAGUE_WORDS.code[0],
    "make a video about frogs": "List 3 things you know or wonder about frogs",
    "build a birdhouse": "Write what the birdhouse has to do or show",
    "plan a fundraiser": VAGUE_WORDS.event[0],
    "i need to clean my room": VAGUE_WORDS.tidyUp[0],
    "learn guitar": VAGUE_WORDS.learn[0],
    "apply to college": VAGUE_WORDS.apply[0],
  };
  for (const [text, start] of Object.entries(starts)) {
    assert.equal(make(text).steps[0], start, text);
  }
  // Things with a plan of their own keep it.
  assert.ok(!make("make a poster about recycling").steps[0].startsWith("Write what the"));
});
