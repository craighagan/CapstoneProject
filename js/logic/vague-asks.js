// Steps for an ask that gives almost nothing to go on: "write about dogs", "do my math homework", "science test friday"
// (design/step-maker.md, "Vague asks"). Repeating it back as a step helps nobody, so these start with something small
// enough to do without a plan. The words are in step-words.js. Nothing here picks a topic or an idea for the student.
import { VAGUE_WORDS as V } from "./step-words.js";
import { tidy } from "./assignment-lines.js";
import { commonJob } from "./common-jobs.js";

const MOST_WORDS = 12; // a longer text has details, and the step maker reads those
const MOST_LETTERS = 160;
const DUE = /[,.]?\s*\b(?:is )?(?:due\b(?!\s+to\b).*|(?:by |on |for |this |next )?(?:tomorrow|tonight|today|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?)\s*[.!]*$/i;
const SPECIFIC = /\d|\b(?:how|why|whether|should|causes?|effects?|role|theme|impact|argue|compare|contrast|difference)\b|\?/i;
const ANY_ONE = /\bof (?:your|my) choice\b|\bof (?:your|my) choosing\b|\byou (?:choose|pick|like|want)\b/i;
const OPEN_THING = /^(?:an?|any|some|one) (?:[\w-]+ ){0,2}[\w-]+$/i;
const SUBJECT = "math|maths|algebra|geometry|calc(?:ulus)?|science|bio(?:logy)?|chem(?:istry)?|physics|history|english|ela|spanish|french|latin|civics|art|health|social studies";

// Quick typing and common slips. Only for reading the ask here; the student's own text is never changed.
const SLIPS = [
  [/\babt\b/gi, "about"], [/\b(?:tmrw|tmr|tomorow|tommorow|tommorrow)\b/gi, "tomorrow"], [/\b(?:smth|sth|somthing)\b/gi, "something"], [/\bur\b/gi, "your"],
  [/\b(?:reserch|resarch|reasearch)\b/gi, "research"], [/\b(?:essey|esay|eassy)\b/gi, "essay"], [/\b(?:presentaion|presintation|presentashun)\b/gi, "presentation"],
  [/\bwrit\b/gi, "write"], [/\breadng\b/gi, "reading"], [/\banotate\b/gi, "annotate"], [/\b(?:paragragh|pargraph|paragrph)\b/gi, "paragraph"], [/\b(?:hmwk|hmwrk|homewrok)\b/gi, "homework"], [/\bw\/(?=\s|\w)/gi, "with "], [/\bgotta\b/gi, "have to"],
  [/^(?:(?:so|ok|okay|ugh|um+|uh|idk|i guess|like|please|pls|hw|homework)\b[\s:,-]*(?=\w))+/i, ""], [/^(?:i|we) (?:have to|need to|got to|must|should|am supposed to)\s+/i, ""],
  [/^(.{0,30}\b(?:essay|report|paper|project|poster|presentation|paragraph|poem|story)) ?[.:,\n-]+ ?(?!(?:pick|choose|due)\b)(.+)$/i, "$1 about $2"],
];

// Words that mean the text is a remark, not the name of a thing, so it must not be put inside a step.
const REMARK = /\b(?:i|i'm|im|ive|i've|me|we|he|she|they|it|its|it's|this|that|there|but|because|cuz|so|and then|then|like|whatever|idk|idc|kinda|sorta|stuff|something|anything|thing|things|or|need|needs|have|has|had|gotta|want|wants|said|says|do|does|did|didn't|didnt|don't|dont|doesn't|doesnt|can't|cant|is|are|was|were|will|write|make|find|read|turn|finish|start|use|due|please|lol|ugh)\b|[?!:"]/i;
export const isThing = (words) => words !== null && words !== "" && words.split(" ").length <= 6 && !REMARK.test(words);

// Quick typing put right, for reading the ask only.
export const fixSlips = (text) => SLIPS.reduce((so, [slip, word]) => so.replace(slip, word), text);

const fill = (words, values) => words.map((line) => line.replace(/\{(\w+)\}/g, (_, name) => values[name].replace(/\bmy\b/gi, "your")));

function after(pattern, text) {
  const match = pattern.exec(text);
  return match === null ? null : tidy(match[1].replace(ANY_ONE, "")).replace(/^(?:something|anything|stuff) (?:about|on) /i, "");
}

// A topic wide enough that the student has to choose an angle: "the color blue", not "how blue is used in art".
export function isBroad(topic, text) {
  return topic !== null && topic.split(" ").length <= 4 && !SPECIFIC.test(topic.replace(/\b(?:world war|ww) ?\d\b/i, "")) && !/\?|\b(?:argue|compare|contrast)\b/i.test(text);
}

// Something is stopping the student: that comes before the kind of work.
function inTheWay(text) {
  return /\b(?:don'?t|do not|didn'?t|can'?t|won'?t|doesn'?t|isn'?t|lost|forgot|left|missing|late|overdue|behind|confus\w+|no idea|no clue)\b/i.test(text);
}

// The steps, or null when the text has enough in it for the step maker.
export function vagueSteps(rawText) {
  if (String(rawText).length > MOST_LETTERS || String(rawText).trim().split(/\s+/).length > MOST_WORDS + 6) {
    return null; // counted before anything is taken off, so a long assignment never gets here
  }
  if (/[<>]/.test(rawText) || /^(?:our|the|this|today'?s?) (?:class|unit|lesson|teacher)\b/i.test(String(rawText).trim())) {
    return null; // page code, or a line about the class that asks for nothing
  }
  let text = tidy(String(rawText).replace(/\s+/g, " ").trim());
  text = tidy(fixSlips(text));
  // "the SAT" is a test, not Saturday.
  text = /\b(?:the|my) p?sat$/i.test(text) ? text : tidy(text.replace(DUE, ""));
  // "i have a history paper" is about the history paper. "i have a lot of homework" is about having a lot.
  text = text.replace(/^(?:i|we)(?:'ve got| have got| got| have) (?:an?|my|this|some) (?!lot\b|ton\b)/i, "");
  const job = inTheWay(text) ? null : commonJob(text);
  if (job !== null) {
    return job;
  }
  if (text === "" || text.split(" ").length > MOST_WORDS || /\d/.test(text.replace(/\bfor \d+ min\w*|\b(?:world war|ww) ?\d\b/i, "")) || /[.;]\s+\w/.test(text)) {
    return null;
  }
  const is = (pattern) => pattern.test(text);

  // What is in the way comes first: these say the problem, whatever the work is.
  if (is(/\b(?:don'?t|do not|didn'?t|can'?t|doesn'?t) (?:even |really )?(?:get|understand|make sense|know how)\b|\bconfus(?:ed|ing)\b|\bmakes? no sense\b|\bno (?:idea|clue)\b|\blost in\b|\bso hard\b|\btoo hard\b/i)) {
    return fill(V.confused, {});
  }
  if (is(/\b(?:group|partner)\b/i) && is(/\b(?:won'?t|isn'?t|aren'?t|not|never|hasn'?t|haven'?t|didn'?t|no ?one|nobody|absent|ghost\w*|ignor\w*)\b/i)) {
    return fill(V.group, {});
  }
  if (is(/\b(?:lost|forgot|left|can'?t find|don'?t have|dont have|missing)\b.{0,25}\b(?:book|textbook|packet|sheet|worksheet|paper|notes|notebook|folder|laptop|chromebook|calculator|instrument|directions|instructions|rubric|supplies|materials)\b/i)) {
    return fill(V.noMaterials, {});
  }
  if (is(/\b(?:don'?t|dont|not sure|no idea) (?:know |remember )?what(?:'?s| is| i)?\b|\bbehind (?:in|on)\b|\bi(?:'m| am|m) (?:so |really )?behind\b/i)) {
    return fill(V.missing, {});
  }
  if (is(/\b(?:missing|late|make ?up|overdue)\s+(?:work|assignments?|homework)\b|\bcatch(?:ing)? up\b/i)) {
    return fill(V.missing, {});
  }
  if (is(/\b(?:test|quiz|exam|midterm|final)$/i) && !is(/\b(?:on|about|make|write)\b/i)) {
    return fill(V.test, { test: /\b(test|quiz|exam|midterm|final)$/i.exec(text)[1].toLowerCase() });
  }
  if (is(/^(?:learn|study|memorize|practice|review)\b.*\b(?:vocab(?:ulary)?|words|terms|spelling|flash ?cards)$/i) || is(/^vocab(?:ulary)?$/i)) {
    return fill(V.vocab, {});
  }
  if (is(/^(?:study|review)(?: (?:for )?(?:my |the )?[\w-]+)?$/i)) {
    return fill(V.study, {});
  }
  if (is(/^(?:finish|do|work on|complete|start)?\s*(?:my |the |your |a )?(?:[\w-]+ )?(?:project)$/i)) {
    return fill(V.project, {});
  }
  const sheet = /^(?:finish|do|complete|work on)?\s*(?:my |the |your |this )?((?:[\w-]+ )?(?:packet|worksheet|handout|study guide))$/i.exec(text);
  if (sheet !== null) {
    return fill(V.sheet, { thing: sheet[1].toLowerCase() });
  }
  if (is(new RegExp(`^(?:do|finish|start|complete)?\\s*(?:my |the |your )?(?:${SUBJECT})?\\s*(?:homework|hw|work|assignment)?$`, "i")) || is(/^(?:(?:mr|ms|mrs|dr|mx)\.? )[\w']+ (?:homework|hw|class|assignment)$/i)) {
    return fill(V.homework, {});
  }
  if (is(/^(?:do |write )?(?:a |my |the |your )?book (?:report|review)$/i)) {
    return fill(V.bookReport, {});
  }
  if (is(/^read (?:a|your|my|the) book and write about it$/i)) {
    return fill(V.readAndWrite, {});
  }
  if (is(/^read(?:ing)?(?: (?:a|your|my|the) (?:book|novel|chapter|article))?(?: for \d+ min\w*)?$/i)) {
    return fill(V.read, { read: is(/ /) ? text.charAt(0).toUpperCase() + text.slice(1) : "Read for a few minutes" });
  }
  if (is(/^(?:write |make up )?(?:a |an |your |my )?(?:short |creative |fictional |scary |funny )*(?:story|creative writing)\b/i)) {
    return fill(V.story, {});
  }
  if (is(/\bhaiku\b/i)) {
    return fill(V.haiku, {});
  }
  if (is(/\bself[- ]portrait\b/i)) {
    return fill(V.selfPortrait, {});
  }
  if (is(/\b(?:about|on) (?:me|myself|yourself|my life|your life|who (?:i am|you are)|(?:my|your) (?:[\w-]+ )?(?:summer|weekend|vacation|break|family|day|hero|pet|dog|cat|friend|hobby|hobbies|goals?|name|culture|memory|holiday|birthday|trip))\b/i) && !is(/\b(?:slides?|slide ?show|presentation|video|poster|front of|speech)\b/i)) {
    return fill(V.personal, {});
  }
  if (is(/\bcurrent events?\b|\bnews article\b/i)) {
    return fill(V.currentEvent, {});
  }
  if (is(/\btime ?line\b/i)) {
    return fill(V.timeline, {});
  }
  if (is(/\blab\b/i) && !is(/\b(?:computer|dog)\b/i)) {
    return fill(V.lab, {});
  }
  if (is(/\b(?:spanish|french|latin|german|italian|chinese|mandarin|japanese|asl|conjugat\w+)\b/i) && !is(/\b(?:history|revolution|essay|project)\b/i)) {
    return fill(is(/\bconjugat|\bverbs?\b/i) ? V.verbs : V.language, {});
  }
  if (is(/^(?:write |make |do )?(?:a |an |your |my )?(?:short )?(?:poem|haiku|poetry)\b/i)) {
    const topic = after(/\b(?:about|on)\s+(.+)$/i, text);
    return !isThing(topic) ? fill(V.poemOpen, {}) : fill(V.poem, { topic });
  }
  if (is(/^(?:journal(?: entry)?\b|how do you feel\b|(?:write )?(?:a )?reflection\b)/i)) {
    return fill(V.journal, {});
  }
  const opinion = after(/\b(?:your|my) opinion (?:on|about|of)\s+(.+)$/i, text) ?? after(/^what do you think (?:about|of)\s+([^?]+)/i, text);
  if (isThing(opinion)) {
    return fill(V.opinion, { topic: opinion });
  }
  const pair = /^(?:compare|contrast|compare and contrast)\s+(.+?)\s+(?:and|with|to|vs\.?)\s+(.+)$/i.exec(text);
  if (pair !== null && isThing(tidy(pair[1])) && isThing(tidy(pair[2]))) {
    return fill(V.compare, { one: tidy(pair[1]), two: tidy(pair[2]) });
  }
  const explain = after(/^(?:explain|describe|define)\s+(.+)$/i, text);
  if (isThing(explain) && isBroad(explain, text)) {
    return fill(V.explain, { topic: explain });
  }

  if (is(/^(?:do you (?:think|agree)|should|is|are|does|do|can|would)\b.*\?/i)) {
    return fill(V.question, {});
  }
  if (is(/\b(?:argue|argument|argumentative|persuasive|persuade|debate)\b/i) && !is(/\b(?:that|about|on|why|whether|against)\s+\w+/i)) {
    return fill(V.argue, {});
  }
  if (is(/\bcompare\b|\bcontrast\b/i) && is(/\bsomething$|\bthings$|contrast(?: essay| paragraph)?$/i)) {
    return fill(V.compareOpen, {});
  }
  if (is(/\bcharacter (?:analysis|sketch|study|essay)$/i)) {
    return fill(V.character, {});
  }
  // Making a thing: what it is for, the smallest version, then one part at a time. "{thing}" is the student's own word.
  const made = /^(?:make|build|create|code|program|develop|write|design|start|do|finish|work on)\s+(?:(?:a|an|my|the|our|your|some)\s+)?(.+)$/i.exec(text);
  const thing = made === null ? null : tidy(made[1].replace(/\s+(?:for|in|with|using|out of|from|about)\s.*$/i, ""));
  if (made !== null && thing !== "" && is(/\b(?:app|apps|website|web ?site|web ?page|software|chat ?bot|browser extension)\b/i) && !is(/\b(?:essay|paper|report|poster|slides|presentation)\b/i) && isThing(thing)) {
    return fill(V.software, { thing });
  }
  if (made !== null && is(/\b(?:video|computer|board|card)? ?game\b/i)) {
    return fill(V.game, {});
  }
  if (is(/^(?:write|make|create|code|finish|do|build)\b.*\b(?:program|script|code|function|algorithm)\b/i) || is(/^code\b/i)) {
    return fill(V.code, {});
  }
  if (is(/^(?:design|plan|do|make|run) (?:an? |my |your )?experiment\b/i)) {
    return fill(V.scienceFair, {});
  }
  if (is(/^(?:plan|organi[sz]e|run|host|start|set up)\b.*\b(?:fundraiser|event|party|trip|club|meeting|fair|sale|drive|team|business)\b/i)) {
    return fill(V.event, {});
  }
  if (/^(?:clean|tidy|organi[sz]e|sort|pack|declutter)\b/i.test(text)) {
    return fill(V.tidyUp, {});
  }
  if (/^learn\s+(?:to |how to )?[\w ]+$/i.test(text) && !is(/\b(?:vocab\w*|words|terms|lines|speech)\b/i)) {
    return fill(V.learn, {});
  }
  if (is(/^(?:apply|sign up|register)\b/i) || is(/\bapplication$/i)) {
    return fill(V.apply, {});
  }
  if (made !== null && is(/^(?:build|design|make|create)\b/i) && isThing(thing) && !is(/\b(?:essay|paper|report|poster|slides?|slide ?show|presentation|video|podcast|movie|speech|model|diorama|timeline|time line|story|poem|list|outline|flash ?cards|cards|notes?|study guide|project|paragraph|budget|plan|schedule|chart|graph|table|experiment|resume|letter|list|test|quiz)\b/i)) {
    return fill(V.build, { thing });
  }
  if (is(/\bscience fair\b/i)) {
    return fill(V.scienceFair, {});
  }
  if (is(/\bpractice\b.*\b(?:band|orchestra|chorus|choir|piano|guitar|violin|trumpet|flute|clarinet|sax\w*|drums?|cello|music|instrument|song|scales|log)\b/i)) {
    return fill(V.music, {});
  }
  if (is(/\b(?:sketch ?book|draw|drawing|sketch|paint|painting|self[- ]portrait|collage|art (?:project|homework|piece))\b/i)) {
    return fill(V.art, {});
  }
  if (is(/^(?:make|build|create|do) (?:a |an |the |my )?(?:3d )?(?:model|diorama)\b/i)) {
    return fill(V.model, {});
  }
  if (is(/\b(?:lost|can't find|cant find|don't have|dont have|forgot)\b/i)) {
    return fill(V.project, {});
  }
  const speech = is(/\b(?:speech|in front of|oral report|public speaking)\b/i);
  const bare = /^(?:do |make |finish |give |create )?(?:a |an |my |the |your )?(?:[\w-]+ )?(presentation|slides|slide ?show|poster|speech)$/i.exec(text);
  if (bare !== null) {
    return fill(/speech/i.test(bare[1]) ? V.speechOpen : V.showOpen, { thing: /poster/i.test(bare[1]) ? "poster" : "slides" });
  }

  const asks = /\b(essay|paper|paragraph|report|project|research|presentation|slides|slide ?show|poster|video|podcast)\b/i.exec(text) ?? /\b(write)\b/i.exec(text);
  const kind = asks?.[1].toLowerCase().replace(" ", "") ?? "";
  if (/^(?:pick|choose) (?:a|any|your) (?:topic|subject)\b/i.test(text) || (/^(?:write |do |finish )?(?:an? |my |the |your )?(?:[\w-]+ ){0,2}(?:essay|paper|report|paragraph)(?: thing)?(?: for [\w ]+)?$/i.test(text))) {
    return fill(V.noTopic, {});
  }
  const topic = after(/\b(?:about|on|research(?!\s+(?:paper|project|report|essay)))\s+(.+)$/i, text);
  if (topic !== null && topic !== "" && REMARK.test(topic) && !SPECIFIC.test(topic)) {
    return /^(?:essay|paper|paragraph)$/.test(kind) ? fill(V.noTopic, {}) : fill(V.unknown, {});
  }
  if (!isThing(topic) || !isBroad(topic, text)) {
    return null;
  }
  const choose = ANY_ONE.test(text) || OPEN_THING.test(topic) ? fill(V.choose, { topic }) : null;
  const plan = speech ? V.speech : /^(?:video|podcast)$/.test(kind) ? V.video : /^(?:essay|paper)$/.test(kind) ? V.essay
    : /^(?:presentation|slides|slideshow|poster)$/.test(kind) ? V.show
      : /^(?:report|research)$/.test(kind) ? V.report
        : /^(?:project|)$/.test(kind) ? V.unclear
          : V.write;
  const filled = fill(plan, { topic: choose ? "it" : topic, thing: /slide|pres/.test(kind) ? "slides" : "poster" });
  return choose ? [...choose, ...filled] : filled;
}

// The last resort for a few words that name no work the app knows ("the volcano thing"), or one job on its own.
// Better than handing the student's own words back as the only step.
export function smallStart(rawText, only = null) {
  if (typeof rawText !== "string" || rawText.length > MOST_LETTERS || !/[a-z]{2}/i.test(rawText) || /[<>]/.test(rawText) || /^\s*(?:[-*•]|\d+[.)])\s/.test(rawText)) {
    return null; // nothing typed, not words, page code, or already written as a list
  }
  const words = String(rawText).trim().split(/\s+/).length;
  if (only === null) {
    return words <= 6 || (words <= MOST_WORDS + 6 && /\b(?:i|im|i'm|my|me|idk)\b/i.test(String(rawText))) ? fill(V.unknown, {}) : null;
  }
  if (words > 9) {
    return null;
  }
  // A remark is not a step: "i need to do the thing for class".
  return only.startsWith("Do this part") || /\b(?:i|im|i'm|me|we|idk|thing|stuff|something)\b/i.test(only) ? fill(V.unknown, {}) : fill(V.oneJob, { job: only });
}
