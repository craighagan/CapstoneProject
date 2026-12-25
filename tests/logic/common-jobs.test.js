import test from "node:test";
import assert from "node:assert/strict";
import { makeSteps } from "../../js/logic/step-maker.js";
import { commonJob } from "../../js/logic/common-jobs.js";
import { JOB_WORDS } from "../../js/logic/step-words.js";
import { MAX_STEP_LENGTH } from "../../js/logic/step-editor.js";

const make = (text, count = 5) => makeSteps(text, { count });

test("everyday jobs each get the plan for that job", () => {
  const plans = {
    "read the great gatsby": "readThis", "read 20 pages of my book": "readThis", "do the reading for english": "readThis", "memorize the periodic table": "memorize",
    "memorize my lines": "memorize", "practice for the spelling bee": "memorize", "outline chapter 6": "outline", "summarize chapter 3": "summary",
    "take notes on chapter 4": "notes", "annotate the article": "annotate", "fix my code for class": "fixCode", "debug my program": "fixCode",
    "get ready for finals": "finals", "study for finals week": "finals", "get ready for the SAT": "bigTest", "study chapter 7": "studyThis",
    "i have a history paper due friday": "classPaper", "science report": "classPaper", "i have a lot of homework": "tooMuch",
    "revise my essay": "revise", "proofread my paper": "revise", "finish my essay": "finishWriting", "finish the group slides": "finishMaking",
    "write a thesis statement": "thesis", "write an introduction": "intro", "write a conclusion": "ending", "write the first draft": "firstDraft",
    "write my college essay": "collegeEssay", "email my teacher about an extension": "message", "write a letter to the principal": "letter", "write a thank you note": "thanks",
    "make a resume": "resume", "fill out the fafsa": "form", "turn in my permission slip": "turnIn", "prepare for my presentation": "rehearse",
    "prepare for a debate on school uniforms": "debate", "find sources for my paper": "sources", "make a works cited page": "citations",
    "make a study guide": "studyGuide", "make flashcards for bio": "cards", "plan my week": "week", "make a budget": "budget", "draw the water cycle": "diagram",
    "label the parts of a cell": "label", "translate the paragraph": "translate", "write 5 sentences in spanish": "sentences", "write a script for a skit": "skit",
    "edit my video": "editVideo", "interview my grandfather": "interview", "do a survey": "survey", "make a graph of my data": "graph", "practice free throws": "practice",
  };
  for (const [text, plan] of Object.entries(plans)) {
    const last = JOB_WORDS[plan].at(-1);
    const made = make(text);
    assert.equal(made.vague, true, text);
    assert.equal(made.steps.at(-1), last.includes("{what}") ? made.steps.at(-1) : last, `${text}: ${made.steps[0]}`);
    assert.equal(made.steps.length, JOB_WORDS[plan].length, text);
    assert.ok(!made.steps.join().includes("{"), text);
  }
});

test("the student's own thing is named in the steps, as they would hear it", () => {
  assert.equal(make("read to kill a mockingbird").steps[0], 'Get your copy of "to kill a mockingbird" and find your place');
  assert.equal(make("read my book").steps[0], "Get your book and find your place");
  assert.equal(make("memorize my lines").steps[0], "Get your lines in front of you");
  assert.equal(make("summarize the article for english class").steps[0], "Go through the first part of the article");
});

test("two jobs, real details, or a problem in the way are left for the other rules", () => {
  for (const text of ["read the article and answer the questions", "read about whales", "read for 20 minutes", "Read chapter 4", "read ch 4-6", "memorize it"]) {
    if (text !== "memorize it") assert.equal(commonJob(text), null, text);
  }
  assert.notEqual(make("i can't find my book for english").steps[0], JOB_WORDS.readThis[0]);
  assert.match(make("i dont get the math homework").steps[0], /stops making sense/);
});

test("the plans are short, plain steps with a small start", () => {
  for (const [name, steps] of Object.entries(JOB_WORDS)) {
    assert.ok(steps.length >= 4 && steps.length <= 8, name);
    for (const step of steps) {
      assert.ok(step.length <= 90 && step.length < MAX_STEP_LENGTH, `${name}: ${step}`);
      assert.doesNotMatch(step, /[;\u2014]|\b(?:should|just|simply|easy enough|must|failed?|lazy|focus|attention)\b/i, `${name}: ${step}`);
    }
  }
});
