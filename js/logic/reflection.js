// The weekly reflection (C5 and PROG2; design/coach-weekly-reflection.md, design/reflection-ai-reply.md).
// Pure logic: no browser APIs. Two optional questions about the week, plus a third about the student's own goal
// when one is shown. Answers are kept on the device as lines the student can delete. The reply is a fixed line,
// or one checked line from the student's AI helper (js/logic/coach-move.js) after a tap that says what it sends.

export const REFLECT_HEADING = "Two questions for this week";
export const REFLECT_HELPED_QUESTION = "What helped this week?";
export const REFLECT_TRY_QUESTION = "One thing to try next week?";
export const REFLECT_HINT = "Both are optional. Write in one or both. Your words stay on this device.";
export const REFLECT_DONE = "Done";
export const REFLECT_FIXED_REPLY = "Noted. Same questions next week.";
export const REFLECT_NOTHING_LINE = "Nothing was written, so nothing was saved. You can come back to these any time.";
export const REFLECT_HEADING_SAVED = "My answers about my week";
export const REFLECT_TOWARD_QUESTION = "Did anything you did this week connect to your goal?";
export const REFLECT_TOWARD_LABEL = "Toward my goal";
export const REFLECT_SHOW_GOAL = "Show my goal here";
export const REFLECT_SHOW_NOTE = "Shows your goal on this screen.";
// The iPhone's second switch (Words.goalSendSwitch / goalSendNote): off until the student turns it on, so a goal never
// reaches an AI unless they choose that.
export const REFLECT_SEND_GOAL = "Use my goal in the AI's reply";
export const REFLECT_SEND_NOTE = "Your goal is only used in the AI's reply when this is on, and goes to your AI helper.";
export const REFLECT_THINKING = "Thinking about what you said";
export const REFLECT_FROM_AI = "A reply from your AI helper. It is not saved.";
export const MAX_REFLECTIONS = 40;
export const MAX_REFLECTION_LENGTH = 300;
export const REFLECTION_KINDS = { helped: REFLECT_HELPED_QUESTION, tryNext: REFLECT_TRY_QUESTION, toward: REFLECT_TOWARD_QUESTION };
export const MAX_GOAL_LENGTH = 500;

export function reflectGoalLine(goal) {
  return `Your goal: ${goal}`;
}

function cleanText(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, MAX_REFLECTION_LENGTH).trim() : "";
}

function cleanDate(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : "";
}

function nextId(items) {
  return items.reduce((high, item) => Math.max(high, item.id), 0) + 1;
}

// Adds one line for each answer that has words, newest first. Blank answers add nothing. Returns the same
// list when both are blank.
export function addReflections(items, { helped = "", tryNext = "", toward = "" } = {}, nowIso) {
  const date = cleanDate(nowIso);
  let next = items;
  for (const [kind, raw] of [["helped", helped], ["tryNext", tryNext], ["toward", toward]]) {
    const text = cleanText(raw);
    if (text !== "") {
      next = [{ id: nextId(next), kind, text, date }, ...next];
    }
  }
  return next === items ? items : next.slice(0, MAX_REFLECTIONS);
}

// Checks lines read back from the device. Bad entries are dropped one by one.
export function normalizeReflections(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set();
  const items = [];
  for (const item of raw.slice(0, MAX_REFLECTIONS)) {
    if (!item || typeof item !== "object" || !Number.isInteger(item.id) || item.id < 1 || seen.has(item.id)) continue;
    if (!Object.keys(REFLECTION_KINDS).includes(item.kind)) continue;
    const text = cleanText(item.text);
    if (text === "") continue;
    seen.add(item.id);
    items.push({ id: item.id, kind: item.kind, text, date: cleanDate(item.date) });
  }
  return items;
}

export function removeReflection(items, id) {
  return items.filter((item) => item.id !== id);
}

// One line as shown in What the app remembers: the question, then the student's words.
export function reflectionLine(item) {
  if (item.kind === "toward") {
    return `${REFLECT_TOWARD_LABEL}: ${item.text}`;
  }
  return `${REFLECTION_KINDS[item.kind]} ${item.text}`;
}

// The goal the look-back shows: this week's, else this month's, else this year's, tidied to one line. Today's goal is
// not used. null when none is written (spaces only counts as none). profile is the shape of js/logic/profile.js.
export function lookBackGoal(profile) {
  for (const key of ["week", "month", "year"]) {
    const value = profile?.goals?.[key];
    const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, MAX_GOAL_LENGTH) : "";
    if (text !== "") {
      return text;
    }
  }
  return null;
}

// Word stems a reply may not use to say a goal is reached, near, or on track, unless the student wrote that word
// themselves (a goal such as "get better at math" can still be restated). The iPhone's Reflection.progressStems.
export const PROGRESS_STEMS = [
  "reach", "achiev", "closer", "on track", "behind", "ahead", "succe", "fail", "improv",
  "better", "progress", "getting there", "because of", "paid off", "on target",
];

// True when the reply uses a progress word the student did not write. studentText is a list of the student's
// texts; they are joined with a line break so a phrase cannot be made from the end of one and the start of the next.
export function judgesProgress(reply, studentText) {
  const said = String(reply ?? "").toLowerCase();
  const theirs = studentText.join("\n").toLowerCase();
  return PROGRESS_STEMS.some((stem) => said.includes(stem) && !theirs.includes(stem));
}
