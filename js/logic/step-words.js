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
  thesis: "Write your thesis in one sentence",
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
