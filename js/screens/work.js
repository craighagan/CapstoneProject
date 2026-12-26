// The work screen: one step at a time (design/work-screen.md). Steps and progress are saved on the
// device after every change (design/home-screen.md).
import { normalizeClassLabel, classLine } from "../logic/class-label.js";
import { createWork, currentIndex, doneCount, allDone, applyChoice, driftStart, hintAt, ringFraction, formatTime, secondsUntil, STUCK_HINTS } from "../logic/work.js";
import { asksRecall, addParked, addRecall, removeItem, showAskPerson, buildQuestion, hasOwnWords, MAX_PARKED_LENGTH, MAX_RECALL_LENGTH, MAX_ASK_LENGTH } from "../logic/work-extras.js";
import { startingMinutes } from "../logic/focus-intake.js";
import {
  LENGTHS, BLOCK_QUESTION, BLOCK_LABELS, BLOCK_SKIP, BLOCK_NOTED, BLOCK_SAVE_FAILED, learnedLine, offeredAnswers, addBlockAnswer, suggestedLength, shouldAsk,
  MAX_DONE_WHEN_LENGTH, DONE_WHEN_LABEL, DONE_WHEN_ADD, DONE_WHEN_CHANGE, DONE_WHEN_PROMPT, DONE_WHEN_SAVE, DONE_WHEN_CLEAR, setDoneWhen,
} from "../logic/block-length.js";
import { listLabel } from "../logic/home.js";
import { addMoment, addHelp } from "../logic/looking-back.js";
import { normalizeAssignment } from "../logic/assignment.js";
import { saveWork, loadWork, workStamp, loadBlockAnswers, saveBlockAnswers, loadIntake, loadParked, saveParked, loadRecall, saveRecall, loadMoments, saveMoments, loadHelps, saveHelps, loadCourses, saveCourses, loadLearner } from "../storage.js";
import { recordCourse } from "../logic/courses.js";
import { selectLines, withRecordLines, RECORD_SENT_HINT } from "../logic/learner-selector.js";
import { confetti } from "../confetti.js";
import { el, button, announce } from "../ui/dom.js";
import { showScreen, currentScreenName, setStepsPreviewOpen } from "../ui/screens.js";
import { LOOKUP_ENABLED } from "../lookup-config.js";
import { openLookup } from "./lookup.js";
import { coachHelper, runCoachMove } from "../coach-ai.js";
import { canAskQuestion, stuckFacts, fallbackLine, followUpFor, FOLLOW_UP_THINKING, FOLLOW_UP_DONE, canTidy, tidyFacts, tidyUnchangedLine, TIDY_BUTTON, TIDY_THINKING, TIDY_USE, TIDY_USING, TIDY_OFFER } from "../logic/coach-move.js";
import { TRUSTED_ADULT_LINE } from "../logic/chat.js";
import { heardDistress } from "../logic/distress.js";
import { rate, stuckFixedFirst } from "../learner.js";
import { onOtherTabSaved } from "../other-tabs.js";
import { feedbackRow } from "../ui/feedback-row.js";
import { TOLD_TITLE } from "../logic/learner-selector.js";
import { openChatAboutStep, chatReady } from "./chat.js";
import { TALK_ABOUT_BUTTON } from "../logic/chat-steps.js";
import { addMic, readButton, stopVoice } from "../voice.js";

let onClose = () => {}; // set by initWork: runs after the work screen closes
let getAssignmentText = () => ""; // set by initWork: the pasted assignment text, kept with the steps for Talk
let getClassLabel = () => ""; // set by initWork: the optional class name typed on the paste screen
let getChosenKind = () => null; // set by initWork: the kind picked on the home screen

const workBody = document.getElementById("work-body");
const workHeading = document.getElementById("work-heading");

const TIMER_CHOICES = LENGTHS;
const ADVANCE_GUARD_MS = 400;
let work = null;
let seenWork = ""; // what was saved when this tab last read or wrote it, to notice another tab's change
let mode = "steps"; // "steps", "stuck", "drifting", "recall", "done"
// Work screen extras (design/work-extras-w4.md). The Ask a person boxes live in memory only.
let askOn = null; // null until the Stuck sheet opens, then the step text the student may edit
let askTried = "";
let askDontGet = "";
// The Stuck question (design/coach-stuck-question.md). Memory only, per step.
let coachAsks = 0;
let coachBusy = false;
let coachLine = ""; // the question, the fixed line, or the trusted-adult line on screen
let coachFixed = false; // the fixed line is on screen
let coachAi = false; // the line on screen is the AI's question (so it can be rated)
let coachRated = false; // that line was rated
let coachHeld = false; // the fixed question is shown first and no AI call was made (the student rated the AI's questions low)
let coachTold = []; // the record lines sent with the question on screen, for "What the AI was told"
let coachAbort = null;
let coachRun = 0;
// The follow-up question after Shorter or Longer (design/coach-setting-follow-up.md). Memory only.
let followUp = null; // null, or { fixed, line (null while thinking) }
let followUpAbort = null;
let followUpRun = 0;
// Tidy my question (design/coach-tidy-question.md). Memory only, per step.
let tidied = ""; // the AI's tidy question, waiting for Use this
let tidyUsing = false;
let tidyNote = "";
let tidies = 0;
let tidyBusy = false;
let tidyAbort = null;
let tidyRun = 0;
let parked = [];
let saveFailed = false; // the last thought could not be saved, so the list here is the only copy
let recalls = [];
let parkOpen = false;
let parkText = "";
let parkNote = "";
let recallStepId = null;
let recallText = "";
let recallNote = "";
// "Did that help?" after a finished step (design/looking-back-w6.md). Optional, in memory until tapped.
let helpCard = null; // null, or { timer } for the step just finished
let helpNote = "";
let hintsShown = 0;
let workNote = "";
let driftNote = "";
let lastAdvance = 0;
let timerOn = false;
let timerMinutes = 12;
let secondsLeft = 0;
let endMs = 0; // when the countdown ends, by the clock
let timeUp = false;
let tick = null;
// "Did that time feel about right?" after a countdown ends (design/during-a-step-w12.md).
let blockAnswers = [];
let askBlock = null; // null, or the length of the countdown that just ended
let blockNote = "";
let pendingLength = null; // the length the answers point to, used when the next step starts
let doneWhenOpen = false;
let doneWhenText = "";

function stopTimer() {
  if (tick !== null) {
    clearInterval(tick);
    tick = null;
  }
}

// Once a second, only the ring and its time change. The rest of the screen is not
// redrawn, so typing and keyboard focus are not disturbed.
function updateRing() {
  const ring = workBody.querySelector(".ring");
  if (!ring) {
    return;
  }
  ring.querySelector(".ring-time").textContent = formatTime(secondsLeft);
  const circumference = 2 * Math.PI * 44;
  ring
    .querySelector(".ring-arc")
    .setAttribute("stroke-dashoffset", String(circumference * (1 - ringFraction(secondsLeft, timerMinutes * 60))));
}

function startTimer() {
  stopTimer();
  resetFollowUp();
  timeUp = false;
  askBlock = null;
  blockNote = "";
  if (!timerOn) {
    return;
  }
  endMs = Date.now() + timerMinutes * 60000;
  secondsLeft = secondsUntil(endMs, Date.now());
  tick = setInterval(() => {
    // Read the clock each time, so a sleeping laptop or a slow tab does not stretch it.
    secondsLeft = secondsUntil(endMs, Date.now());
    if (secondsLeft <= 0) {
      stopTimer();
      timeUp = true;
      // One quiet question, only soon after the countdown ended. Nothing waits on it.
      if (shouldAsk(endMs, Date.now())) {
        askBlock = timerMinutes;
        blockNote = "";
      }
      // Only redraw the step view. If a box or a hint is open, the line waits
      // until the student returns to the step, so their words are not lost.
      if (mode === "steps") {
        renderWork(false);
      }
      return;
    }
    updateRing();
  }, 1000);
}

function ringSvg(fraction) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("width", "120");
  svg.setAttribute("height", "120");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const track = document.createElementNS(ns, "circle");
  track.setAttribute("cx", "50");
  track.setAttribute("cy", "50");
  track.setAttribute("r", "44");
  track.setAttribute("class", "ring-track");
  const arc = document.createElementNS(ns, "circle");
  arc.setAttribute("cx", "50");
  arc.setAttribute("cy", "50");
  arc.setAttribute("r", "44");
  arc.setAttribute("class", "ring-arc");
  const circumference = 2 * Math.PI * 44;
  arc.setAttribute("stroke-dasharray", String(circumference));
  arc.setAttribute("stroke-dashoffset", String(circumference * (1 - fraction)));
  svg.append(track, arc);
  return svg;
}

const workSavedLine = document.getElementById("work-saved");
const workClass = document.getElementById("work-class");
let workListOpen = false;

// Steps are saved after every change, so a refresh or a week away loses nothing.
// The line on screen says "saved" only when the browser confirmed it.
function persistWork() {
  const saved = saveWork(work);
  seenWork = workStamp();
  workSavedLine.textContent = saved
    ? "Your steps are saved on this device."
    : "Your steps could not be saved here, so they will be lost if you close this page.";
}

export function stepListNode(steps) {
  const next = currentIndex(steps);
  const list = el("ol", undefined, { class: "steps" });
  steps.steps.forEach((step, i) => list.append(el("li", listLabel(step, i === next))));
  return list;
}

export function openWorkScreen(texts, existing = null) {
  stopTimer();
  // The kind chosen on the paste screen is kept with the steps, so the chat can pre-select it later.
  const label = normalizeClassLabel(getClassLabel());
  const assignment = normalizeAssignment(getAssignmentText());
  work = existing ?? { ...createWork(texts), ...(getChosenKind() ? { kind: getChosenKind() } : {}), ...(label ? { classLabel: label } : {}), ...(assignment ? { assignment } : {}) };
  workClass.textContent = classLine(work.classLabel);
  workClass.hidden = workClass.textContent === "";
  persistWork();
  parked = loadParked();
  saveFailed = false;
  recalls = loadRecall();
  parkOpen = false;
  parkText = "";
  parkNote = "";
  helpCard = null;
  helpNote = "";
  resetAsk();
  blockAnswers = loadBlockAnswers();
  askBlock = null;
  blockNote = "";
  pendingLength = null;
  doneWhenOpen = false;
  doneWhenText = "";
  // The starting countdown: what the "about right?" answers point to, else the "How I like to work" pick.
  const starting = startingMinutes(blockAnswers, loadIntake(), Date.now());
  if (starting !== null) {
    timerMinutes = starting;
  }
  workListOpen = false;
  mode = "steps";
  hintsShown = 0;
  workNote = "";
  driftNote = "";
  setStepsPreviewOpen(false);
  showScreen("work");
  startTimer();
  renderWork();
  workHeading.focus();
}

function resetFollowUp() {
  followUpRun += 1;
  followUpAbort?.abort();
  followUpAbort = null;
  followUp = null;
}

// After Shorter or Longer: one question suggesting the new length. The AI sees only the lengths and how it
// felt. Any failure, or no AI, shows the fixed line.
async function startFollowUp(minutes, answer) {
  resetFollowUp();
  const plan = followUpFor(minutes, answer);
  if (plan === null) {
    return;
  }
  if (!coachHelper()) {
    followUp = { fixed: plan.fixed, line: plan.fixed };
    return;
  }
  followUp = { fixed: plan.fixed, line: null };
  const run = followUpRun;
  const abort = new AbortController();
  followUpAbort = abort;
  const result = await runCoachMove({ moveKey: "settingFollowUp", facts: plan.facts, source: plan.source, target: plan.target }, abort.signal);
  if (run !== followUpRun || result.aborted) {
    return;
  }
  followUpAbort = null;
  // No student words were sent, so a safety word here is not about the student: the fixed line shows.
  followUp = { fixed: plan.fixed, line: result.line ?? plan.fixed };
  if (mode === "steps") {
    renderWork(false);
  }
}

function resetTidy() {
  tidyRun += 1;
  tidyAbort?.abort();
  tidyAbort = null;
  tidied = "";
  tidyUsing = false;
  tidyNote = "";
  tidies = 0;
  tidyBusy = false;
}

// Editing any box goes back to the student's own words and drops the tidy one.
function dropTidy() {
  tidyRun += 1; // an answer for words that have changed is dropped
  tidyAbort?.abort();
  tidyAbort = null;
  tidyBusy = false;
  tidied = "";
  tidyUsing = false;
  tidyNote = "";
}

function fillTidy(holder) {
  holder.replaceChildren();
  const helper = coachHelper();
  if (tidied !== "") {
    holder.append(el("p", TIDY_OFFER, { class: "hint" }), el("p", tidied, { class: "gentle", id: "tidy-result", tabindex: "-1" }));
    if (tidyUsing) {
      holder.append(el("p", TIDY_USING, { class: "hint", role: "status" }));
    } else {
      const use = button(TIDY_USE, () => {
        tidyUsing = true;
        fillTidy(holder);
        holder.querySelector("#tidy-result")?.focus();
      }, "small");
      use.id = "tidy-use";
      holder.append(use);
    }
    return;
  }
  if (tidyBusy) {
    holder.append(el("p", TIDY_THINKING, { class: "hint", role: "status", id: "tidy-status", tabindex: "-1" }));
    return;
  }
  if (canTidy({ helperReady: helper !== null, dontGet: askDontGet, tidies })) {
    const tidy = button(TIDY_BUTTON, () => runTidy(holder), "small");
    tidy.id = "tidy-ask";
    holder.append(tidy, " ", el("span", `Your three lines go to ${helper.label}.`, { class: "hint" }));
  }
  if (tidyNote !== "") {
    holder.append(el("p", tidyNote, { class: "hint", role: "status", id: "tidy-status", tabindex: "-1" }));
  }
}

// What the student wrote about being stuck sounds serious (design/distress-check.md).
function askSoundsSerious() {
  return heardDistress([askTried, askDontGet].join(". ")) !== null;
}

async function runTidy(holder) {
  if (!canTidy({ helperReady: coachHelper() !== null, dontGet: askDontGet, tidies, busy: tidyBusy })) {
    return;
  }
  if (askSoundsSerious()) {
    return; // the line is already under the boxes, and nothing is sent
  }
  tidies += 1;
  tidyBusy = true;
  tidyNote = "";
  const run = tidyRun;
  const abort = new AbortController();
  tidyAbort = abort;
  fillTidy(holder);
  holder.querySelector("#tidy-status")?.focus();
  const { facts, source, mustUse } = tidyFacts({ on: askOn, tried: askTried, dontGet: askDontGet });
  const result = await runCoachMove({ moveKey: "tidyQuestion", facts, source, mustUse }, abort.signal);
  if (run !== tidyRun || result.aborted) {
    return;
  }
  tidyBusy = false;
  tidyAbort = null;
  if (result.line) {
    tidied = result.line;
    tidyUsing = false;
  } else if (result.trustedAdult) {
    tidyNote = TRUSTED_ADULT_LINE;
  } else {
    tidyNote = tidyUnchangedLine(); // NOTHING, a failure or a failed check: the student's words are unchanged
  }
  if (holder.isConnected) {
    fillTidy(holder);
    holder.querySelector("#tidy-result, #tidy-status")?.focus();
  }
}

function resetCoach() {
  coachRun += 1; // a late reply for the old step is ignored
  coachAbort?.abort();
  coachAbort = null;
  coachAsks = 0;
  coachBusy = false;
  coachLine = "";
  coachFixed = false;
  coachAi = false;
  coachRated = false;
  coachHeld = false;
  coachTold = [];
}

async function askCoachQuestion(step, force = false) {
  const hint = hintsShown;
  if (!canAskQuestion({ hintsShown: Math.min(hint + 1, STUCK_HINTS.length), asks: coachAsks, busy: coachBusy, fallbackShown: coachFixed })) {
    return;
  }
  if (askSoundsSerious()) {
    coachLine = TRUSTED_ADULT_LINE;
    coachAi = false;
    renderWork();
    workBody.querySelector("#coach-status")?.focus();
    return;
  }
  // Mostly "Meh" or "Not this" lately: the fixed question first, and no AI call until "See the AI's question".
  if (!force && coachHelper() && stuckFixedFirst()) {
    coachHeld = true;
    coachLine = fallbackLine("stuckQuestion");
    coachAi = false;
    coachRated = false;
    coachTold = [];
    renderWork();
    workBody.querySelector("#coach-status")?.focus();
    return;
  }
  coachHeld = false;
  coachBusy = true;
  coachAsks += 1;
  coachAi = false;
  coachRated = false;
  const run = coachRun;
  const abort = new AbortController();
  coachAbort = abort;
  renderWork();
  workBody.querySelector("#coach-status")?.focus();
  const showTried = showAskPerson(Math.min(hintsShown + 1, STUCK_HINTS.length), STUCK_HINTS.length);
  const base = stuckFacts({ kind: work.kind ?? getChosenKind(), step: step.text, tried: showTried ? askTried : "" });
  const withLines = withRecordLines(base, recordLinesForStuck());
  const { facts, source } = withLines;
  coachTold = coachHelper() ? withLines.told : [];
  const result = coachHelper() ? await runCoachMove({ moveKey: "stuckQuestion", facts, source }, abort.signal) : { fallback: true };
  if (run !== coachRun || result.aborted) {
    return;
  }
  coachBusy = false;
  coachAbort = null;
  if (result.line) {
    coachLine = result.line;
    coachAi = true;
  } else if (result.trustedAdult) {
    coachLine = TRUSTED_ADULT_LINE;
  } else if (result.fallback) {
    coachLine = fallbackLine("stuckQuestion");
    coachFixed = true;
  }
  if (mode === "stuck") {
    redrawAround("#coach-status");
  }
}

// Redraws after a late reply. A box the student is typing in keeps the keyboard and the cursor; otherwise target gets it.
function redrawAround(target) {
  const box = document.activeElement;
  const typing = workBody.contains(box) && box.id !== "" && (box.tagName === "TEXTAREA" || (box.tagName === "INPUT" && box.type === "text"));
  const at = typing ? [box.selectionStart, box.selectionEnd] : null;
  renderWork(false);
  if (typing) {
    const again = workBody.querySelector(`#${box.id}`);
    again?.focus();
    again?.setSelectionRange(...at);
  } else {
    workBody.querySelector(target)?.focus();
  }
}

const SEE_AI_QUESTION = "See the AI's question";

// The few record lines the Stuck question may see: this class's kept steps and the student's own stuck or starting
// patterns (design/memory-1-selector.md). Empty for most students, and then nothing extra is sent.
function recordLinesForStuck() {
  return selectLines({ moveKey: "stuckQuestion", course: work?.classLabel ?? "" }, loadLearner(), loadCourses());
}

// The question card on the Stuck view: the button, what is sent, and the line.
function coachSection(step) {
  const wrap = el("div", undefined, { class: "ask" });
  const showTried = showAskPerson(Math.min(hintsShown + 1, STUCK_HINTS.length), STUCK_HINTS.length);
  const helper = coachHelper();
  if (canAskQuestion({ hintsShown: Math.min(hintsShown + 1, STUCK_HINTS.length), asks: coachAsks, busy: coachBusy, fallbackShown: coachFixed })) {
    const ask = coachHeld ? button(SEE_AI_QUESTION, () => askCoachQuestion(step, true)) : button("Ask me a question", () => askCoachQuestion(step));
    ask.id = coachHeld ? "coach-see-ai" : "coach-ask";
    wrap.append(ask);
    if (helper) {
      const sent = showTried ? `This step, and what you wrote under I tried, are sent to ${helper.label}.` : `This step is sent to ${helper.label}.`;
      wrap.append(el("p", recordLinesForStuck().length > 0 ? `${sent} ${RECORD_SENT_HINT}` : sent, { class: "hint" }));
    }
  }
  const status = el("p", coachBusy ? "Thinking of a question..." : coachLine, { class: "gentle", id: "coach-status", tabindex: "-1", role: "status" });
  if (coachBusy || coachLine !== "") {
    wrap.append(status);
  }
  if (coachAi && !coachBusy) {
    wrap.append(feedbackRow({ move: "stuckQuestion", what: "the AI's question", rated: coachRated, onRate: (rating, move) => { coachRated = true; rate(rating, move); } }));
  }
  if (coachTold.length > 0 && !coachBusy && coachLine !== "") {
    const told = el("details", undefined, { class: "ai-told", id: "coach-told" });
    told.append(el("summary", TOLD_TITLE));
    const list = el("ul");
    for (const text of coachTold) list.append(el("li", text));
    told.append(list);
    wrap.append(told);
  }
  if (coachFixed && !helper) {
    wrap.append(el("p", "No AI helper is set up, so here is a fixed question.", { class: "hint" }));
  }
  return wrap;
}

function resetAsk() {
  resetCoach();
  resetTidy();
  askOn = null;
  askTried = "";
  askDontGet = "";
}

// Stops everything on this screen. Returns true when every step was done, and then nothing is left to pick up.
function endWork() {
  stopTimer();
  resetCoach();
  resetFollowUp();
  helpCard = null;
  helpNote = "";
  // Another tab may have started a different assignment since: that one is never cleared from here.
  const finished = Boolean(work) && catchUp() !== "gone" && allDone(work);
  if (finished) {
    saveWork(null);
  }
  work = null;
  workBody.replaceChildren();
  return finished;
}

function closeWork() {
  const finished = endWork();
  showScreen("home");
  onClose(finished);
}

// Takes in what another tab saved, before this tab writes anything. "same": nothing changed. "joined": the same steps
// moved on, and work now holds them. "gone": they were deleted or replaced, so this tab must not write its old copy.
function catchUp() {
  const stamp = workStamp();
  if (stamp === seenWork) return "same";
  const now = loadWork().work;
  const same = now !== null && (now.assignment ?? "") === (work.assignment ?? "") && now.steps.some((step) => work.steps.some((mine) => mine.id === step.id && mine.text === step.text));
  if (!same) return "gone";
  seenWork = stamp;
  work = now;
  return "joined";
}

function currentStepId() {
  const cur = currentIndex(work);
  return cur === -1 ? null : work.steps[cur].id;
}

function choose(choice, splitText = "") {
  const now = Date.now();
  if (choice !== "still" && now - lastAdvance < ADVANCE_GUARD_MS) {
    return; // a quick second tap must not skip a step
  }
  const beforeId = currentStepId();
  const news = catchUp();
  if (news === "gone") {
    closeWork(); // home shows what is saved now
    return;
  }
  if (news === "joined" && currentStepId() !== beforeId) {
    // The step this tap was about is finished already. Show where things are now instead.
    hintsShown = 0;
    driftNote = "";
    doneWhenOpen = false;
    resetAsk();
    lastAdvance = now;
    workNote = "These steps changed in another tab. This is where you are now.";
    showNewest(true);
    return;
  }
  const next = applyChoice(work, choice, splitText);
  mode = "steps";
  hintsShown = 0;
  driftNote = "";
  doneWhenOpen = false;
  if (choice !== "still") {
    resetAsk(); // a different step needs its own question
  }
  if (choice === "still") {
    timeUp = false; // the student chose to keep going, so the time's-up line goes
  }
  if (next === work && choice !== "still") {
    workNote = "";
    renderWork();
    return;
  }
  // The reward line shows only when something really changed.
  workNote = {
    still: "Keep going. Tap any button when you're ready.",
    done: "Step done.",
    drifted: "That counts too. Smaller steps count.",
  }[choice] ?? "";
  work = next;
  persistWork();
  if (choice !== "still") {
    helpCard = null;
    helpNote = "";
  }
  if (choice === "done" || choice === "drifted") {
    // Both count as a finished step, the same. If this cannot be saved, the step is still finished.
    saveMoments(addMoment(loadMoments(), choice, new Date().toISOString()));
    helpCard = { timer: timerOn ? timerMinutes : 0 };
  }
  if (choice !== "still") {
    lastAdvance = now;
  }
  if (choice === "done" || choice === "drifted") confetti();
  if (allDone(work)) {
    stopTimer();
    mode = "done";
    if (work.classLabel) {
      // The student's own steps are kept for this class. If it cannot be saved, nothing else changes.
      saveCourses(recordCourse(loadCourses(), work.classLabel, work.steps.map((step) => step.text), new Date().toISOString()));
    }
  } else if (currentStepId() !== beforeId) {
    if (pendingLength !== null) {
      timerMinutes = pendingLength; // what the student's answers pointed to
      pendingLength = null;
    }
    startTimer(); // a new step starts a new countdown
  }
  // After a reading or study step, one optional question in the student's own words.
  if (choice === "done" && asksRecall(work.kind)) {
    recallStepId = beforeId;
    recallText = "";
    recallNote = "";
    mode = "recall";
  }
  renderWork();
}

function finishRecall(save) {
  if (save) {
    recalls = loadRecall();
    const next = addRecall(recalls, recallText, recallStepId, new Date().toISOString());
    if (next === recalls) {
      recallNote = "Write a few words, or tap Skip.";
      renderWork();
      workBody.querySelector("#recall-text")?.focus();
      return;
    }
    if (!saveRecall(next)) {
      recallNote = "That could not be saved here. Tap Skip to go on.";
      renderWork();
      workBody.querySelector("#recall-text")?.focus();
      return;
    }
    recalls = next;
  }
  recallText = "";
  recallNote = "";
  workNote = "";
  mode = allDone(work) ? "done" : "steps";
  renderWork();
}

function answerHelp(answer) {
  if (!helpCard) {
    return;
  }
  if (answer === null) {
    helpCard = null;
    helpNote = "";
  } else if (saveHelps(addHelp(loadHelps(), answer, helpCard.timer, new Date().toISOString()))) {
    helpCard = null;
    helpNote = "Noted.";
  } else {
    helpNote = "That could not be saved here. You can tap Not now.";
  }
  renderWork(false);
}

// One quiet question. Nothing waits on it, and Not now costs nothing.
function helpSection() {
  if (!helpCard) {
    return helpNote ? el("p", helpNote, { class: "hint", role: "status" }) : null;
  }
  const wrap = el("div", undefined, { class: "help-card", role: "group", "aria-label": "Did that help?" });
  wrap.append(el("p", "Did that way of working help?"));
  wrap.append(
    button("It helped", () => answerHelp("yes")),
    button("A bit", () => answerHelp("bit")),
    button("Not really", () => answerHelp("no")),
    button("Not now", () => answerHelp(null)),
  );
  if (helpNote) {
    wrap.append(el("p", helpNote, { class: "hint", role: "status" }));
  }
  return wrap;
}

function renderRecall() {
  workHeading.textContent = "Work";
  if (workNote) {
    const noteLine = el("p", undefined, { class: "reward", role: "status" });
    workBody.append(noteLine);
    announce(noteLine, `✓ ${workNote}`);
  }
  workBody.append(el("p", "One thing you just learned?", { class: "current-step", tabindex: "-1", id: "recall-question" }));
  workBody.append(el("p", "In your own words. Nothing is graded, and you can skip.", { class: "hint" }));
  const box = el("textarea", undefined, { id: "recall-text", rows: "3", maxlength: String(MAX_RECALL_LENGTH), "aria-label": "One thing you just learned?" });
  box.value = recallText;
  box.addEventListener("input", () => { recallText = box.value; });
  workBody.append(box);
  addMic(box);
  if (recallNote) {
    workBody.append(el("p", recallNote, { class: "gentle", role: "status" }));
  }
  workBody.append(button("Save answer", () => finishRecall(true), "primary"));
  workBody.append(button("Skip", () => finishRecall(false)));
  box.focus();
}

// A box for a stray thought, so the student can set it aside and go back to the step.
function parkSection() {
  const wrap = el("div", undefined, { class: "park" });
  const toggle = button("Park a thought", () => {
    parkOpen = !parkOpen;
    parkNote = "";
    renderWork(false);
    workBody.querySelector(parkOpen ? "#park-text" : "#park-toggle")?.focus();
  });
  toggle.id = "park-toggle";
  toggle.setAttribute("aria-expanded", parkOpen ? "true" : "false");
  wrap.append(toggle);
  if (!parkOpen) {
    return wrap;
  }
  const panel = el("div", undefined, { id: "park-panel", class: "park-panel" });
  const input = el("input", undefined, { type: "text", id: "park-text", maxlength: String(MAX_PARKED_LENGTH), "aria-label": "A thought for later" });
  input.value = parkText;
  input.addEventListener("input", () => { parkText = input.value; });
  const save = () => {
    parked = saveFailed ? parked : loadParked(); // another tab may have saved a thought
    const next = addParked(parked, parkText, new Date().toISOString());
    if (next === parked) {
      parkNote = "Write a few words first.";
    } else {
      parked = next;
      const heard = heardDistress(parkText) !== null;
      parkText = "";
      saveFailed = !saveParked(parked);
      parkNote = !saveFailed ? "Saved for later." : "That could not be saved here, so it will be lost if you close this page.";
      if (heard) parkNote += ` ${TRUSTED_ADULT_LINE}`;
    }
    renderWork(false);
    workBody.querySelector("#park-text")?.focus();
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      save();
    }
  });
  panel.append(input, button("Save thought", save));
  addMic(input);
  if (parkNote) {
    panel.append(el("p", parkNote, { class: "hint", role: "status" }));
  }
  if (parked.length > 0) {
    const list = el("ul", undefined, { class: "parked-list" });
    parked.slice(0, 5).forEach((item, i) => {
      const li = el("li", item.text);
      const remove = button("Remove", () => {
        parked = removeItem(saveFailed ? parked : loadParked(), item.id);
        saveFailed = !saveParked(parked);
        parkNote = "";
        renderWork(false);
        workBody.querySelector("#park-text")?.focus();
      }, "small");
      remove.setAttribute("aria-label", `Remove parked thought ${i + 1}`);
      li.append(" ", remove);
      list.append(li);
    });
    panel.append(list);
  }
  wrap.append(panel);
  return wrap;
}

// After two hints the student can word a question for a person. The app writes nothing for them:
// the boxes hold only their own words, and nothing is sent anywhere.
function askSection(step) {
  if (askOn === null) {
    askOn = step.text;
  }
  const wrap = el("div", undefined, { class: "ask" });
  wrap.append(el("p", "Ask a person", { class: "ask-title" }));
  wrap.append(el("p", "A person can help most. Fill this in, then copy it or show it.", { class: "hint" }));
  const adult = el("p", undefined, { class: "gentle", role: "status", id: "ask-adult" });
  const showAdult = () => {
    const line = askSoundsSerious() ? TRUSTED_ADULT_LINE : "";
    if (adult.textContent !== line) adult.textContent = line;
  };
  const boxes = [
    ["ask-on", "I'm on:", () => askOn, (v) => { askOn = v; }],
    ["ask-tried", "I tried:", () => askTried, (v) => { askTried = v; }],
    ["ask-dont-get", "I don't get:", () => askDontGet, (v) => { askDontGet = v; }],
  ];
  for (const [id, label, get, set] of boxes) {
    const box = el("textarea", undefined, { id, rows: "2", maxlength: String(MAX_ASK_LENGTH), "aria-label": label });
    box.value = get();
    box.addEventListener("input", () => {
      set(box.value);
      dropTidy();
      fillTidy(tidyHolder);
      showAdult();
    });
    wrap.append(box);
    if (id !== "ask-on") addMic(box);
  }
  const tidyHolder = el("div", undefined, { class: "tidy" });
  fillTidy(tidyHolder);
  showAdult();
  wrap.append(adult, tidyHolder);
  const status = el("p", undefined, { class: "gentle", role: "status", id: "ask-status" });
  const copy = button("Copy my question", () => {
    const fields = { on: askOn, tried: askTried, dontGet: askDontGet };
    if (!hasOwnWords(fields)) {
      announce(status, "Write a little in I tried or I don't get first.");
      return;
    }
    const question = tidyUsing && tidied !== "" ? tidied : buildQuestion(fields);
    const showFallback = () => {
      const shown = el("textarea", undefined, { id: "ask-copy-fallback", rows: "4", readonly: "", "aria-label": "Your question, to copy" });
      shown.value = question;
      wrap.append(shown);
      shown.focus();
      shown.select();
      announce(status, "Copying did not work here. Select the text above and copy it.");
    };
    const clip = globalThis.navigator && globalThis.navigator.clipboard;
    if (clip && typeof clip.writeText === "function") {
      clip.writeText(question).then(() => announce(status, "Copied."), showFallback);
    } else {
      showFallback();
    }
  });
  wrap.append(copy, status);
  return wrap;
}

function answerBlock(answer) {
  const minutes = askBlock;
  askBlock = null;
  if (minutes !== null && answer !== null) {
    blockAnswers = loadBlockAnswers();
    const next = addBlockAnswer(blockAnswers, minutes, answer, new Date().toISOString());
    if (next !== blockAnswers && !saveBlockAnswers(next)) {
      blockNote = BLOCK_SAVE_FAILED;
    } else {
      blockAnswers = next;
      const learned = suggestedLength(blockAnswers, Date.now());
      pendingLength = learned !== null && learned !== timerMinutes ? learned : null;
      blockNote = learned !== null ? `${BLOCK_NOTED} ${learnedLine(learned)}` : BLOCK_NOTED;
    }
  }
  if (minutes !== null && (answer === "shorter" || answer === "longer")) {
    startFollowUp(minutes, answer); // sets its state before its first wait; it redraws when the line arrives
  }
  renderWork(false);
}

// One quiet question when a countdown ends. Skip saves nothing. The student can ignore it and go on.
function blockSection() {
  if (askBlock !== null && !shouldAsk(endMs, Date.now())) {
    askBlock = null; // too long ago to ask now
  }
  if (askBlock === null) {
    const note = blockNote ? el("p", blockNote, { class: "hint", role: "status" }) : null;
    if (followUp === null) {
      return note;
    }
    const wrap = el("div", undefined, { class: "follow-up" });
    if (note) {
      wrap.append(note);
    }
    const line = el("p", followUp.line ?? FOLLOW_UP_THINKING, { class: "gentle", id: "follow-up-line", role: "status" });
    wrap.append(line, button(FOLLOW_UP_DONE, () => { resetFollowUp(); renderWork(false); }, "small"));
    const helper = followUp.line === null ? coachHelper() : null;
    if (helper) {
      wrap.append(el("p", `The length you tried and how it felt are sent to ${helper.label}.`, { class: "hint" }));
    }
    return wrap;
  }
  const wrap = el("div", undefined, { class: "help-card", role: "group", "aria-label": BLOCK_QUESTION });
  wrap.append(el("p", BLOCK_QUESTION));
  for (const answer of offeredAnswers(askBlock)) {
    wrap.append(button(BLOCK_LABELS[answer], () => answerBlock(answer)));
  }
  wrap.append(button(BLOCK_SKIP, () => answerBlock(null)));
  return wrap;
}

// An optional line the student writes for this step: how they will know it is finished.
function doneWhenSection(step) {
  const wrap = el("div", undefined, { class: "done-when-box" });
  const stepId = step.id;
  const save = (text) => {
    if (catchUp() === "gone") {
      closeWork();
      return;
    }
    work = setDoneWhen(work, stepId, text);
    persistWork();
    doneWhenOpen = false;
    renderWork(false);
    workBody.querySelector("#done-when-open")?.focus();
  };
  if (!doneWhenOpen) {
    const open = button(step.doneWhen ? DONE_WHEN_CHANGE : DONE_WHEN_ADD, () => {
      doneWhenOpen = true;
      doneWhenText = step.doneWhen ?? "";
      renderWork(false);
      workBody.querySelector("#done-when-text")?.focus();
    }, "small");
    open.id = "done-when-open";
    wrap.append(open);
    return wrap;
  }
  const input = el("input", undefined, { type: "text", id: "done-when-text", maxlength: String(MAX_DONE_WHEN_LENGTH), "aria-label": DONE_WHEN_PROMPT });
  input.value = doneWhenText;
  input.addEventListener("input", () => { doneWhenText = input.value; });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      save(doneWhenText);
    }
  });
  wrap.append(el("p", DONE_WHEN_PROMPT, { class: "hint" }), input, button(DONE_WHEN_SAVE, () => save(doneWhenText), "small"));
  if (step.doneWhen) {
    wrap.append(button(DONE_WHEN_CLEAR, () => save(""), "small"));
  }
  return wrap;
}

// focusStep is true when the screen opens or the student's tap replaced the step view.
// Other redraws (timer, countdown controls, step list) keep focus on the same button.
function renderWork(focusStep = true) {
  stopVoice(); // the voice and the microphone stop whenever the screen is drawn again (design/voice.md)
  const active = document.activeElement;
  const keepId = !focusStep && workBody.contains(active) ? active.id : "";
  const keepLabel = !focusStep && workBody.contains(active) && active.tagName === "BUTTON" ? active.textContent : null;
  const hadFocus = !focusStep && workBody.contains(active);
  workBody.replaceChildren();
  if (mode === "recall") {
    renderRecall();
    return;
  }
  if (mode === "done" || allDone(work)) {
    workHeading.textContent = "All your steps are done.";
    workBody.append(button("Close", closeWork, "primary"));
    const doneHelp = helpSection();
    if (doneHelp) workBody.append(doneHelp);
    workBody.querySelector("button")?.focus();
    return;
  }
  workHeading.textContent = "Work";

  const index = currentIndex(work);
  const step = work.steps[index];
  const total = work.steps.length;
  workBody.append(el("h3", `Step ${doneCount(work) + 1} of ${total}`, { tabindex: "-1" }));
  const bar = el("progress", undefined, { class: "step-progress", max: String(total), "aria-hidden": "true" });
  bar.value = doneCount(work);
  workBody.append(bar);
  const stepText = el("p", step.text, { class: "current-step", tabindex: "-1" });
  workBody.append(stepText);
  const readThis = readButton(() => step.text);
  if (readThis) workBody.append(readThis);
  if (step.doneWhen && !(mode === "steps" && doneWhenOpen)) {
    workBody.append(el("p", `${DONE_WHEN_LABEL} ${step.doneWhen}`, { class: "hint done-when" }));
  }
  if (workNote) {
    const reward = workNote === "Step done." || workNote.startsWith("That counts");
    const noteLine = el("p", undefined, { class: reward ? "reward" : "gentle", role: "status" });
    workBody.append(noteLine);
    announce(noteLine, reward ? `✓ ${workNote}` : workNote);
  }
  if (timeUp && mode === "steps") {
    const timeLine = el("p", undefined, { class: "gentle", role: "status" });
    workBody.append(timeLine);
    announce(timeLine, "Time's up. Keep going, or tap Still working.");
  }

  if (mode === "stuck") {
    const hint = hintAt(hintsShown);
    let focusTarget;
    workBody.append(el("p", "Stuck is okay.", { class: "hint" }));
    if (hint === null) {
      focusTarget = el("p", "That's all the hints for now. Try the first small part, or tap Still working.", { class: "gentle", tabindex: "-1" });
    } else {
      focusTarget = el("p", hint, { class: "gentle", tabindex: "-1" });
    }
    workBody.append(focusTarget);
    if (hint !== null) {
      workBody.append(button("Another hint", () => { hintsShown += 1; renderWork(); }));
    }
    if (showAskPerson(Math.min(hintsShown + 1, STUCK_HINTS.length), STUCK_HINTS.length)) {
      workBody.append(askSection(step));
    }
    workBody.append(coachSection(step));
    if (chatReady()) {
      const talkButton = button(TALK_ABOUT_BUTTON, () => openChatAboutStep(step.text, work.kind ?? getChosenKind(), () => workBody.querySelector("#stuck-talk")?.focus(), { close: closeWork, end: endWork }));
      talkButton.id = "stuck-talk";
      workBody.append(talkButton);
    }
    if (LOOKUP_ENABLED) {
      const lookButton = button("Look it up", () => openLookup({
        screen: "work",
        label: "Back to the step",
        focusAfter: () => workBody.querySelector("#stuck-lookup")?.focus(),
      }));
      lookButton.id = "stuck-lookup";
      workBody.append(lookButton);
    }
    workBody.append(button("Back to the step", () => { mode = "steps"; renderWork(); }));
    focusTarget.focus();
    return;
  }

  if (mode === "drifting") {
    const box = el("textarea", undefined, { id: "split-text", rows: "2", maxlength: "500", "aria-label": "The smallest part of this step" });
    box.value = driftStart(step.text);
    workBody.append(el("p", "Start with the smallest part of this.", { class: "hint" }));
    workBody.append(box);
    if (driftNote) {
      workBody.append(el("p", driftNote, { class: "gentle" }));
    }
    workBody.append(button("Start this part", () => {
      const before = work;
      choose("drifted", box.value);
      if (work === before && mode === "steps") {
        // Nothing changed: keep the box open so the student can make it smaller.
        mode = "drifting";
        driftNote = "Make it a bit smaller, or tap Back to the step.";
        renderWork();
        workBody.querySelector("#split-text")?.focus();
      }
    }, "primary"));
    workBody.append(button("Back to the step", () => { mode = "steps"; driftNote = ""; renderWork(); }));
    box.focus();
    return;
  }

  const block = blockSection();
  if (block) workBody.append(block);
  workBody.append(doneWhenSection(step));

  const stepHelp = helpSection();
  if (stepHelp) workBody.append(stepHelp);

  const ring = timerOn ? el("div", undefined, { class: "ring" }) : null;
  if (ring) {
    ring.append(ringSvg(ringFraction(secondsLeft, timerMinutes * 60)), el("span", formatTime(secondsLeft), { class: "ring-time" }));
    workBody.append(ring);
  }

  const choices = el("div", undefined, { class: "kind-buttons answers" });
  choices.append(
    button("Done", () => choose("done"), "kind"),
    button("Still working", () => choose("still"), "kind"),
    button("Stuck", () => { mode = "stuck"; workNote = ""; renderWork(); }, "kind"),
    button("Drifted", () => { mode = "drifting"; driftNote = ""; workNote = ""; renderWork(); }, "kind"),
  );
  const othersLeft = work.steps.some((s, i) => i !== index && !s.done);
  if (othersLeft) {
    const later = button("Later", () => choose("later"), "kind");
    later.classList.add("later");
    choices.append(later);
  }
  workBody.append(choices);

  const timerLabel = el("label", undefined, { class: "timer-toggle" });
  const toggle = el("input", undefined, { type: "checkbox", id: "timer-on" });
  toggle.checked = timerOn;
  toggle.addEventListener("change", () => {
    timerOn = toggle.checked;
    if (timerOn) startTimer(); else { stopTimer(); timeUp = false; }
    renderWork(false); // focus is put back on the new checkbox by id
  });
  timerLabel.append(toggle, " Show a countdown");
  workBody.append(timerLabel);

  if (timerOn) {
    const pick = el("div", undefined, { class: "kind-buttons" });
    for (const minutes of TIMER_CHOICES) {
      const b = button(`${minutes} minutes`, () => { timerMinutes = minutes; pendingLength = null; startTimer(); renderWork(false); }, "kind");
      if (minutes === timerMinutes) b.setAttribute("aria-pressed", "true");
      pick.append(b);
    }
    workBody.append(pick);
    const learnedNow = suggestedLength(blockAnswers, Date.now());
    if (learnedNow !== null) {
      workBody.append(el("p", learnedLine(learnedNow), { class: "hint" }));
    }
  }

  const listToggle = button(workListOpen ? "Hide my steps" : "Show all my steps", () => {
    workListOpen = !workListOpen;
    renderWork(false);
    workBody.querySelector("#work-list-toggle")?.focus();
  }, "quiet");
  listToggle.id = "work-list-toggle";
  workBody.append(listToggle);
  if (workListOpen) {
    workBody.append(stepListNode(work));
  }

  workBody.append(parkSection());

  workBody.append(button("Back to home", closeWork, "quiet"));
  // Keep focus where it was; if that control is gone (or it was the step text), the step gets it,
  // so keyboard and screen-reader users are never dropped to the top of the page.
  let kept = null;
  if (keepId) {
    kept = workBody.querySelector(`#${keepId}`);
  } else if (keepLabel !== null) {
    kept = [...workBody.querySelectorAll("button")].find((b) => b.textContent === keepLabel) ?? null;
  }
  if (focusStep || (hadFocus && !kept)) {
    stepText.focus();
  } else {
    kept?.focus();
  }
}

export function initWork({ onClose: onCloseFn, getChosenKind: getter, getClassLabel: labelGetter, getAssignmentText: textGetter = () => "" }) {
  onClose = onCloseFn;
  getChosenKind = getter;
  getClassLabel = labelGetter;
  getAssignmentText = textGetter;
  onOtherTabSaved(followOtherTab);
}

// The same steps are open in two tabs: a step finished in the other one is finished here too. Nothing changes while a box
// is open here (Stuck, Drifted, a recall question); the next tap catches up first.
function followOtherTab() {
  if (currentScreenName() !== "work" || !work || mode !== "steps") return;
  const before = JSON.stringify(work.steps);
  if (catchUp() === "joined" && JSON.stringify(work.steps) !== before) showNewest(false);
}

function showNewest(focusStep) {
  mode = "steps";
  if (allDone(work)) {
    stopTimer();
    mode = "done";
  }
  renderWork(focusStep);
}
