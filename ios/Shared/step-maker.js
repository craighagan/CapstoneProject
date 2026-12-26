// Made by scripts/build-ios-steps.mjs from the web app's js/logic. Do not edit by hand.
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
files["step-count"] = (() => {
// The step count the student picks (3, 5 or 8) and the good-step card words (design/step-count-w2.md).
// Pure logic: no browser APIs, so it is tested on its own.
// The count is a guide for how many steps show first, not a limit: Show more steps still adds the rest.

const STEP_COUNTS = [3, 5, 8];
const DEFAULT_PICKED_COUNT = 5;

// Anything that is not 3, 5 or 8 (text, a number from a damaged form, nothing) becomes 5.
function normalizeStepCount(value) {
  const number = typeof value === "string" ? Number(value.trim()) : value;
  return STEP_COUNTS.includes(number) ? number : DEFAULT_PICKED_COUNT;
}

// Fixed words. The card never looks at what the student typed.
const STEP_TIPS_TITLE = "What makes a step easy to start";
const STEP_TIPS_LINES = [
  "It starts with something you do, like read, write, list or find.",
  "It's small enough to begin in about two minutes.",
  "For example: Write down what the question asks for.",
];

// Only a real true counts; a string, a number or nothing means the card is shown.
function normalizeStepTipsHidden(value) {
  return value === true;
}

return { STEP_COUNTS, DEFAULT_PICKED_COUNT, normalizeStepCount, STEP_TIPS_TITLE, STEP_TIPS_LINES, normalizeStepTipsHidden };
})();
files["step-words"] = (() => {
// The words of the steps the step maker can suggest (design/step-maker.md).
// This file is only wording, so Ben can change how a step sounds without touching how it works.
//
// - Words in {curly brackets} are filled in from the student's own assignment.
// - Every line is something the student does. None holds an answer or subject content (AGENTS.md rule 1).

const WORDS = {
  // Reading
  readPart: "Read {what}",
  readSay: "Say what it was about in one sentence",
  readQuotes: "Mark {n} lines you might quote",

  // Problems and questions
  problemFirst: "Try {what}. Then check how it went",
  problemSome: "Do {what}",
  problemStuck: "Mark any you are stuck on to ask about",

  // Essays, papers and written responses
  pickTopic: "Pick your topic. Write two choices, then circle one",
  knowTopic: "Write what you already know about {topic}",
  ownWords: "Write down what the question asks, in your own words",
  findSources: "Find {n} sources and save the links",
  findSomeSources: "Find your sources and save the links",
  listThree: "List 3 things you know or wonder about {topic}",
  pickAngle: "Pick the one you could say the most about",
  thesis: "Write your main point in one sentence (your thesis)",
  mainIdea: "Write your main idea in one sentence",
  firstAnswer: 'Write a first answer to: "{question}"',
  revise: "Revise it, then make your final copy",
  asWritten: 'Do this part: "{what}"',
  outline: "Outline it: one line for each paragraph",
  draftOne: "Draft one body paragraph",
  draftRest: "Draft the rest",
  draftRestLength: "Draft the rest ({length} in all)",

  // Document-based questions
  judge: "Underline what the question asks you to judge",
  documents: "Read the documents and mark the ones you might use",
  matchDocuments: "Match at least {n} documents to your points",

  // Stories and personal narratives
  moments: "Jot down three moments you could write about, then pick one",
  inOrder: "List what happened, in order",
  draftMiddle: "Draft the middle part first",

  // Lab reports
  labNotes: "Get your lab notes and data in one place",
  partDraft: "Draft the {part}",
  partMake: "Make the {part}",

  // Slides, posters and videos
  groupParts: "Decide with your group who does which part",
  findFacts: "Find facts for: {parts}",
  listNeeds: "List what the {thing} should show",
  listAbout: "List what the {thing} should show about {topic}",
  sketch: "Sketch the layout on paper",
  slideTitles: "Write a title for each slide",
  build: "Build the {thing}",
  practice: "Practice out loud once",
  practiceTimed: "Practice out loud once and time it ({n} minutes)",
  videoPlan: "Write a short plan: what happens in each part",
  videoTest: "Record one part as a test",
  videoRest: "Record the rest",

  // Studying for a test
  define: "Write what each term means: {what}",
  lookOver: "Look over your notes on {topic}",
  topics: "List the topics for the {test}",
  topicsOn: "List the topics for the {test} on {topic}",
  explainOne: "Explain {topic} without your notes",
  practiceOne: "Practice this: {topic}",
  explainTopics: "Try to explain each topic without your notes",
  reviewMissed: "Review only the ones you missed",
  cards: "Make cards for {what}",
  quizCards: "Quiz yourself without looking. Set aside the ones you miss",

  // The end
  checkFor: "Check it for: {details}",
  checkWork: "Check it against what your assignment says",
  turnIn: "Turn it in",
};

const CHOICE_LINE = "Your assignment gives you a choice. Which one are you doing?";
// Shown in bold at the top of suggested steps, the same words in both apps (Swift: Words.madeByAI, Words.madeWithoutAI).
const BY_AI = "Made by AI";
const WITHOUT_AI = "Made without AI";
const SOME_AI = "Some steps are from AI"; // the student took an idea into their own list
const MADE_LINE = "These use words from your assignment. Change anything you like.";

// The doing word put in front of a job the teacher wrote without one ("note cards" becomes "Make: note cards").
// The first match wins. The words on the left are looked for in the job.
const DOING_WORDS = [
  [/\bsources? of error\b/i, "Write about"],
  [/\b(?:role|planning|cover|info|fact|character|reflection|data|prep) sheet\b/i, "Write"],
  [/^(?:\d+|one|two|three|four|five|some)?\s*(?:[a-z-]+\s){0,3}questions\b(?!\s*(?:#|\d))/i, "Write"],
  [/\b(?:note ?cards?|flash ?cards?|index cards?|cards)\b/i, "Make"],
  [/\b(?:peer|writing|teacher)?\s*(?:conference|check-?in|meeting|review day)\b/i, "Get ready for the"],
  [/\b(?:presentation|seminar|debate|demo|discussion|speech|interview|performance|gallery walk|critique)\b/i, "Get ready for the"],
  [/\b(?:scales?|measures?|monologue|routine|playing test)\b/i, "Practice"],
  [/\b(?:study guide|worksheets?|wksht|ws|wb|packet|pkt|workbook|exercises?|activit(?:y|ies)|problems?|proofs?|ixl|khan|delta ?math|quizlet|desmos|edpuzzle|duolingo|skills?|frqs?|mc|modules?|lesson|odds?|evens?|questions?|corrections?|survey|quiz(?:let)?|assessment|set)\b/i, "Do"],
  [/\b(?:soapstone|graphic organi[sz]er|venn diagram|kwl|cornell notes|t-chart)\b/i, "Fill out the"],
  [/\b(?:efficiency|ratio|percent (?:error|yield)|slope|mean|median|averages?)\b/i, "Work out the"],
  [/\b(?:evidence|materials|supplies)\b/i, "Gather"],
  [/\b(?:workouts?|laps|reps|stretches|warm-?ups?)\b/i, "Do"],
  [/\b(?:decision matrix|spreadsheet|budget)\b/i, "Make"],
  [/\b(?:goals?|artist(?:'s)? statement)\b/i, "Write"],
  [/\b(?:passages?|quotes?|quotations?)\b/i, "Mark"],
  [/\b(?:sources?|articles? to use|examples?|images?|pictures?)\b/i, "Find"],
  [/\b(?:poster|model|map|graphs?|tables?|charts?|diagrams?|slides?|slideshow|timeline|dictionary|drawings?|sketch(?:es)?|collage|mask|menu|brochure|flyer|logo|prototype|playlist|cover|scrapbook|storyboard|website|video|podcast|recording)\b/i, "Make"],
  [/\b(?:scales?|measures?|lines|monologue|song|scene|pronunciation|routine|piece)\b/i, "Practice"],
  [/\b(?:chapters?|ch\b|(?:pages?|pgs?|pp?)\.?\s*\d|article|reading|novel|textbook|act\b)(?!.*\b(?:outline|notes|summary)\b)/i, "Read"],
  [/\b(?:essay|paper|paragraphs?|reflection|response|statement|summary|journal|log|entr(?:y|ies)|annotations?|bibliography|conclusion|introduction|hypothesis|analysis|claim|thesis|outline|draft|script|letter|report|notes?|sentences?|post|proposal|topic|function|method|constructor|caption|title|plan|definition|abstract|conclusions?|procedure|purpose|results|discussion)\b/i, "Write"],
  // "Rectangle class" is code to write. "end of class" is a time.
  [/^(?!.*\b(?:of|in|this|next|for|after|before|during|by|our|to) class\b).*\bclass\b/i, "Write"],
  [/\b(?:signature|signed|permission|form)\b/i, "Get"],
];

// Shown with the steps for a vague ask, so the student knows what would make them better.
// The kind of work was clear from a few words.
const SHORT_LINE = "Starting steps from what you typed. If your teacher gave more details, paste them too for better steps.";
const VAGUE_LINE = "There wasn't much to go on. If your teacher gave more details, paste them too for better steps.";

// Steps for asks that say almost nothing (vague-asks.js). Each list starts with something small enough to do without a
// plan. The first ones matter most: the rest wait under "Show more steps" when the student picked fewer.
const DRAFT = ["Write 3 reasons or examples that back it up", "Write one paragraph. It can be messy", "Write the rest", "Read it once and fix one thing"];
const LIST_AND_PICK = ["List 3 things you know or wonder about {topic}", "Pick the one you could say the most about"];
const VAGUE_WORDS = {
  essay: [...LIST_AND_PICK, "Write your main point about it in one sentence", ...DRAFT],
  noTopic: ["List 3 things you like, or that bother you", "Pick the one you could say the most about", "Write your main point about it in one sentence", ...DRAFT],
  write: [...LIST_AND_PICK, "Write one sentence about it", "Add two sentences that say more, or give an example", "Read it once and fix one thing"],
  show: [...LIST_AND_PICK, "Find 3 facts about it and save where you got them", "Decide what goes where on the {thing}", "Make the {thing}", "Say it out loud once, as if to a friend"],
  report: ["Write 3 questions you have about {topic}", "Find one good source and save the link", "Write what it says about each question, in your own words", "Find a second source for anything missing", "Write one short paragraph for each question", "Read it once and fix one thing"],
  unclear: ["Check what you have to make: a poster, slides, a paper or something else", ...LIST_AND_PICK, "Find 3 facts about it and save where you got them", "Make a rough version", "Fix the part that needs it most"],
  choose: ["You get to pick here ({topic}). Write down two ideas", "Circle one. Either is fine"],
  opinion: ["Finish this sentence: I think {topic} is...", "Write two reasons why", "Write one thing someone who disagrees would say", "Put it together in one paragraph", "Read it once and fix one thing"],
  compare: ["List 3 things about {one}", "List 3 things about {two}", "Circle what is the same. Underline what is different", "Write one sentence about what is the same", "Write one sentence about what is different", "Add an example to each"],
  explain: ["Write what you already know about {topic}, even if it is only a few words", "Look up the part you are least sure of", "Explain it in two sentences, as if to a younger kid", "Add one example"],
  story: ["Write down who it is about and where they are", "Write one problem that person has", "Write how it ends, in one sentence", "Write the part with the problem first", "Write the beginning and the end", "Read it once and fix one thing"],
  poem: ["Write 5 words that make you think of {topic}", "Pick the best one and write a line with it", "Write 3 more lines. They don't have to rhyme unless your teacher said so", "Read it out loud and change one word"],
  poemOpen: ["Look around and pick one thing you can see", "Write 5 words about it", "Pick the best one and write a line with it", "Write 3 more lines. They don't have to rhyme unless your teacher said so", "Read it out loud and change one word"],
  journal: ["Write the first sentence that comes to mind", "Add one thing that happened", "Add why it matters to you"],
  bookReport: ["Write the title, the author and who it is about", "Write what happens, in 3 sentences", "Pick one part you remember and write why", "Write whether you would tell a friend to read it, and why", "Put it together and read it once"],
  readAndWrite: ["Pick a book and get it in front of you", "Read the first few pages", "Write what happened in one sentence", "Keep reading, one sentence after each part", "Pick one part you remember and write why"],
  read: ["Get what you are reading and find your place", "{read}", "Say what happened in one sentence"],
  homework: ["Find what was assigned: check Canvas, your notes, or ask someone in the class", "Open it and read only the first part", "Do the first one", "Do the next two", "Mark any you are stuck on to ask about"],
  sheet: ["Get the {thing} and find the first part that isn't done", "Do the first one", "Do the next two", "Skip any you are stuck on, and mark them to ask about", "Finish the rest"],
  project: ["Find the directions, or ask someone in the class for them", "Write what is already done, even if it is nothing yet", "List what is left", "Do the smallest one", "Pick the next one"],
  missing: ["List everything that is missing. Canvas shows most of it", "Mark the ones you can still get credit for", "Start with the quickest one", "Turn that one in", "Pick the next one"],
  test: ["Find out what is on the {test}: check Canvas, your notes, or ask someone in the class", "List the topics", "Mark the one you know least", "Look over your notes on that one", "Explain it out loud without looking", "Do the same with the next topic"],
  study: ["Pick one class to study for", "Get your notes for it in front of you", "Pick the part you know least", "Read it over once", "Explain it out loud without looking"],
  vocab: ["Get the word list in front of you", "Pick 5 words", "Make a card for each one", "Quiz yourself without looking. Set aside the ones you miss", "Do 5 more"],
  question: ["Write yes, no or it depends", "Write two reasons why", "Write one thing someone who disagrees would say", "Put it together in one paragraph", "Read it once and fix one thing"],
  argue: ["List 3 things people disagree about that you care about", "Pick one, and pick a side", "Write your side in one sentence", "Write 3 reasons or examples that back it up", "Write one thing the other side would say", "Write one paragraph. It can be messy", "Write the rest"],
  compareOpen: ["Pick two things that have something in common", "List 3 things about the first", "List 3 things about the second", "Circle what is the same. Underline what is different", "Write one sentence about each", "Add an example to each"],
  character: ["Pick one character", "Write 3 things that character does", "Write what each one shows about them", "Find a line from the book for the best one", "Write one paragraph. It can be messy", "Write the rest"],
  scienceFair: ["Write 3 questions you could test", "Pick one you could test with things you can get", "Write what you think will happen", "List what you need", "Ask your teacher if the plan is OK", "Do one test run"],
  music: ["Get your instrument or music out", "Play or sing it once, however it goes", "Pick the hardest bit and do it slowly 3 times", "Do it all once more", "Write down what you did today"],
  art: ["Pick something you can see, or a picture to work from", "Do a quick rough sketch. It can be bad", "Pick what you like in it and do it again, slower", "Add the details", "Check what your teacher asked for"],
  model: ["Check what it has to show", "Sketch it and label the parts", "List what you need to build it", "Make the easiest part first", "Make the rest"],
  speech: [...LIST_AND_PICK, "Write 3 things to say about it", "Write your first sentence, word for word", "Say it out loud once", "Say it again and time it"],
  speechOpen: ["List 3 things you like, or that bother you", "Pick the one you could say the most about", "Write 3 things to say about it", "Write your first sentence, word for word", "Say it out loud once", "Say it again and time it"],
  showOpen: ["Check what it has to be about. If you can choose, list 3 things you like", "Pick the one you could say the most about", "Find 3 facts about it and save where you got them", "Decide what goes where on the {thing}", "Make the {thing}", "Say it out loud once, as if to a friend"],
  software: ["Finish this sentence: my {thing} helps someone to...", "List 3 things it should do. Circle the one it can't work without", "Draw the first screen on paper", "Find out what you need to build it, or ask someone who has made one", "Build only that first screen, even if it does nothing yet", "Make the one circled thing work", "Ask someone to try it, and watch where they get stuck", "Fix one thing you saw"],
  game: ["Finish this sentence: you win when...", "Write the one thing the player does over and over", "Draw it on paper", "Try it on paper with someone", "Make only that one thing work", "Let someone play it, and watch where they get stuck", "Fix one thing you saw"],
  code: ["Write what goes in and what should come out", "Do one small example by hand, on paper", "Write the steps you did, in plain words", "Turn the first step into code and run it", "Add one step at a time. Run it after each", "Try an odd case and see what happens"],
  video: [...LIST_AND_PICK, "Write what happens at the start, the middle and the end", "Record a few seconds as a test", "Record the rest", "Watch it once and fix one thing"],
  build: ["Write what the {thing} has to do or show", "Sketch it and label the parts", "List what you need and mark what you already have", "Make the easiest part first", "Put the parts together", "Test it, then fix one thing"],
  tidyUp: ["Pick one small spot to start with", "Take out anything that is trash", "Make two piles: keep here, goes somewhere else", "Put away the pile that goes somewhere else", "Pick the next spot, or stop here"],
  learn: ["Write the one thing you want to be able to do first", "Find one lesson or person that shows it", "Try it for a few minutes, slowly", "Write down the part that was hardest", "Do only that part 3 times"],
  apply: ["Find the application and write down the date it is due", "List everything it asks for", "Mark what you already have", "Fill in the easy parts: your name, your school", "Ask today for anything another person has to give you", "Start the hardest part with one messy sentence"],
  event: ["Write what it is for, in one sentence", "Pick a date and a place that could work", "List everything that has to happen before then", "Mark who could do each one", "Do the one that others are waiting for"],
  oneJob: ["Write one sentence: what will be true when it is finished?", "List everything you can think of that it needs", "Circle the one you could do in ten minutes", "Do that one", "Pick the next one"],
  unknown: ["Write what you know about it: which class, what to make, when it is due", "Find the directions: check Canvas, your notes, or ask someone in the class", "Do the smallest part you can see", "Mark anything you are stuck on to ask about"],
  confused: ["Find the first line or problem that stops making sense, and mark it", "Look for one like it in your notes or the book", "Write a question about it: I don't get why...", "Ask your teacher or someone in the class that question", "Do one that you do understand while you wait"],
  group: ["Write down which part is yours", "Send your group one short message: what you are doing, and what you need", "Do your own part first", "Tell your teacher soon if nobody answers", "Put the parts together"],
  noMaterials: ["Check whether it is on Canvas", "Ask someone in the class to send you a photo of it", "Send your teacher a short message that says what you need", "Do any part you can without it"],
  haiku: ["Go to a window and pick one thing you see", "Write 3 words about how it looks, sounds or feels", "Write three short lines about it", "Count the beats: 5, then 7, then 5. Swap words until it fits"],
  selfPortrait: ["Get a mirror or a photo of yourself", "Write 3 things about you that you'd want people to see", "Draw the big shapes first, lightly", "Add one thing that shows what you wrote", "Add the details"],
  personal: ["Write down 3 moments or facts that come to mind", "Pick the one you remember best", "Write what you saw, heard or felt", "Write why it matters to you, in one sentence", "Put it together and read it once"],
  currentEvent: ["Open a news site your teacher allows", "Pick one story you'd want to tell someone about", "Save the link", "Write who, what, where and when", "Write one sentence about why it matters"],
  timeline: ["Check what it has to cover, and how many dates", "List the events you already know", "Look up the date for each one", "Put them in order", "Draw the line and add them"],
  lab: ["Get your lab notes and data in front of you", "Check what is left to do", "Write what you did, in order", "Put your numbers in a table", "Write what you found, in two sentences"],
  verbs: ["Get the list of verbs or your chart in front of you", "Do one verb while looking at the chart", "Do the next one without looking, then check", "Mark any ending you missed", "Do 3 more"],
  language: ["Get the page or your notes in front of you", "Read it once and mark words you don't know", "Look up only those", "Do the first part", "Say your answers out loud once"],
};

// The kinds of work a short ask can be (short-ask.js), and the words on the buttons that switch between them.
const KIND_CHIPS = {
  write: "Write", research: "Research", read: "Read", problems: "Problems", study: "Study", make: "Make", fix: "Fix", present: "Present",
  plan: "Plan", creative: "Story or poem", admin: "Catch up", unclear: "Find directions",
};
const SWITCH_LINE = "Not quite? Switch to:";

// Steps for a kind of work when nothing narrower fits. Same rules as above.
const KIND_WORDS = {
  write: ["Write what it has to say or answer, in your own words", "List 3 things you could say about it", "Circle the one you could say the most about", "Write one paragraph about it. It can be messy", "Write the rest", "Read it once and fix one thing"],
  dbq: ["Underline what the question asks you to judge", "Read the documents and mark the 2 or 3 you understand best", "Write your main point in one sentence", "Write one paragraph that uses those documents", "Write the rest", "Read it once and fix one thing"],
  read: ["Get what you are reading and find your place", "Read or watch the first small part", "Say what it was about in one sentence", "Do the same with the next part", "Write down one question you have"],
  problems: ["Open it and find the easiest one", "Do that one", "Do the next two", "Skip any you are stuck on, and mark them to ask about", "Check one of them a different way"],
  study: ["List what it covers. Check your notes or ask if you're not sure", "Mark the part you know least", "Look over your notes on that part", "Explain it out loud without looking", "Check what you missed", "Do the same with the next part"],
  studyTopic: ["Write what you already know about {topic}, without looking", "Check your notes and mark what you missed", "Try one problem or question on it", "Explain it out loud, as if to a friend", "Go over only the parts you missed"],
  cheatSheet: ["Get your notes, and check what the test covers", "Star the things you forget most", "Write those down first, in your own words and as short as you can", "Add one tiny example next to each", "Cover the sheet and see what you remember", "Add only what you missed"],
  make: ["Check what it has to show or include", "Sketch it quickly on paper", "List what you need for it", "Make the easiest part first", "Make the rest", "Check it against what was asked"],
  podcast: ["Write what it is about, in one sentence", "List what happens at the start, the middle and the end", "Record a short test and listen to it", "Record the first part", "Record the rest", "Listen once and fix one thing"],
  comic: ["Write what happens, in 3 or 4 short lines", "Draw one box for each line", "Sketch stick figures in each box first", "Add the words people say or think", "Go over the lines you want to keep"],
  fix: ["Say exactly what goes wrong, in one sentence", "Find the first spot where it goes wrong", "Change one thing there", "Try it again and write down what happened", "Still stuck? Show someone what you tried"],
  corrections: ["Get the test and mark the ones you missed", "Pick one and find where it went wrong", "Look for one like it in your notes", "Do it again without looking at your old work", "Do the next one the same way"],
  creative: ["Pick one person, place or thing to start from", "Write 5 quick words about it", "Write the part you can see best first. It can be messy", "Write what comes before and after it", "Read it out loud and change one thing"],
  creativeWords: ["Get the word list and circle 3 words you like", "Think of one person, place or thing those words could fit", "Write one messy sentence with the first word", "Add the other two, then as many as you need", "Read it out loud and change one thing"],
  venn: ["Draw two circles that overlap, and name them", "Put what is the same in the middle and the rest on each side", "Check it against what was asked"],
  partner: ["Decide together who does which part"],
  pickOne: ["Write down two you could pick", "Circle one. Either is fine"],
  pickTopic: ["Check if there is a list you have to pick from", "List 3 things you like, or that bother you", "Pick the one you could say the most about", "Write one question you have about it"],
  afterTopic: ["Write your main point about it in one sentence", ...DRAFT],
  newToIt: ["Look over your notes or the book on it for five minutes", "Write down the one part that confuses you most, to ask about"],
};

// Everyday jobs (common-jobs.js). Same rules as above: the first step is small, and nothing here does the student's
// thinking. {what} is the student's own words for the thing.
const JOB_WORDS = {
  tooMuch: ["Write down everything you have to do. Don't sort it yet", "Mark the one that is due first", "Pick one small piece of it", "Do only that piece", "Cross it off, then pick the next one"],
  message: ["Write the one thing you need, in a few words", "Turn that into your first sentence", "Add one sentence about why", "Say thank you and put your name", "Read it once, then send it"],
  thanks: ["Write what they did or gave you", "Write how it helped, or how you felt", "Put it in two or three sentences", "Sign it and send it"],
  letter: ["Write the one thing you most want to say, in a few words", "Write one or two reasons, or an example", "Write what you would like to happen, if anything", "Put it in order: hello, your point, your reasons, goodbye", "Read it out loud and fix one thing"],
  resume: ["List everything you have done: jobs, clubs, helping out, projects", "Mark the ones that fit what you want it for", "Write one line for each: what you did", "Add your name, your school and how to reach you", "Ask someone to read it"],
  collegeEssay: ["Find the question it has to answer", "Write down 3 small moments that say something about you", "Pick the one you remember best", "Write what you saw, heard or felt", "Write what it shows about you, in one sentence", "Write one paragraph. It can be messy", "Ask someone you trust to read it"],
  fixCode: ["Run it and write down exactly what goes wrong", "Find the last spot where it still does the right thing", "Look at one small piece after that", "Change one thing, then run it again", "Still stuck? Show someone the exact error and what you tried"],
  revise: ["Read it out loud and mark every spot where you trip", "Check it against the directions or the rubric", "Fix the biggest thing first", "Check that each paragraph makes one point", "Read it once more for spelling and small slips"],
  finishMaking: ["Get out what you have and look at it once", "Write a short list of what is missing", "Do the quickest thing on the list", "Do the next one", "Look at it all once more and fix one thing"],
  practice: ["Pick one small part to work on", "Do it slowly 3 times", "Do it 5 more times at your normal speed", "Try the whole thing once", "Write down what got better, or what to try next"],
  finishWriting: ["Open it and read what you have", "Write a short list of what is missing", "Write the easiest missing part. It can be messy", "Do the next missing part", "Read it once and fix one thing"],
  firstDraft: ["Write your main point in one sentence", "List 3 things you want to say about it", "Write about the easiest one. It can be messy", "Write about the next one", "Add a beginning and an end last"],
  thesis: ["Write what your paper is about, in a few words", "Write what you think about it, in one messy sentence", "Check: could someone disagree with it? If not, say more", "Add why, in a few words", "Write it again, shorter"],
  intro: ["Find your main point. No main point yet? Write one messy sentence", "Write what a reader needs to know first, in 1 or 2 sentences", "Write one sentence to open with", "Put them in order: opening, what they need to know, main point", "Read it out loud and change one thing"],
  ending: ["Read only the first sentence of each paragraph you wrote", "Say your main point again in new words", "Write why it matters, in one sentence", "Put those together in 3 or 4 sentences", "Read it out loud and change one thing"],
  citations: ["List every source you used", "Check which style your teacher wants, such as MLA", "Do one source: who made it, its title, where it is from, the date", "Do the rest the same way", "Put them in the order that style asks for"],
  sources: ["Write your topic as a question", "Search once and open 3 that look useful", "Check who made each one, and when", "Save the link for the ones you keep", "Write one line about what each one says"],
  studyGuide: ["List the topics that will be on it", "Pick one and write what you know without looking", "Check your notes and add what you missed", "Do the next topic", "Star the ones to study most"],
  cards: ["Get your notes or your word list", "Pick 5 things you need to know", "Put the word or question on one side and the answer on the other", "Quiz yourself without looking. Set aside the ones you miss", "Make 5 more"],
  finals: ["List every test you have and its date", "Star the one you are most worried about", "Find out what is on it: check Canvas, your notes, or ask someone in the class", "List its topics and mark the one you know least", "Study only that one for a few minutes", "Pick a time for the next one"],
  bigTest: ["Find one practice test, or a list of what is on it", "Try a few questions to see how it feels", "Mark the kind you missed most", "Practice only that kind", "Pick a time for the next try"],
  rehearse: ["Write the 3 things you most want people to hear", "Say it out loud once, however it goes", "Mark the spot where you got stuck", "Practice only that spot", "Say it all again and time it", "Ask someone to listen"],
  debate: ["Find out which side you have, or pick one", "Write your side in one sentence", "Write 3 reasons that back it up", "Find a fact for each one and save where you got it", "Write what the other side will say, and what you would answer", "Say it out loud once"],
  studyThis: ["Get {what} in front of you", "Look at the headings and say what you remember about each", "Mark the ones you couldn't", "Read only those parts", "Say them again without looking"],
  memorize: ["Get {what} in front of you", "Pick a small piece: 5 things, or the first few lines", "Look at it, cover it, then say or write it", "Check, and mark the ones you missed", "Do those again, then add the next small piece", "Go over it all once more later today or tomorrow"],
  outline: ["Look through {what} at the headings and bold words", "Write each heading on its own line", "Under the first one, write 2 or 3 main points in your own words", "Do the next one", "Read it over and see what is missing"],
  outlineOwn: ["Write your main point in one sentence", "List everything you could say about it", "Circle the best 3", "Put them in an order that makes sense", "Under each one, write a fact or an example"],
  summary: ["Go through the first part of {what}", "Write what it said or what happened, in one sentence", "Do the same for each part", "Put your sentences together", "Take out anything that isn't a main point"],
  notes: ["Get {what} and a page to write on", "Go through the first small part", "Write 2 or 3 things from it in your own words", "Do the next part the same way", "Circle anything you don't get, to ask about"],
  annotate: ["Read the first paragraph of {what}", "Mark one thing that seems important", "Write a few words next to it about why", "Do the same for the next paragraph", "Put a ? by anything that doesn't make sense"],
  typeNotes: ["Get the notes and open a blank page", "Do the first page only", "Mark anything you can't read or don't get", "Do the next page", "Write one line at the top: what this is about"],
  watch: ["Find {what} and get a page to write on", "Watch or listen for a few minutes, then pause", "Write one thing it said", "Keep going. Pause to write one thing each time", "Write the main idea in one sentence"],
  translate: ["Read it once to get the main idea", "Mark the words you don't know", "Look up only those", "Do one sentence at a time", "Read it back and fix what sounds odd"],
  sentences: ["Look over the words or verbs you are practicing", "Write one short sentence", "Check the verb ending", "Write the next one", "Read them all out loud"],
  questions: ["Read all of them once", "Do the one you are surest about", "Do the next two", "For any you skipped, find the page or notes that could help", "Mark any you are stuck on to ask about"],
  skit: ["Write who is in it and where they are", "Write what goes wrong, or what they want", "Write what happens first, next and last, one line each", "Write what they say in the first part", "Write the rest", "Read it out loud with someone"],
  editVideo: ["Watch or listen once and write down what to fix", "Put the parts in order", "Cut what you don't need", "Check that every part can be heard", "Go through it once more and fix one thing"],
  interview: ["Write the one thing you most want to find out", "Write 5 questions that can't be answered with yes or no", "Ask {what} for a good time", "Get something to write on. Ask first if you want to record", "Afterward, write 3 things you want to remember"],
  interviewQuestions: ["Write the one thing you most want to find out", "Write 5 questions about it. They can be messy", "Change any that could be answered with yes or no", "Put the easy ones first", "Try them on someone"],
  survey: ["Write the one thing you want to find out", "Write 3 to 5 short questions", "Try it on one person and fix what confused them", "Ask everyone else", "Count the answers", "Write one sentence about what you found"],
  graph: ["Get your numbers in front of you", "Decide what goes along the bottom and what goes up the side", "Draw both lines and label them", "Put the numbers in", "Write one sentence about what it shows"],
  familyTree: ["Write down the names you know", "Ask someone in your family about the ones you don't", "Sketch who goes where, roughly", "Draw it neatly and add the names", "Add one fact or story for someone on it"],
  label: ["Get the picture, or draw a rough one", "Label the parts you already know", "Look up the rest, one at a time", "Check the spelling", "Cover the labels and see what you remember"],
  diagram: ["Find a picture or your notes to work from", "Draw the big parts first, roughly", "Add the smaller parts and any arrows", "Label each part", "Check it against your notes"],
  budget: ["Write down how much money you get, and how often", "List what you spend it on. Guesses are fine", "Add up each side and compare", "Pick one thing to change", "Pick a day to look at it again"],
  week: ["Write down everything that is due or happening", "Put in the things that have a set time", "Star the one that matters most", "Give it a time and a place", "Leave some space empty", "Look at it again tomorrow"],
  classes: ["Find the list of what you have to take", "Mark what you have already done", "List 3 you would like to try", "Ask a teacher or counselor about any you're not sure of", "Fill in your choices"],
  form: ["Open it and look at what it asks for", "Fill in what you know right now", "List what you have to look up or ask for", "Ask for those today", "Check it, then send it in"],
  turnIn: ["Find {what} and put everything where you will see it", "Check if it needs a name, a signature or anything else", "Get that today", "Put it in your bag, or turn it in online"],
  chores: ["List them, or pick one you can see", "Start with the quickest one", "Do that one all the way", "Pick the next one, or stop here"],
  review: ["Write what it is, in one sentence", "Write 2 things that were good", "Write 1 thing that could be better", "Write who would like it", "Put it together and read it once"],
  song: ["List 5 words or facts about {what}", "Mark two that sound good together", "Write one line with each", "Write two more lines", "Say it out loud to a beat and change one word"],
  exercise: ["Put on what you need", "Do the first two minutes, easy", "Keep going, or slow down for a bit", "Stop when you planned to", "Write down what you did"],
  bigProject: ["Write what it has to be when it is finished, in one sentence", "Find the directions and mark what is due first", "List what is left for that one part", "Do the smallest thing on the list", "Write down one question to ask your teacher"],
  classPaper: ["Find what it has to be about: check Canvas, your notes, or ask someone in the class", "If you can choose, list 3 things from class you remember", "Pick the one you could say the most about", "Write your main point about it in one sentence", ...DRAFT],
  readThis: ["Get {what} and find your place", "Read the first few pages, then stop", "Say what happened or what it said, in one sentence", "Keep reading. Stop to do that after each part", "Mark where you stopped and pick when to go on"],
};

return { WORDS, CHOICE_LINE, BY_AI, WITHOUT_AI, SOME_AI, MADE_LINE, DOING_WORDS, SHORT_LINE, VAGUE_LINE, VAGUE_WORDS, KIND_CHIPS, SWITCH_LINE, KIND_WORDS, JOB_WORDS };
})();
files["line-sorter-weights"] = (() => {
// Made by training on lines of made-up assignments; do not edit by hand (design/step-maker.md, "Training the line sorter").
// Whole numbers from -127 to 127, three for each word bucket: job, detail, info. Packed as text so the page needs no other file.
const BUCKETS = 65536;
const SCALE = 0.021296;
const PACKED =
  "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";

function unpack(packed) {
  const bytes = atob(packed);
  const numbers = new Int8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    numbers[i] = (bytes.charCodeAt(i) << 24) >> 24;
  }
  return numbers;
}

const WEIGHTS = unpack(PACKED);

return { BUCKETS, SCALE, WEIGHTS };
})();
files["assignment-lines"] = (() => {
// Cuts a pasted assignment into pieces: one sentence, or one bullet or line (design/step-maker.md).
// Pure logic: no browser APIs. No regex lookbehind: older iPhones cannot parse it.

const MAX_TEXT = 6000;
const MAX_PIECES = 80;

// Menu words and buttons that come along when a class page is copied. A whole line must match.
const PAGE_LINE = new RegExp(
  "^(?:home|modules|grades|dashboard|courses|assignments?|people|announcements|syllabus|calendar|inbox|help|log ?(?:in|out)|sign (?:in|out)|search|menu|account|" +
    "skip to (?:main )?content|class comments?|private comments?|add (?:a )?(?:class|private)? ?comments?.*|your work|\\+? ?add or create|mark as done|open assignment|view (?:instructions|rubric|details)|" +
    "(?:reply|forward|reply all|print|share)(?: (?:reply|forward|reply all|print|share))*|turned in|assigned|missing|submitted|graded|stream|classwork|next|previous|reply|search entries or author|unread|submit(?: assignment)?|start assignment|file types?.*|" +
    "submitting an? .*|\\[?attachment.*|available (?:until|after|from).*|allowed attempts.*|attempts?.*|no due date|posted (?:by|on)?.*|edited .*|turned in \\d+.*|\\d+ (?:class )?comments?)[.…:]*$",
  "i",
);
const BREADCRUMB = /\s[>|›]\s.*\s?[>|›]?|^\s*home\s*[>|›]/i;
const BULLET = /^(?:[-–—*•◦▪●○‣·☐□✓]+|\(?\d{1,2}[.)](?!\d)|\(?[a-h][.)])\s*(?=\S)/i;
const SHORT_FORM = /(?:^|[\s(])(?:p|pp|pg|pgs|ch|chp|sec|no|vs|e\.g|i\.e|etc|mr|ms|mrs|dr|st|approx|act|ex|min|max|sent|wds|ex|[A-Z])\.$/i;
const WEB = /\.(?:com|org|edu|net|io|gov|pdf|docx?|pptx?|xlsx?|py|java|html?)\b/i;

function tidy(text) {
  return String(text).replace(/\s+/g, " ").replace(/^[\s,;:.\-–—•*_~+]+|[\s,;:.!_*~]+$/g, "");
}

// A line that carries on the one before it (text from a photo, or an email with short lines).
function carriesOn(before, line, wrapped) {
  return before.length > (wrapped ? 20 : 60) && !/^[a-z/ ]{2,20}:/.test(line) && !BULLET.test(before) && !/[.!?:;]$/.test(before) && /^[a-z(]/.test(line) && !BULLET.test(line);
}

function sentencesOf(line) {
  const spaced = line.replace(/([a-z)]{2,})([.!?:])([a-z]{3,})/g, (all, a, mark, b) => (WEB.test(all) ? all : `${a}${mark} ${b}`));
  const parts = [];
  const end = /[.!?]+["”)]?\s+(?=\S)/g;
  let start = 0;
  let match = end.exec(spaced);
  while (match !== null) {
    const head = spaced.slice(start, match.index + 1);
    const next = spaced.slice(match.index + match[0].length);
    if (!SHORT_FORM.test(head) && !/^\.\.\.?\s+[a-z]/.test(match[0] + next) && !/^\d/.test(next.slice(0, 1) && /\bno\.$/i.test(head) ? next : "")) {
      parts.push(spaced.slice(start, match.index + match[0].trimEnd().length));
      start = match.index + match[0].length;
    }
    match = end.exec(spaced);
  }
  parts.push(spaced.slice(start));
  return parts;
}

// "(A) make a poster, or (B) record a video" and "1) Read 2) Write" on one line: each marked part on its own.
function markedParts(line) {
  const marks = line.match(/(?:^|\s)\(?(?:[A-Ea-e]|\d)\)\s/g) ?? [];
  return marks.length >= 2 ? line.split(/\s(?=\(?(?:[A-Ea-e]|\d)\)\s)/) : [line];
}

// The pieces of the text in order. Each: { text, bullet, mark, under }.
// bullet: it had a list mark. mark: that mark ("a", "2", "") . under: the last line ending in ":" above it, or "".
function piecesOf(rawText) {
  const lines = [];
  const starts = String(rawText ?? "").split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "");
  const wrapped = starts.length > 3 && starts.filter((line) => /^[a-z]/.test(line)).length / starts.length > 0.4 && starts.every((line) => line.length < 90);
  const text = typeof rawText === "string" ? rawText.slice(0, MAX_TEXT) : "";
  for (const raw of text.replace(/\u00a0/g, " ").split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || PAGE_LINE.test(line) || (BREADCRUMB.test(line) && line.length < 80 && !/[.!?]$/.test(line) && !/\d/.test(line.replace(/\b\d+\b\s*$/, "")))) {
      lines.push("");
      continue;
    }
    const before = lines[lines.length - 1];
    if (before && /[a-z]{2}-$/.test(before) && /^[a-z]/.test(line)) {
      lines[lines.length - 1] = before.slice(0, -1) + line; // a word cut in two by a photo
    } else if (before && carriesOn(before, line, wrapped)) {
      lines[lines.length - 1] = `${before} ${line}`;
    } else {
      lines.push(line);
    }
  }
  const pieces = [];
  let under = "";
  for (const line of lines.filter((l) => l !== "").flatMap(markedParts)) {
    const found = BULLET.exec(line);
    const mark = found ? found[0].replace(/[^a-z0-9]/gi, "").toLowerCase() : "";
    for (const [i, sentence] of sentencesOf(found ? line.slice(found[0].length) : line).entries()) {
      if (/[a-z0-9]/i.test(sentence) && pieces.length < MAX_PIECES) {
        pieces.push({ text: sentence.replace(/\s+/g, " ").trim(), bullet: found !== null, mark: i === 0 ? mark : "", under });
      }
    }
    if (/:\W*$/.test(line)) {
      under = line;
    } else if (!found && (line.length > 70 || /[.!?]$/.test(line))) {
      under = "";
    }
  }
  return pieces;
}

return { tidy, piecesOf };
})();
files["assignment-parts"] = (() => {
// Finds the useful details in the words of an assignment: problem lists, reading, lengths, named parts, topics
// (design/step-maker.md). No AI: it looks for words and numbers. Pure logic: no browser APIs.
//
// Rules:
// - It only finds, copies and counts what is in the text. It does not understand the subject.
// - No regex lookbehind: older iPhones cannot parse it, and one bad pattern would stop the whole app loading.

const { tidy } = files["assignment-lines"];

const MAX_RANGE = 200; // a longer run of numbers is not homework
const MAX_TOPIC_WORDS = 14;

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const NUMBER = "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten)";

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
function startsDoing(text) {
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
function clausesOf(text) {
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
function problemLists(given) {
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
function readingIn(text) {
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
function workIn(text) {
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
function choiceIn(pieces) {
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

function lengthIn(text) {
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

function countOf(text, things) {
  const match = new RegExp(`\\b${NUMBER}\\s+(?:[a-z-]+\\s+){0,2}?${things}\\b`, "i").exec(text);
  return match === null ? null : toNumber(match[1]);
}

const NOT_A_PART = /\b(?:pages?|words?|sentences?|points?|pts|font|spaced|due)\b/i;

// The things named in a list: "with a hypothesis, data table, and conclusion". Two or more, or none.
function partsIn(text) {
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

function topicIn(text) {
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

const HAS_SOURCES = /\b(?:sources?|cite|citations?|works cited|bibliography|research)\b/i;
const NO_SOURCES =
  /\b(?:no|not|don't|do not|without|only)\b[^.]{0,40}\b(?:sources?|research|websites?|critics)\b|\b(?:evidence|quotes?|quotations?) from the (?:story|text|play|novel|book|poem|article) only\b|\bonly source\b|\bfrom the (?:packet|documents) only\b/i;

return { NUMBER, startsDoing, clausesOf, problemLists, readingIn, workIn, choiceIn, lengthIn, countOf, partsIn, topicIn, HAS_SOURCES, NO_SOURCES };
})();
files["line-sorter"] = (() => {
// Sorts one line of an assignment into "job", "detail" or "info" (design/step-maker.md).
//   job: something to do or make. detail: how the finished work must be. info: dates, points, menus and the rest.
// It is a very small trained model: a table of numbers in line-sorter-weights.js, added up for the words in the line.
// It only picks one of three labels. It cannot write words, so it cannot give an answer (AGENTS.md rule 1).
// Pure logic: no browser APIs, no network, nothing saved.

const { WEIGHTS, SCALE, BUCKETS } = files["line-sorter-weights"];

const LABELS = ["job", "detail", "info"];

const DOES =
  /^(?:please |then |also |now |first,? |next,? |finally,? )?(?:read|re-?read|write|create|make|build|design|draw|sketch|complete|finish|answer|solve|do|study|review|choose|pick|select|research|find|describe|explain|compare|analy[sz]e|evaluate|discuss|prepare|present|give|record|summari[sz]e|list|define|identify|watch|take|bring|submit|turn|hand|upload|print|memori[sz]e|practice|revise|edit|outline|draft|calculate|graph|interview|annotate|respond|reply|reflect|post|sign|label|fix|correct|redo|leave|mark|highlight|set|collect|test|type|translate|conjugate|listen|learn|get|go|look|start|continue|come|plan|photograph|measure|log|track|perform|rehearse|organi[sz]e|email|send|install|run|code|survey)\b/i;

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return (h >>> 0) % BUCKETS;
}

// The features of one piece, as bucket numbers. Used here and by scripts/line-sorter (the same code for both).
function featuresOf(piece) {
  const text = piece.text.toLowerCase().replace(/[’]/g, "'");
  const words = text.replace(/\d+(?:[.:]\d+)*/g, "#").match(/#|[a-z']+|[!?:&+]/g) ?? [];
  const names = ["bias"];
  words.forEach((word, i) => {
    names.push(`w ${word}`);
    if (word.length > 5) names.push(`p ${word.slice(0, 5)}`);
    if (i + 1 < words.length) names.push(`b ${word} ${words[i + 1]}`);
  });
  if (words.length > 0) names.push(`first ${words[0]}`, `last ${words[words.length - 1]}`);
  if (words.length > 1) names.push(`first2 ${words[0]} ${words[1]}`);
  names.push(`len ${Math.min(6, Math.floor(words.length / 3))}`);
  if (DOES.test(text)) names.push("does");
  if (piece.bullet) names.push("bullet");
  if (piece.under) names.push("under", ...(/\b(?:need|include|bring|come|do|complete|turn in|must|checklist|to do|hw|homework|parts?|steps?)\b/i.test(piece.under) ? ["under-need"] : []));
  if (/\b(?:p|pg|pgs|pp|page|pages|ch|chapter|chapters|section|unit|#)\b\.?\s*#?\d/.test(text)) names.push("place");
  if (/#\s*\d|\b(?:odds?|evens?)\b/.test(text)) names.push("numbers");
  if (/\bdue\b|\d\s?(?:am|pm)\b|\b(?:mon|tues?|wed|thurs?|fri|sat|sun)(?:day|nesday|sday|urday)?\b/.test(text)) names.push("when");
  if (/\d\s*(?:pts?|points?)\b|\bpoints?\b|\b\d+\s*%/.test(text)) names.push("points");
  if (/^[^a-z]*[A-Z][^a-z]*$/.test(piece.text) && piece.text.length > 3) names.push("caps");
  if (/:$/.test(text)) names.push("header");
  if (/\?$/.test(text)) names.push("asks");
  if (/\b(?:not|no|don't|do not|never|without)\b/.test(text)) names.push("not");
  if (/\bI\b/.test(piece.text)) names.push("teacher");
  return [...new Set(names.map(hash))];
}

// { label, sure } where sure is how far ahead the winner is, 0 to 1.
function sortLine(piece) {
  const totals = LABELS.map(() => 0);
  for (const bucket of featuresOf(piece)) {
    for (let i = 0; i < totals.length; i += 1) {
      totals[i] += WEIGHTS[bucket * LABELS.length + i];
    }
  }
  const top = Math.max(...totals);
  const shares = totals.map((total) => Math.exp((total - top) * SCALE));
  const sum = shares.reduce((a, b) => a + b, 0);
  const best = totals.indexOf(top);
  return { label: LABELS[best], share: Object.fromEntries(LABELS.map((label, i) => [label, shares[i] / sum])) };
}

return { LABELS, featuresOf, sortLine };
})();
files["common-jobs"] = (() => {
// Everyday jobs a student types in a few words: "read the great gatsby", "fix my code", "email my teacher"
// (design/step-maker.md, "Everyday jobs"). Each kind of job has its own plan in step-words.js. The first match wins, so
// the narrower ones come first. {what} is the student's own words for the thing, and is only used when it is short.
const { JOB_WORDS: J } = files["step-words"];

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
function commonJob(text) {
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

return { commonJob };
})();
files["vague-asks"] = (() => {
// Steps for an ask that gives almost nothing to go on: "write about dogs", "do my math homework", "science test friday"
// (design/step-maker.md, "Vague asks"). Repeating it back as a step helps nobody, so these start with something small
// enough to do without a plan. The words are in step-words.js. Nothing here picks a topic or an idea for the student.
const { VAGUE_WORDS: V } = files["step-words"];
const { tidy } = files["assignment-lines"];
const { commonJob } = files["common-jobs"];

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
const isThing = (words) => words !== null && words !== "" && words.split(" ").length <= 6 && !REMARK.test(words);

// Quick typing put right, for reading the ask only.
const fixSlips = (text) => SLIPS.reduce((so, [slip, word]) => so.replace(slip, word), text);

const fill = (words, values) => words.map((line) => line.replace(/\{(\w+)\}/g, (_, name) => values[name].replace(/\bmy\b/gi, "your")));

function after(pattern, text) {
  const match = pattern.exec(text);
  return match === null ? null : tidy(match[1].replace(ANY_ONE, "")).replace(/^(?:something|anything|stuff) (?:about|on) /i, "");
}

// A topic wide enough that the student has to choose an angle: "the color blue", not "how blue is used in art".
function isBroad(topic, text) {
  return topic !== null && topic.split(" ").length <= 4 && !SPECIFIC.test(topic.replace(/\b(?:world war|ww) ?\d\b/i, "")) && !/\?|\b(?:argue|compare|contrast)\b/i.test(text);
}

// Something is stopping the student: that comes before the kind of work.
function inTheWay(text) {
  return /\b(?:don'?t|do not|didn'?t|can'?t|won'?t|doesn'?t|isn'?t|lost|forgot|left|missing|late|overdue|behind|confus\w+|no idea|no clue)\b/i.test(text);
}

// The steps, or null when the text has enough in it for the step maker.
function vagueSteps(rawText) {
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
function smallStart(rawText, only = null) {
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

return { isThing, fixSlips, isBroad, vagueSteps, smallStart };
})();
files["short-ask"] = (() => {
// Steps for what a student types in a few of their own words (design/no-ai-steps-v2.md, "As built").
//
// Two questions are answered apart: what kind of work is it, and where is the student stuck? The steps come from both.
// Plain rules only: no trained sorter, and nothing leaves the device. The narrow recipes in vague-asks.js and
// common-jobs.js still go first when they fit. This file cleans up what they are given, keeps both halves of
// "do this and do that", and takes over where they used to end in "Find the directions: check Canvas".
//
// Rules: a step never holds subject content (AGENTS.md rule 1), and the student's own words go into a step only when they
// are short and clean. Otherwise the step is worded without them.
const { JOB_WORDS: J, KIND_CHIPS, KIND_WORDS: K, VAGUE_WORDS: V } = files["step-words"];
const { tidy } = files["assignment-lines"];
const { fixSlips, isThing, smallStart, vagueSteps } = files["vague-asks"];

const MOST_WORDS = 40;
const MOST_LETTERS = 280;

// A few words of the student's own, not a pasted assignment: short, not a list, and no page or problem numbers.
function isShortAsk(rawText) {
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
function cleanAsk(rawText) {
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
function kindOf(text) {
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
function twoAsks(text) {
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

function switchChoices(rawText, as = null) {
  const { text } = cleanAsk(rawText);
  const now = (Object.hasOwn(KIND_CHIPS, as ?? "") ? as : kindOf(text)) ?? "unclear";
  const guesses = kindTotals(text).map(([kind]) => kind);
  const ids = [...new Set([...guesses, ...NEAR[now]])].filter((id) => id !== now && id !== "unclear").slice(0, 4);
  return { now, choices: [...ids, ...(now === "unclear" ? [] : ["unclear"])].map((id) => ({ id, label: KIND_CHIPS[id] })) };
}

// Short, and not a teacher talking to the class ("Pick a topic you like").
function isOwnWords(rawText) {
  return isShortAsk(rawText) && !(/\byou(?:r|'re|'ll)?\b/i.test(rawText) && !/\b(?:i|im|i'm|my|me|we|our)\b/i.test(rawText));
}

// { steps, show? } for a short ask, or null when the step maker should read it instead.
//   as: the kind the student switched to. It wins over every guess.
function shortPlan(rawText, wanted, as = null) {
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
function lastStart(rawText, step = null) {
  const small = smallStart(rawText, step);
  // One whole step made from a longer line is the assignment's own job, and it stays.
  if (!isShortAsk(rawText) || (small === null && step !== null && String(rawText).trim().split(/\s+/).length > 14)) {
    return small;
  }
  return fromKind(cleanAsk(rawText))?.steps ?? small;
}

return { isShortAsk, cleanAsk, kindOf, twoAsks, switchChoices, isOwnWords, shortPlan, lastStart };
})();
files["step-maker"] = (() => {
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

const { piecesOf, tidy } = files["assignment-lines"];
const { startsDoing, HAS_SOURCES, NO_SOURCES, clausesOf, problemLists, readingIn, workIn, choiceIn, lengthIn, countOf, partsIn, topicIn, } = files["assignment-parts"];
const { sortLine } = files["line-sorter"];
const { WORDS, DOING_WORDS, VAGUE_WORDS, MADE_LINE, SHORT_LINE, VAGUE_LINE } = files["step-words"];
const { vagueSteps, isBroad } = files["vague-asks"];
const { isOwnWords, isShortAsk, lastStart, shortPlan, switchChoices } = files["short-ask"];
const { normalizeStepCount } = files["step-count"];

const MAX_MADE_STEPS = 16;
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
function lineFor(made) {
  return !made.vague ? MADE_LINE : (made.now ?? "unclear") === "unclear" ? VAGUE_LINE : SHORT_LINE;
}

// Steps for the pasted assignment.
//   kind: the kind button the student tapped, or null. count: 3, 5 or 8. pick: the label of the choice they made.
//   as: the kind of work they switched to for a short ask (short-ask.js), or null.
// Returns { steps, show } (show: how many to put on screen first), or { choice: [label, label] } when the
// assignment offers different kinds of work, or null when it finds no job.
function makeSteps(rawText, { kind = null, count, pick = null, as = null } = {}) {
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

return { MAX_MADE_STEPS, lineFor, makeSteps };
})();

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
