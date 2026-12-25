// The home screen: the paste form, the kind buttons, the steps preview, the optional AI helper, and
// the "pick up where you left off" card (design/paste-and-split.md, design/home-screen.md, design/ai-path.md).
// The AI suggestions are hidden unless a helper is ready and the student ticks the box. Any failure falls
// back to the starter steps. Text from the student is only ever put on screen with textContent (DECISIONS T11).
import { cleanPastedText, limitPaste } from "../logic/clean-text.js";
import { KINDS, DEFAULT_STEP_COUNT, starterStepsFor, withTwoMinuteStart, showingLine } from "../logic/starter-steps.js";
import { suggestKind, findRequirements } from "../logic/heuristics.js";
import { makeSteps } from "../logic/step-maker.js";
import { BY_AI, CHOICE_LINE, MADE_LINE, VAGUE_LINE, WITHOUT_AI } from "../logic/step-words.js";
import { normalizeStepCount, DEFAULT_PICKED_COUNT } from "../logic/step-count.js";
import { loadWork, loadParked, loadCourses, loadLookbackCardDate, saveLookbackCardDate, takeSkipLookbackClock, loadAbout, loadDeviceAi, loadDevicePicked, saveDevicePicked, loadUseAiForSteps, saveUseAiForSteps } from "../storage.js";
import { courseFor, offerLine, offerButton } from "../logic/courses.js";
import { normalizeClassLabel, classLine, CLASS_LABEL_TITLE, CLASS_LABEL_HINT } from "../logic/class-label.js";
import {
  lookbackCardState, thoughtsToShow, LOOKBACK_CARD_LINE, LOOKBACK_OPEN_LABEL, LOOKBACK_LATER_LABEL, THOUGHTS_HEADING, THOUGHTS_HINT,
  ALL_DONE_LINE, CLOSE_APP_LINE,
} from "../logic/return-visit.js";
import { pickupLine } from "../logic/home.js";
import { currentIndex, allDone } from "../logic/work.js";
import { inUseHelper, usableServices, pasteStatus, isReady, effortRefusedLine } from "../logic/ai-services.js";
import { readKey } from "../keystore.js";
import { askService } from "../ai-direct.js";
import { detectEngine, askDevice } from "../device-ai-engine.js";
import { setTextWithSaid } from "../ui/service-said.js";
import { rejectedNode, clearRejected } from "../ui/rejected-steps.js";
import { hasOtherReady } from "../logic/service-failure.js";
import { coachHelper } from "../coach-ai.js";
import { initSettings, getAiSettings, onAiChange, setChosenHelper } from "../settings.js";
import { showScreen, currentScreenName, openStepsPreview, setStepsPreviewOpen, registerOnLeaveHome } from "../ui/screens.js";
import { where } from "../ui/helpers.js";
import { onOtherTabSaved } from "../other-tabs.js";
import { openWorkScreen, stepListNode } from "./work.js";
import { initStepsEditor, closeEditor, openFreshEditor, freshEditorOpen } from "./steps-editor.js";
import { ownStart, OWN_STEPS_HEADING, STARTER_STEPS_HEADING } from "../logic/own-steps.js";
import { fillCheck } from "./step-check.js";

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

function showRequirements(text) {
  const lines = findRequirements(cleanPastedText(text));
  requirementLines = lines;
  checkButton.hidden = lines.length === 0;
  checkHolder.replaceChildren();
  requirementsList.replaceChildren(
    ...lines.map((line) => {
      const item = document.createElement("li");
      item.textContent = line;
      return item;
    }),
  );
  requirementsBox.hidden = lines.length === 0;
}

// The step count the student picked (3, 5 or 8). It is how many steps show first, a guide not a limit.
const countRadios = document.querySelectorAll('input[name="step-count"]');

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
  workChoice.hidden = false;
  workChoiceLine.focus();
}

// Says plainly whether an AI made the steps on screen. "" when the student wrote them.
function showSource(line) {
  const node = document.getElementById("steps-source");
  node.textContent = line;
  node.hidden = line === "";
}

// A short assignment gives fewer steps than the student picked. The starter steps for the kind then wait under
// "Show more steps", so the student can have them without being given filler.
function withStarterSteps(made, text) {
  if (made === null) {
    return starterStepsFor(chosenKind, cleanPastedText(text));
  }
  return made.steps.length >= pickedCount() ? made.steps : [...made.steps, ...starterStepsFor(chosenKind).filter((step) => !made.steps.includes(step))];
}

function showOwnSuggestions(text, note, pick = null) {
  const made = makeSteps(cleanPastedText(text), { kind: chosenKind, count: pickedCount(), pick });
  hideWorkChoice();
  if (made !== null && made.choice) {
    askWhichWork(text, note, made.choice);
    return;
  }
  madeFromText = made !== null;
  showSource(WITHOUT_AI);
  allSteps = withStarterSteps(made, text);
  stepsHeading.textContent = STARTER_STEPS_HEADING;
  ready.textContent = "";
  renderSteps(made === null ? pickedCount() : made.show); // the rest are under Show more steps
  showRequirements(text);
  message.textContent = [note, made === null ? "" : made.vague ? VAGUE_LINE : MADE_LINE].filter((line) => line !== "").join(" ");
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
  openOwnEditor([""]);
});

// Opens the editor on the paste screen with startDraft in its boxes. Nothing is saved until Start.
function openOwnEditor(startDraft) {
  const start = ownStart(textBox.value);
  showSource("");
  allSteps = [];
  shownCount = 0;
  ready.textContent = "";
  stepsHeading.textContent = OWN_STEPS_HEADING;
  renderSteps(0);
  showRequirements(start.text);
  message.textContent = start.truncated ? "That's a long one. The first 6,000 characters are kept." : "";
  openStepsPreview();
  openFreshEditor(
    start.text,
    startDraft,
    (edited) => {
      allSteps = edited;
      renderSteps(edited.length);
      stepsList.focus();
    },
    () => {
      allSteps = [];
      setStepsPreviewOpen(false);
      document.getElementById("steps-screen").hidden = true;
      writeButton.focus();
    },
  );
}

// "Use these as my steps" from the chat (design/talk-about-step-w14.md): the lines open in the editor for the
// student to change. Returns false, changing nothing, when the student is already writing steps.
export function openStepsFromChat(steps, kind) {
  if (freshEditorOpen() || !Array.isArray(steps) || steps.length === 0) {
    return false;
  }
  if (chosenKind === null && kind) {
    chooseKind(kind);
  }
  showScreen("home");
  openOwnEditor(steps);
  return true;
}

document.getElementById("two-minute").addEventListener("click", () => {
  allSteps = withTwoMinuteStart(allSteps);
  renderSteps(madeFromText ? shownCount + 1 : pickedCount()); // no step made from the assignment drops out of sight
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
  (edited) => {
    allSteps = edited;
    renderSteps(edited.length);
    stepsList.focus();
  },
  () => ({ assignment: textBox.value, kind: chosenKind, className: classInput.value }),
);

checkButton.addEventListener("click", () => {
  fillCheck(checkHolder, requirementLines, allSteps.slice(0, shownCount));
});

startButton.addEventListener("click", () => {
  openWorkScreen(allSteps.slice(0, shownCount));
  classInput.value = ""; // the class name belongs to the assignment just started, not the next one
  refreshCourseOffer();
});
const aiBox = document.getElementById("ai-box");
// The top line must stay true: the text leaves this device only when the AI tick box is on.
const pasteHint = document.getElementById("paste-hint");
function refreshPasteHint() {
  const base = aiHelperToUse() // the AI on this device keeps the text here, so it uses the plain line
    ? "Paste the instructions or what you have to do. This stays on your device, except when you use the AI helper below."
    : "Paste the instructions or what you have to do. This stays on your device.";
  // Buttons later on (such as Give me an idea) can ask the AI too; each one says what it sends.
  pasteHint.textContent = coachHelper() ? `${base} A button that asks the AI says what it sends.` : base;
}

const aiUse = document.getElementById("ai-use");
aiUse.checked = loadUseAiForSteps();
aiUse.addEventListener("change", () => {
  saveUseAiForSteps(aiUse.checked);
  refreshPasteHint();
});
const aiUseLabel = document.getElementById("ai-use-label");

// The AI button shows only when the chosen helper is ready (it has a key and an AI picked).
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

function refreshAiStatus() {
  const { services, chosenId } = getAiSettings();
  aiStatus.textContent = pasteStatus(services, chosenId);
  const usable = usableServices(services);
  const current = inUseHelper(services, chosenId);
  const helperReady = current !== null && isReady(current);
  const deviceReady = deviceEngine !== null && loadDeviceAi().on;
  // The device is used when it is on and either picked in the menu or the only AI that is ready.
  const onDevice = deviceReady && (loadDevicePicked() || !helperReady);
  aiChoiceRow.hidden = usable.length === 0;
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
  aiBox.hidden = !helperReady && !onDevice;
  aiBox.dataset.mode = onDevice ? "device" : helperReady ? "helper" : "";
  refreshPasteHint();
  if (onDevice) {
    aiStatus.textContent = "Using: the AI on this device"; // not the "No AI is set up yet" line (design/on-device-ai.md)
    aiUseLabel.textContent = "Use the AI on this device to suggest steps";
    aiPrivacy.textContent = "It runs inside this browser. Your text stays on this device.";
  } else if (helperReady) {
    aiUseLabel.textContent = `Use ${current.label} to suggest steps`;
    aiPrivacy.textContent = `If this is ticked, pressing Suggest some to start sends this text to the AI service ${where(current)} to suggest steps. Don't paste your name or anything private.`;
    if (lastTimeSteps().length > 0) {
      aiPrivacy.textContent += ` The steps you used last time for ${courseFor(loadCourses(), classInput.value).label} are sent too.`;
    }
  }
}

// The AI on this device (design/on-device-ai.md): used when it is on, this device can run it, the tick box is on, and
// either it is picked in the Which AI helper? menu or no AI helper is ready. Found once per page load.
let deviceEngine = null;

// Checks the device only once the student has turned the AI on, so no one else pays for the check.
function refreshDeviceEngine() {
  if (!loadDeviceAi().on || deviceEngine !== null) return;
  detectEngine().then((engine) => {
    deviceEngine = engine;
    refreshAiStatus();
  });
}

function deviceToUse() {
  return aiBox.dataset.mode === "device" && aiUse.checked ? deviceEngine : null;
}

async function suggestOnDevice(text) {
  const engine = deviceToUse();
  showButton.disabled = true;
  message.textContent = "Asking the AI on this device\u2026";
  let result;
  try {
    result = await askDevice(engine, { text, kind: chosenKind, className: classInput.value, count: pickedCount() }, (percent) => {
      message.textContent = `Getting the AI on this device ready\u2026 ${percent}%`;
    });
  } finally {
    showButton.disabled = false;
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
  // Not when the AI on this device is the one picked for suggestions.
  return helper && isReady(helper) && aiUse.checked && aiBox.dataset.mode !== "device" ? helper : null;
}

async function suggestWithChosenService(text) {
  const { services, chosenId } = getAiSettings();
  const service = inUseHelper(services, chosenId);
  const key = service && isReady(service) ? await readKey(service.id) : null;
  if (currentScreenName() !== "home") {
    return; // the student left while the key was being read: send nothing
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
    message.textContent = `Still waiting for ${service.label}. Slower AIs can take a few minutes.`;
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
    message.textContent = "If something serious is going on, please talk to an adult you trust.";
    return;
  }
  const fromAi = Boolean(result.steps);
  showSource(fromAi ? BY_AI : WITHOUT_AI);
  madeFromText = false;
  let showFirst = pickedCount();
  if (fromAi) {
    allSteps = result.steps;
    showFirst = allSteps.length; // every AI step shows: it may be a few more than the pick
    message.textContent = fromLine;
  } else {
    const made = makeSteps(cleanPastedText(text), { kind: chosenKind, count: pickedCount() });
    showFirst = made?.show ?? showFirst; // a choice between two kinds of work is not asked here: the starter steps show
    madeFromText = Boolean(made?.steps);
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
courseOfferUse.addEventListener("click", () => {
  if (offeredSteps === null) {
    return;
  }
  if (freshEditorOpen()) {
    document.getElementById("editor-heading").focus(); // already writing: keep what was typed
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
    return;
  }
  document.getElementById("pickup-line").textContent = pickupLine(live.savedOn);
  document.getElementById("pickup-step").textContent = live.work.steps[currentIndex(live.work)].text;
}

pickupStart.addEventListener("click", () => {
  if (pickupWork) {
    openWorkScreen(null, pickupWork);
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
    suggestAbort?.abort();
    clearRejected(message);
  });
  initSettings({ screen: document.getElementById("settings-screen"), showScreen, openButton: document.getElementById("open-settings") });
  onAiChange(refreshAiStatus);
  refreshAiStatus();
  refreshDeviceEngine();
  onAiChange(refreshDeviceEngine);
  onOtherTabSaved(() => {
    aiUse.checked = loadUseAiForSteps();
    refreshAiStatus();
    // Not while something is typed or being chosen here: showing other steps would hide it.
    if (currentScreenName() === "home" && textBox.value.trim() === "" && !freshEditorOpen()) refreshHome();
  });
}
