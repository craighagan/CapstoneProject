// The home screen: the paste form, the kind buttons, the steps preview, the optional AI helper, and
// the "pick up where you left off" card (design/paste-and-split.md, design/home-screen.md, design/ai-path.md).
// The AI suggestions are hidden unless a helper is ready and the student ticks the box. Any failure falls
// back to the starter steps. Text from the student is only ever put on screen with textContent (DECISIONS T11).
import { cleanPastedText, limitPaste } from "../logic/clean-text.js";
import { KINDS, DEFAULT_STEP_COUNT, starterStepsFor, withTwoMinuteStart, showingLine } from "../logic/starter-steps.js";
import { suggestKind, findRequirements, coreTask, findDueDates } from "../logic/heuristics.js";
import { lineFor, makeSteps } from "../logic/step-maker.js";
import { BY_AI, CHOICE_LINE, KIND_CHIPS, SOME_AI, SWITCH_LINE, WITHOUT_AI } from "../logic/step-words.js";
import { normalizeStepCount, DEFAULT_PICKED_COUNT } from "../logic/step-count.js";
import { heardDistress, isBrief } from "../logic/distress.js";
import { TRUSTED_ADULT_LINE } from "../logic/chat.js";
import { loadWork, loadParked, loadCourses, loadLookbackCardDate, saveLookbackCardDate, takeSkipLookbackClock, loadAbout, loadDeviceAi, loadDevicePicked, saveDevicePicked, loadUseAiForSteps, saveUseAiForSteps, loadDraft, saveDraft } from "../storage.js";
import { courseFor, offerLine, offerButton } from "../logic/courses.js";
import { aboutIsSent } from "../logic/about-me.js";
import { normalizeClassLabel, classLine, CLASS_LABEL_TITLE, CLASS_LABEL_HINT } from "../logic/class-label.js";
import {
  lookbackCardState, thoughtsToShow, LOOKBACK_CARD_LINE, LOOKBACK_OPEN_LABEL, LOOKBACK_LATER_LABEL, THOUGHTS_HEADING, THOUGHTS_HINT,
  ALL_DONE_LINE, CLOSE_APP_LINE,
} from "../logic/return-visit.js";
import { pickupLine, pickupWhere } from "../logic/home.js";
import { currentIndex, allDone } from "../logic/work.js";
import { inUseHelper, usableServices, pasteStatus, isReady, effortRefusedLine, STEPS_WITH_AI, STEPS_WITHOUT_AI } from "../logic/ai-services.js";
import { readKey } from "../keystore.js";
import { askService } from "../ai-direct.js";
import { detectEngine, askDevice } from "../device-ai-engine.js";
import { setTextWithSaid } from "../ui/service-said.js";
import { rejectedNode, clearRejected } from "../ui/rejected-steps.js";
import { hasOtherReady } from "../logic/service-failure.js";
import { coachHelper } from "../coach-ai.js";
import { initSettings, getAiSettings, onAiChange, setChosenHelper } from "../settings.js";
import { showScreen, currentScreenName, openStepsPreview, stepsPreviewIsOpen, placeStepsPreview, registerOnLeaveHome } from "../ui/screens.js";
import { where } from "../ui/helpers.js";
import { onOtherTabSaved } from "../other-tabs.js";
import { openWorkScreen, stepListNode } from "./work.js";
import { initStepsEditor, closeEditor, openFreshEditor, freshEditorOpen, editorDraft, addLineToEditor } from "./steps-editor.js";
import { GOOGLE_HINT, googleDayUrl } from "../logic/google-calendar.js";
import { googleLink } from "../ui/google-link.js";
import { openCalendarWith } from "./calendar.js";
import { MAX_STEPS, MAX_STEP_LENGTH } from "../logic/step-editor.js";
import { ownStart, OWN_STEPS_HEADING, STARTER_STEPS_HEADING } from "../logic/own-steps.js";
import { ADD_AS_STEP, fillCheck } from "./step-check.js";

const textBox = document.getElementById("assignment-text");
const kindButtons = document.getElementById("kind-buttons");
const showButton = document.getElementById("show-steps");
const writeButton = document.getElementById("write-steps");
const stepsHeading = document.getElementById("steps-heading");
const message = document.getElementById("message");
const stepsList = document.getElementById("steps");
const showMore = document.getElementById("show-more");
const showingNote = document.getElementById("showing-note");
const startButton = document.getElementById("start");
const ready = document.getElementById("ready");

let chosenKind = null;
let allSteps = [];
let effortLineShown = false; // the thinking-setting line is shown once per visit to this screen
let suggestAbort = null; // cancels the AI request started from the home screen
let suggestRun = 0; // changes when the student moves on, so a late reply is not used
let mine = false; // the student wrote or changed the steps on screen
let adultShownFor = null; // the words the trusted-adult line was already shown for
let replaceAsked = false; // "this replaces your steps" was shown; the next press goes ahead

// ---------- half-finished work (design/keep-data-safe.md) ----------
// What is typed and picked here, and steps not started yet, are kept in this browser until Start. Written shortly after
// each change and when the page is hidden.
let draftTimer = null;
let draftDirty = false;
let draftHeld = false; // after the trusted-adult line: those words are not kept (as on the iPhone)
let draftSteps = null; // steps from the last visit, waiting to be put back
let sourceLine = "";
let switchedTo = null; // the kind of work picked under "Not quite? Switch to:", or null
let switchChoices = []; // the kinds offered there for the steps on screen; none once the steps are the student's own

function touchDraft() {
  draftDirty = true;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(writeDraft, 300);
}

function writeDraft() {
  clearTimeout(draftTimer);
  if (!draftDirty || draftHeld) return;
  draftDirty = false;
  const open = editorDraft();
  const steps = draftSteps ?? {
    steps: open ? open.steps : stepsPreviewIsOpen() ? allSteps : [],
    shown: open ? open.steps.length : shownCount,
    writing: open?.writing === true,
    mine: mine || open !== null,
    source: sourceAfter(sourceLine, open?.withIdea === true),
    as: switchedTo,
  };
  saveDraft({ text: textBox.value, className: classInput.value, kind: chosenKind, count: pickedCount(), ...steps });
}

// After Start the text belongs to the steps being worked on, so this form is empty again.
function clearDraft() {
  clearTimeout(draftTimer);
  draftDirty = false;
  draftHeld = false;
  draftSteps = null;
  saveDraft(null);
}

globalThis.addEventListener("pagehide", writeDraft);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) writeDraft();
});

function restoreDraft() {
  const saved = loadDraft();
  if (saved === null) return;
  textBox.value = saved.text;
  classInput.value = saved.className;
  for (const radio of countRadios) radio.checked = Number(radio.value) === saved.count;
  if (saved.kind !== null) chooseKind(saved.kind);
  else refreshKindSuggestion();
  refreshCourseOffer();
  if (saved.steps) draftSteps = { steps: saved.steps, shown: saved.shown, writing: saved.writing, mine: saved.mine, source: saved.source, as: saved.as ?? null };
  clearTimeout(draftTimer);
  draftDirty = false; // nothing changed: it is already saved
}

// Puts unstarted steps back once the paste form is showing, without moving the page or the keyboard.
function restoreDraftSteps() {
  if (draftSteps === null) return;
  const back = draftSteps;
  draftSteps = null;
  if (back.writing) {
    openOwnEditor(back.steps, back.source, true);
  } else {
    allSteps = back.steps;
    mine = back.mine;
    madeFromText = !back.mine;
    showSource(back.source);
    const made = back.source === WITHOUT_AI && !back.mine ? makeSteps(cleanPastedText(textBox.value), { kind: chosenKind, count: pickedCount(), as: back.as }) : null;
    offerSwitch(made, back.as);
    stepsHeading.textContent = back.source === "" ? OWN_STEPS_HEADING : STARTER_STEPS_HEADING;
    renderSteps(back.shown);
    showRequirements(textBox.value);
    placeStepsPreview(true);
  }
}

// The student has steps of their own on screen that a new list would replace.
function hasOwnSteps() {
  const open = editorDraft();
  if (open?.writing) return open.steps.some((step) => step.trim() !== "");
  if (open) return mine || JSON.stringify(open.steps) !== JSON.stringify(allSteps.slice(0, shownCount));
  return mine && stepsPreviewIsOpen() && allSteps.length > 0;
}

// The student moved on while an AI was still thinking: its steps are not used, so nothing they did is replaced.
function dropSuggestion(line = "") {
  if (!suggesting) return;
  suggestRun += 1;
  suggestAbort?.abort();
  message.textContent = line;
}

for (const kind of KINDS) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "kind";
  button.dataset.kind = kind.id;
  button.setAttribute("aria-pressed", "false");
  button.textContent = kind.label;
  button.addEventListener("click", () => chooseKind(kind.id));
  kindButtons.appendChild(button);
}

function chooseKind(id) {
  chosenKind = id;
  for (const button of kindButtons.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.kind === id));
  }
  message.textContent = "";
  refreshKindSuggestion();
  touchDraft();
}

// A suggested kind, worked out from the pasted words. The student must tap it; nothing is picked for them.
const kindSuggestion = document.getElementById("kind-suggestion");
const kindSuggestionText = document.getElementById("kind-suggestion-text");
const kindSuggestionUse = document.getElementById("kind-suggestion-use");
let suggestedKind = null;

function refreshKindSuggestion() {
  suggestedKind = chosenKind === null ? suggestKind(limitPaste(textBox.value).text) : null;
  kindSuggestion.hidden = suggestedKind === null;
  if (suggestedKind !== null) {
    const label = KINDS.find((kind) => kind.id === suggestedKind).label;
    kindSuggestionText.textContent = `Looks like: ${label}.`;
  }
}

textBox.addEventListener("input", refreshKindSuggestion);
textBox.addEventListener("input", () => {
  if (textBox.value.trim() === "") draftHeld = false;
  replaceAsked = false;
  dropSuggestion("You changed the assignment, so I stopped. Press Suggest some to start when you're ready.");
  touchDraft();
});
kindSuggestionUse.addEventListener("click", () => {
  const id = suggestedKind;
  if (id !== null) {
    chooseKind(id);
    kindButtons.querySelector(`[data-kind="${id}"]`).focus();
  }
});

// The lines of the assignment that say what the finished work must have, copied as they were pasted.
const requirementsBox = document.getElementById("requirements");
const requirementsList = document.getElementById("requirements-list");

let requirementLines = [];
const checkButton = document.getElementById("check-steps");
const checkHolder = document.getElementById("steps-check");

const mainThing = document.getElementById("requirements-main");
const dueDates = document.getElementById("requirements-dates");

function showRequirements(text) {
  const cleaned = cleanPastedText(text);
  const lines = findRequirements(cleaned);
  requirementLines = lines;
  checkButton.hidden = lines.length === 0;
  checkHolder.replaceChildren();
  refreshLines();
  const main = coreTask(cleaned);
  mainThing.textContent = main !== null && !lines.includes(main) ? `The main thing: ${main}` : "";
  mainThing.hidden = mainThing.textContent === "";
  const dues = findDueDates(cleaned);
  dueDates.replaceChildren(
    ...dues.map((due) => {
      const add = document.createElement("button");
      add.type = "button";
      add.className = "quiet";
      add.textContent = `Put "${due.title}" on my calendar`;
      add.addEventListener("click", () => openCalendarWith(due));
      const row = document.createElement("p");
      row.append(add, " ", googleLink(googleDayUrl(due), due.title));
      return row;
    }),
  );
  if (dues.length > 0) {
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = GOOGLE_HINT;
    dueDates.append(hint);
  }
  dueDates.hidden = dueDates.childElementCount === 0;
  requirementsBox.hidden = lines.length === 0 && mainThing.hidden && dueDates.hidden;
}

// "Add as a step" beside each line, or "Added" while that line is one of the steps on screen.
function refreshLines() {
  const steps = editorDraft()?.steps ?? allSteps.slice(0, shownCount);
  const have = new Set(steps.map((step) => step.trim()));
  requirementsList.replaceChildren(
    ...requirementLines.map((line) => {
      const item = document.createElement("li");
      item.append(line, " ");
      if (have.has(line.slice(0, MAX_STEP_LENGTH).trim())) {
        const added = document.createElement("span");
        added.className = "hint";
        added.tabIndex = -1;
        added.textContent = "Added";
        item.append(added);
      } else if (steps.length < MAX_STEPS) {
        const add = document.createElement("button");
        add.type = "button";
        add.className = "small";
        add.textContent = ADD_AS_STEP;
        add.setAttribute("aria-label", `${ADD_AS_STEP}: ${line}`);
        add.addEventListener("click", () => {
          addLineAsStep(line);
          // The button is gone, so the keyboard stays on this line. In the editor it is already on the new step.
          if (editorDraft() === null) requirementsList.children[requirementLines.indexOf(line)]?.querySelector("span")?.focus();
        });
        item.append(add);
      }
      return item;
    }),
  );
}

// The student chose one of the assignment's own lines: it goes after the steps on screen, word for word.
function addLineAsStep(line) {
  if (editorDraft() !== null) {
    addLineToEditor(line);
    return;
  }
  allSteps = [...allSteps.slice(0, shownCount), line.slice(0, MAX_STEP_LENGTH), ...allSteps.slice(shownCount)];
  mine = true;
  renderSteps(shownCount + 1);
}

function checkMySteps() {
  fillCheck(checkHolder, requirementLines, allSteps.slice(0, shownCount), (line) => {
    addLineAsStep(line);
    checkMySteps();
    checkHolder.focus();
  });
}

// The step count the student picked (3, 5 or 8). It is how many steps show first, a guide not a limit.
const countRadios = document.querySelectorAll('input[name="step-count"]');
for (const radio of countRadios) radio.addEventListener("change", touchDraft);

function pickedCount() {
  const chosen = Array.from(countRadios).find((radio) => radio.checked);
  return normalizeStepCount(chosen ? chosen.value : DEFAULT_PICKED_COUNT);
}

// How many steps are on screen. Start runs exactly these.
let shownCount = DEFAULT_STEP_COUNT;
let madeFromText = false; // the steps on screen came from the student's assignment, not the starter list

function renderSteps(count) {
  closeEditor();
  checkHolder.replaceChildren(); // an old check is not kept once the steps change
  shownCount = count;
  stepsList.replaceChildren();
  for (const step of allSteps.slice(0, count)) {
    const item = document.createElement("li");
    item.textContent = step;
    stepsList.appendChild(item);
  }
  showMore.hidden = count >= allSteps.length;
  showingNote.textContent = showingLine(Math.min(count, allSteps.length), allSteps.length);
  refreshSwitch();
  refreshLines();
  touchDraft();
}

showButton.addEventListener("click", async () => {
  const { text, truncated } = limitPaste(textBox.value);
  if (text === "") {
    message.textContent = "Paste something to start.";
    return;
  }
  if (chosenKind === null) {
    message.textContent = "Tap the kind of work it is, then try again.";
    return;
  }

  if (suggesting) {
    return;
  }
  // The student's own few words sound serious: the line comes first, with no steps, nothing kept and nothing sent. A
  // second press goes on, because the words may belong to the assignment (design/distress-check.md).
  if (heardDistress(text) === "serious" && isBrief(text) && adultShownFor !== text) {
    adultShownFor = text;
    placeStepsPreview(false);
    hideWorkChoice();
    clearDraft();
    draftHeld = true;
    showLines(TRUSTED_ADULT_LINE, ADULT_GO_ON);
    return;
  }
  if (hasOwnSteps() && !replaceAsked) {
    replaceAsked = true;
    message.textContent = "This replaces the steps you wrote. Press Suggest some to start again to go ahead.";
    return;
  }
  replaceAsked = false;
  if (aiHelperToUse()) {
    suggesting = true;
    try {
      await suggestWithChosenService(text);
    } finally {
      suggesting = false;
    }
    return;
  }
  if (deviceToUse()) {
    suggesting = true;
    try {
      await suggestOnDevice(text);
    } finally {
      suggesting = false;
    }
    return;
  }

  message.textContent = "";
  showOwnSuggestions(text, truncated ? "That's a long one. The first 6,000 characters are kept." : "");
});

const ADULT_GO_ON = "If these words are from your assignment, press Suggest some to start again.";

// The line under the buttons. The trusted-adult line, when there is one, comes first and stands out.
function showLines(adult, ...rest) {
  message.textContent = rest.filter((line) => line !== "").join(" ");
  if (adult !== "") {
    const strong = document.createElement("strong");
    strong.className = "adult-line";
    strong.textContent = adult;
    message.prepend(strong, " ");
  }
}

// The trusted-adult line for what is typed, or "". A long paste is mostly the teacher's words, so only the serious ones count.
function adultLine(text) {
  const heard = heardDistress(text);
  return heard === "serious" || (heard === "strained" && isBrief(text)) ? TRUSTED_ADULT_LINE : "";
}

// Steps made from the assignment with no AI (design/step-maker.md). When the assignment offers two kinds of work the
// app asks which one first; when it finds nothing it is sure of, the starter steps show as before.
// note: words for the message line, shown with the steps. pick: the choice the student tapped, or null.
const workChoice = document.getElementById("work-choice");
const workChoiceLine = document.getElementById("work-choice-line");
const workChoiceButtons = document.getElementById("work-choice-buttons");

function hideWorkChoice() {
  workChoice.hidden = true;
  workChoiceButtons.replaceChildren();
}

function askWhichWork(text, note, labels) {
  workChoiceLine.textContent = CHOICE_LINE;
  workChoiceButtons.replaceChildren(
    ...labels.map((label) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => showOwnSuggestions(text, note, label));
      return button;
    }),
  );
  // Older steps would still have a Start button under the question.
  placeStepsPreview(false);
  closeEditor();
  allSteps = [];
  mine = false;
  touchDraft();
  workChoice.hidden = false;
  workChoiceLine.focus();
}

// Says plainly whether an AI made the steps on screen. "" when the student wrote them.
function showSource(line) {
  const node = document.getElementById("steps-source");
  sourceLine = line;
  node.textContent = line;
  node.hidden = line === "";
}

// Where a list came from once an AI's idea was added to it.
function sourceAfter(line, withIdea) {
  return withIdea && line !== BY_AI ? SOME_AI : line;
}

// "Not quite? Switch to:" under steps made from a few words. A tap makes the steps again for that kind of work. The row
// goes away as soon as the student changes a step, so it can never replace something they wrote.
const switchRow = document.getElementById("switch-kind");
document.getElementById("switch-kind-line").textContent = SWITCH_LINE;

function offerSwitch(made, as = null) {
  switchedTo = as;
  switchChoices = made?.choices ?? [];
}

function refreshSwitch() {
  switchRow.hidden = mine || switchChoices.length === 0;
  document.getElementById("switch-kind-buttons").replaceChildren(
    ...(switchRow.hidden ? [] : switchChoices).map(({ id, label }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => showOwnSuggestions(textBox.value, "", null, id));
      return button;
    }),
  );
}

// A short assignment gives fewer steps than the student picked. The starter steps for the kind then wait under
// "Show more steps", so the student can have them without being given filler.
function withStarterSteps(made, text) {
  if (made === null) {
    return starterStepsFor(chosenKind, cleanPastedText(text));
  }
  return made.steps.length >= pickedCount() ? made.steps : [...made.steps, ...starterStepsFor(chosenKind).filter((step) => !made.steps.includes(step))];
}

function showOwnSuggestions(pasted, note, pick = null, as = null) {
  const { text } = limitPaste(pasted);
  const made = makeSteps(cleanPastedText(text), { kind: chosenKind, count: pickedCount(), pick, as });
  hideWorkChoice();
  if (made !== null && made.choice) {
    askWhichWork(text, note, made.choice);
    return;
  }
  madeFromText = made !== null;
  mine = false;
  offerSwitch(made, as);
  showSource(WITHOUT_AI);
  allSteps = withStarterSteps(made, text);
  stepsHeading.textContent = STARTER_STEPS_HEADING;
  ready.textContent = "";
  renderSteps(made === null ? pickedCount() : made.show); // the rest are under Show more steps
  showRequirements(text);
  showLines(adultLine(text), note, as === null ? "" : `Switched to ${KIND_CHIPS[as]}.`, made === null ? "" : lineFor(made));
  openStepsPreview();
}
textBox.addEventListener("input", hideWorkChoice); // a question about old text goes away

// "I'll write my steps": the main path. The assignment text and the kind are optional; the student types
// the steps in the editor, starting from one empty box (design/own-steps-w10.md).
writeButton.addEventListener("click", () => {
  if (freshEditorOpen()) {
    document.getElementById("editor-heading").focus(); // already writing: keep what was typed
    return;
  }
  // Steps the student already wrote open again instead of an empty box.
  openOwnEditor(hasOwnSteps() ? (editorDraft()?.steps ?? allSteps) : [""], hasOwnSteps() ? sourceLine : "");
});

// Opens the editor on the paste screen with startDraft in its boxes. Nothing is saved until Start.
// source: where startDraft came from ("" when the student writes them). quiet: put back as the page opens.
function openOwnEditor(startDraft, source = "", quiet = false) {
  const start = ownStart(textBox.value);
  dropSuggestion();
  replaceAsked = false;
  mine = false;
  showSource(source);
  offerSwitch(null);
  allSteps = [];
  shownCount = 0;
  ready.textContent = "";
  stepsHeading.textContent = OWN_STEPS_HEADING;
  renderSteps(0);
  showRequirements(start.text);
  showLines(adultLine(start.text), start.truncated ? "That's a long one. The first 6,000 characters are kept." : "");
  if (quiet) placeStepsPreview(true);
  else openStepsPreview();
  openFreshEditor(
    start.text,
    startDraft,
    editedSteps,
    () => {
      allSteps = [];
      mine = false;
      placeStepsPreview(false);
      touchDraft();
      writeButton.focus();
    },
    quiet,
  );
}

// The student pressed Done in the editor. withIdea: an AI's idea is in the list.
function editedSteps(edited, withIdea) {
  allSteps = edited;
  mine = true;
  showSource(sourceAfter(sourceLine, withIdea));
  renderSteps(edited.length);
  stepsList.focus();
}

// "Use these as my steps" from the chat (design/talk-about-step-w14.md): the lines open in the editor for the
// student to change. Returns false, changing nothing, when the student is already writing steps.
export function openStepsFromChat(steps, kind) {
  if (hasOwnSteps() || freshEditorOpen() || !Array.isArray(steps) || steps.length === 0) {
    return false;
  }
  if (chosenKind === null && kind) {
    chooseKind(kind);
  }
  showScreen("home");
  openOwnEditor(steps, BY_AI);
  return true;
}

document.getElementById("two-minute").addEventListener("click", () => {
  const before = allSteps.length;
  allSteps = withTwoMinuteStart(allSteps);
  // The general starter steps keep the picked count (design/step-count-w2.md). Any other list keeps every step showing.
  const general = sourceLine === WITHOUT_AI && !madeFromText && !mine;
  renderSteps(general ? shownCount : shownCount + allSteps.length - before);
  stepsList.focus();
});

showMore.addEventListener("click", () => {
  renderSteps(allSteps.length);
  stepsList.focus();
});

// The editor changes the steps on screen. Once the student has changed them, the list is theirs: the built-in steps
// that were not shown are dropped, so "Showing N of M" and Show more steps do not bring back steps they did not keep
// (found in the 2026-12-01 rerun; the earlier rule in design/steps-editor-w1.md is changed on purpose).
initStepsEditor(
  () => allSteps.slice(0, shownCount),
  () => requirementLines,
  editedSteps,
  () => ({
    assignment: textBox.value,
    kind: chosenKind,
    className: classInput.value,
    useAi: aiUse.checked,
    builtIn: () => [...(makeSteps(cleanPastedText(textBox.value), { kind: chosenKind, count: pickedCount() })?.steps ?? []), ...starterStepsFor(chosenKind)],
  }),
  () => {
    dropSuggestion(); // the student is changing steps now
    replaceAsked = false;
    refreshLines();
    touchDraft();
  },
);

checkButton.addEventListener("click", checkMySteps);

startButton.addEventListener("click", () => {
  dropSuggestion();
  openWorkScreen(allSteps.slice(0, shownCount));
  // The text and class belong to the assignment just started (they are saved with its steps), not the next one.
  textBox.value = "";
  classInput.value = "";
  allSteps = [];
  mine = false;
  message.textContent = "";
  clearDraft();
  refreshKindSuggestion();
  refreshCourseOffer();
});
const aiBox = document.getElementById("ai-box");
// The top line must stay true: the text leaves this device only when the AI tick box is on.
const pasteHint = document.getElementById("paste-hint");
function refreshPasteHint() {
  const base = aiHelperToUse() // the AI on this device keeps the text here, so it uses the plain line
    ? "Paste the instructions or what you have to do. This stays on your device, except when you use an AI to suggest steps."
    : "Paste the instructions or what you have to do. This stays on your device.";
  // Buttons later on (such as Give me an idea) can ask the AI too; each one says what it sends.
  pasteHint.textContent = coachHelper() ? `${base} A button that asks the AI says what it sends.` : base;
}

const aiUse = document.getElementById("ai-use");
aiUse.checked = loadUseAiForSteps();
aiUse.addEventListener("change", () => {
  dropSuggestion("");
  saveUseAiForSteps(aiUse.checked);
  refreshAiStatus();
});

// The switch is always there. The menu and the line about what is sent show only when it is on and an AI could be used.
const aiPrivacy = document.getElementById("ai-privacy");
const aiStatus = document.getElementById("ai-status");
const aiChoiceRow = document.getElementById("ai-choice-row");
const aiChoice = document.getElementById("ai-choice");
// The menu lists the AI helpers and, when it is on, the AI on this device. Picking the device keeps the chosen helper
// for Talk and the coaching moves; it only changes what Suggest some to start uses.
const DEVICE_CHOICE = "device-ai";
aiChoice.addEventListener("change", () => {
  if (aiChoice.value === DEVICE_CHOICE) {
    saveDevicePicked(true);
    refreshAiStatus();
  } else if (aiChoice.value !== "") {
    saveDevicePicked(false);
    setChosenHelper(aiChoice.value);
  }
});

// Everything that goes along with Suggest some to start, in the order the student meets it.
function sentWords() {
  const parts = ["this text", "the kind of work"];
  if (classInput.value.trim() !== "") parts.push("the class");
  if (aboutIsSent(loadAbout())) parts.push("what you wrote in About how I work");
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

function refreshAiStatus() {
  const { services, chosenId } = getAiSettings();
  aiStatus.textContent = pasteStatus(services, chosenId);
  const usable = usableServices(services);
  const current = inUseHelper(services, chosenId);
  const helperReady = current !== null && isReady(current);
  const deviceReady = deviceEngine !== null && loadDeviceAi().on;
  // The device is used when it is on and either picked in the menu or the only AI that is ready.
  const onDevice = deviceReady && (loadDevicePicked() || !helperReady);
  aiChoiceRow.hidden = usable.length === 0 || !aiUse.checked;
  const options = usable.map((item) => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.label;
    option.selected = !onDevice && item.id === current?.id;
    return option;
  });
  if (deviceReady) {
    const device = document.createElement("option");
    device.value = DEVICE_CHOICE;
    device.textContent = "AI on this device";
    device.selected = onDevice;
    options.push(device);
  }
  // If the helper in use is not ready, the menu says so instead of naming a different one.
  if (!onDevice && (!current || !isReady(current))) {
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "Choose one";
    none.selected = true;
    options.unshift(none);
  }
  aiChoice.replaceChildren(...options);
  aiPrivacy.hidden = !aiUse.checked || (!helperReady && !onDevice);
  aiBox.dataset.mode = onDevice ? "device" : helperReady ? "helper" : "";
  refreshPasteHint();
  if (onDevice) {
    aiStatus.textContent = STEPS_WITH_AI;
    aiPrivacy.textContent = "It runs inside this browser. Your text stays on this device.";
  } else if (helperReady) {
    aiPrivacy.textContent = `Suggest some to start sends ${sentWords()} to the AI service ${where(current)}. Don't paste your name or anything private. Suggestions come from an AI, not a person. The app keeps your work only on this device.`;
    if (lastTimeSteps().length > 0) {
      aiPrivacy.textContent += ` The steps you used last time for ${courseFor(loadCourses(), classInput.value).label} are sent too.`;
    }
  }
  if (!aiUse.checked) {
    aiStatus.textContent = STEPS_WITHOUT_AI;
  }
}

// The AI on this device (design/on-device-ai.md): used when it is on, this device can run it, the tick box is on, and
// either it is picked in the Which AI helper? menu or no AI helper is ready. Found once per page load.
let deviceEngine = null;
let deviceChecking = false; // the check is still running: until it ends, text picked to stay on this device is not sent out

// Checks the device only once the student has turned the AI on, so no one else pays for the check.
function refreshDeviceEngine() {
  if (!loadDeviceAi().on || deviceEngine !== null) return;
  if (deviceChecking) return;
  deviceChecking = true;
  const done = (engine) => {
    deviceChecking = false;
    deviceEngine = engine;
    refreshAiStatus();
  };
  detectEngine().then(done, () => done(null));
}

function deviceToUse() {
  return aiBox.dataset.mode === "device" && aiUse.checked ? deviceEngine : null;
}

async function suggestOnDevice(text) {
  const engine = deviceToUse();
  const run = (suggestRun += 1);
  showButton.disabled = true;
  message.textContent = "Asking the AI on this device\u2026";
  let result;
  try {
    result = await askDevice(engine, { text, kind: chosenKind, className: classInput.value, count: pickedCount() }, (percent) => {
      if (run === suggestRun) message.textContent = `Getting the AI on this device ready\u2026 ${percent}%`;
    });
  } finally {
    showButton.disabled = false;
  }
  if (run !== suggestRun) {
    return; // the student moved on: their steps stay
  }
  if (currentScreenName() !== "home") {
    message.textContent = ""; // the student left; show nothing
    return;
  }
  showSuggestResult(result, text, "Suggested by the AI on this device. Change anything you like.");
}

// Suggest some to start asks the AI helper when one is ready and the tick box is on. A second press while a
// request is running is ignored (one call at a time).
let suggesting = false;

function aiHelperToUse() {
  const { services, chosenId } = getAiSettings();
  const helper = inUseHelper(services, chosenId);
  if (deviceChecking && loadDevicePicked()) return null;
  // Not when the AI on this device is the one picked for suggestions.
  return helper && isReady(helper) && aiUse.checked && aiBox.dataset.mode !== "device" ? helper : null;
}

async function suggestWithChosenService(text) {
  const run = (suggestRun += 1);
  const { services, chosenId } = getAiSettings();
  const service = inUseHelper(services, chosenId);
  const key = service && isReady(service) ? await readKey(service.id) : null;
  if (currentScreenName() !== "home") {
    return; // the student left while the key was being read: send nothing
  }
  if (run !== suggestRun) {
    return; // the student moved on while the key was being read
  }
  if (!service || !key) {
    message.textContent = "No AI helper is ready. Finish one in Settings first.";
    refreshAiStatus();
    return;
  }
  showButton.disabled = true;
  message.textContent = `Asking the AI service ${service.label}...`;
  // Slower services can take a few minutes; say so, so it does not look stuck.
  const slowNote = setTimeout(() => {
    if (run === suggestRun) message.textContent = `Still waiting for ${service.label}. Slower AIs can take a few minutes.`;
  }, 10000);
  const abort = new AbortController();
  suggestAbort = abort;
  let result;
  try {
    result = await askService(service, key, { text, kind: chosenKind, className: classInput.value, count: pickedCount(), otherReady: hasOtherReady(services, service.id), aboutMe: loadAbout(), classSteps: lastTimeSteps() }, abort.signal);
  } finally {
    clearTimeout(slowNote);
    showButton.disabled = false;
    if (suggestAbort === abort) {
      suggestAbort = null;
    }
  }
  if (run !== suggestRun) {
    return; // the student moved on: their steps stay
  }
  if (abort.signal.aborted) {
    message.textContent = ""; // the student left; show nothing
    return;
  }

  let fromLine = `Suggested by an AI: ${where(service)}. Change anything you like.`;
  if (result.steps && result.effortRefused && !effortLineShown) {
    effortLineShown = true;
    fromLine += ` ${effortRefusedLine(service)}`;
  }
  showSuggestResult(result, text, fromLine);
}

// Shows what an AI suggested, or the starter steps with the reason when it gave none.
function showSuggestResult(result, text, fromLine) {
  if (result.trustedAdult) {
    showLines(TRUSTED_ADULT_LINE);
    clearDraft(); // these words are not kept
    draftHeld = true;
    return;
  }
  const fromAi = Boolean(result.steps);
  showSource(fromAi ? BY_AI : WITHOUT_AI);
  madeFromText = false;
  mine = false;
  offerSwitch(null);
  let showFirst = pickedCount();
  if (fromAi) {
    allSteps = result.steps;
    showFirst = allSteps.length; // every AI step shows: it may be a few more than the pick
    showLines(adultLine(text), fromLine);
  } else {
    const made = makeSteps(cleanPastedText(text), { kind: chosenKind, count: pickedCount() });
    showFirst = made?.show ?? showFirst; // a choice between two kinds of work is not asked here: the starter steps show
    madeFromText = Boolean(made?.steps);
    offerSwitch(made);
    allSteps = withStarterSteps(madeFromText ? made : null, text);
    setTextWithSaid(message, `${result.error} Here are the starter steps instead.`, result);
    if (result.rejected) {
      message.append(rejectedNode(result.rejected)); // information only: never offered as steps (rule 1)
    }
  }
  stepsHeading.textContent = STARTER_STEPS_HEADING;
  ready.textContent = "";
  renderSteps(showFirst);
  showRequirements(text);
  openStepsPreview();
}
// Home screen (design/home-screen.md): when steps are saved, the app opens on the next
// step with one main button. Otherwise it opens on the paste form, as before.
const pickup = document.getElementById("pickup");
const pickupStart = document.getElementById("pickup-start");
const pickupShow = document.getElementById("pickup-show");
const pickupList = document.getElementById("pickup-list");
const pasteForm = document.getElementById("paste-form");
const replaceNote = document.getElementById("replace-note");
let pickupWork = null;
let justFinished = false; // set when the student closes the work screen with every step done
const classInput = document.getElementById("class-label");
document.getElementById("class-label-title").textContent = CLASS_LABEL_TITLE;
document.getElementById("class-label-hint").textContent = CLASS_LABEL_HINT;

// Course memory (design/course-memory.md): the steps the student used last time for this class, offered
// as a suggestion that opens in the editor to change. Nothing is chosen for them.
const courseOffer = document.getElementById("course-offer");
const courseOfferUse = document.getElementById("course-offer-use");
let offeredSteps = null;

function refreshCourseOffer() {
  const course = courseFor(loadCourses(), classInput.value);
  offeredSteps = course ? course.steps : null;
  courseOffer.hidden = course === null;
  if (course) {
    document.getElementById("course-offer-line").textContent = offerLine(course.label);
    courseOfferUse.textContent = offerButton(course.label);
  }
}

// The steps kept for the class now typed, or none. Sent with the helper request (never the on-device AI).
function lastTimeSteps() {
  return courseFor(loadCourses(), classInput.value)?.steps ?? [];
}

classInput.addEventListener("input", refreshCourseOffer);
classInput.addEventListener("input", refreshAiStatus);
classInput.addEventListener("input", touchDraft);
courseOfferUse.addEventListener("click", () => {
  if (offeredSteps === null) {
    return;
  }
  if (freshEditorOpen()) {
    document.getElementById("editor-heading").focus(); // already writing: keep what was typed
    return;
  }
  if (hasOwnSteps() && !replaceAsked) {
    replaceAsked = true;
    message.textContent = "This replaces the steps you wrote. Press it again to go ahead.";
    return;
  }
  openOwnEditor(offeredSteps);
});

// The optional class name for the assignment being started (the student's own words, up to 40 characters).
export function getClassLabel() {
  return normalizeClassLabel(classInput.value);
}

// The pasted assignment, kept with the steps when they are started so Talk can know what the work is about.
export function getAssignmentText() {
  return textBox.value;
}

// The weekly look-back card: one quiet card, at most once a week, with no AI and no counts of days away.
const lookbackCard = document.getElementById("lookback-card");
const lookbackOpen = document.getElementById("lookback-open");
const lookbackLater = document.getElementById("lookback-later");
document.getElementById("lookback-line").textContent = LOOKBACK_CARD_LINE;
lookbackOpen.textContent = LOOKBACK_OPEN_LABEL;
lookbackLater.textContent = LOOKBACK_LATER_LABEL;

function refreshLookbackCard() {
  const nowMs = Date.now();
  const state = lookbackCardState(loadLookbackCardDate(nowMs), nowMs);
  if (state.startClock && !takeSkipLookbackClock()) {
    saveLookbackCardDate(new Date(nowMs).toISOString()); // the first week starts now; nothing is shown yet
  }
  lookbackCard.hidden = !state.show;
}

function handleLookbackCard() {
  saveLookbackCardDate(new Date().toISOString()); // Take a look and Not now both wait another week
  lookbackCard.hidden = true;
}

lookbackOpen.addEventListener("click", () => {
  handleLookbackCard();
  document.getElementById("open-looking").click(); // the same screen as the What I did button
});
lookbackLater.addEventListener("click", () => {
  handleLookbackCard();
  (pickup.hidden ? writeButton : pickupStart).focus();
});

// Thoughts the student set aside while working, newest first, read-only here (delete is in What I did).
const thoughtsBox = document.getElementById("thoughts");
document.getElementById("thoughts-heading").textContent = THOUGHTS_HEADING;
document.getElementById("thoughts-hint").textContent = THOUGHTS_HINT;

function refreshThoughts() {
  const shown = thoughtsToShow(loadParked());
  document.getElementById("thoughts-list").replaceChildren(
    ...shown.map((thought) => {
      const item = document.createElement("li");
      item.textContent = thought.text;
      return item;
    }),
  );
  thoughtsBox.hidden = shown.length === 0;
}

export function refreshHome() {
  effortLineShown = false;
  clearRejected(message);
  const saved = loadWork();
  const live = saved.work && !allDone(saved.work) ? saved : null;
  const everythingDone = live === null && (justFinished || (saved.work !== null && allDone(saved.work)));
  document.getElementById("all-done").hidden = !everythingDone;
  document.getElementById("all-done-line").textContent = everythingDone ? ALL_DONE_LINE : "";
  document.getElementById("close-app-line").textContent = everythingDone ? CLOSE_APP_LINE : "";
  refreshLookbackCard();
  refreshThoughts();
  refreshCourseOffer();
  pickupWork = live ? live.work : null;
  pickup.hidden = live === null;
  pasteForm.hidden = live !== null;
  replaceNote.hidden = live === null;
  pickupList.hidden = true;
  pickupList.replaceChildren();
  pickupShow.textContent = "Show all my steps";
  pickupShow.setAttribute("aria-expanded", "false");
  const pickupClass = document.getElementById("pickup-class");
  pickupClass.textContent = live ? classLine(live.work.classLabel) : "";
  pickupClass.hidden = pickupClass.textContent === "";
  if (!live) {
    restoreDraftSteps();
    return;
  }
  document.getElementById("pickup-line").textContent = pickupLine(live.savedOn);
  const place = document.getElementById("pickup-where");
  place.textContent = pickupWhere(live.work);
  place.hidden = place.textContent === "";
  document.getElementById("pickup-step").textContent = live.work.steps[currentIndex(live.work)].text;
}

pickupStart.addEventListener("click", () => {
  // Read again now: another tab, or a chat opened from a step, may have moved these on since the card was drawn.
  const { work } = loadWork();
  if (work && !allDone(work)) {
    openWorkScreen(null, work);
  } else {
    refreshHome();
  }
});

pickupShow.addEventListener("click", () => {
  const opening = pickupList.hidden;
  pickupList.replaceChildren(...(opening && pickupWork ? stepListNode(pickupWork).children : []));
  pickupList.hidden = !opening;
  pickupShow.textContent = opening ? "Hide my steps" : "Show all my steps";
  pickupShow.setAttribute("aria-expanded", String(opening));
});

document.getElementById("new-assignment").addEventListener("click", () => {
  justFinished = false;
  pasteForm.hidden = false;
  restoreDraftSteps();
  textBox.focus();
});

// The home screen's chosen kind of work, read by the work and chat screens.
export function getChosenKind() {
  return chosenKind;
}

// Runs when the work screen closes: shows the right home view and puts focus on its main button.
export function afterWorkClosed(finished = false) {
  justFinished = finished;
  refreshHome();
  (pickup.hidden ? writeButton : pickupStart).focus();
}

// Settings: the AI helpers screens live in js/settings.js. The paste screen follows them.
export function initHome() {
  registerOnLeaveHome(() => {
    writeDraft(); // nothing is left waiting to be saved, so Delete everything on another screen stays deleted
    suggestAbort?.abort();
    clearRejected(message);
  });
  initSettings({ screen: document.getElementById("settings-screen"), showScreen, openButton: document.getElementById("open-settings") });
  onAiChange(refreshAiStatus);
  refreshAiStatus();
  refreshDeviceEngine();
  onAiChange(refreshDeviceEngine);
  restoreDraft();
  onOtherTabSaved(() => {
    aiUse.checked = loadUseAiForSteps();
    refreshAiStatus();
    // Not while something is typed or being chosen here: showing other steps would hide it.
    if (currentScreenName() === "home" && textBox.value.trim() === "" && !freshEditorOpen()) refreshHome();
  });
}
