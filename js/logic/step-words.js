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
  [/\b(?:passages?|quotes?|quotations?)\b/i, "Mark"],
  [/\b(?:sources?|articles? to use|examples?|images?|pictures?)\b/i, "Find"],
  [/\b(?:poster|model|map|graphs?|tables?|charts?|diagrams?|slides?|slideshow|timeline|dictionary|drawings?|sketch(?:es)?|collage|mask|menu|brochure|flyer|logo|prototype|playlist|cover|scrapbook|storyboard|website|video|podcast|recording)\b/i, "Make"],
  [/\b(?:scales?|measures?|lines|monologue|song|scene|pronunciation|routine|piece)\b/i, "Practice"],
  [/\b(?:chapters?|ch\b|(?:pages?|pgs?|pp?)\.?\s*\d|article|reading|novel|textbook|act\b)(?!.*\b(?:outline|notes|summary)\b)/i, "Read"],
  [/\b(?:essay|paper|paragraphs?|reflection|response|statement|summary|journal|log|entr(?:y|ies)|annotations?|bibliography|conclusion|introduction|hypothesis|analysis|claim|thesis|outline|draft|script|letter|report|notes?|sentences?|post|proposal|topic|function|method|class|constructor|caption|title|plan|definition|abstract|conclusions?|procedure|purpose|results|discussion)\b/i, "Write"],
  [/\b(?:signature|signed|permission|form)\b/i, "Get"],
];

// Shown with the steps for a vague ask, so the student knows what would make them better.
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
