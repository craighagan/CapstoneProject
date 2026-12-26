// Packs the web app's step maker into one script for the iPhone app, so both apps make the same steps.
// The iPhone folder stands alone, so it gets its own copy: ios/Shared/step-maker.js, plus the cases its tests must match.
// Run after any change to the step maker: node scripts/build-ios-steps.mjs
// tests/logic/ios-steps.test.js fails when the copy is out of date.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = new URL("../", import.meta.url);
const LOGIC = new URL("js/logic/", ROOT);
// Each file comes after the files it imports.
const FILES = ["step-count", "step-words", "line-sorter-weights", "assignment-lines", "assignment-parts", "line-sorter", "common-jobs", "vague-asks", "short-ask", "step-maker"];

function packed(name) {
  const source = readFileSync(new URL(`${name}.js`, LOGIC), "utf8");
  const names = [];
  const body = source
    .replace(/^import\s*\{([^}]*)\}\s*from\s*"\.\/([\w-]+)\.js";$/gm, (_, list, from) => {
      if (!FILES.slice(0, FILES.indexOf(name)).includes(from)) {
        throw new Error(`${name}.js imports ${from}.js, which is not packed before it`);
      }
      return `const {${list.replace(/\s+as\s+/g, ": ").replace(/\s+/g, " ")}} = files["${from}"];`;
    })
    .replace(/^export (const|function) (\w+)/gm, (_, kind, one) => {
      names.push(one);
      return `${kind} ${one}`;
    });
  if (/^(?:import|export)\b/m.test(body)) {
    throw new Error(`${name}.js has an import or export this script does not know`);
  }
  return `files["${name}"] = (() => {\n${body}\nreturn { ${names.join(", ")} };\n})();\n`;
}

export function bundle() {
  return `// Made by scripts/build-ios-steps.mjs from the web app's js/logic. Do not edit by hand.
// Runs in JavaScriptCore, which has no atob, so a small one is here.
"use strict";
var stepMaker = (() => {
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const atob = (text) => {
  const out = [];
  let bits = 0;
  let held = 0;
  for (const letter of text) {
    if (letter === "=") break;
    held = ((held << 6) | letters.indexOf(letter)) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push(String.fromCharCode((held >> bits) & 255));
    }
  }
  return out.join("");
};
const files = {};
${FILES.map(packed).join("")}
// Text in and out, so the Swift side needs no JavaScript objects.
return {
  make: (request) => {
    const { text, kind, count, pick, as } = JSON.parse(request);
    const { makeSteps, lineFor } = files["step-maker"];
    const made = makeSteps(text, { kind, count, pick, as });
    const { CHOICE_LINE } = files["step-words"];
    if (made === null) return "{}";
    if (made.choice) return JSON.stringify({ choice: made.choice, line: CHOICE_LINE });
    return JSON.stringify({ steps: made.steps, show: made.show, line: lineFor(made), choices: made.choices });
  },
};
})();
`;
}

// Runs the packed script the way the phone does: no browser, no Node, nothing but the language.
export function runner(source = bundle()) {
  const context = vm.createContext(Object.create(null));
  vm.runInContext(source, context);
  return (text, { kind = "other", count = 5, pick = null, as = null } = {}) =>
    JSON.parse(vm.runInContext(`stepMaker.make(${JSON.stringify(JSON.stringify({ text, kind, count, pick, as }))})`, context));
}

export function cases() {
  const load = (name) => JSON.parse(readFileSync(new URL(`tests/fixtures/step-maker/${name}.json`, ROOT), "utf8"));
  const make = runner();
  const asks = [
    ...load("open").map(({ text, kind, count }) => ({ text, kind: kind ?? "other", count })),
    ...load("vague-open").map(({ text }) => ({ text, kind: "other", count: 5 })),
    ...["read the great gatsby", "memorize my lines", "outline chapter 6", "fix my code for class", "get ready for the SAT", "i have a history paper due friday", "email my teacher about an extension", "prepare for a debate on school uniforms", "practice piano"].map((text) => ({ text, kind: "other", count: 5 })),
    ...["clean up my python game so it doesnt crash when u press q", "help me figure out what to write my college essay about", "i have a dbq tomorrow and i barely know the era", "catch up on bio labs and ask about extra credit", "plan out my history podcast with jamie", "compare mitosis and meiosis in a venn diagram", "make sure i understand quadratics for the test", "write something creative using our vocab words"].map((text) => ({ text, kind: "other", count: 5 })),
    { text: "something about my bridge", kind: "other", count: 5, as: "fix" },
    { text: "Our class is about volcanoes this week.", kind: "reading", count: 5 },
    { text: "Make a poster or a 2-minute video about the water cycle. Use at least 3 sources.", kind: "project", count: 5, pick: "2-minute video" },
  ];
  const all = asks.map((ask) => ({ ...ask, result: make(ask.text, ask) }));
  return `{\n  "function": "StepMaking.make(from:kindId:count:pick:)",\n  "cases": [\n${all.map((one) => `    ${JSON.stringify(one)}`).join(",\n")}\n  ]\n}\n`;
}

export const SCRIPT_FILE = new URL("ios/Shared/step-maker.js", ROOT);
export const CASES_FILE = new URL("ios/Shared/cases/step-maker.json", ROOT);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(SCRIPT_FILE, bundle());
  writeFileSync(CASES_FILE, cases());
  console.log("Wrote ios/Shared/step-maker.js and ios/Shared/cases/step-maker.json");
}
