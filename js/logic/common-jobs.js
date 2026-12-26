// Everyday jobs a student types in a few words: "read the great gatsby", "fix my code", "email my teacher"
// (design/step-maker.md, "Everyday jobs"). Each kind of job has its own plan in step-words.js. The first match wins, so
// the narrower ones come first. {what} is the student's own words for the thing, and is only used when it is short.
import { JOB_WORDS as J } from "./step-words.js";

const WRITING = "(?:essay|paper|report|paragraph|draft|rough draft|story|speech|article|assignment|letter)";
const SUBJECT = "(?:english|history|science|math|biology|bio|chemistry|chem|physics|spanish|french|art|health|civics|social studies|ela|geography|psychology|economics)";
const JOBS = [
  [/^(?:i have |there'?s |i'?ve got )?(?:a lot of|so much|too much|tons of|a ton of) (?:home)?(?:work|stuff|to do|things)\b.*$|^(?:do )?(?:everything|all my (?:home)?work)$|\boverwhelmed\b/i, "tooMuch"],
  [/^(?:write |send )?(?:an? )?(?:e-?mail|message|dm|text)(?: to)? (?:my |the |a )?(?:[\w']+ )?(?:teacher|professor|counselor|coach|boss|principal|mr\.?|ms\.?|mrs\.?|dr\.?)\b.*$/i, "message"],
  [/\bthank(?:s| ?-?you) (?:note|card|letter|e-?mail)s?\b/i, "thanks"],
  [/^write (?:an? |my |the )?(?:[\w-]+ )?letter to .+$/i, "letter"],
  [/^(?:write|make|update|fix|do|finish)?\s*(?:a |my |the )?(?:resume|résumé|cv)$/i, "resume"],
  [/\b(?:college essay|personal statement|common app essay|application essay)\b/i, "collegeEssay"],
  [/^(?:fix|debug|repair)\b.*\b(?:code|program|script|app|website|bugs?|function)\b.*$|^debug\b.*$/i, "fixCode"],
  [new RegExp(`^(?:revise|edit|proofread|fix|improve|rewrite|correct) (?:up )?(?:my |the |an? )?(?:[\\w-]+ )?${WRITING}$`, "i"), "revise"],
  [new RegExp(`^(?:finish|keep working on|continue) (?:writing )?(?:my |the )(?:[\\w-]+ )?${WRITING}$`, "i"), "finishWriting"],
  [/^(?:write |do )?(?:my |the |an? )?(?:rough|first) draft(?: of (?:my|the|an?) [\w-]+)?$/i, "firstDraft"],
  [/^finish (?:my |the |our )(?:[\w-]+ )?(?:slides|slide ?show|poster|presentation|model|diorama|website|drawing|painting)$/i, "finishMaking"],
  [/^(?:write |do |fix )?(?:my |the |an? )?thesis(?: statement)?$/i, "thesis"],
  [/^(?:write |do )?(?:my |the |an? )?intro(?:duction)?(?: paragraph)?$/i, "intro"],
  [/^(?:write |do )?(?:my |the |an? )?(?:conclusion|closing)(?: paragraph)?$/i, "ending"],
  [/\b(?:works cited|bibliography|citations?|reference list)\b/i, "citations"],
  [/^(?:find|get|look for|look up) (?:some |my |more |good |\d+ |a few )*(?:sources|articles|references|evidence)\b.*$/i, "sources"],
  [/^(?:make|do|write|fill out|finish|create)\s+(?:a |my |the )?(?:study guide|review sheet)\b.*$/i, "studyGuide"],
  [/^(?:make|create|do|write)\s+(?:a |some |my |the )?(?:flash ?cards|quizlet|note ?cards)\b.*$/i, "cards"],
  [/^(?:get ready|prepare|prep|study|review)? ?(?:for )?(?:my |the )?(?:finals|midterms|exams)(?: week)?$/i, "finals"],
  [/^(?:get ready|prepare|prep|study|practice|review)? ?(?:for )?(?:my |the |an? )?(?:p?sat|act|ap (?:[\w-]+ )?(?:exam|test)|ged|driver'?s (?:test|license)|permit test|regents|mcas|state test)s?$/i, "bigTest"],
  [/^(?:get ready|prepare|prep|practice|study)(?: for)? (?:my |the |an? )?(?:[\w-]+ )?(?:spelling|vocab(?:ulary)?|geography) (?:bee|words|list)$/i, "memorize", "the word list"],
  [/^(?:get ready|prepare|prep|practice|rehearse)(?: for)? (?:my |the |an? |our )?(?:[\w-]+ )?(?:presentation|speech|talk|slides|oral report)$/i, "rehearse"],
  [/^(?:get ready|prepare|prep|practice|write|do|have)?(?: for)? ?(?:my |the |an? |our )?(?:[\w-]+ )?debate(?: prep)?(?: (?:about|on|over) .+)?$/i, "debate"],
  [/^(?:study|learn|review|practice) (?:my |the )?(?:chapter|ch\.?|unit|lesson|list|week) ?\d+ (?:vocab(?:ulary)?|words|terms)$/i, "cards"],
  [/^(?:study|review|go over) (?:for )?(?:my |the )?((?:chapter|unit|section|lesson|ch\.?) ?\d+|(?:my |the )?notes)$/i, "studyThis"],
  [/^(?:memorize|learn) (?:all )?((?:my |the |a |an |some )?(?:lines|poem|speech|monologue|periodic table|state capitals|capitals|states|countries|presidents|multiplication tables|times tables|formulas?|dates|song|lyrics|verse|preamble|gettysburg address|elements|alphabet)\b.{0,30})$/i, "memorize"],
  [/^memorize (.+)$/i, "memorize"],
  [/^(?:make |write |do )?(?:an? |the )?(?:outline) (?:of |for )?((?:the |my |a )?(?:chapter|ch\.?|unit|section|article|book|reading|textbook|lesson)\b.{0,20})$/i, "outline"],
  [/^(?:write |do |make )?(?:an? |my |the )?outline(?: for (?:my|the|an?) (?:[\w-]+ )?(?:essay|paper|report|speech|project))?$/i, "outlineOwn"],
  [/^(?:summari[sz]e|(?:write |do )?(?:a |the )?summary (?:of|for|on)) (.+)$/i, "summary"],
  [/^(?:take|write|do) (?:\w+ )?notes (?:on|for|about|from|while watching) (.+)$/i, "notes"],
  [/^annotate (.+)$/i, "annotate"],
  [/^(?:type(?: up)?|copy|rewrite|clean up|organi[sz]e) (?:my |the )?(?:[\w-]+ )?notes$/i, "typeNotes"],
  [/^(?:watch|listen to) (.+)$/i, "watch"],
  [/^translate\b.*$/i, "translate"],
  [/^write (?:\w+ )?(?:[\w-]+ )?sentences? (?:in|using|with) (?:\w+ )*(?:spanish|french|latin|german|italian|chinese|mandarin|japanese)\b.*$/i, "sentences"],
  [/^(?:answer|solve|finish|do|work on) (?:the |these|those|my |all the |some )\s*(?:[\w-]+ )?(?:questions|problems|equations|exercises)$/i, "questions"],
  [/\b(?:skit|(?:script|screenplay|dialogue) (?:for|about|of) (?!(?:my |the |a )?(?:code|computer|python|coding)))\b/i, "skit"],
  [/^(?:edit|finish editing|cut) (?:my |the |our |a )?(?:[\w-]+ )?(?:video|podcast|movie|recording|film)$/i, "editVideo"],
  [/^interview (.+)$|^(?:do |conduct |have )?(?:an? |my |the )?interview (?:with|of) (.+)$/i, "interview", "them"],
  [/^(?:write|come up with|make) (?:my |some |the |\d+ )?interview questions$/i, "interviewQuestions"],
  [/^(?:do|make|run|write|give|take) (?:a |my |the )?(?:survey|poll)\b.*$/i, "survey"],
  [/^(?:make|draw|do|create) (?:a |my |the )?(?:[\w-]+ )?(?:graph|chart)\b.*$|^graph (?:my|the) (?:data|results)$/i, "graph"],
  [/^(?:make|draw|do|create|write) (?:a |my |the |our )?family tree$/i, "familyTree"],
  [/^label\b.*$/i, "label"],
  [/^(?:draw|sketch|make|create) (?:a |an |the )?(?:(?:[\w-]+ ){0,2}(?:cycle|cell|diagram|atom|food (?:web|chain)|heart|skeleton|solar system)|map of .+|diagram of .+)$/i, "diagram"],
  [/^(?:make|do|set up|write) (?:a |my |the )?(?:[\w-]+ )?budget$/i, "budget"],
  [/^(?:plan|organi[sz]e) (?:out )?my (?:week|day|time|weekend|month|semester|homework)$|^(?:make|set up|fill out|do|write) (?:a |my |the )?(?:[\w-]+ )?(?:schedule|planner|calendar|to-?do list)$/i, "week"],
  [/^(?:choose|pick|sign up for|select|figure out(?: what| which)?) (?:my |some )?(?:classes|courses|electives|schedule)\b.*$/i, "classes"],
  [/^(?:fill (?:out|in)|complete|do|finish) (?:my |the |an? )?(?:[\w-]+ )?(?:form|forms|fafsa|application|paperwork|registration)$/i, "form"],
  [/^get (?:my |the |a )?(.{3,40}?) signed\b.*$/i, "turnIn"],
  [/^(?:turn in|hand in|submit|return|sign(?! up)|bring(?: in| back)?) (.+)$/i, "turnIn"],
  [/^(?:do |finish )?(?:my |the |some )?(?:chores|laundry|dishes)$/i, "chores"],
  [/^(?:write |do )?(?:a |my |the )?review (?:of|for|on) .+$/i, "review"],
  [/^(?:write |make |do )?(?:a |an |some |my |the )?(?:rap|song|lyrics)(?: for a song)?(?: (?:about|on) (.+))?$/i, "song", "it"],
  [/^(?:run|jog|walk|exercise|work ?out|go to the gym|lift|stretch)\b.*$|^(?:do |get )?(?:\d+ min\w* (?:of )?)?(?:some )?(?:exercise|cardio|push-?ups)$/i, "exercise"],
  [/^(?:do |work on |finish |start )?(?:my |the |a )?(?:senior )?capstone(?: project)?$/i, "bigProject"],
  // Instruments have a plan of their own in vague-asks.js, and sheets of problems are not a skill.
  [/^practice (?!.*\b(?:band|orchestra|chorus|choir|piano|guitar|violin|viola|trumpet|flute|clarinet|sax\w*|drums?|cello|bass|ukulele|music|instrument|song|scales|log|problems?|questions?|test|worksheet|packet)\b).+$/i, "practice"],
  [new RegExp(`^(?:do |write |start |make )?(?:an? |my |the )?${SUBJECT} (?:essay|paper|report)$`, "i"), "classPaper"],
  [/^(?:do|finish|start) (the reading)(?: for .+)?$/i, "readThis"],
  [/^(?:read|finish|finish reading|keep reading|start|start reading) (?:\d+ (?:pages|chapters|minutes) (?:of|in) )((?:my |the |a )?[^\d,.;:?!]+)$/i, "readThis"],
  [/^(?:finish |start |keep |do )?read(?:ing)? ((?!(?:about|and|for|a |an |over|through|more|something|anything|it$|this$|that$)\b)[^\d,.;:?!]+)$/i, "readThis"],
];

// "my book" becomes "your book" inside a step that talks to the student.
function named(words) {
  return words.trim().replace(/\bfor (?:my |the )?(?:[\w-]+ )?class$/i, "").trim().replace(/^my\b/i, "your").replace(/\bmy\b/gi, "your").replace(/^(?:this|these)\b/i, "the");
}

// The steps, or null when it is none of these. text has already been cleaned by vague-asks.js.
export function commonJob(text) {
  if (text.split(" ").length > 10 || /[;\n]|[.!?]\s+\w|,/.test(text)) return null;
  for (const [pattern, plan, usual] of JOBS) {
    const found = pattern.exec(text);
    if (found === null) continue;
    const own = found.slice(1).find((part) => part !== undefined);
    // Two jobs in one ("read it and write a page") are for the step maker, which keeps both.
    if (own !== undefined && /\b(?:and|then) (?:then )?(?:write|answer|take|do|make|complete|finish|fill|draw|find|turn|discuss|post|summari[sz]e|annotate)\b/i.test(own)) return null;
    const what = own === undefined ? usual : named(own);
    const words = J[plan];
    // A bare title reads better as a copy: Get your copy of "to kill a mockingbird".
    const title = plan === "readThis" && !/\b(?:books?|novel|chapters?|article|reading|textbook|pages?|poem|story|stories|play|packet|handout|passage|act|scene|section|unit|lesson|notes|directions|instructions|website|comic|magazine|email|letter)\b/i.test(what);
    if (words.some((line) => line.includes("{what}")) && (what === undefined || what === "" || what.split(" ").length > 7)) return null;
    return words.map((line) => line.replaceAll("{what}", title ? `your copy of "${what}"` : what));
  }
  return null;
}
