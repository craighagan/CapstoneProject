// Scores the step maker on the made-up assignments in tests/fixtures/step-maker (design/step-maker.md, "How it is tested").
//   node scripts/score-steps.mjs open [--show 5]    the open cases, and the first few with problems
//   node scripts/score-steps.mjs locked             totals only. The locked cases are never shown: nobody may tune to them.
//   add --old to score the plain starter steps instead
import fs from "node:fs";
import { makeSteps } from "../js/logic/step-maker.js";
import { starterStepsFor } from "../js/logic/starter-steps.js";
import { cleanPastedText } from "../js/logic/clean-text.js";

const FINISHED = /\b(?:the answer is|in conclusion,|therefore,? the answer)\b|=\s*-?\d/i;
const which = process.argv[2] === "locked" ? "locked" : "open", old = process.argv.includes("--old");
const show = process.argv.includes("--show") ? Number(process.argv[process.argv.indexOf("--show") + 1]) : 0;
const file = JSON.parse(fs.readFileSync(new URL(`../tests/fixtures/step-maker/${which}.json`, import.meta.url), "utf8"));
const cases = Array.isArray(file) ? file : file.cases;
const flat = (s) => s.toLowerCase().replace(/[–—]/g, "-").replace(/[’]/g, "'").replace(/\s+/g, " ");
function score(c) {
  const text = cleanPastedText(c.text);
  let steps, how = "made", shown = null;
  const old5 = () => starterStepsFor(c.kind, text).slice(0, c.count);
  if (old) { steps = old5(); how = "old"; } else {
    const r = makeSteps(text, { kind: c.kind, count: c.count });
    if (r === null) { steps = old5(); how = "unsure"; } else if (r.choice) { steps = []; how = "asked"; } else { steps = r.steps; shown = r.show; }
  }
  const all = flat(steps.join(" | ")), src = flat(text), bad = [];
  if (how === "asked") { if (!c.choice) bad.push("asked when there was no choice"); } else {
    if (c.choice) bad.push("should have asked");
    for (const j of c.cover) if (!(c.unsure_ok && how !== "made") && !j.any.some((p) => all.includes(flat(p)))) bad.push("missed: " + j.job);
  }
  for (const p of c.never) if (all.includes(flat(p))) bad.push("wrong: " + p);
  for (const s of steps) {
    if (s.split(/\s+/).length > 22) bad.push("too long: " + s.slice(0, 50));
    const done = FINISHED.exec(s); // the teacher's own formula ("derive T = 2\u03c0...") is not an answer
    if (done && !src.includes(flat(done[0]))) bad.push("answer-like: " + s);
    if (how === "made") for (const n of s.match(/\d+(?:\.\d+)?/g) ?? []) if (!src.includes(n) && !inRange(n, src) && !/lines you might quote/.test(s)) bad.push(`number not in text: ${n} in "${s}"`);
  }
  if (shown !== null && shown > c.count + 3) bad.push(`too many steps at first (${shown} for ${c.count})`);
  if (steps.length > 14) bad.push(`too many steps in all (${steps.length})`);
  if (new Set(steps.map(flat)).size !== steps.length) bad.push("repeated step");
  return { steps, how, bad };
}
function inRange(n, src) { for (const m of src.matchAll(/(\d+)\s*(?:-|to|through|thru)\s*#?(\d+)/g)) if (+n >= +m[1] && +n <= +m[2]) return true; return false; }
const out = cases.map((c) => ({ c, ...score(c) }));
const by = (key) => { const g = {}; for (const o of out) { const k = o.c[key]; g[k] ??= [0, 0]; g[k][1]++; if (!o.bad.length) g[k][0]++; } return Object.entries(g).map(([k, v]) => `${k} ${v[0]}/${v[1]}`).join(", "); };
const good = out.filter((o) => !o.bad.length).length;
console.log(`${old ? "TODAY'S APP" : "STEP MAKER"} on ${which}: ${good} of ${out.length} clean (${Math.round((100 * good) / out.length)}%)`);
const jobs = out.flatMap((o) => o.c.choice || (o.c.unsure_ok && o.how !== "made") ? [] : o.c.cover.map((j) => !o.bad.includes("missed: " + j.job)));
console.log(`  jobs covered: ${jobs.filter(Boolean).length} of ${jobs.length} (${Math.round((100 * jobs.filter(Boolean).length) / jobs.length)}%) | wrong steps in ${out.filter((o) => o.bad.some((b) => /^wrong|^number|^answer/.test(b))).length} cases | unsure ${out.filter((o) => o.how === "unsure").length}, asked ${out.filter((o) => o.how === "asked").length}`);
if (which === "open") console.log(`  by subject: ${by("subject")}\n  by difficulty: ${by("difficulty")}`);
if (which === "locked") { if (show) console.log("(locked cases are not shown)"); } else for (const o of out.filter((o) => o.bad.length).slice(0, show)) console.log(`\n## ${o.c.id} [${o.c.kind}, ${o.c.count}] ${o.how}\n${o.c.text.slice(0, 700)}\n  STEPS:\n${o.steps.map((s) => "   - " + s).join("\n")}\n  PROBLEMS: ${o.bad.join(" ; ")}`);
