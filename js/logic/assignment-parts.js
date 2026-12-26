// Finds the useful details in the words of an assignment: problem lists, reading, lengths, named parts, topics
// (design/step-maker.md). No AI: it looks for words and numbers. Pure logic: no browser APIs.
//
// Rules:
// - It only finds, copies and counts what is in the text. It does not understand the subject.
// - No regex lookbehind: older iPhones cannot parse it, and one bad pattern would stop the whole app loading.

import { tidy } from "./assignment-lines.js";

const MAX_RANGE = 200; // a longer run of numbers is not homework
const MAX_TOPIC_WORDS = 14;

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
export const NUMBER = "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten)";

function toNumber(word) {
  return NUMBER_WORDS[String(word).toLowerCase()] ?? (Number(word) || null);
}

// ---------------------------------------------------------------- doing words

const DOING_LIST =
  "read|re-?read|write|create|make|build|design|draw|sketch|complete|finish|answer|solve|do|study|review|choose|pick|select|research|find|describe|explain|" +
  "compare|contrast|analy[sz]e|evaluate|discuss|prepare|present|give|record|summari[sz]e|list|define|identify|watch|take|bring|submit|turn in|turn it in|" +
  "hand in|upload|print|memori[sz]e|practice|revise|edit|outline|draft|cite|use|include|show|label|calculate|graph|interview|annotate|respond|reply|" +
  "reflect|post|sign|work on|work through|fill (?:in|out)|download|listen|translate|conjugate|correct|type|copy|rewrite|start|continue|look over|go over|look at|" +
  "go back|redo|fix|highlight|leave|mark|circle|underline|set up|collect|test|learn|get|go to|go through|plan|photograph|measure|log|track|perform|rehearse|" +
  "organi[sz]e|reorgani[sz]e|email|send|run|code|survey|cut|rebuild|staple|notice|alphabeti[sz]e|comment|return to|add|keep|tell|share|decide|brainstorm|" +
  "check|try|name|rank|decline|produce|update|connect|summari[sz]e|paraphrase|keep|shoot|attach|attend|interview|assemble|choreograph|solder|sew|stretch|sort|color|paint|cook|taste|time|film|act out|perform|trace|map|plot|predict|observe|weigh|mix|save|name|state|support|address|argue|propose|think about";
const STARTS = new RegExp(`^(?:${DOING_LIST})\\b`, "i");
// Words that are as often a thing as something to do: "map of the rooms", "test on Friday", "review game".
const THING_FIRST =
  /^(?:map|plot|graph|sketch|outline|draft|log|track|film|time|test|label|research|record|state|sort|measure|survey|trace|design|study|review|practice|comment|list|plan|share|name|color|note|report|work|present|post|address|support|copy|cast|cover|start|finish)s?\s+(?:of|for|with|day|days|is|are|was|will|on|w\/|[-–—:+&]|#?\d+\b(?!\s+\w)|game|guide|sheet|questions?|topics?|mon|tue|wed|thu|fri|due|and\b)/i;

// True when the words begin with something to do ("Read chapter 3"), false for a thing ("map of the rooms").
export function startsDoing(text) {
  return STARTS.test(text) && (!THING_FIRST.test(text) || /^work on\b/i.test(text));
}
const BETWEEN = new RegExp(`(?:,?\\s+and then\\s+|,?\\s+then,?\\s+|;\\s*(?:and\\s+)?|,?\\s+(?:and|&|\\+)\\s+|,\\s+(?:and\\s+)?|\\.\\s+|\\s+[-–—]\\s+|:\\s+)(?=(?:${DOING_LIST})\\b(?!\\s+(?:of|or|and)\\b))`, "gi");

// Words in brackets stay together when a line is split: the marks inside them are swapped out and back.
const SWAPS = [[",", "¦"], [" and ", " ¶ "], [" & ", " § "], ["+", "‡"], [":", "†"], [".", "¤"], ["/", "¬"]];

function closeBrackets(text) {
  let depth = 0;
  let inside = "";
  let result = "";
  for (const letter of text) {
    depth += letter === "(" ? 1 : 0;
    if (depth > 0) {
      inside += letter;
    } else {
      result += letter;
    }
    if (letter === ")" && depth > 0) {
      depth -= 1;
      if (depth === 0) {
        result += SWAPS.reduce((words, [mark, stand]) => words.split(mark).join(stand), inside);
        inside = "";
      }
    }
  }
  return result + inside;
}

function openBrackets(text) {
  return SWAPS.reduce((words, [mark, stand]) => words.split(stand).join(mark), text);
}

// "Read chapter 3 and write a response" gives two clauses, each copied from the text.
export function clausesOf(text) {
  const clauses = closeBrackets(text).split(BETWEEN).map((clause) => tidy(openBrackets(clause))).filter((clause) => clause !== "");
  // "Draw and label a diagram" is one thing to do: a single word goes with the clause after it.
  return clauses.reduceRight((kept, clause) => (!clause.includes(" ") && kept.length > 0 && startsDoing(clause) ? [`${clause} and ${kept[0]}`, ...kept.slice(1)] : [clause, ...kept]), []);
}

// ---------------------------------------------------------------- problem lists

const ONLY = "(?:every other (?:odd|even)|odds?|evens?|all|x\\s?'?\\d|mult(?:iples)?\\.? of \\d|by \\ds)";
const ITEM = `\\d+[a-d]?(?:\\s*(?:-|–|—|to|through|thru)\\s*#?\\d+)?(?:\\s*,?\\s*\\(?${ONLY}\\b\\)?)?`;
const ITEMS = `${ITEM}(?:\\s*(?:,\\s*and|,|and|&|\\+)\\s*#?${ITEM})*`;
const PAGE = "\\b(?:pages?|pp?\\.?|pgs?\\.?)\\s*(\\d+(?:\\s*(?:-|–)\\s*\\d+)?)";
const UNIT = "(?:\\b(questions?|problems?|probs?\\.?|exercises?|numbers?|nos?\\.|items?|ex\\.)\\s*#?|#)";

function numbersIn(list, skipped) {
  const numbers = new Set();
  for (const piece of list.split(/\s*(?:,\s*and\b|,(?!\s*\(?(?:odd|even|every|all|x\s?\d|mult))|\band\b|&|\+)\s*/)) {
    const match = /^#?(\d+)[a-d]?(?:\s*(?:-|–|—|to|through|thru)\s*#?(\d+))?\s*,?\s*\(?(every other (?:odd|even)|odd|even|x\s?'?\d|mult(?:iples)?\.? of \d|by \d)?/i.exec(piece.trim());
    if (match === null) {
      continue;
    }
    const first = Number(match[1]);
    const last = match[2] ? Number(match[2]) : first;
    const only = (match[3] ?? "").toLowerCase();
    if (last < first || last - first > MAX_RANGE) {
      continue;
    }
    const step = /\d/.test(only) ? Number(/\d/.exec(only)[0]) : 1;
    let count = 0;
    for (let n = first; n <= last; n += 1) {
      if (/odd/.test(only) && n % 2 === 0) continue;
      if (/even/.test(only) && n % 2 === 1) continue;
      if (/\d/.test(only) && (n - first) % step !== 0) continue;
      count += 1;
      if (/every other/.test(only) && count % 2 === 0) continue;
      numbers.add(n);
    }
  }
  return [...numbers].filter((n) => !skipped.includes(n)).sort((a, b) => a - b);
}

// Lists such as "p. 36 #1-23 odd", "pg. 248: 1-35 Odd", "questions 1 to 8". Each: { unit, page, numbers }.
// rest: the text with the lists taken out.
export function problemLists(given) {
  // "pg 112 1-23 odd": the numbers after the page are problems, though nothing says so.
  const text = given.replace(/\b(p|pg|page)\.?\s*(\d+)\s*[,:]?\s+(\d+\s*-\s*\d+\s+(?:odds?|evens?|all)\b)/gi, "$1. $2 #$3");
  const found = [];
  const skipped = [...text.matchAll(/\b(?:skip|except(?: for)?|omit|not)\s+(?:problems?|numbers?|questions?)?\s*#?(\d+)/gi)].map((match) => Number(match[1]));
  let rest = text.replace(/\b(?:skip|except(?: for)?|omit)\s+(?:problems?|numbers?|questions?)?\s*#?\d+(?:\s*(?:,|and|&)\s*#?\d+)*/gi, " ");
  const take = (source, read) => {
    rest = rest.replace(new RegExp(source, "gi"), (...match) => {
      const at = match[match.length - 2];
      const { unit = "problem", page = null, list } = read(match);
      const numbers = numbersIn(list, skipped);
      if (numbers.length === 0 || (numbers.length < 2 && page === null)) {
        return match[0];
      }
      const name = String(unit).toLowerCase();
      found.push({ unit: /^q/.test(name) ? "question" : /^ex/.test(name) ? "exercise" : "problem", page: page && page.replace(/\s/g, ""), numbers, at });
      return " ".repeat(match[0].length); // read once only
    });
  };
  take(`${PAGE}\\s*[,:;/]?\\s*${UNIT}\\s*(${ITEMS})`, (m) => ({ page: m[1], unit: m[2], list: m[3] }));
  take(`${PAGE}\\s*[;,:]\\s*[A-Z][^#;:\\d]{2,40}[;,:]\\s*#(${ITEMS})`, (m) => ({ page: m[1], list: m[2] })); // "Page 220; Life is Cellular; #1-6"
  take(`${PAGE}\\s*[:/(]\\s*(${ITEMS})`, (m) => ({ page: m[1], list: m[2] }));
  take(`${UNIT}\\s*(${ITEMS})\\s*(?:on|,)?\\s*${PAGE}`, (m) => ({ unit: m[1], list: m[2], page: m[3] }));
  take(`${UNIT}\\s*(${ITEMS})`, (m) => ({ unit: m[1], list: m[2] }));
  return { lists: found.sort((a, b) => a.at - b.at), rest };
}

// ---------------------------------------------------------------- reading

const PLACE = "(?:chapters?|chp?s?\\.?|pages?|pp?\\.|pgs?\\.?|sections?|sec\\.|acts?|scenes?|parts?|books?|modules?)";
const PLACE_NUMBER = "(?:\\d+(?:\\.\\d+)*|[IVX]+\\b)";
const PLACES = `\\b${PLACE}\\s*${PLACE_NUMBER}(?:\\s*(?:-|–|to|through|thru|,\\s*and|,|and|&)\\s*${PLACE_NUMBER})*`;

function placeName(word) {
  const w = word.toLowerCase();
  if (/^ch/.test(w)) return "chapter";
  if (/^(?:pp?$|pgs?|pages?)/.test(w)) return "page";
  if (/^sec/.test(w)) return "section";
  return w.replace(/s$/, "");
}

// One place as the parts to read: "chapters 3 and 4" gives two, "pages 88-112" gives two halves.
function readingParts(place, before) {
  const match = /^([a-z]+)\.?\s*(.+)$/i.exec(tidy(place));
  if (match === null) {
    return [];
  }
  const name = placeName(match[1]);
  const numbers = match[2].replace(/\s+/g, " ").replace(/\s*[-–]\s*/, "-");
  const range = /^(\d+)\s*(?:-|to|through|thru)\s*(\d+)$/.exec(numbers);
  if (range !== null && Number(range[2]) > Number(range[1])) {
    const from = Number(range[1]);
    const to = Number(range[2]);
    if (name === "page") {
      if (to - from < 10) {
        return [`${before}pages ${from}-${to}`];
      }
      const middle = Math.floor((from + to) / 2);
      return [`${before}pages ${from}-${middle}`, `${before}pages ${middle + 1}-${to}`];
    }
    if (to - from <= 2) {
      return Array.from({ length: to - from + 1 }, (_, i) => `${before}${name} ${from + i}`);
    }
    return [`${before}${name}s ${from}-${to}`];
  }
  const each = numbers.split(/\s*(?:,\s*and|,|and|&)\s*/).filter((n) => n !== "");
  if (each.length > 1 && each.length <= 3 && name !== "page") {
    return each.map((n) => `${before}${name} ${n}`);
  }
  return [`${before}${name}${each.length > 1 ? "s" : ""} ${numbers}`];
}

// The title a reading comes from: "of The Great Gatsby", "from Frankenstein".
function titleIn(text) {
  const match = /\b(?:of|from|in)\s+((?:The |A |An )?[A-Z][\w'’]+(?:\s+(?:of|the|and|to|in|a|[A-Z][\w'’]+|\d+))*)/.exec(text);
  return match === null || /^(?:Canvas|Classroom|Google|Monday|Tuesday|Wednesday|Thursday|Friday)/.test(match[1]) ? "" : match[1].trim();
}

// The parts of a clause that says to read numbered places, or [] when it names none.
export function readingIn(text) {
  const places = text.match(new RegExp(PLACES, "gi")) ?? [];
  if (places.length === 0) {
    return [];
  }
  const kindOf = (place) => placeName(/^[a-z]+/i.exec(place)[0]);
  const pages = places.find((p) => kindOf(p) === "page");
  const others = places.filter((p) => kindOf(p) !== "page");
  let parts;
  if (pages && others.length > 0) {
    parts = readingParts(pages, `${tidy(others[0]).replace(/^[a-z]+\.?/i, (w) => placeName(w)).replace(/\s*[-–]\s*/, "-")}, `);
  } else if (others.length === 2 && kindOf(others[0]) === "act") {
    parts = [`${tidy(others[0]).toLowerCase()}, ${tidy(others[1]).toLowerCase().replace(/\s*[-–]\s*/, "-")}`];
  } else {
    parts = places.flatMap((place) => readingParts(place, ""));
  }
  const title = titleIn(text);
  return [...new Set(parts)].map((part, i) => (i === 0 && title !== "" && title.length < 40 ? `${part} of ${title}` : part));
}

// ---------------------------------------------------------------- the finished work

const WORK = [
  ["lab", /\blab report|\bwrite[- ]?up\b|\bwrite up the lab|\blab\b[^.]*\breport\b/i],
  ["dbq", /\bdbq\b|\busing the documents\b|\bdocument[- ]based\b/i],
  ["story", /\b(?:personal narrative|narrative|memoir|short story|personal essay|personal statement)\b/i],
  ["video", /\b(?:make|create|record|film)\b[^.]{0,30}\b(?:video(?! ?games?)|imovie|podcast|vlog)\b|\b(?:present|show|share|explain)\b[^.]{0,50}\b(?:as|in) an? (?:[\w-]+ ){0,3}(?:video|podcast)\b/i],
  ["slides", /\b(?:slide ?show|slide ?deck|slides|power ?point|google slides|prezi|keynote|presentation)\b/i],
  ["poster", /\b(?:poster|diorama|brochure|infographic|tri-?fold|pamphlet)\b/i],
  ["research", /\b(?:research paper|term paper)\b/i],
  ["essay", /\b(?:essay|paper|literary analysis|five[- ]paragraph)\b/i],
  ["response", /\b(?:response(?: paper)?|reading response|one[- ]pager|editorial|op-?ed|letter (?:to|from)|(?:book|film|movie) review)\b/i],
  ["response", new RegExp(`\\b(?:write|respond)\\b[^.]{0,20}?\\b${NUMBER}\\s*(?:(?:-|–|to)\\s*\\d+\\s*)?[- ]?(?:pages?|pgs?|paragraphs?|words?)\\b`, "i")],
];
const SMALL_WRITING = /\b(?:conclusion|reflection|rationale|summary|caption|statement|sheet|note|explanation|introduction|proposal|outline|paragraph)\b/i;
const OLD_WORK = /\b(?:your|the|my) (?:last|old|previous|first|graded|original)\b|\bhanded back\b|\bpartner'?s\b|\bnot (?:be )?writing\b|\bbring\b|\bdraw(?:n)?\b.*\bon paper\b/i;

// "Write a plan for your essay" asks for the plan, not the essay.
const PART_OF_WORK = /\b(?:plan|outline|proposal|introduction|conclusion|thesis(?: statement)?|title|bibliography) (?:for|to|of) (?:your|the|an?|my)\b/i;

// The one kind of finished work a job names, or null. "Fix the commas in your last essay" names none.
export function workIn(text) {
  if (OLD_WORK.test(text) || (PART_OF_WORK.test(text) && !/\bthen\b/i.test(text))) {
    return null;
  }
  const found = WORK.find(([, pattern]) => pattern.test(text));
  if (found && found[0] === "response" && SMALL_WRITING.test(text)) {
    return null; // a one page conclusion or reflection is one step, not an essay
  }
  return found ? found[0] : null;
}

const PRODUCT =
  /\b(?:presentation|slide ?show|slides|power ?point|poster|brochure|infographic|paper|essay|report|video|imovie|podcast|diary|journal|letter|song|rap|poem|story|comic|model|skit|scene|speech|website|collage|timeline|drawing|painting|game|script|monologue|review|editorial|playlist|test|quiz|interview|lesson|diorama|map|board|book|magazine|newspaper|portfolio|debate|mural|sculpture|pamphlet|flyer|storyboard|documentary|blog|recording|performance|demonstration|dish|menu)\b/i;
const PICK_ONE = /\b(?:pick|choose|select|do|complete|in|through|by)\s+(?:only\s+|just\s+|any\s+)?one\b(?!\s+(?:character|topic|person|event|country|city|cell|word|line|quote|theme|side))|\bone of (?:the following|these|two)\b|\beither\b|\byour choice of\b|\btwo options\b|\boptions?:|\bwhichever\b/i;

function optionLabel(text) {
  const short = tidy(tidy(text.replace(/,?\s+or$/i, "")).replace(/^(?:option|choice)\s*(?:\d|[a-d])\s*[:.)-]?\s*/i, "").replace(/^(?:(?:make|write|record|create|produce|build|design|film)\s+)?(?:an?|the|your own|your)\s+/i, "")).split(/[,;:(]|\s+(?:w\/|with|that|which|of at least|as|about|for|on|in|to|showing|explaining|tracing)\s/i)[0];
  const words = short.split(" ").slice(0, 6).join(" ");
  return (words.charAt(0).toUpperCase() + words.slice(1)).trim();
}

// When the assignment offers two or more kinds of finished work: { options: [{ label, pieces }], cue }. Else null.
// pieces are the numbers of the pieces that belong to that option.
export function choiceIn(pieces) {
  const cueAt = pieces.findIndex((piece) => PICK_ONE.test(piece.text));
  // "Option 1: ..." and "Option 2: ...", or A) and B) after "pick one"
  const marked = [];
  pieces.forEach((piece, i) => {
    const named = /^(?:option|choice)\s*(\d|[a-d])\b/i.exec(piece.text);
    if (named || (cueAt !== -1 && i > cueAt - 1 && piece.mark !== "" && i !== cueAt)) {
      marked.push(i);
    } else if (cueAt !== -1 && i > cueAt && piece.bullet && PRODUCT.test(piece.text)) {
      marked.push(i);
    }
  });
  const lettered = marked.length === 2 && marked[0] - cueAt <= 1 && cueAt !== -1 && marked.every((i, k) => pieces[i].mark === "ab"[k]);
  if (marked.length >= 2 && marked.length <= 5 && marked.filter((i) => PRODUCT.test(pieces[i].text)).length >= (lettered ? 1 : 2)) {
    const options = marked.map((from, k) => {
      const to = k + 1 < marked.length ? marked[k + 1] : from + 1;
      return { label: optionLabel(pieces[from].text), pieces: Array.from({ length: to - from }, (_, n) => from + n) };
    });
    return { options, cue: cueAt };
  }
  for (let i = 0; i < pieces.length; i += 1) {
    const found = inlineChoice(pieces[i].text);
    if (found !== null) {
      return { options: found.map((words) => ({ label: optionLabel(words), words, pieces: [i] })), cue: i, inline: true };
    }
  }
  return null;
}

// "a trifold poster or a short video" and "either write an analysis OR create a small study" in one sentence:
// the words of the two options, or null.
function inlineChoice(text) {
  for (const match of text.matchAll(/,?\s+or\s+/gi)) {
    const whole = text.slice(0, match.index);
    const before = /\b(?:one|either)\s*:\s/i.test(whole) && match[0].trim().replace(/^,\s*/, "") === "OR" ? whole : whole.split(/[.;:]\s/).pop();
    const after = text.slice(match.index + match[0].length).split(/[.;:]\s|\.$/)[0];
    if (/^,?\s+OR\s+$/.test(match[0]) && PICK_ONE.test(before) && startsDoing(tidy(after))) {
      return [tidy(before.replace(/^.*\b(?:one|either|options?|following)\b\s*:?/i, "")), tidy(after)];
    }
    const first = /(?:\b(?:an?|one|the|your)\s+)?((?:[\w'’-]+\s+){0,4}[\w'’-]+)(?:\s*\([^)]*\))?$/.exec(before);
    const second = PRODUCT.exec(after.split(" ").slice(0, 8).join(" "));
    const product = first === null ? null : PRODUCT.exec(first[1].split(" ").slice(-3).join(" "));
    if (product && second && product[0].toLowerCase() !== second[0].toLowerCase() && !/\b(?:quiz|test|book|line|board|scene|map)\b/i.test(`${product[0]} ${second[0]}`)) {
      const start = first[1].replace(/^.*\b(?:an?|one|the|your|either|of|as|make|write|create|record)\s+/i, "");
      return [start, after.slice(0, second.index + second[0].length)];
    }
  }
  return null;
}

// ---------------------------------------------------------------- details

export function lengthIn(text) {
  const between = /\b(\d+)\s+pages?\s*\(min[a-z]*\)\s*(?:to|-)\s*(\d+)\s+pages?/i.exec(text);
  if (between !== null) {
    return `${between[1]} to ${between[2]} pages`;
  }
  const pattern = new RegExp(`\\b${NUMBER}(?:\\s*(?:-|–|to)\\s*${NUMBER})?\\s*[- ]?(paragraph|word|wd|page|pg)s?\\b(?!\\.?\\s*\\d)`, "gi");
  const seen = {};
  for (const match of text.matchAll(pattern)) {
    const unit = { wd: "word", pg: "page" }[match[3].toLowerCase()] ?? match[3].toLowerCase();
    seen[unit] = seen[unit] ?? (match[2] ? `${match[1]} to ${match[2]} ${unit}s` : `${match[1]} ${unit}${toNumber(match[1]) === 1 ? "" : "s"}`);
  }
  const length = seen.word ?? seen.page ?? seen.paragraph ?? null;
  return length === null ? null : length.toLowerCase();
}

export function countOf(text, things) {
  const match = new RegExp(`\\b${NUMBER}\\s+(?:[a-z-]+\\s+){0,2}?${things}\\b`, "i").exec(text);
  return match === null ? null : toNumber(match[1]);
}

const NOT_A_PART = /\b(?:pages?|words?|sentences?|points?|pts|font|spaced|due)\b/i;

// The things named in a list: "with a hypothesis, data table, and conclusion". Two or more, or none.
export function partsIn(text) {
  const match =
    /(?:\b(?:include|includes|including|should have|must have|contains?|with|need|cover|covers|know|knowing|consists? of|sections?|parts?|describe|on|about|bring|calculate|find|identify|give|explain)\b\s*:?|:)\s+([^.;:!?]*(?:,|\+)[^.;:!?]*)/i.exec(closeBrackets(text));
  if (match === null) {
    return [];
  }
  const parts = match[1]
    .split(/,\s*(?:and\s+|or\s+|&\s*|plus\s+)?|\s+(?:and|&|\+)\s+/i)
    .map((part) => tidy(openBrackets(part)).replace(/^(?:and|an?|the|your|at least|about)\s+/i, ""))
    .filter((part) => part.length > 1 && part.split(" ").length <= 14 && !NOT_A_PART.test(part));
  return parts.length >= 2 ? parts.slice(0, 8) : [];
}

const TOPIC_AFTER = /\b(?:essay|paper|narrative|analysis|story|slide ?show|slides|presentation|poster|brochure|response|reflection|pages?|paragraphs?|report|write|words\)?|video|podcast|letter)\s+(?:\([^)]{1,40}\)\s*)?(?:about|on|comparing|explaining|describing|analyzing|arguing|tracing|of)\s+([^.;:(!?]{3,140})/i;
const TOPIC_OF = /\b(?:evaluate|explain|analy[sz]e|compare|discuss|describe|argue|taking a position on)\s+([^.;:(!?]{8,160})/i;
const NOT_A_TOPIC = /^(?:its?|their|his|her|this|that|these|those|your|you|one|monday|tuesday|wednesday|thursday|friday|canvas|time|page|paper|how to|at least|a (?:topic|subject|book|novel) )\b/i;

export function topicIn(text) {
  const match = TOPIC_AFTER.exec(text) ?? (/^describe\b/i.test(text) ? null : TOPIC_OF.exec(text));
  if (match === null) {
    return null;
  }
  const topic = tidy(match[1].replace(/,?\s+(?:due|using|in (?:at least )?\d|in MLA|with (?:at least|a|an|one|two|three)|and (?:write|include|cite|use|give|present|address|support|then)|support(?:ing)?|of your choice)\b.*$/i, "").replace(/,\s.*$/, ""));
  if (topic === "" || NOT_A_TOPIC.test(topic) || topic.split(" ").length > MAX_TOPIC_WORDS) {
    return null;
  }
  return (topic.split('"').length - 1) % 2 === 1 ? topic.replace(/"/g, "") : topic.replace(/^The\b/, "the");
}

export const HAS_SOURCES = /\b(?:sources?|cite|citations?|works cited|bibliography|research)\b/i;
export const NO_SOURCES =
  /\b(?:no|not|don't|do not|without|only)\b[^.]{0,40}\b(?:sources?|research|websites?|critics)\b|\b(?:evidence|quotes?|quotations?) from the (?:story|text|play|novel|book|poem|article) only\b|\bonly source\b|\bfrom the (?:packet|documents) only\b/i;
