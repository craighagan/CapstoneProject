// Makes first-draft steps from the student's own assignment, with no AI service (design/step-maker.md).
// Pure logic: no browser APIs, no network, nothing saved. Runs the same on any device.
//
// How:
//   1. Cut the paste into lines and sentences (assignment-lines.js).
//   2. Sort each one: a job, a detail about the finished work, or information (line-sorter.js).
//   3. Turn every job into a step or a few, using its own words and numbers (assignment-parts.js).
//   4. Fill the room that is left with the app's own process steps for essays, labs and so on (step-words.js).
//
// Rules:
// - It never writes subject content (AGENTS.md rule 1).
// - No job is dropped without a word: jobs past the number the student picked are kept for "Show more steps".
// - It fails closed: when it finds no job it returns null, and the app uses its starter steps.
// - The student edits everything before starting (DECISIONS P1).

import { piecesOf, tidy } from "./assignment-lines.js";
import {
  startsDoing, HAS_SOURCES, NO_SOURCES, clausesOf, problemLists, readingIn, workIn, choiceIn, lengthIn, countOf, partsIn, topicIn,
} from "./assignment-parts.js";
import { sortLine } from "./line-sorter.js";
import { WORDS, DOING_WORDS, VAGUE_WORDS, MADE_LINE, SHORT_LINE, VAGUE_LINE } from "./step-words.js";
import { vagueSteps, isBroad } from "./vague-asks.js";
import { isOwnWords, isShortAsk, lastStart, shortPlan, switchChoices } from "./short-ask.js";
import { normalizeStepCount } from "./step-count.js";

export const MAX_MADE_STEPS = 16;
const EXTRA = 3; // the student's number is a guide: up to this many more show at first
const MAX_STEP_WORDS = 17;
const JOB_SHARE = 0.42; // how sure the sorter must be that a line is a job; a missed job costs more than an extra step

// One step from the wording file, with its {slots} filled in. need: true for work the assignment names,
// false for the app's own help around it, which goes first when there is no room.
function say(name, slots = {}, need = false) {
  return { need, text: WORDS[name].replace(/\{(\w+)\}/g, (_, slot) => String(slots[slot] ?? "")) };
}

// ---------------------------------------------------------------- problems

// "1 to 9 (odd only)", "12 and 15", "15, 21, 23 and 27".
function nameNumbers(numbers) {
  const last = numbers[numbers.length - 1];
  if (numbers.length === 1) {
    return `${numbers[0]}`;
  }
  if (numbers.length === 2) {
    return `${numbers[0]} and ${last}`;
  }
  const gap = numbers[1] - numbers[0];
  const steady = numbers.every((n, i) => i === 0 || n - numbers[i - 1] === gap);
  if (steady && gap === 1) {
    return `${numbers[0]} to ${last}`;
  }
  if (steady && gap === 2) {
    return `${numbers[0]} to ${last} (${numbers[0] % 2 === 0 ? "even" : "odd"} only)`;
  }
  return numbers.length <= 7 ? `${numbers.slice(0, -1).join(", ")} and ${last}` : `${numbers[0]} to ${last}, only the ones on your list`;
}

// Splits a list into at most `most` runs of nearly the same size, two or more in each.
function inRuns(list, most) {
  const runs = Math.max(1, Math.min(most, Math.ceil(list.length / 2)));
  const result = [];
  let start = 0;
  for (let i = 0; i < runs; i += 1) {
    const size = Math.ceil((list.length - start) / (runs - i));
    result.push(list.slice(start, start + size));
    start += size;
  }
  return result.filter((run) => run.length > 0);
}

function problemSteps(list, sheet, most, tryFirst) {
  const { unit, page, numbers } = list;
  const where = page !== null ? (/[-–]/.test(page) ? ` on pages ${page}` : ` on page ${page}`) : sheet;
  const steps = [];
  let left = numbers;
  if (tryFirst && numbers.length > 3 && most > 1) {
    steps.push(say("problemFirst", { what: `${unit} ${numbers[0]}${where}` }, true));
    left = numbers.slice(1);
  }
  for (const run of inRuns(left, Math.max(1, most - steps.length))) {
    steps.push(say("problemSome", { what: `${unit}${run.length > 1 ? "s" : ""} ${nameNumbers(run)}${where}` }, true));
  }
  return steps;
}

// ---------------------------------------------------------------- a job in the assignment's own words

const LEAD_INS = [
  /^for (?:mon|tue|wed|thu|fri)[a-z]*\s*[:,]\s*/i,
  /^(?:mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?\.?(?:\s+(?:night|\d+\/\d+))?\s*[:–—-]\s*/i,
  /^.*\b(?:h\.?w\.?|homework)\s*(?:#?\d+(?:\.\d+)?)?\s*[:–—]\s*/i,
  /^(?:h\.?w\.?|homework|classwork|assignment|tarea|to do|tonight|(?:this|next) week|today)\s*(?:for \w+\.?)?\s*[:–—-]\s*/i,
  /^for\s+(?:each|every|all)\b[^,:]{2,50}[,:]\s*(?=(?:write|record|draw|list|answer|describe|make|explain|identify|label|find|give)\b)/i,
  /^(?:in|on|with|using)\s+(?:your|the|a)\s+[\w -]{3,30}?,?\s+(?=(?:write|record|draw|list|answer|describe|make|explain|sketch|complete)\b)/i,
  /^(?:first|second|third|fourth|then|next|finally|lastly|also|and|so|now|instead|after that|when you'?re done|for homework|tonight|at minimum|in addition)\b\s*[,:]?\s+/i,
  /^(?:step|task|milestone|checkpoint|day|phase|stage|item)\s*(?:\d+|[a-d])\s*(?:\([^)]*\))?\s*[:.)–—-]\s*/i,
  /^(?:on|in|for|by|before|after|during|over)\s+[^,.]{2,40},?\s+(?:you|we)(?:'ll| will| should| must| need to| are going to| have to)\s+/i,
  /^(?:you|we|u)\s+(?:will |may |can |should |must |do |also )*(?:need|want|have)(?: to (?:have|bring|turn in|submit))?\s*:\s*/i,
  /^(?:khan academy|ixl|delta ?math|desmos|quizlet|edpuzzle)\s*[-–:]\s*(?=(?:complete|finish|do|watch|study)\b)/i,
  /^(?:please|you (?:may|can)|u (?:need to|have to|gotta|must)|your (?:first|next|last) (?:step|job|task) is to|i (?:will|'ll) (?:be looking|look) for|be sure to|make sure (?:to|you|that you)|remember to|don'?t forget to|you may want to|your (?:task|job|assignment|goal) is to|i (?:want|need|would like|'?d like) you to|you(?:'ll| will|'re going to| are going to| must| should| need to| have to)(?: also| then)?|students (?:will|must|should)|we(?:'ll| will)|come (?:(?:to class )?with|(?:ready|prepared) (?:to|with))|be ready to|be prepared to|as you go,?|before you draft,?|at home,?)\s+/i,
];
const WHEN_TAIL =
  /\s*[-–—,(]*\s*\b(?:due|by|before|on|for|this|next|every)\s+(?:(?:next|this|the end of|following|class|start of)\s+)*(?:mon|tue|wed|thu|fri|sat|sun|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|class|week|\d{1,2}\/\d{1,2})[a-z]*\b[^,;]*$|\s*\((?:due|\d+\s*(?:pts?|points?|min(?:utes)?))[^)]*\)|\s*[-–—,]\s*\d+\s*(?:pts?|points?)\b.*$|\s+[-–—]\s+due\b.*$|\s+due\b.*$|\s+(?:performances?|presentations?|speeches) (?:start|begin|are)\b.*$/i;

function plainJob(text) {
  let line = tidy(text);
  for (let round = 0; round < 2; round += 1) {
    for (const pattern of LEAD_INS) {
      const shorter = line.replace(pattern, "");
      if (shorter.length > 2) {
        line = shorter;
      }
    }
  }
  const cut = line.replace(WHEN_TAIL, "");
  const kept = tidy(cut.split(" ").length >= 2 ? cut : line);
  return kept.split("(").length > kept.split(")").length ? tidy(kept.slice(0, kept.lastIndexOf("("))) : kept; // no half bracket
}

// At most MAX_STEP_WORDS words, cut where a clause ends when there is one.
function shorten(text) {
  let line = text;
  if (line.split(" ").length > MAX_STEP_WORDS) {
    line = line.replace(/\s*\([^)]*\)/g, "");
  }
  const words = line.split(" ");
  if (words.length <= MAX_STEP_WORDS) {
    return line;
  }
  for (let end = MAX_STEP_WORDS; end >= 6; end -= 1) {
    if (/[,;:]$/.test(words[end - 1]) || /^(?:so|which|that|because|where|when|if|—|–|-)$/i.test(words[end])) {
      return tidy(words.slice(0, end).join(" "));
    }
  }
  return `${words.slice(0, MAX_STEP_WORDS - 1).join(" ")}…`;
}

const SUBJECT = /^([A-Za-z][\w .&'-]{0,18}?)\s*:\s+(.{3,})$/;

// "3 open ended questions" becomes "Write 3 open ended questions". Words the teacher began with a verb stay as they are.
// When it is not clear what the student does with the words, they are quoted as they stand and nothing is made up.
function asStep(text) {
  const line = shorten(text);
  if (line === "") {
    return null;
  }
  if (startsDoing(line)) {
    return line.charAt(0).toUpperCase() + line.slice(1);
  }
  const subject = SUBJECT.exec(line);
  if (subject && subject[1].split(" ").length <= 3) {
    const step = asStep(subject[2]); // "Bio: lab conclusion" becomes "Bio: write lab conclusion"
    return step === null || step.startsWith("Do this part") ? say("asWritten", { what: line }).text : `${subject[1]}: ${step.charAt(0).toLowerCase()}${step.slice(1)}`;
  }
  const opening = line.split(" ").slice(0, 5).join(" ");
  const sentence = /\b(?:I|I'?m|I'?ll|we|you|they|is|are|was|were|will|can|has|have|had|should|must|also|said)\b/.test(opening);
  const found = sentence && !DOING_WORDS[0][0].test(line) ? undefined : DOING_WORDS.find(([pattern]) => pattern.test(opening));
  if (!found) {
    return say("asWritten", { what: line }).text;
  }
  const calm = line.replace(/\b[A-Z]{4,}\b/g, (word) => (/^(?:IXL|MLA|APA|FRQS?|NASA|STEM|SMART)$/.test(word) ? word : word.toLowerCase()));
  const rest = /^[A-Z][a-z]/.test(calm) && !/^[A-Z][\w']*\s+[A-Z]/.test(calm) ? calm.charAt(0).toLowerCase() + calm.slice(1) : calm;
  const article = found[1].endsWith("the") ? "" : /^(?:peer|final|rough|first|short|detailed|narrowed|decision|dimensioned|lab|study|chapter)\b/i.test(rest) && !/s\b/.test(rest.split(" ").slice(0, 3).pop()) ? "the " : "";
  return `${found[1]} ${article}${found[1].endsWith("the") ? rest.replace(/^(?:an?|the)\s+/i, "") : rest}`;
}

const SHEET = /\b((?:the\s+)?(?:[\w.'&-]+\s+){0,4}?(?:worksheets?|wksht|ws|packet|pkt|sheet|handout|review|lab|quiz \d+|test \d+))\b/i;

function sheetName(text) {
  const match = SHEET.exec((startsDoing(text) ? text.replace(/^[\w-]+\s+(?:out |through |on )?/, "") : text));
  const from = /\b(?:from|in)\s+((?:chapter|section|unit|lesson)\s+[\d.]+)/i.exec(text) ?? /\b((?:section |lesson |ch\.? ?)?\d+\.\d+)\b/i.exec(text) ?? /\b((?:ch(?:apter)?|unit|lesson|section)\.?\s*\d+)\b/i.exec(text);
  if (match === null && from !== null) {
    return ` from ${from[1]}`;
  }
  return match === null ? "" : ` on ${/^the\b/i.test(match[1]) ? "" : "the "}${tidy(match[1]).replace(/^(?:on|in|from|your|from the)\s+/i, "")}`;
}

// ---------------------------------------------------------------- help around the main work

function sourceStep(a) {
  if (a.noSources) {
    return [];
  }
  if (a.sources) {
    return [a.sources === 1 ? say("findSomeSources", {}, true) : say("findSources", { n: a.sources }, true)];
  }
  return a.wantsSources ? [say("findSomeSources", {}, true)] : [];
}

function groupSteps(a) {
  return [...(a.group ? [say("groupParts")] : []), ...(a.pickTopic ? [say("pickTopic", {}, true)] : [])];
}

function factSteps(a) {
  return a.contents ? [say("findFacts", { parts: a.contents }, true)] : [];
}

const TO_MAKE = /\b(?:graph|table|chart|diagram|drawing|map|sketch)s?\b/i;
const LAB_PARTS = ["purpose", "method", "results", "conclusion"];

// The app's own steps for one kind of finished work. a: the details found in the whole assignment.
function helpFor(kind, a, job) {
  const rest = a.length ? say("draftRestLength", { length: a.length }, true) : say("draftRest", {}, true);
  if (kind === "lab") {
    const parts = partsIn(a.workText).length > 1 ? partsIn(a.workText) : null;
    return [say("labNotes"), ...(parts ?? LAB_PARTS).map((part) => say(TO_MAKE.test(part) ? "partMake" : "partDraft", { part }, parts !== null))];
  }
  if (kind === "dbq") {
    return [say("judge"), say("documents", {}, true), say("thesis", {}, true), ...(a.documents ? [say("matchDocuments", { n: a.documents })] : []), say("draftOne", {}, true), rest];
  }
  if (kind === "story") {
    return [say("moments"), say("inOrder"), say("draftMiddle"), rest];
  }
  if (kind === "video") {
    return [...groupSteps(a), ...sourceStep(a), ...factSteps(a), say("videoPlan"), say("videoTest"), say("videoRest", {}, true)];
  }
  if (kind === "slides" || kind === "poster") {
    const thing = kind === "poster" ? (/\b(?:brochure|infographic|diorama|pamphlet|poster)\b/i.exec(job) ?? ["poster"])[0].toLowerCase() : "slides";
    return [...groupSteps(a), ...sourceStep(a), ...factSteps(a), ...(a.contents ? [] : [a.topic && a.topic.split(" ").length <= 8 ? say("listAbout", { thing, topic: a.topic }) : say("listNeeds", { thing })]), say(kind === "poster" ? "sketch" : "slideTitles"), say("build", { thing }, true)];
  }
  const full = a.thesis || kind === "essay" || kind === "research";
  return [
    ...(a.pickTopic ? [say("pickTopic", {}, true)] : a.reads ? [] : [a.question ? say("firstAnswer", { question: a.question }, true) : isBroad(a.topic, job) ? [say("listThree", { topic: a.topic }, true), say("pickAngle", {}, true)] : a.topic ? say("knowTopic", { topic: a.topic }, true) : say("ownWords")].flat()),
    ...(a.reads && a.question ? [say("firstAnswer", { question: a.question }, true)] : []),
    ...sourceStep(a),
    ...(a.quotes || (full && a.fromText) ? [say("readQuotes", { n: (a.quotes ?? 2) + 1 }, true)] : []),
    say(full ? "thesis" : "mainIdea", {}, true),
    ...(full ? [say("outline")] : []),
    say("draftOne", {}, true), // "Draft the rest" makes no sense without it
    rest,
    ...(a.revises ? [say("revise", {}, true)] : []),
  ];
}

// ---------------------------------------------------------------- tests

const TEST = /\b(quiz(?:zes)?|unit test|chapter test|test|exam|midterm|finals?(?=\s+exam)|final exam)\b/i;
const WITH_HEADER = /\b(?:bring|come|need|include|complete|turn in|hand in|submit|checklist|to do|do|finish|must|requirements?|parts?|steps?|tasks?|homework|hw|things)\b/i;
const NOT_STUDYING =
  /\b(?:test|quiz) (?:corrections?|it|your|each|the|them|whether|if|signed|review ws)\b|\b(?:playing|taste|screen|user|fitness|speed) test\b|\bcorrections\b|\b(?:redo|go back|signed|retake|staple|original)\b|\b(?:old|last|previous|unit \d+) (?:test|quiz) (?:signed|corrections?)|\bhypothesis test|\btest (?:tubes?|plan|data|cases?)\b/i;

function isTest(text) {
  const line = plainJob(text);
  return TEST.test(text) && !NOT_STUDYING.test(text) && !/^(?:what|how|why|who)\b/i.test(line) && !(startsDoing(line) && !/^(?:study|review|prepare|get ready|practice)\b.{0,60}\bfor\b/i.test(line));
}

const ABOUT_TEST = /\b(?:on|over|covers?|covering|know|need to know|topics?:?|includes?|be able to)\b\s*:?\s+((?:[^.!?]|\.(?=\d))+)/i;

// The study steps for a test, from the line that names it and any "know: ..." lines under it.
function studySteps(name, aboutLines, wanted) {
  const topics = [];
  let about = null;
  let vocab = null;
  for (const line of aboutLines) {
    const words = /\bvocab(?:ulary)?\b(?:\s+(?:list|words|unit|set|lesson))?(?:\s+\d+(?:\.\d+)?)?|\b(?:lesson|unit|chapter|ch\.?)\s+\d+\s+(?:vocab(?:ulary)?|words|characters)\b/i.exec(line);
    vocab = vocab ?? (words ? words[0] : null);
    const match = ABOUT_TEST.exec(line.replace(/\b(?:due|on)\s+(?:mon|tue|wed|thu|fri)[a-z]*\b/gi, " "));
    const list = partsIn(match ? `on ${match[1]}` : line);
    if (list.length >= 2) {
      topics.push(...list);
    } else if (match && !/^(?:mon|tue|wed|thu|fri|next|the \d)/i.test(match[1])) {
      about = about ?? tidy(match[1].replace(WHEN_TAIL, ""));
    }
    const numbered = /\b\d+\.\d+\s*(?:-|–|to|and)\s*\d+\.\d+\b/.exec(line);
    about = about ?? (numbered ? numbered[0] : null);
  }
  const steps = [];
  const studyFor = aboutLines.map((line) => /\b(?:study|review|memorize)\s+(?:the |your )?(.{3,60}?)\s+for\b[^.]*\b(?:quiz|test|exam)\b/i.exec(line)).find((match) => match !== null);
  if (studyFor && topics.length === 0) {
    about = about ?? tidy(studyFor[1]);
  }
  for (const line of aboutLines) {
    const inside = /\(([^)]*,[^)]*,[^)]*)\)/.exec(line);
    if (inside && topics.length === 0) {
      topics.push(...partsIn(`on ${inside[1]}`));
    }
    const named = /\b((?:chapters?|units?|ch\.?|sections?|lessons?|modules?)\s*[\d.]+(?:\s*(?:-|–|&|and)\s*[\d.]+)?(?:\s+(?!test|quiz|exam|review)[a-z-]+){0,3})\s+(?:unit |chapter )?(?:test|quiz|exam)\b/i.exec(line);
    about = named ? tidy(named[1]) : about;
  }
  if (about && topics.length > 0) {
    steps.push(say("lookOver", { topic: shorten(about) }, true));
  }
  if (vocab) {
    steps.push(say("cards", { what: vocab.toLowerCase() }, true), say("quizCards", {}, true));
  }
  const shown = topics.filter((topic) => !vocab || !/vocab/i.test(topic)).slice(0, Math.max(3, wanted));
  if (shown.length > 0) {
    shown.map((topic) => shorten(tidy(topic.replace(/^(?:be able to|know how to|to)\s+/i, "")))).forEach((topic) => steps.push(say(startsDoing(topic) ? "practiceOne" : "explainOne", { topic }, true)));
  } else if (!vocab || about) {
    steps.push(about ? say("topicsOn", { test: name, topic: shorten(about) }, true) : say("topics", { test: name }, true), say("explainTopics", {}, true));
  }
  steps.push(say("reviewMissed"));
  return steps;
}

// ---------------------------------------------------------------- putting it together

const HAND_IN = /^(?:submit|turn (?:it |both |them |this )?in|hand (?:it |them )?in|upload|staple|post it|print)\b/i;
const GRADING = /^(?:rubric|grading|scoring|graded|(?:suggested |possible )?roles?)\b|(?:[a-z]\s*:?\s\d{1,3}\s*(?:pts|points)?\s*[,|;]\s*){2}/i;
const LEFT_OVER = /^(?:typed|handwritten|all|everything|in|with|before|after|afterwards?|for|or|if|as|at|on|by|to|from|then|each|also|no|not|both|either|of|you|your|that|which|who|groups? of|approved|because|so|and|but|\d+ min)\b/i;
const DAY_ONLY = /^(?:(?:rough|first|final)\s+)?(?:(?:draft|copy|version)\s+)?(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*$/i; // "final Friday"
const NOT_ASKED = /^(?:do not|don'?t|no |never|you (?:may|do|are) not|you don'?t|avoid)\b|\b(?:need not|not required|no need to|not (?:now|yet)|none|no (?:h\.?w|homework))\b/i;
const ABOUT_THE_WORK = /^(?:include|use|cite|show|label|type|support|address|add|state|keep it|give (?:credit|examples|reasons|evidence)|check)\b/i;
const NOT_THE_WORK = /\b(?:outline|planning|proposal|abstract|cover|reflection|explanation|conclusion|statement|note|summary|caption)\b/i;
const GROUP = /\b(?:in|with) (?:your |a |an? \w+ )?(?:groups?|partners?|teams?)\b|\bgroup project\b|\bin (?:groups|pairs) of\b/i;
const PICK_TOPIC = /\bof your (?:own )?choice\b|\byour own topic\b|\b(?:choose|pick|select)\s+(?:an?|one|your|any)\s+(?!of\b)(?:\w+\s+){0,3}?(?:topic|issue|event|person|figure|country|case|subject|theme|character|artist|book|scientist)\b/i;

// Sorts the pieces. Each gets { ...piece, label }.
const HOMEWORK_TAG = /\b(?:h\.?w\.?|homework)\s*:/i;
const DAY_FIRST = /^(?:mon|tue|wed|thu|fri)[a-z]*\.?\s*[:–—-]/i;

function sorted(pieces) {
  const taggedHomework = pieces.filter((piece) => HOMEWORK_TAG.test(piece.text)).length >= 2;
  const labelled = pieces.map((piece) => {
    const { label, share } = sortLine(piece);
    if (GRADING.test(piece.text) || (/:\W*$/.test(piece.text) && !isTest(piece.text))) {
      return { ...piece, label: "info" };
    }
    if (/^(?:it'?s |this is |both |all )?due\b/i.test(piece.text)) {
      return { ...piece, label: "info" }; // "due end of class tmrw" says when, not what
    }
    if ((NOT_ASKED.test(piece.text) && !isTest(piece.text)) || /^complete sentences\b/i.test(piece.text)) {
      return { ...piece, label: "detail" };
    }
    if (piece.chosen) {
      return { ...piece, share: share.job, label: "job" };
    }
    const line = plainJob(piece.text);
    const due = !/^[^.]{0,20}\b(?:it|this|all|everything|assignment|project|final|draft|homework|hw)\b/i.test(line) && /\bdue\b/i.test(piece.text) && line.split(" ").length <= 5;
    const listed = piece.bullet && piece.under !== "" && WITH_HEADER.test(piece.under) && share.info < 0.7;
    const numbered = problemLists(line).lists.length > 0 || (/\b(?:pages?|pgs?|pp?)\b\.?\s*\d/i.test(line) && /\b(?:workbook|wb|textbook|packet|exercises?|activit)/i.test(line));
    const asked = startsDoing(line) && (!ABOUT_THE_WORK.test(line) || (piece.bullet && /^check\b/i.test(line))) && share.info < 0.75;
    const named = ((piece.bullet && share.info < 0.7) || due) && !startsDoing(line) && share.detail < 0.75 && DOING_WORDS.some(([pattern]) => pattern.test(line.split(/[\s:]+/).slice(0, 4).join(" ")));
    if (taggedHomework && DAY_FIRST.test(piece.text) && !HOMEWORK_TAG.test(piece.text) && !isTest(piece.text)) {
      return { ...piece, label: "info" }; // the agenda marks homework, so the rest of a day is class time
    }
    if ((isTest(piece.text) && share.info < 0.85) || numbered || listed || asked || named) {
      return { ...piece, share: share.job, label: "job" };
    }
    return { ...piece, share: share.job, label: share.job >= JOB_SHARE ? "job" : label === "job" ? (share.detail > share.info ? "detail" : "info") : label };
  });
  // "DISCUSSION: To Kill a Mockingbird ch 12-15" is a title and names the reading too, unless another line does.
  const readsAlready = pieces.some((piece) => /\b(?:re-?)?read\b/i.test(piece.text) && readingIn(piece.text).length > 0);
  const reading = (piece) => (!readsAlready && /\b(?:reading|discussion|read|pages?|pgs?|pp)\b/i.test(piece.text) && !/\b(?:notes|outline|problems?|worksheet|review|test|quiz)\b/i.test(piece.text) ? readingIn(piece.text) : []);
  // A title at the top ("Physics - Kinematics Problem Set") is not a job when the jobs are spelled out under it.
  return labelled.map((piece, i) => {
    const title = i < 2 && piece.label === "job" && !piece.bullet && !/\bdue\b/i.test(piece.text) && (!startsDoing(plainJob(piece.text)) || /^[^a-z]+$/.test(plainJob(piece.text))) && piece.text.split(" ").length <= 9 && !/[.!?]$/.test(piece.text) && !isTest(piece.text) && problemLists(piece.text).lists.length === 0;
    if (title && (asStep(plainJob(piece.text)) ?? "").startsWith("Do this part") && !/\d/.test(piece.text) && labelled.some((other, k) => k > i && other.label === "job")) {
      return { ...piece, title: true, reading: reading(piece) }; // no words that say what to do, and other jobs follow: "Intro to Business"
    }
    return title && labelled.some((other, k) => k > i && other.label === "job" && !HAND_IN.test(plainJob(other.text)) && (startsDoing(plainJob(other.text)) || other.bullet)) ? { ...piece, title: true, reading: reading(piece) } : piece;
  });
}

// The question the finished work answers, when the assignment asks one in so many words.
function questionIn(pieces) {
  const found = pieces.map((piece) => /([^.!?:;]{12,120})\?/.exec(piece.text)).find((match) => match !== null && !/\b(?:questions|help|stuck|confused|email)\b/i.test(match[1]));
  return found ? `${tidy(found[1])}?` : null;
}

// What a poster, slides or a video must cover: "include evaporation, condensation and runoff". At most 16 words.
function contentsIn(pieces) {
  for (const piece of pieces.filter((p) => p.label !== "info")) {
    if (/\b(?:include|must address|should address|must cover|should cover|cover|describe|showing|explain(?:ing)?|must have|should have)\b/i.test(piece.text)) {
      const parts = partsIn(piece.text).filter((part) => !/\b(?:sources?|images?|pictures?|slides?|min(?:ute)?s?)\b/i.test(part));
      if (parts.length >= 2) {
        const chosen = [];
        for (const part of parts.map((p) => tidy(p.replace(/\s*\([^)]*\)/g, "").replace(/^with\s+/i, "")))) {
          if ([...chosen, part].join(" ").split(" ").length <= 14) chosen.push(part);
        }
        return chosen.join(", ");
      }
    }
  }
  return null;
}

function detailsOf(pieces) {
  const text = pieces.map((piece) => piece.text).join(". ");
  const asked = pieces.filter((piece) => piece.label !== "info").map((piece) => piece.text).join(". ");
  const noSources = NO_SOURCES.test(text);
  return {
    length: lengthIn(pieces.filter((piece) => !(NOT_THE_WORK.test(piece.text) && workIn(piece.text) === null)).map((piece) => piece.text).join(". ")) ?? lengthIn(asked),
    topic: topicIn(asked),
    noSources,
    sources: noSources ? null : countOf(asked, "(?:sources?|articles)"),
    wantsSources: !noSources && HAS_SOURCES.test(asked) && !/\bpacket\b/i.test(asked),
    quotes: countOf(asked, "(?:quotes?|quotations?)"),
    documents: countOf(asked, "documents?"),
    thesis: /\bthesis\b/i.test(asked),
    question: questionIn(pieces),
    fromText: noSources || /\bevidence\b|\b(?:story|novel|play|poem)\b/i.test(asked),
    revises: /\brevis(?:e|ion|ing)\b|\bfinal (?:draft|copy|version)\b/i.test(text),
    pickTopic: PICK_TOPIC.test(asked),
    group: GROUP.test(asked),
    contents: contentsIn(pieces),
    speaks: /\b(?:present(?:ation)?|speak|speech|aloud|deliver)\b/i.test(asked),
    minutes: (/\b(\d+(?:\s*(?:-|–|to)\s*\d+)?|three|four|five|two)[- ]*min(?:ute)?s?\b/i.exec([asked, ...pieces.map((piece) => piece.text).filter((line) => /\b(?:present|speech|speak|talk)\b/i.test(line))].join(". ")) ?? [])[1]?.replace(/\s*(?:-|–)\s*/, " to ") ?? null,
  };
}

function sameWords(text) {
  return new Set((text.toLowerCase().match(/\d+(?:\.\d+)*|[a-z]+/g) ?? []).filter((word) => word.length > 3 || /\d/.test(word)).map((word) => word.replace(/s$/, "")));
}

// Takes out a step that says again what an earlier one already covers.
function withoutRepeats(steps) {
  const kept = [];
  for (const step of steps) {
    const words = [...sameWords(step.text)];
    const again = kept.some((other) => other.text.toLowerCase() === step.text.toLowerCase() || (words.length > 2 && words.every((word) => sameWords(other.text).has(word))));
    if (!again) {
      kept.push(step);
    }
  }
  return kept;
}

// Up to three short requirements that can be ticked off by looking: "at least 3 sources; MLA format; graphite only".
// Anything else is left to the box that shows what the assignment says.
const CAN_CHECK = /^(?:show (?:all |your )*work|box(?:ed)? (?:your |all |the )*answers?|(?:all |your )*work shown|two-column|paragraph proofs?|(?:a |one )?counter-?argument|complete sentences|in ink|in pencil|no (?:wikipedia|calculators?)|at least|at most|no more than|exactly|min(?:imum)?|max(?:imum)?|\d|one\b|two\b|three\b|four\b|five\b|six\b|double[- ]spaced|typed|handwritten|no outside|no online)|\bonly$/i;

// Requirements that often sit in the middle of a line. Said the same short way each time.
const ALSO_CHECK = [
  [/\b(?:show|include) (?:all |your |ur |of )*(?:work|wrk|steps)\b|\b(?:all |your )?work (?:must be |should be |is )?shown\b/i, "your work shown"],
  [/\bbox(?:ed)? (?:your |all |the |ur |final )*answers?\b/i, "answers boxed"],
  [/\bcounter-?arguments?\b/i, "a counterargument"],
  [/\btwo-column proofs?\b/i, "two-column proofs"],
  [/\bparagraph proofs?\b/i, "a paragraph proof"],
];

function checkList(pieces, a, steps) {
  const chosen = [];
  const style = /\b(MLA|APA|Chicago)\b/.exec(pieces.filter((piece) => piece.label !== "info").map((piece) => piece.text).join(" "));
  if (style) {
    chosen.push(`${style[1]} format`);
  }
  for (const piece of pieces.filter((p) => p.label === "detail" && !NOT_ASKED.test(p.text.replace(/^no (?:outside|online|wikipedia|calculators?)\b/i, "")))) {
    for (const clause of clausesOf(piece.text)) {
      const text = tidy(plainJob(clause).replace(/^(?:(?:please )?(?:include|use|cite|have|add|address|show|support it with)|(?:it |they )?(?:must|should) (?:be|have|include|use))\s+/i, "").replace(/\s*\([^)]*\)/g, ""));
      const size = text.split(" ").length;
      if (CAN_CHECK.test(text) && size <= 8 && chosen.length < 3 && !/\b(?:MLA|APA|pts?|points?|credit|late)\b/i.test(text) && !(a.length !== null && lengthIn(text) === a.length)) {
        chosen.push(/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);
      }
    }
  }
  const all = pieces.map((piece) => piece.text).join(". ");
  const said = [...chosen, ...steps].join(". ");
  for (const [pattern, words] of ALSO_CHECK) {
    if (chosen.length < 4 && pattern.test(all) && !pattern.test(said) && !/\b(?:no need to|do not|don'?t) show\b/i.test(all)) {
      chosen.push(words);
    }
  }
  return chosen.join("; ");
}

// Drops the app's own help steps, last first, until the list fits. Work the assignment names is never dropped.
function fit(steps, most) {
  const kept = [...steps];
  for (let i = kept.length - 1; i >= 0 && kept.length > most; i -= 1) {
    if (!kept[i].need) {
      kept.splice(i, 1);
    }
  }
  return kept.slice(0, MAX_MADE_STEPS);
}

// "Make a poster or a short video." with the video picked becomes "Make a short video."
function onlyPicked(text, [first, second], picked) {
  const from = text.indexOf(first.words);
  const to = text.indexOf(second.words, from + first.words.length);
  if (from === -1 || to === -1) {
    return text;
  }
  const end = to + second.words.length;
  return picked === first
    ? text.slice(0, from + first.words.length) + text.slice(end)
    : text.slice(0, from).replace(/\b(?:(?:either|an?|one|the|your)\s+)+$/i, "") + text.slice(to);
}

// now and choices: the kind of work the app took it for, and the ones to offer instead ("Not quite? Switch to:").
function vagueList(steps, wanted, kind, rawText, { show = null, as = null } = {}) {
  if (steps === null) {
    return null;
  }
  const list = { steps, show: Math.min(steps.length, show ?? wanted), kind, vague: true };
  return isShortAsk(rawText) ? { ...list, ...switchChoices(rawText, as) } : list;
}

const THE_END = [WORDS.checkFor.split("{")[0], WORDS.checkWork, WORDS.turnIn];
const BIG_JOB = /^(?:write|make|create|give|prepare|build|design|draw|compose)\b/i;

// A report on a longer topic than the short prompts take: "a report on the causes of the Civil War", "a biography of ...".
function reportPlan(job) {
  const named = /^(?:write|create|make|prepare) (?:an? |your )?(?:[\w-]+ ){0,2}(?:report|biography) (?:about|on|of) (.{3,90})$/i.exec(job);
  return named === null || /…$/.test(named[1]) ? null : VAGUE_WORDS.report.map((step) => step.replace("{topic}", tidy(named[1])));
}

// "Write a report about volcanoes. You must include a glossary." leaves one big job. It gets the same plan as when it is
// typed on its own (vague-asks.js), then the other jobs and a last check. Null when there is no such plan.
function withPlan(made) {
  const isEnd = (step) => THE_END.some((end) => step.startsWith(end));
  const jobs = made.filter((step) => !isEnd(step));
  if (jobs.length === 0 || jobs.length > 2) {
    return null;
  }
  for (const big of jobs.filter((step) => BIG_JOB.test(step))) {
    const plan = vagueSteps(big) ?? reportPlan(big);
    if (plan !== null && plan.length > 2) {
      const end = made.filter(isEnd);
      const aloud = plan.some((step) => /out loud/.test(step)); // the plan has the practice in it already
      return [...plan, ...jobs.filter((step) => step !== big && !(aloud && /^Practice out loud/.test(step))), ...(end.length > 0 ? end : [WORDS.checkWork])];
    }
  }
  return null;
}

// The line shown with the steps: where they came from, or what would make them better.
export function lineFor(made) {
  return !made.vague ? MADE_LINE : (made.now ?? "unclear") === "unclear" ? VAGUE_LINE : SHORT_LINE;
}

// Steps for the pasted assignment.
//   kind: the kind button the student tapped, or null. count: 3, 5 or 8. pick: the label of the choice they made.
//   as: the kind of work they switched to for a short ask (short-ask.js), or null.
// Returns { steps, show } (show: how many to put on screen first), or { choice: [label, label] } when the
// assignment offers different kinds of work, or null when it finds no job.
export function makeSteps(rawText, { kind = null, count, pick = null, as = null } = {}) {
  const wanted = normalizeStepCount(count);
  let pieces = piecesOf(rawText);
  const choice = choiceIn(pieces);
  if (choice !== null) {
    const picked = choice.options.find((option) => option.label === pick);
    if (!picked) {
      return { choice: choice.options.map((option) => option.label) };
    }
    const others = choice.options.filter((option) => option !== picked);
    pieces = choice.inline
      ? pieces.map((piece, i) => (i === choice.cue ? { ...piece, text: onlyPicked(piece.text, choice.options, picked).replace(/\beither\s+/i, ""), chosen: true } : piece))
      : pieces.filter((_, i) => i !== choice.cue && !others.some((option) => option.pieces.includes(i)));
  }
  const short = choice === null ? shortPlan(rawText, wanted, as) : null;
  if (short !== null) {
    return vagueList(short.steps, wanted, kind, rawText, { show: short.show ?? null, as });
  }
  let vague = choice === null && !isOwnWords(rawText) ? vagueSteps(rawText) : null; // short asks were read above
  if (vague !== null && vague[0] === VAGUE_WORDS.unknown[0]) {
    vague = lastStart(rawText) ?? vague; // the kind of work, when a word names it, before "Find the directions"
  }
  if (vague !== null) {
    return vagueList(vague, wanted, kind, rawText);
  }
  pieces = sorted(pieces);
  const jobs = pieces.filter((piece) => piece.label === "job");
  if (jobs.length === 0) {
    return vagueList(lastStart(rawText), wanted, kind, rawText);
  }

  const a = detailsOf(pieces);
  const clauses = jobs.filter((job) => !job.title).flatMap((job) => clausesOf(plainJob(job.text)).map((text) => ({ text: plainJob(text), from: job })).filter(({ text }) => text !== ""));
  a.reads = clauses.some(({ text }) => /^(?:re-?|finish )?read/i.test(text));
  const work = jobs.map((job) => workIn(job.text)).find((found) => found !== null) ?? null;
  const workJob = jobs.find((job) => workIn(job.text) === work && work !== null) ?? null;
  a.workText = pieces.filter((piece) => piece.label !== "info").map((piece) => piece.text).join(". ");

  const steps = [];
  const lists = [];
  const last = []; // things to hand in, named by the assignment: they go at the end
  let helpAt = -1;
  let handIn = false;
  let helped = false;
  const tests = jobs.filter((job) => isTest(job.text));
  const first = tests.length > 0 ? pieces.indexOf(tests[0]) : -1;
  const aboutTests = tests.length === 0 ? [] : pieces.filter((piece, i) => i > first && !tests.includes(piece) && (/^(?:know|topics?|covers?|be able to|be ready to|understand|you (?:will |should |need to )*(?:know|be able)|study(?! guide))\b/i.test(piece.text) || (piece.bullet && /\b(?:know|topics?|covers?|study|on the (?:test|quiz))\b/i.test(piece.under))));
  const studied = new Set([...tests, ...aboutTests.filter((piece) => !/^study\b.*\b(?:pages?|review|packet|worksheet|notes)\b/i.test(piece.text))]);
  // "Do the worksheet, and study the ions for a quiz": the worksheet is still a job of its own.
  const beforeTest = new Set();
  for (const from of tests) {
    const own = clauses.filter((clause) => clause.from === from).map((clause) => clause.text);
    const at = own.findIndex(isTest);
    own.slice(0, Math.max(at, 0)).filter((text) => !/^(?:study|review|know|prepare)\b/i.test(text)).forEach((text) => beforeTest.add(text));
  }
  for (const { text, from } of clauses) {
    if (studied.has(from) && !beforeTest.has(text)) {
      continue; // study steps come at the end
    }
    if (work !== null && a.pickTopic && /^(?:pick|choose|select) (?:a|any|your|one) (?:topic|subject)$/i.test(text)) {
      continue; // the help steps already say it
    }
    if (/^make sure(?:\s+(?:to|you|that))*$/i.test(text)) {
      continue; // it only leads into a list
    }
    if (HAND_IN.test(text) && text.split(" ").length <= 9) {
      handIn = handIn || !/^\w+(?: in| it in)? (?:the |your |a |an |both |contact |photo )\w+/i.test(text);
      if (!handIn) {
        last.push({ need: true, text: asStep(text) });
      }
      continue;
    }
    const { lists: found, rest } = problemLists(text);
    if (found.length > 0) {
      const sheet = sheetName(rest);
      found.forEach((list) => {
        lists.push(list);
        steps.push({ list, sheet });
      });
      const left = tidy(rest.replace(/\b(?:do|complete|finish|answer|solve|problems?|questions?|numbers?|show (?:all |your )?work|on|from|in|the|and|textbook|book work|assignment|hw|homework)\b/gi, " "));
      // "Worksheet 4.3 and textbook p. 88 #1-6": the numbers are in the book, so the worksheet is a job of its own.
      const other = /\b(?:worksheet|wksht|ws|packet|handout)\b(?:\s+\d[\w.-]*)?/i.exec(rest);
      if (other !== null && found.every((list) => list.page !== null)) {
        steps.push({ need: true, text: asStep(other[0]) });
      }
      if (left.split(" ").length < 4 || sheet !== "") {
        continue;
      }
    }
    if (/^(?:(?:re-?|finish )?read|(?:sit with|skim|look over|go through|go over)\b)/i.test(text) && readingIn(text).length > 0 || /^(?:re-?|finish )?read/i.test(text) || (!startsDoing(text) && !/\b(?:workbook|wb|ws|activit|exercise|worksheet|outline|notes?|questions?|review|summary|vocab|project|packet)/i.test(text) && readingIn(text).length > 0 && text.split(" ").length <= 6)) {
      const parts = readingIn(text);
      if (parts.length > 0) {
        const reading = parts.map((what) => say("readPart", { what }, true));
        steps.splice(helpAt === -1 ? steps.length : helpAt, 0, ...reading); // read before writing about it
        helpAt = helpAt === -1 ? -1 : helpAt + reading.length;
        if (work === null) {
          steps.push(say("readSay"));
        }
        continue;
      }
    }
    if (work !== null && from === workJob && !helped) {
      helped = true;
      const names = workIn(text) !== null || clauses.filter((clause) => clause.from === from).length === 1;
      if (names) {
        helpAt = steps.length;
        steps.push(...helpFor(work, a, text));
        continue;
      }
      helped = false;
    }
    const terms = /^(?:key |important )(?:terms|vocab(?:ulary)?|words|people|concepts)\b[^:]{0,20}:\s*(.+)$/i.exec(text);
    if (terms !== null) {
      steps.push(say("define", { what: shorten(terms[1]) }, true));
      continue;
    }
    if (!startsDoing(text) && (LEFT_OVER.test(text.replace(/^[^:]{2,40}:\s+/, "")) || text.length < 5)) {
      continue;
    }
    if (work !== null && helped && ((!startsDoing(text) && workIn(text) === work) || (from === workJob && workIn(text) !== null) || (/^(?:write|respond|create|make|compose|present)\b/i.test(text) && (workIn(text) === work || (a.topic !== null && text.includes(a.topic)))))) {
      continue; // the steps for this work are already there
    }
    const things = !startsDoing(text) && !/\b(?:is|are|will|should|must|I|we|you)\b/.test(text) && workIn(text) === null ? partsIn(`: ${text}`).filter((_, i, all) => all.every((thing) => thing.split(" ").length <= 7)) : [];
    if (things.length >= 2) {
      things.filter((thing) => !DAY_ONLY.test(thing) && !(helped && /\b(?:sources?|outline|draft|thesis)\b/i.test(thing))).forEach((thing) => steps.push({ need: true, text: asStep(thing) }));
      continue;
    }
    const cut = startsDoing(text) && text.split(" ").length > MAX_STEP_WORDS && !/^(?:choose|pick|select)\b/i.test(text) ? partsIn(`include ${text.replace(/^[\w-]+\s+/, "")}`) : [];
    if (cut.length >= 3) {
      const verb = text.split(" ")[0]; // a long list would be cut short, so each thing in it gets its own step
      cut.forEach((part) => steps.push({ need: true, text: startsDoing(part) ? asStep(part) : `${verb.charAt(0).toUpperCase()}${verb.slice(1).toLowerCase()} the ${shorten(part)}` }));
      continue;
    }
    const inside = startsDoing(text) && !/^(?:choose|pick|select)\b/i.test(text) && partsIn(text).length >= 3 && text.split(" ").length > 9 ? partsIn(text) : [];
    if (inside.length > 0 && (jobs.length <= 3 || inside.length >= 4)) {
      const verb = /^(?:write|make|create|build|draw|record|practice|find|calculate|label)\b/i.exec(text);
      const first = asStep(shorten(tidy(text.split(/\b(?:with|include|including)\b|:/i)[0])));
      if (first !== null && first.split(" ").length > 2) {
        steps.push({ need: true, text: first });
      }
      inside.forEach((part) => steps.push({ need: true, text: startsDoing(part) ? asStep(part) : `${verb ? verb[0].charAt(0).toUpperCase() + verb[0].slice(1).toLowerCase() : "Do"} the ${shorten(part)}` }));
      continue;
    }
    const step = asStep(text);
    const vague = step !== null && step.startsWith("Do this part") && (text.split(" ").length < 3 || (from.share < 0.6 && !from.bullet));
    if (step !== null && !vague) {
      steps.push({ need: true, text: step });
    }
  }
  if (work !== null && !helped && workJob !== null) {
    steps.push(...helpFor(work, a, workJob.text));
  }

  const testPart = (piece) => (beforeTest.size === 0 ? piece : { ...piece, text: clauses.filter((clause) => clause.from === piece && !beforeTest.has(clause.text)).map((clause) => clause.text).join(", ") || piece.text });
  if (tests.length > 0) {
    const about = [...tests.map(testPart), ...aboutTests].map((piece) => (piece.bullet && aboutTests.includes(piece) && !/^know|^be able/i.test(piece.text) ? `know ${piece.text}, ` : piece.text));
    steps.push(...studySteps(TEST.exec(tests[0].text)[1].toLowerCase(), about, wanted));
  }

  // Problem lists get the room that is left, shared out. Each gets at least one step.
  const room = Math.max(0, wanted - steps.filter((step) => step.need).length);
  let seen = 0;
  const inTitle = jobs.find((job) => job.title && job.reading.length > 0);
  if (inTitle && !steps.some((step) => /^(?:Re-?read|Read)\b/.test(step.text ?? ""))) {
    steps.unshift(...inTitle.reading.map((what) => say("readPart", { what }, true)));
  }
  const readFirst = pieces.map((piece) => /\bafter (?:you(?:'ve| have)? )?(?:read|reading|watch|watching|watched)\s+((?:the|this|an?|your)\s+.{3,70}?)(?:,|\.|$)/i.exec(piece.text)).find((match) => match !== null);
  if (readFirst) {
    steps.unshift({ need: true, text: `${/watch/i.test(readFirst[0]) ? "Watch" : "Read"} ${shorten(readFirst[1])}` });
  }
  const flat = steps.flatMap((step) => {
    if (!step.list) {
      return [step];
    }
    const share = Math.floor(room / lists.length) + (seen < room % lists.length ? 1 : 0);
    const least = step.list.numbers.length > 8 && lists.length < 3 ? 2 : 1;
    const made = problemSteps(step.list, step.sheet, Math.max(share, least), seen === 0 && steps.length === lists.length);
    seen += 1;
    return made;
  });
  if (a.speaks && (work === "slides" || work === "poster" || /\b(?:speech|aloud|deliver|minutes? at)\b/i.test(a.workText))) {
    flat.push(a.minutes ? say("practiceTimed", { n: a.minutes }, true) : say("practice", {}, true));
  }
  if (lists.length > 0) {
    flat.push(say("problemStuck"));
  }
  flat.push(...last);

  // What the finished work must have, in the assignment's own words, as one last check.
  const details = checkList(pieces, a, flat.map((step) => step.text ?? ""));
  if (details !== "") {
    flat.push(say("checkFor", { details }, true));
  } else if (work !== null) {
    flat.push(say("checkWork"));
  }
  if (handIn) {
    flat.push(say("turnIn"));
  }
  // The steps for the main work already hold its topic and its question, so a step that only says them again goes.
  const firstFive = (words) => words !== null && words.split(" ").slice(0, 5).join(" ").toLowerCase();
  const said = work === null ? [] : [firstFive(a.topic), firstFive(a.question)].filter((words) => words);
  const own = new Set(Object.values(WORDS).map((words) => words.split("{")[0]));
  const isOwn = (text) => [...own].some((start) => start.length > 8 && text.startsWith(start));
  const fresh = flat.filter((step) => !step.text || isOwn(step.text) || !said.some((words) => step.text.toLowerCase().includes(words)));
  const made = fit(withoutRepeats(fresh.filter((step) => step.text && (step.text.split(" ").length > 1 || step.text.length > 8))), wanted + EXTRA).map((step) => step.text);
  const planned = choice === null && work === null ? withPlan(made) : null;
  if (planned !== null) {
    return { steps: planned, show: Math.min(planned.length, wanted + EXTRA), kind };
  }
  const small = choice !== null || made.length > 1 ? null : lastStart(rawText, made[0] ?? null);
  if (small !== null) {
    return vagueList(small, wanted, kind, rawText);
  }
  return made.length === 0 ? null : { steps: made, show: Math.min(made.length, wanted + EXTRA), kind };
}
