// The words of the steps the step maker can suggest (design/step-maker.md).
// This file is only wording, so Ben can change how a step sounds without touching how it works.
//
// - Words in {curly brackets} are filled in from the student's own assignment.
// - Every line is something the student does. None holds an answer or subject content (AGENTS.md rule 1).

export const WORDS = {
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

export const CHOICE_LINE = "Your assignment gives you a choice. Which one are you doing?";
// Shown in bold at the top of suggested steps, the same words in both apps (Swift: Words.madeByAI, Words.madeWithoutAI).
export const BY_AI = "Made by AI";
export const WITHOUT_AI = "Made without AI";
export const SOME_AI = "Some steps are from AI"; // the student took an idea into their own list
export const MADE_LINE = "These use words from your assignment. Change anything you like.";

// The doing word put in front of a job the teacher wrote without one ("note cards" becomes "Make: note cards").
// The first match wins. The words on the left are looked for in the job.
export const DOING_WORDS = [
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
export const SHORT_LINE = "Starting steps from what you typed. If your teacher gave more details, paste them too for better steps.";
export const VAGUE_LINE = "There wasn't much to go on. If your teacher gave more details, paste them too for better steps.";

// Steps for asks that say almost nothing (vague-asks.js). Each list starts with something small enough to do without a
// plan. The first ones matter most: the rest wait under "Show more steps" when the student picked fewer.
const DRAFT = ["Write 3 reasons or examples that back it up", "Write one paragraph. It can be messy", "Write the rest", "Read it once and fix one thing"];
const LIST_AND_PICK = ["List 3 things you know or wonder about {topic}", "Pick the one you could say the most about"];
export const VAGUE_WORDS = {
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
export const KIND_CHIPS = {
  write: "Write", research: "Research", read: "Read", problems: "Problems", study: "Study", make: "Make", fix: "Fix", present: "Present",
  plan: "Plan", creative: "Story or poem", admin: "Catch up", unclear: "Find directions",
};
export const SWITCH_LINE = "Not quite? Switch to:";

// Steps for a kind of work when nothing narrower fits. Same rules as above.
export const KIND_WORDS = {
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
export const JOB_WORDS = {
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
