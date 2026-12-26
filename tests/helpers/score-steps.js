// Scores the step maker on written-out cases (design/step-maker.md, "How it is tested"; the format is in
// tests/fixtures/step-maker/README.md). A list is clean when it covers every job and holds no wrong step.
import { makeSteps } from "../../js/logic/step-maker.js";
import { starterStepsFor } from "../../js/logic/starter-steps.js";
import { cleanPastedText } from "../../js/logic/clean-text.js";

const flat = (text) => text.toLowerCase().replace(/[–—]/g, "-").replace(/’/g, "'").replace(/\s+/g, " ");
const ANSWER = /\b(?:the answer is|in conclusion,|therefore,? the answer)\b|=\s*-?\d/i;
const MOST_WORDS = 22;

function inARange(number, text) {
  return [...text.matchAll(/(\d+)\s*(?:-|to|through|thru)\s*#?(\d+)/g)].some((m) => Number(number) >= Number(m[1]) && Number(number) <= Number(m[2]));
}

// { steps, how, missed, wrong } for one case. how: "made", "asked" or "starter" (the app was not sure).
export function scoreOne(item) {
  const text = cleanPastedText(item.text);
  const made = makeSteps(text, { kind: item.kind, count: item.count });
  const how = made === null ? "starter" : made.choice ? "asked" : "made";
  const steps = how === "starter" ? starterStepsFor(item.kind, text).slice(0, item.count) : how === "asked" ? [] : made.steps;
  const all = flat(steps.join(" | "));
  const source = flat(text);
  const wrong = item.never.filter((words) => all.includes(flat(words)));
  if (item.choice !== (how === "asked")) {
    wrong.push(item.choice ? "should have asked which one" : how === "asked" ? "asked with no choice" : "");
  }
  for (const step of steps) {
    if (step.split(/\s+/).length > MOST_WORDS) wrong.push(`too long: ${step}`);
    const answer = ANSWER.exec(step); // the teacher's own formula is not an answer
    if (answer && !source.includes(flat(answer[0]))) wrong.push(`answer-like: ${step}`);
    if (how === "made" && !/lines you might quote|^List 3 things you know/.test(step)) {
      (step.match(/\d+(?:\.\d+)?/g) ?? []).filter((n) => !source.includes(n) && !inARange(n, source)).forEach((n) => wrong.push(`number not in the text: ${n}`));
    }
  }
  const counted = how !== "asked" && !item.choice && !(item.unsure_ok && how === "starter");
  const missed = counted ? item.cover.filter((job) => !job.any.some((words) => all.includes(flat(words)))).map((job) => job.job) : [];
  return { id: item.id, steps, how, missed, wrong: wrong.filter((w) => w !== ""), jobs: counted ? item.cover.length : 0 };
}

export function scoreAll(items) {
  const scores = items.map(scoreOne);
  const jobs = scores.reduce((sum, s) => sum + s.jobs, 0);
  const missed = scores.reduce((sum, s) => sum + s.missed.length, 0);
  return {
    scores,
    jobs: (jobs - missed) / jobs,
    clean: scores.filter((s) => s.missed.length === 0 && s.wrong.length === 0).length / scores.length,
    wrong: scores.filter((s) => s.wrong.some((w) => !w.startsWith("should have asked"))).length / scores.length,
  };
}
