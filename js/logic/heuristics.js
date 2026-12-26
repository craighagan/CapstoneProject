// Suggestions worked out from the student's pasted text, with no AI (design/heuristics-h1.md).
// Pure logic: no browser APIs, so it is tested on its own.
//
// Rules:
// - These functions sort, copy and count the student's own words. They never write subject content.
// - They fail closed: when unsure they return null or an empty list, and the app does what it did before.
// - Requirement lines are always exact pieces of the pasted text, never rewritten or cut.
// - No regex lookbehind: older iPhones cannot parse it, and one bad pattern would stop the whole app loading.

const MAX_TEXT = 20000; // the paste screen already cuts at 6,000; this keeps the logic fast on any input
const MAX_LINE = 200;
const MAX_REQUIREMENTS = 6;
const MAX_RANGE = 200;
const DEFAULT_CHUNKS = 5;

function textOf(value) {
  return typeof value === "string" ? value.slice(0, MAX_TEXT) : "";
}

// ---------------------------------------------------------------- kind of work

const KIND_PATTERNS = {
  essay: [/\bessays?\b/i, /\bthesis\b/i, /\bparagraphs?\b/i, /\bpersuasive\b/i, /\breflection\b/i, /\bresponse paper\b/i],
  reading: [
    /\bread(?:ing)?\b[^.\n]{0,40}\b(?:chapters?|pages?|section|article|story|book|novel|poem|passage)\b/i,
    /\b(?:novel|article)\b/i,
    /\bpages?\s+\d+\s*(?:-|–|to)\s*\d+/i,
    /\breading (?:assignment|response|log)\b/i,
  ],
  "problem-set": [/\bproblem set\b/i, /\b(?:problems?|exercises?)\s*#?\d+/i, /\bworksheet\b/i, /\b(?:solve|calculate|simplify|factor)\b/i, /\bequations?\b/i],
  project: [/\bprojects?\b/i, /\b(?:poster|diorama|prototype|presentation)\b/i, /\bslides?\b/i, /\bgroup\b/i],
  "test-prep": [/\b(?:tests?|quiz(?:zes)?|exams?|midterm)\b/i, /\bstudy (?:for|guide)\b/i, /\breview for\b/i],
};

// The kind id the text clearly points at, or null. Needs one kind with strictly more hits than every other.
export function suggestKind(rawText) {
  const text = textOf(rawText);
  let best = null;
  let bestHits = 0;
  let tie = false;
  for (const [kind, patterns] of Object.entries(KIND_PATTERNS)) {
    const hits = patterns.filter((pattern) => pattern.test(text)).length;
    if (hits > bestHits) {
      best = kind;
      bestHits = hits;
      tie = false;
    } else if (hits === bestHits && hits > 0) {
      tie = true;
    }
  }
  return bestHits > 0 && !tie ? best : null;
}

// --------------------------------------------------------------- requirement lines

const CUE =
  /\b(?:must|should|needs? to|required|requirements?|include|includes|including|at least|at most|no more than|minimum|maximum|cite|citations?|sources?|due|show your work|double[- ]spaced|single[- ]spaced|MLA|APA)\b/i;
const NUMBER_AND_UNIT =
  /\b\d+(?:\s*(?:-|–|to)\s*\d+)?[\s-]*(?:paragraphs?|pages?|words?|sources?|problems?|questions?|sentences?|slides?|minutes?|examples?|quotes?|references?)\b/i;
const LIST_MARKER = /^\s*(?:\d+[.)]|[-*•])\s+(.+?)\s*$/;

// Cuts a line into sentences at ". " "! " "? " when a capital letter, digit, quote or bracket follows.
// "e.g. a pencil" and "3.14" are not cut.
function sentencesOf(line) {
  const parts = [];
  const end = /[.!?]\s+(?=[A-Z0-9"“(])/g;
  let start = 0;
  let match = end.exec(line);
  while (match !== null) {
    parts.push(line.slice(start, match.index + 1));
    start = match.index + match[0].length;
    match = end.exec(line);
  }
  parts.push(line.slice(start));
  return parts;
}

// "The main thing": the first sentence of the text when it starts with a task word, copied exactly, or null. Null too
// when it is the whole assignment (it would only repeat what was typed), a rule ("Do not ..."), or cut at an
// abbreviation ("Read ch."). The iPhone's Heuristics.coreTask is the same; both run ios/Shared/cases/assignment-lines.json.
const TASK_WORDS = new Set([
  "write", "read", "create", "make", "solve", "complete", "answer", "study", "prepare", "design",
  "build", "research", "analyze", "analyse", "compose", "draw", "finish", "review", "summarize",
  "summarise", "describe", "explain", "compare", "list", "find", "choose", "do", "present",
  "interview", "practice", "memorize", "memorise", "watch", "calculate", "label", "plan",
  "outline", "identify", "define", "discuss", "revise", "edit", "translate", "annotate", "graph",
]);
const ABBREVIATIONS = new Set([
  "ch", "pg", "pp", "p", "vs", "mr", "mrs", "ms", "dr", "st", "no", "etc", "ex", "fig", "vol",
  "eg", "ie", "inc", "approx", "ave", "jr", "sr",
]);

export function coreTask(rawText) {
  const text = textOf(rawText).trim();
  const firstLine = text.split(/\r?\n/)[0].trim();
  const first = sentencesOf(firstLine)[0].trim();
  if (first === "" || first.length > MAX_LINE || first === text) {
    return null;
  }
  const words = first.split(/\s+/);
  const word = words[0].toLowerCase().replace(/[^a-z]/g, "");
  if (!TASK_WORDS.has(word) || (word === "do" && words[1]?.toLowerCase().startsWith("not"))) {
    return null;
  }
  const last = words.at(-1).toLowerCase().replace(/^\.+|\.+$/g, "");
  if (first.endsWith(".") && (ABBREVIATIONS.has(last) || last.includes("."))) {
    return null;
  }
  return first;
}

// Up to six lines that say what the finished work must have or do, copied exactly from the text.
// The student's own one-line note ("i need to build an app") is not an assignment asking for something.
export function findRequirements(rawText) {
  const found = [];
  const whole = textOf(rawText).trim();
  for (const rawLine of textOf(rawText).split(/\r?\n/)) {
    const marker = LIST_MARKER.exec(rawLine);
    const line = marker ? marker[1] : rawLine.trim();
    for (const sentence of sentencesOf(line)) {
      const piece = sentence.trim();
      if (piece === "" || piece.length > MAX_LINE || found.includes(piece) || (piece === whole && /^i\b/i.test(piece))) {
        continue;
      }
      if (CUE.test(piece) || NUMBER_AND_UNIT.test(piece)) {
        found.push(piece);
      }
    }
  }
  return found.slice(0, MAX_REQUIREMENTS);
}

// ------------------------------------------------------------ numbered question ranges

const RANGE = /\b(questions?|problems?|exercises?|numbers?|items?)\s*#?(\d+)\s*(?:-|–|—|to|through|thru)\s*(\d+)\b/gi;
const ODD_OR_EVEN = /\b(?:odd|even)\b/i;

// Steps like "Do problems 1 to 2" for one clear range in the text, or null.
// stepCount is the most steps wanted; a bad value means five.
export function chunkQuestionSteps(rawText, stepCount = DEFAULT_CHUNKS) {
  const text = textOf(rawText);
  const ranges = new Map();
  const range = new RegExp(RANGE.source, RANGE.flags);
  let match = range.exec(text);
  while (match !== null) {
    const singular = match[1].toLowerCase().replace(/s$/, "");
    const around = text.slice(Math.max(0, match.index - 15), match.index) + " " + text.slice(match.index + match[0].length, match.index + match[0].length + 25);
    ranges.set(`${singular}:${match[2]}:${match[3]}`, { singular, start: Number(match[2]), end: Number(match[3]), odd: ODD_OR_EVEN.test(around) });
    match = range.exec(text);
  }
  if (ranges.size !== 1) {
    return null;
  }
  const { singular, start, end, odd } = [...ranges.values()][0];
  const total = end - start + 1;
  if (odd || start < 1 || total < 2 || total > MAX_RANGE) {
    return null;
  }
  const wanted = Number.isInteger(stepCount) && stepCount >= 1 ? stepCount : DEFAULT_CHUNKS;
  const size = Math.ceil(total / Math.min(wanted, total));
  const steps = [];
  for (let from = start; from <= end; from += size) {
    const to = Math.min(end, from + size - 1);
    steps.push(from === to ? `Do ${singular} ${from}` : `Do ${singular}s ${from} to ${to}`);
  }
  return steps;
}

// --------------------------------------------------------------- due dates in the pasted text

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY_NAME = "(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)";
const MONTH_NAME = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DUE = "\\bdue(?:\\s+date)?:?\\s+(?:is\\s+)?(?:on\\s+|by\\s+|before\\s+)?";
const DUE_DATE = new RegExp(`${DUE}(?:${DAY_NAME}\\.?,?\\s+)?(?:(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{4}|\\d{2}))?(?!\\d)|${MONTH_NAME}\\.?\\s+(\\d{1,2})(?!\\d))`, "i");
const DUE_DAY = new RegExp(`${DUE}${DAY_NAME}\\b`, "i");
// A comma ends a part, except the one in "Monday, December 14".
const PART_END = new RegExp(`\\s*;\\s*|,(?!\\s*(?:\\d|${MONTH_NAME.replace("(", "(?:")}\\b))\\s*|\\s+and\\s+(?=[A-Za-z ]{0,30}\\bdue\\b)`, "i");
const MONTH_DOT = new RegExp(`\\b${MONTH_NAME}\\.(?=\\s*\\d)`, "gi"); // "Dec. 18" is not the end of a sentence
const MAX_DUE_TITLE = 80;

function dayText(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// The day, or "" when there is no such day (2/30).
function realDay(year, month, day) {
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? dayText(date) : "";
}

function dueDay(part, now) {
  const dated = DUE_DATE.exec(part);
  if (dated) {
    const month = dated[2] ? Number(dated[2]) : MONTHS.indexOf(dated[5].toLowerCase().slice(0, 3)) + 1;
    const day = Number(dated[2] ? dated[3] : dated[6]);
    const written = dated[4] ? Number(dated[4]) + (dated[4].length === 2 ? 2000 : 0) : null;
    const found = realDay(written ?? now.getFullYear(), month, day);
    // With no year written, a day more than a month ago means next year ("due 1/8" in December).
    const monthAgo = dayText(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30));
    return found !== "" && written === null && found < monthAgo ? realDay(now.getFullYear() + 1, month, day) : found;
  }
  const named = DUE_DAY.exec(part);
  if (!named) {
    return "";
  }
  const ahead = ((WEEKDAYS.indexOf(named[1].toLowerCase().slice(0, 3)) - now.getDay() + 6) % 7) + 1; // 1 to 7 days on
  return dayText(new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead));
}

// Up to three things the text says are due, each { title, day }: the student's own words for it and the day they point
// to. Nothing when no day can be told ("due next week", "due to the war"). It only fills in the calendar form; the
// student sees the date, can change it, and saves it (design/suggestions-batch.md).
export function findDueDates(rawText, now = new Date()) {
  const found = [];
  for (const rawLine of textOf(rawText).replace(MONTH_DOT, "$1").split(/\r?\n/)) {
    const marker = LIST_MARKER.exec(rawLine);
    for (const sentence of sentencesOf(marker ? marker[1] : rawLine.trim())) {
      for (const piece of sentence.split(PART_END)) {
        const part = piece.trim().replace(/[.!?]+$/, "");
        const day = part.length <= MAX_DUE_TITLE ? dueDay(part, now) : "";
        const title = part.charAt(0).toUpperCase() + part.slice(1);
        if (day !== "" && !found.some((item) => item.title === title)) {
          found.push({ title, day });
        }
      }
    }
  }
  return found.slice(0, 3);
}
