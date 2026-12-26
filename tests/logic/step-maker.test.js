import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeSteps, MAX_MADE_STEPS } from "../../js/logic/step-maker.js";
import { piecesOf } from "../../js/logic/assignment-lines.js";
import { problemLists, readingIn, choiceIn, clausesOf } from "../../js/logic/assignment-parts.js";
import { sortLine, LABELS } from "../../js/logic/line-sorter.js";
import { scoreAll } from "../helpers/score-steps.js";

const load = (name) => JSON.parse(readFileSync(new URL(`../fixtures/step-maker/${name}.json`, import.meta.url), "utf8"));
const steps = (text, options = {}) => makeSteps(text, { count: 5, ...options }).steps;

test("a problem list is split into runs on its page, keeping odd, even and every third", () => {
  assert.deepEqual(steps("p. 192 #1-13 odd"), [
    "Try problem 1 on page 192. Then check how it went",
    "Do problems 3 and 5 on page 192",
    "Do problems 7 and 9 on page 192",
    "Do problems 11 and 13 on page 192",
    "Mark any you are stuck on to ask about",
  ]);
  assert.deepEqual(problemLists("p. 278 #12-21 (x3), 33-37 odd").lists[0].numbers, [12, 15, 18, 21, 33, 35, 37]);
  assert.deepEqual(problemLists("pg 48: 1, 4, 7-12 all").lists[0].numbers, [1, 4, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(problemLists("p. 20 #1-6, skip #4").lists[0].numbers, [1, 2, 3, 5, 6]);
});

test("reading is split by chapter, and long page runs in half", () => {
  assert.deepEqual(readingIn("Read chapters 3 and 4 of The Great Gatsby"), ["chapter 3 of The Great Gatsby", "chapter 4"]);
  assert.deepEqual(readingIn("Read pages 88-112"), ["pages 88-100", "pages 101-112"]);
  assert.deepEqual(readingIn("Read the article"), []);
});

test("an instruction the teacher wrote with a verb keeps the teacher's words", () => {
  const made = steps("Read every margin comment. Then cut at least 100 words of summary. Staple the new version on top of the old one.");
  assert.ok(made.includes("Read every margin comment"));
  assert.ok(made.includes("Cut at least 100 words of summary"));
});

test("when it is not clear what to do with a line, the line is quoted and nothing is made up", () => {
  assert.ok(steps("Things to turn in:\n- 1 connection to today or another text\n- note cards").some((step) => step === 'Do this part: "1 connection to today or another text"'));
});

test("two kinds of work to choose from: the app asks, then uses only the one picked", () => {
  const text = "Show your findings in a trifold poster or a 5-minute podcast. Cite at least three sources.";
  const asked = makeSteps(text, { count: 5 });
  assert.equal(asked.steps, undefined);
  assert.equal(asked.choice.length, 2);
  const poster = makeSteps(text, { count: 5, pick: asked.choice[0] }).steps.join(" ");
  assert.match(poster, /poster/);
  assert.doesNotMatch(poster, /Record/);
});

test("choosing a topic is not choosing a kind of work", () => {
  assert.equal(choiceIn(piecesOf("Build a model of either a plant cell or an animal cell.")), null);
  assert.equal(choiceIn(piecesOf("Choose one character and write an essay.")), null);
});

test("no outside sources means no step to find sources", () => {
  assert.doesNotMatch(steps("Write a 3 page essay on the poem. No outside sources.").join(" "), /Find .*sources/);
});

test("a single doing word stays with the words after it, and brackets are not split", () => {
  assert.deepEqual(clausesOf("Draw and label a diagram"), ["Draw and label a diagram"]);
  assert.deepEqual(clausesOf("Edit the photo (crop, exposure, and add contrast)"), ["Edit the photo (crop, exposure, and add contrast)"]);
});

test("a quiz on two sections keeps both numbers, and homework named before the quiz is still a job", () => {
  assert.ok(steps("p. 211 #3-9 odd. Quiz on 4.1-4.2 this Thursday!").includes("List the topics for the quiz on 4.1-4.2"));
  const both = steps("For Monday: chem worksheet on balancing equations (evens only), and study the polyatomic ions for a quiz.");
  assert.equal(both[0], "Do chem worksheet on balancing equations (evens only)");
  assert.equal(both[1], "List the topics for the quiz on polyatomic ions");
});

test("every job in a teacher's own numbered list is kept, checking and printing too", () => {
  const list = ["Find three sources", "Take notes", "Write a draft", "Check the facts", "Print the last page"];
  assert.deepEqual(steps(list.map((job, i) => `${i + 1}. ${job}`).join("\n")), list);
});

test("a worksheet beside a book page is its own step", () => {
  const both = steps("Worksheet 4.3 and textbook p. 88 #1-6");
  assert.ok(both.some((step) => /worksheet 4\.3/i.test(step)) && both.some((step) => /page 88/.test(step)));
});

test("a plan for an essay is a plan, not the whole essay", () => {
  assert.deepEqual(steps("Read chapter 3 of the book and write a plan for your essay on courage."), ["Read chapter 3", "Say what it was about in one sentence", "Write a plan for your essay on courage"]);
});

test("lines that only name a day, a title or a lead-in are not steps", () => {
  const made = [...steps("Write an argumentative essay on school start times. Rough draft Monday, final Friday."), ...steps("Make sure you: respond to my comments, fix run-ons, add a title.")];
  assert.ok(!made.some((step) => /final Friday|Make sure you$/i.test(step)));
  assert.ok(!steps("Intro to Business\nWrite a one page plan for a small shop\nBring it to class").some((step) => /Intro to Business/.test(step)));
});

test("nothing, noise and hostile text are safe: null or a short list, quickly", () => {
  for (const odd of ["", "   ", null, undefined, 42, "((((((,,,,", "1)2)3)4)", "a".repeat(100000), "💥".repeat(3000), "or ".repeat(3000), "read ".repeat(1200), "#1-99999999 odd", "\u0000\u0001"]) {
    const start = performance.now();
    const made = makeSteps(odd, { count: 5 });
    assert.ok(performance.now() - start < 2000, `slow on ${String(odd).slice(0, 12)}`);
    assert.ok(made === null || made.choice || made.steps.length <= MAX_MADE_STEPS);
  }
  assert.equal(makeSteps("", { count: 5 }), null);
});

test("a line gets one of the three labels, and the shares add up to one", () => {
  const { label, share } = sortLine({ text: "Due Friday by 11:59 PM", bullet: false, under: "" });
  assert.ok(LABELS.includes(label));
  assert.equal(label, "info");
  assert.ok(Math.abs(Object.values(share).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

// The score must not fall. When a change makes it better, raise the numbers. Read and fix failures in open.json only:
// locked.json is there to show whether a change really helps, so nobody may read it or fix cases in it.
test("the open cases keep their score", () => {
  const { jobs, clean, wrong } = scoreAll(load("open"));
  assert.ok(jobs >= 0.85, `jobs covered fell to ${jobs}`);
  assert.ok(clean >= 0.67, `clean lists fell to ${clean}`);
  assert.ok(wrong <= 0.02, `lists with a wrong step rose to ${wrong}`);
});

test("the locked cases keep their score (only the totals are shown)", () => {
  const { jobs, clean, wrong } = scoreAll(load("locked"));
  assert.ok(jobs >= 0.71, `jobs covered fell to ${jobs}`);
  assert.ok(clean >= 0.38, `clean lists fell to ${clean}`);
  assert.ok(wrong <= 0.06, `lists with a wrong step rose to ${wrong}`);
});

test("one big job in a few sentences gets a whole plan, not one step", () => {
  const steps = (text) => makeSteps(text, { kind: "project", count: 5 }).steps;
  const volcano = steps("Write a report about volcanoes. You must include a glossary. The final draft is due Monday.");
  assert.equal(volcano[0], "Write 3 questions you have about volcanoes");
  assert.equal(volcano.at(-1), "Check it against what your assignment says");
  assert.ok(volcano.length >= 6);
  assert.ok(steps("Write a report about volcanoes. You must include a glossary. Make a cover page. Due Friday.").includes("Make a cover page"));
  assert.ok(steps("Write a report on the causes and effects of the American Civil War. Use 3 sources.").includes("Check it for: 3 sources"));
  for (const text of ["Write a biography of Rosa Parks. Include a timeline of her life.", "Build a model of a cell. Label at least 5 parts. Due Tuesday.", "Give a speech about recycling. It should be 2 minutes long."]) {
    assert.ok(steps(text).length >= 5, text);
  }
  assert.equal(steps("Give a speech about recycling. It should be 2 minutes long.").filter((step) => /^Practice out loud/.test(step)).length, 0);
});
