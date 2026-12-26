// Steps for what a student types in a few of their own words (design/no-ai-steps-v2.md, "As built").
//
// Two questions are answered apart: what kind of work is it, and where is the student stuck? The steps come from both.
// Plain rules only: no trained sorter, and nothing leaves the device. The narrow recipes in vague-asks.js and
// common-jobs.js still go first when they fit. This file cleans up what they are given, keeps both halves of
// "do this and do that", and takes over where they used to end in "Find the directions: check Canvas".
//
// Rules: a step never holds subject content (AGENTS.md rule 1), and the student's own words go into a step only when they
// are short and clean. Otherwise the step is worded without them.
import { JOB_WORDS as J, KIND_CHIPS, KIND_WORDS as K, VAGUE_WORDS as V } from "./step-words.js";
import { tidy } from "./assignment-lines.js";
import { fixSlips, isThing, smallStart, vagueSteps } from "./vague-asks.js";

const MOST_WORDS = 40;
const MOST_LETTERS = 280;

// A few words of the student's own, not a pasted assignment: short, not a list, and no page or problem numbers.
export function isShortAsk(rawText) {
  const text = String(rawText ?? "").trim();
  return (
    /[a-z]{2}/i.test(text) && text.length <= MOST_LETTERS && text.split(/\s+/).length <= MOST_WORDS && text.split(/\n+/).length <= 2 && !/[<>{}]/.test(text) &&
    !/^\s*(?:[-*•]|\d+[.)])\s/m.test(text) && !/#\s*\d|\b(?:pgs?|pp?|pages?|ch(?:apters?)?|problems?|questions?|numbers?)\.? ?\d|\d\s*[-–]\s*\d|\b\d+ ?(?:pts|points)\b/i.test(text) &&
    (text.match(/[.!?]+(?=\s+\S)/g) ?? []).length <= 2
  );
}

// ---------------------------------------------------------------- tidying what was typed

const LEADS = [
  /^(?:(?:can|could|will) (?:you|u) (?:please )?|please |pls )?(?:help me(?: out)?|i need (?:some )?help|need help|help)(?: with| to)?\s+(?=\w)/i,
  /^(?:i|we) (?:really |just |also |still )*(?:have to|need to|got to|must|should|am supposed to|want to|gotta|have)\s+(?=(?!to\b)\w)/i,
  /^(?:i'?m |i am )?(?:trying|supposed|going) to\s+/i,
  /^make sure (?:that )?i\s+/i,
  /^(?:try|start|remember) to\s+/i,
];
const DAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sun)(?:day)?|saturday";
const TAILS = [
  new RegExp(`[,.]?\\s*\\b(?:by|before|for|on|this|next|until)\\s+(?:the\\s+)?(?:(?:end|start) of\\s+)?(?:(?:(?:\\d+(?:st|nd|rd|th)|first|second|third|fourth|last|next|this)\\s+)?(?:period|hour|block|class|week|month)|lunch|dinner|bed(?:time)?|${DAY}|tomorrow|tonight|today|morning)(?:\\s+(?:morning|night|afternoon))?[.!]*$`, "i"),
  /[,.]?\s*\bbefore school[.!]*$/i,
  /\s+(?:for|in) (?:my |our )?(?:[\w-]+ ){1,2}class[.!]*$/i,
  /\s+for (?:history|english|ela|science|math|bio(?:logy)?|chem(?:istry)?|physics|art|spanish|french|health|civics|gov|econ)[.!]*$/i,
  /\s+with my (?:mom|dad|sister|brother|family|tutor|teacher|grandma|grandpa)[.!]*$/i,
  /\s+(?:with|using) (?:some |good )?(?:sources|citations|pictures|images)[.!]*$/i,
  /[,.]?\s*\b(?:in|within) (?:\d+|an?|one|two|three) (?:min\w*|hours?|days?|weeks?)[.!]*$/i,
  new RegExp(`[,.]?\\s*\\b(?:tomorrow|tonight|today|right now|asap|rn|${DAY})(?: (?:morning|night))?[.!]*$`, "i"),
  /[,.]?\s*\b(?:is |its |it's |thats |that's )?due\b(?!\s+to\b)[^,;]*$/i,
  /\s+\b(?:on|in) (?:canvas|google classroom|schoology|powerschool)[.!]*$/i,
  /\s+to (?:my|a) (?:little |younger |older |big )?(?:brother|sister|friend|mom|dad|kid|parents|grandma|grandpa)[.!]*$/i,
  /\s+\b(?:on|in|using|with) (?:google (?:slides|docs?|drawings?|classroom)|canva|powerpoint|word|keynote|paper)[.!]*$/i,
];
const VENN = /\s+(?:in|on|with|using|as) (?:a |the )?venn diagram[.!]*$/i;
// "with jamie", "with my group". The name itself is never used.
const PARTNER = /\s+with (?:(?:my|a|our) (?:partner|group|friends?|team|classmates?)|(?:[A-Z][a-z]+)(?: and [A-Z][a-z]+)?)[.!]*$/;
const MAYBE_NAME = /^(?:plan|film|record|meet|present|make|do|work on|finish)\b.*\s+with ([a-z]{3,12})[.!]*$/i;
const NOT_A_NAME = /^(?:paper|clay|legos?|paint|wood|code|python|scratch|sources?|quotes?|evidence|examples?|details?|pictures?|images?|music|water|numbers|friends|others|help|notes|labels?|colou?rs?|fabric|cardboard|citations?|dialogue|props|captions?|people|kids|them|him|her|this|that|it)$/i;

// { text, venn, partner }: the ask without its "when" and "with whom", which only get in the way inside a step.
export function cleanAsk(rawText) {
  let text = tidy(fixSlips(String(rawText ?? "").replace(/\s+/g, " ").trim()));
  const ask = { venn: false, partner: false };
  for (let round = 0; round < 3; round += 1) {
    for (const lead of LEADS) {
      const shorter = text.replace(lead, "");
      if (shorter.split(" ").length >= 2) text = shorter;
    }
    if (/\b(?:the|my) p?sat$/i.test(text)) break; // a test, not a day
    for (const tail of TAILS) {
      const shorter = text.replace(tail, "");
      if (shorter.trim().split(" ").length >= 2) text = shorter;
    }
    if (VENN.test(text)) {
      ask.venn = true;
      text = text.replace(VENN, "");
    }
    const name = MAYBE_NAME.exec(text);
    if (PARTNER.test(text) || (name !== null && !NOT_A_NAME.test(name[1]))) {
      ask.partner = true;
      text = text.replace(/\s+with (?:(?:my|a|our) )?[\w-]+(?: and [A-Z][a-z]+)?[.!]*$/i, "");
    }
  }
  return { ...ask, text: tidy(text) };
}

// ---------------------------------------------------------------- what kind of work

const MAKING = "posters?|flyers?|brochures?|infographics?|slides?|slide ?show|power ?points?|podcasts?|videos?|movies?|models?|dioramas?|comics?|collages?|diagrams?|websites?|costumes?|props?|scrapbooks?|drawings?|paintings?|prototypes?|bridges?|time ?lines?";
const FAILING = /\b(?:crash(?:es|ing|ed)?|freez(?:es|ing)|bugs?|glitch(?:es|y|ing)?|errors?|broken|debug(?:ging)?|not (?:working|running|loading)|(?:doesn'?t|won'?t|isn'?t|not|stopped|never) (?:work(?:ing)?|run(?:ning)?|load(?:ing)?|open(?:ing)?|compil(?:e|ing)|crash(?:ing)?|break(?:ing)?|turn on)|keeps? (?:breaking|crashing|falling|freezing|failing|tipping)|falls? (?:apart|over|down)|fix)\b/i;
const CODE = /\b(?:code|coding|program|python|java(?:script)?|js|html|css|scratch|script|function|loop|app|website|game|turtle|repl)\b/i;

// How much each word says about the kind of work. The highest total wins; a tie goes to the one listed first.
const CUES = [
  ["fix", FAILING, 4], ["fix", /^(?:cut|shorten|trim)\b/i, 4], ["fix", /\b(?:revise|rewrite|redo|correct(?:ions?)?|improve|proofread)\b/i, 4],
  ["present", /\b(?:speech|present(?:ation|ing)?|debate|audition|monologue|mock trial|mock un|recital|perform(?:ance|ing)?|pitch|out loud|in front of)\b/i, 3],
  ["study", /\b(?:stud(?:y|ying)|test|quiz(?:zes)?|exam|midterms?|finals?|memori[sz]e|flash ?cards?|cheat ?sheet|review(?:ing)?|understand|learn|get better at)\b/i, 3], ["study", /\bvocab(?:ulary)?\b/i, 2],
  ["study", /^(?:study|review|memori[sz]e|quiz|understand)\b/i, 2],
  ["research", /\b(?:research(?:ing)?|sources?|look up|find out(?: about)?|biograph(?:y|ies)|bibliography|articles? about)\b/i, 3],
  ["creative", /\b(?:creative|stor(?:y|ies)|poems?|poetry|songs?|rap|lyrics|skit|fiction|fan ?fic|haiku)\b/i, 3],
  ["make", new RegExp(`\\b(?:${MAKING})\\b`, "i"), 3], ["make", /^(?:make|build|design|draw|create|sew|paint|cook|bake|film|record|edit)\b/i, 2],
  ["write", /\b(?:essays?|dbq|leq|paragraphs?|papers?|response|reflection|write[- ]?up|thesis|letter|journal|draft|summary|analysis)\b/i, 3], ["write", /^write\b/i, 2],
  ["problems", /^solve\b/i, 3], ["problems", /\b(?:problems?|worksheets?|packets?|equations?|homework|exercises?|proofs?|corrections?|algebra|geometry|calc(?:ulus)?|math)\b/i, 2],
  ["read", /\b(?:read(?:ing)?|book|novel|chapters?|article)\b/i, 2], ["read", /^(?:read|watch|listen)\b/i, 1],
  ["admin", /\b(?:missing|late|overdue|catch(?:ing)? up|make ?up|extra credit|turn (?:it |them )?in|hand in|submit|e-?mail|message|permission|signed?|sign up|extension)\b/i, 3], ["admin", /^(?:ask|tell|e-?mail|message|text|talk to)\b/i, 2],
  ["plan", /\b(?:plan(?:ning)?|organi[sz]e|schedule|event|fundraiser|club|trip|budget|apply|application)\b/i, 2],
];

function kindTotals(raw) {
  const text = raw.replace(/\b(?:see|check|look at|on) (?:the |my )?(?:slides?|canvas|board|syllabus|classroom)\b\.?/gi, " ").trim(); // where to look, not what to make
  const totals = new Map();
  for (const [kind, pattern, points] of CUES) {
    if (pattern.test(text)) totals.set(kind, (totals.get(kind) ?? 0) + points);
  }
  // What it is about says little about what to do: "an essay about my broken phone" is writing.
  const about = /^(.*?)\s(?:about|on)\s+\S/i.exec(text);
  if (about !== null && CUES.some(([, pattern]) => pattern.test(about[1]))) {
    for (const [kind, pattern, points] of CUES) {
      if (pattern.test(text) && !pattern.test(about[1])) totals.set(kind, totals.get(kind) - points + 0.5);
    }
  }
  return [...totals].sort((a, b) => b[1] - a[1]);
}

// The kind of work, or null when nothing says.
export function kindOf(text) {
  const [best] = kindTotals(text);
  return best !== undefined && best[1] >= 2 ? best[0] : null;
}

// ---------------------------------------------------------------- where the student is stuck

const NEEDS_TOPIC =
  /\b(?:figure out|decide|think of|come up with|don'?t know|not sure|no (?:idea|clue)|idk|can'?t (?:think of|decide))\b.{0,12}\bwhat to (?:write|draw|make|say|talk|do (?:my|the|a|an)\b.{0,30}\b(?:on|about))\b|\b(?:figure out|decide on|think of|come up with|brainstorm|need|find|pick|choose)\b (?:an? |some |my |a good )?(?:topics?|ideas?|subject)\b|\bwhat should i (?:write|do my|make|draw)\b|^brainstorm\b/i;
const NEW_TO_IT = /\b(?:(?:barely|hardly|don'?t) (?:really )?(?:know|remember|understand)(?: (?:much|anything))?|never (?:learned|learnt|read)|didn'?t (?:read|do the reading|go over)|haven'?t (?:read|learned)|forgot (?:everything|all))\b/i;
const FINISHING = /^(?:finish(?: up)?|almost (?:done|finished) with|keep working on|wrap up)\s+(?:my |the |our |this )?(.+)$/i;

// ---------------------------------------------------------------- putting steps together

const topicOf = (text) => {
  const found = /\babout\s+(.+)$/i.exec(text) ?? /\b(?:on|understand|get better at|learn|research|study|review|practice|go over)\s+(?!how\b|to\b|for\b)(.+)$/i.exec(text);
  const topic = found === null ? null : tidy(found[1].replace(/\s+(?:for|in|before|from)\s+(?:the|my|a|an|our)\s.*$/i, "").replace(/\s+so (?:i|we|it)\b.*$/i, ""));
  return topic !== null && isThing(topic) && topic.split(" ").length <= 5 ? topic : null;
};
const fill = (words, topic) => words.map((line) => line.replaceAll("{topic}", topic));

// The steps for one kind of work, from the student's words when they are clean enough.
function planFor(kind, { text, partner }) {
  const topic = topicOf(text);
  const has = (pattern) => pattern.test(text);
  const withGroup = (steps) => (partner ? [steps[0], K.partner[0], ...steps.slice(1)] : steps);
  if (kind === "fix") return has(CODE) ? J.fixCode : has(/\b(?:essay|paper|draft|paragraph|story|speech|report|summary|intro(?:duction)?|conclusion|thesis|sentences?)\b/i) ? J.revise : has(/\btest\b|\bquiz\b|\bcorrections?\b/i) ? K.corrections : K.fix;
  if (kind === "study") return has(/\bcheat ?sheet|note ?sheet|formula sheet\b/i) ? K.cheatSheet : topic !== null && !has(/^(?:stud(?:y|ying)|test|quiz)\b.*\b(?:test|quiz|exam)$/i) ? fill(K.studyTopic, topic) : K.study;
  if (kind === "write") return has(/\bdbq\b/i) ? K.dbq : has(/\b(?:something|a time|someone|a person|a place|a moment) (?:that|when|who|where|you|i)\b/i) ? V.personal : topic !== null ? fill(V.essay, topic) : K.write;
  if (kind === "research") {
    if (has(/^(?:find|get|look for)\b.*\b(?:sources?|articles?|evidence)\b/i)) return J.sources;
    const who = /^(?:research|look up|find out about)\s+((?:an?|any|some)\s+[\w' -]{3,60})$/i.exec(text);
    if (who !== null && who[1].split(" ").length <= 8 && !/\b(?:paper|project|report|essay)\b/i.test(who[1])) {
      return [...K.pickOne, ...withGroup(fill(V.report, "it"))];
    }
    return withGroup(topic !== null ? fill(V.report, topic) : fill(V.report, "it"));
  }
  if (kind === "make") return withGroup(has(/\bpodcast\b/i) ? K.podcast : has(/\bcomics?\b/i) ? K.comic : K.make);
  if (kind === "present") return withGroup(J.rehearse);
  if (kind === "creative") return has(/\bvocab|\bwords\b/i) ? K.creativeWords : K.creative;
  if (kind === "admin") return has(/\b(?:e-?mail|message|ask|tell|text|talk to|extension)\b/i) ? J.message : V.missing;
  if (kind === "plan") return withGroup(V.oneJob);
  return kind === "unclear" ? V.unknown : K[kind];
}

// The follow-on steps wait under "Show more steps" when the student only asked for a topic.
const only = (steps, show) => ({ steps, show });

function topicPlan(ask, kind) {
  if (/\b(?:college essay|personal statement|common app|application essay)\b/i.test(ask.text)) {
    return only(J.collegeEssay, 4);
  }
  const base = kind === null || kind === "admin" || kind === "plan" || kind === "study" ? "write" : kind;
  const after = base === "write" ? K.afterTopic : planFor(base, { ...ask, text: "" }).filter((step) => !K.pickTopic.includes(step));
  return only([...K.pickTopic, ...after], K.pickTopic.length);
}

const isUnknown = (steps) => steps !== null && steps[0] === V.unknown[0];

// One ask on its own: { steps, show? }, or null when only the step maker can tell.
function planOne(ask) {
  const { text } = ask;
  const kind = kindOf(text);
  if (/^(?:ask|tell|e-?mail|message|talk to)\s+\w/i.test(text)) {
    return { steps: J.message };
  }
  if (/^(?:understand|get better at|know)\s+\w/i.test(text) && kind === "study" && topicOf(text) !== null) {
    return { steps: fill(K.studyTopic, topicOf(text)) };
  }
  if (/^(?:apply|sign up|register)\b/i.test(text)) {
    return { steps: V.apply };
  }
  if (/\b(?:\d|two|three|four|five|so many|a bunch of) (?:big |different )?(?:tests|exams|quizzes|finals)\b/i.test(text)) {
    return { steps: J.finals };
  }
  if (/\bso (?:stressed|overwhelmed|much to do)\b/i.test(text) && kind === null) {
    return { steps: J.tooMuch };
  }
  if (kind === "make" && /\bcomics?\b/i.test(text)) {
    return { steps: K.comic };
  }
  if (/\bscience fair\b/i.test(text)) {
    return { steps: V.scienceFair };
  }
  if (NEEDS_TOPIC.test(text) && !/\b(?:argue|opinion)\b/i.test(text)) {
    return topicPlan(ask, kind);
  }
  if (kind === "fix" && FAILING.test(text) && !/^(?:write|read|research|study|draw|present|fix)\b/i.test(text)) {
    return { steps: planFor("fix", ask) };
  }
  const sheet = /^(?:do|finish|complete|work on|start)\b.{0,20}\b(worksheet|packet|problem set|handout)\b/i.exec(text);
  if (sheet !== null) {
    return { steps: V.sheet.map((step) => step.replaceAll("{thing}", sheet[1].toLowerCase())) };
  }
  if (/\b(?:cheat ?sheet|note ?sheet|formula sheet)\b/i.test(text)) {
    return { steps: K.cheatSheet };
  }
  if (NEW_TO_IT.test(text) && ["write", "study", "present", "research"].includes(kind) && !/\bhow (?:to|do)\b/i.test(text)) {
    return { steps: [...K.newToIt, ...planFor(kind, { ...ask, text: /\bdbq\b/i.test(text) ? "dbq" : "" })] };
  }
  const left = FINISHING.exec(text);
  if (left !== null) {
    const thing = left[1].split(" ").slice(0, 4).join(" ");
    if (new RegExp(`\\b(?:${MAKING}|presentation)\\b`, "i").test(thing)) return { steps: J.finishMaking };
    if (/\b(?:essay|paper|report|paragraph|draft|story|speech|article|letter)\b/i.test(thing)) return { steps: J.finishWriting };
  }
  const known = vagueSteps(text);
  if (known !== null && !isUnknown(known)) {
    if (ask.venn && known.length > 3 && /^List 3 things about /.test(known[0])) {
      return { steps: [...known.slice(0, 3), ...K.venn] };
    }
    return { steps: ask.partner && /^(?:make|present)$/.test(kind ?? "") ? [known[0], K.partner[0], ...known.slice(1)] : known };
  }
  // Cleaned up, it still names nothing the recipes know: the kind of work, then "Find the directions".
  return known === null ? null : (fromKind(ask) ?? { steps: known });
}

// Where the old rules found nothing: the kind of work alone is enough to start on.
function fromKind(ask) {
  const kind = kindOf(ask.text);
  return kind === null ? null : { steps: planFor(kind, ask) };
}

// ---------------------------------------------------------------- two asks in one

const DOING = "ask|e-?mail|message|make|build|write|read|finish|catch up|study|research|watch|turn in|hand in|fix|draw|practice|bring|print|create|design|present|review|memori[sz]e|clean|plan|record|film|start|learn|edit|fill out";
const AND = new RegExp(`\\s*(?:[;,.]|,?\\s+(?:and then|and also|and|then|also|plus))\\s+(?:also\\s+|then\\s+)?(?:(?:i|we) )?(?:also )?(?:(?:have|need|got|gotta|want) (?:to )?)?(?=(?:${DOING})\\s+\\w)`, "i");

// "catch up on bio labs and ask about extra credit": two asks, or null. "Compare X and Y" is one.
export function twoAsks(text) {
  const found = AND.exec(text);
  if (found === null || found.index < 5 || /^(?:compare|contrast)\b/i.test(text)) {
    return null;
  }
  const first = tidy(text.slice(0, found.index));
  const second = tidy(text.slice(found.index + found[0].length));
  const enough = (part) => part.split(" ").length >= 2 && part.split(" ").length <= 14;
  // "write about it" leans on the first half, so the two belong together.
  if (!enough(first) || !enough(second) || /\b(?:it|them|this|that)$/i.test(second) || /^\w+ (?:it|them)\b/i.test(second) || !new RegExp(`^(?:${DOING}|do|get|answer)\\b`, "i").test(first)) {
    return null;
  }
  return [first, second];
}

function named(part) {
  const words = part.replace(/\bmy\b/gi, "your").replace(/[.!]+$/, "");
  return words.split(" ").length <= 7 && !/\b(?:i|im|i'm|me|we|idk)\b|["?]/i.test(words) ? words.charAt(0).toLowerCase() + words.slice(1) : null;
}

function bothAsks(parts, wanted) {
  const plans = parts.map((part) => cleanAsk(part)).map((ask) => planOne(ask) ?? fromKind(ask));
  if (plans.some((plan) => plan === null)) {
    return null;
  }
  const [most, rest] = wanted <= 3 ? [2, 2] : wanted >= 8 ? [6, 4] : [5, 3];
  const next = plans[1].steps.slice(0, rest);
  const name = named(parts[1]);
  const lead = name === null ? next[0] : `Then ${name}. ${next[0]}`;
  const steps = [...plans[0].steps.slice(0, most), lead, ...next.slice(1)];
  return only(steps, steps.length);
}

// ---------------------------------------------------------------- what the app calls

// Which kinds to offer under "Not quite? Switch to:", nearest first. "Find directions" is always last.
const NEAR = {
  write: ["research", "creative", "read", "plan"], research: ["write", "make", "read", "present"], read: ["write", "study", "research", "problems"],
  problems: ["study", "fix", "read", "admin"], study: ["problems", "read", "make", "write"], make: ["plan", "present", "research", "fix"],
  fix: ["make", "write", "problems", "plan"], present: ["write", "make", "study", "research"], plan: ["make", "admin", "write", "study"],
  creative: ["write", "make", "read", "present"], admin: ["problems", "plan", "write", "study"], unclear: ["write", "make", "study", "fix"],
};

export function switchChoices(rawText, as = null) {
  const { text } = cleanAsk(rawText);
  const now = (Object.hasOwn(KIND_CHIPS, as ?? "") ? as : kindOf(text)) ?? "unclear";
  const guesses = kindTotals(text).map(([kind]) => kind);
  const ids = [...new Set([...guesses, ...NEAR[now]])].filter((id) => id !== now && id !== "unclear").slice(0, 4);
  return { now, choices: [...ids, ...(now === "unclear" ? [] : ["unclear"])].map((id) => ({ id, label: KIND_CHIPS[id] })) };
}

// Short, and not a teacher talking to the class ("Pick a topic you like").
export function isOwnWords(rawText) {
  return isShortAsk(rawText) && !(/\byou(?:r|'re|'ll)?\b/i.test(rawText) && !/\b(?:i|im|i'm|my|me|we|our)\b/i.test(rawText));
}

// { steps, show? } for a short ask, or null when the step maker should read it instead.
//   as: the kind the student switched to. It wins over every guess.
export function shortPlan(rawText, wanted, as = null) {
  if (!isShortAsk(rawText)) {
    return null;
  }
  const ask = cleanAsk(rawText);
  if (as !== null && Object.hasOwn(KIND_CHIPS, as)) {
    return { steps: planFor(as, ask) };
  }
  if (!isOwnWords(rawText)) {
    return null; // a teacher's own words, copied: the step maker keeps every job in them
  }
  const parts = twoAsks(ask.text);
  return (parts === null ? null : bothAsks(parts, wanted)) ?? planOne(ask);
}

// The last resort (see smallStart). The kind of work comes before "Find the directions".
export function lastStart(rawText, step = null) {
  const small = smallStart(rawText, step);
  // One whole step made from a longer line is the assignment's own job, and it stays.
  if (!isShortAsk(rawText) || (small === null && step !== null && String(rawText).trim().split(/\s+/).length > 14)) {
    return small;
  }
  return fromKind(cleanAsk(rawText))?.steps ?? small;
}
