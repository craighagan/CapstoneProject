import test from "node:test";
import assert from "node:assert/strict";
import { makeSteps } from "../../js/logic/step-maker.js";
import { cleanAsk, isShortAsk, kindOf, twoAsks } from "../../js/logic/short-ask.js";
import { KIND_CHIPS, KIND_WORDS, VAGUE_WORDS } from "../../js/logic/step-words.js";

const make = (text, more = {}) => makeSteps(text, { kind: "other", count: 5, ...more });
const NOWHERE = VAGUE_WORDS.unknown[1]; // "Find the directions: check Canvas..."

test("a few words that say what the work is never end in Find the directions", () => {
  for (const [text, first] of [
    ["clean up my python game so it doesnt crash when u press q", "Run it and write down exactly what goes wrong"],
    ["make sure i understand quadratics for the test", "Write what you already know about quadratics, without looking"],
    ["figure out why my bridge keeps breaking", "Say exactly what goes wrong, in one sentence"],
    ["write something creative using our vocab words", "Get the word list and circle 3 words you like"],
    ["turn my notes into a cheat sheet for the final", "Get your notes, and check what the test covers"],
    ["research and write about the dust bowl", "Write 3 questions you have about the dust bowl"],
    ["rewrite my intro because its boring", "Read it out loud and mark every spot where you trip"],
    ["i have 3 tests this week and im so stressed", "List every test you have and its date"],
    ["finish my slides on climate change before 2nd period", "Get out what you have and look at it once"],
  ]) {
    const made = make(text);
    assert.equal(made.steps[0], first, text);
    assert.ok(!made.steps.includes(NOWHERE), text);
  }
});

test("with nothing to go on it still says to find the directions", () => {
  for (const text of ["the thing mr said", "science stuff idk", "do the thing on canvas", "help"]) {
    assert.ok(make(text).steps.includes(NOWHERE), text);
  }
});

test("someone who only needs a topic gets topic steps first; the writing waits under Show more steps", () => {
  const college = make("help me figure out what to write my college essay about");
  assert.equal(college.show, 4);
  assert.ok(!college.steps.slice(0, 4).some((step) => /draft|paragraph|thesis|outline/i.test(step)));
  const speech = make("what should i write my speech on");
  assert.deepEqual(speech.steps.slice(0, speech.show), KIND_WORDS.pickTopic);
  assert.ok(speech.steps.length > speech.show);
});

test("someone who doesn't know the material starts there, and the work itself comes right after", () => {
  const { steps } = make("i have a dbq tomorrow and i barely know the era");
  assert.deepEqual(steps.slice(0, 2), KIND_WORDS.newToIt);
  assert.deepEqual(steps.slice(2, 4), KIND_WORDS.dbq.slice(0, 2));
});

test("both halves of a two-part ask are kept, at every step count", () => {
  for (const count of [3, 5, 8]) {
    const { steps, show } = make("catch up on bio labs and ask about extra credit", { count });
    assert.ok(steps.slice(0, show).some((step) => step.startsWith("Then ask about extra credit. ")), String(count));
    assert.equal(steps[0], VAGUE_WORDS.missing[0]);
    assert.ok(show <= count + 3);
  }
  assert.deepEqual(twoAsks("study for bio test and finish my math packet"), ["study for bio test", "finish my math packet"]);
  for (const one of ["compare cats and dogs", "read the book and write about it", "list the pros and cons", "cause and effect of the war", "bread and butter"]) {
    assert.equal(twoAsks(one), null, one);
  }
});

test("when, where and who with are left out of the steps, and a name is never repeated", () => {
  assert.equal(cleanAsk("finish my slides on climate change before 2nd period").text, "finish my slides on climate change");
  assert.equal(cleanAsk("help me with my essay due friday").text, "my essay");
  assert.deepEqual(cleanAsk("plan out my history podcast with jamie"), { text: "plan out my history podcast", venn: false, partner: true });
  assert.equal(cleanAsk("make a volcano with clay").partner, false);
  assert.ok(!make("plan out my history podcast with jamie").steps.some((step) => /jamie/i.test(step)));
  const venn = make("compare mitosis and meiosis in a venn diagram").steps;
  assert.equal(venn[1], "List 3 things about meiosis");
  assert.ok(venn.some((step) => /two circles/.test(step)));
});

test("what it is about does not change what kind of work it is", () => {
  assert.equal(kindOf("write an essay about my broken phone"), "write");
  assert.equal(kindOf("write a story about a test"), "creative");
  assert.equal(kindOf("my robot keeps tipping over"), "fix");
  assert.equal(kindOf("blah blah"), null);
});

test("a teacher's words keep every job, however short", () => {
  assert.equal(make("Peer review: Read your partner's rough draft and leave at least five specific comments in the document. Then write them a short paragraph naming one strength.").steps[0], "Read your partner's rough draft");
  assert.ok(make("Choose a topic you are curious about, write your research question, and collect at least 30 data points.").steps.includes("Collect at least 30 data points"));
});

test("short means a few words of the student's own", () => {
  assert.equal(isShortAsk("fix my code"), true);
  for (const text of ["", null, 5, "p. 36 #1-23 odd", "- one\n- two", "<b>hi</b>", "a ".repeat(60), "One. Two. Three. Four. Five."]) {
    assert.equal(isShortAsk(text), false, String(text));
  }
});

test("switching the kind changes the steps, keeps the topic, and offers the others", () => {
  const made = make("something with the civil war");
  assert.ok(made.choices.length >= 3 && made.choices.length <= 5);
  assert.ok(made.choices.every(({ id, label }) => KIND_CHIPS[id] === label && id !== made.now));
  const fix = make("something about my bridge", { as: "fix" });
  assert.deepEqual(fix.steps, KIND_WORDS.fix);
  assert.equal(fix.now, "fix");
  assert.ok(make("volcanoes stuff about volcanoes", { as: "research" }).steps[0].includes("volcanoes"));
  assert.ok(make("fix my code", { as: "unclear" }).steps.includes(NOWHERE));
  assert.deepEqual(make("fix my code", { as: "nonsense" }).steps, make("fix my code").steps);
  assert.equal(make("Read chapter 4 and answer questions 1-10 on page 52.", { as: "fix" }).choices, undefined);
});

test("no step here holds an answer, a scolding word or an empty slot", () => {
  const all = Object.values(KIND_WORDS).flat();
  for (const step of all) {
    assert.ok(step.split(" ").length <= 20, step);
    assert.ok(!/\b(?:you failed|should have|lazy|too late|the answer is|you missed)\b/i.test(step) || /you missed$/.test(step), step);
  }
  for (const as of Object.keys(KIND_CHIPS)) {
    for (const text of ["do the thing about frogs", "help", "my project"]) {
      assert.ok(make(text, { as }).steps.every((step) => !/[{}]|undefined|null/.test(step)), `${as}: ${text}`);
    }
  }
});
