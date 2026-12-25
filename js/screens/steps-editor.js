// The steps editor on the steps preview (design/steps-editor-w1.md). The student changes the words,
// moves, splits, joins, adds and removes steps before pressing Start. Nothing is saved until Start.
// Student text is only ever put on screen with textContent or an input's value (DECISIONS T11).
import {
  MAX_STEPS,
  MAX_STEP_LENGTH,
  setStepText,
  moveStep,
  removeStep,
  addBlankStep,
  splitStepAt,
  joinWithNext,
  addGetReady,
  addPutAway,
  hasGetReady,
  hasPutAway,
  cleanSteps,
  noteFor,
} from "../logic/step-editor.js";
import { STEP_TIPS_TITLE, STEP_TIPS_LINES } from "../logic/step-count.js";
import { loadStepTipsHidden, saveStepTipsHidden, loadAbout } from "../storage.js";
import {
  ownMissing,
  OWN_EDITOR_TITLE,
  OWN_EDITOR_HINT,
  PASTED_HEADING,
  OWN_DONE_LABEL,
  OWN_LEAVE_LABEL,
} from "../logic/own-steps.js";
import { coachHelper, runIdea, runCoachMove } from "../coach-ai.js";
import { rate } from "../learner.js";
import { feedbackRow } from "../ui/feedback-row.js";
import { NUDGE_ASK_LABEL, nudgeKey, canAskNudge, nudgeFacts, IDEA_BUTTON, IDEA_THINKING, IDEA_FROM_AI, IDEA_USE, IDEA_NO, IDEA_BUILT_IN, IDEA_NONE_LINE, IDEA_NEEDS_TEXT_LINE, placeIdea } from "../logic/coach-move.js";
import { el, button } from "../ui/dom.js";
import { fillCheck } from "./step-check.js";
import { TRUSTED_ADULT_LINE } from "../logic/chat.js";
import { checkSteps } from "../logic/step-check.js";
import { aboutIsSent } from "../logic/about-me.js";

const view = document.getElementById("steps-view");
const editor = document.getElementById("steps-editor");
const openButton = document.getElementById("change-steps");

let draft = [];
let dismissed = new Set(); // step words whose "split it?" question the student said no to
let onDone = null;
let onChange = () => {}; // told whenever the words or the list change, or the editor opens
let usedIdea = false; // an AI's idea was taken into this list
let getSteps = null;
let getRequirements = () => [];
let checkHolder = null; // the live "does each line have a step" box, redrawn as the steps change
let status = "";
let focusTarget = null; // a selector to focus after the next redraw
let tipsOpen = false; // the good-step card is folded each time the editor opens
let tipsHidden = false;
let fresh = false; // true when the student is writing their own steps from nothing (design/own-steps-w10.md)
let pastedText = "";
let freshDone = null;
let freshCancel = null;
// Give me an idea (design/coach-idea.md). Memory only.
let getIdeaContext = () => ({ assignment: "", kind: null, className: "" });
let ideaText = ""; // the idea waiting for Use it or No thanks
let ideaFromAi = false; // that idea came from an AI, not from the built-in steps
let ideaNote = ""; // the calm line, or the thinking line
let ideaBusy = false;
let ideaAbort = null;
let ideaRun = 0;
// Split nudge question (design/coach-split-nudge.md). Memory only, for this visit to the editor.
let nudgeAsked = new Set(); // step texts (see nudgeKey) already asked about
let nudgeLines = new Map(); // nudgeKey -> the AI's question, or the trusted-adult line
let nudgeAiKeys = new Set(); // keys whose line is the AI's question (so it can be rated)
let nudgeRated = new Set(); // keys whose AI question was rated
let nudgeBusy = false;
let nudgeAbort = null;
let nudgeRun = 0;
let noteHolders = []; // the note holder of each row on screen, by row index

function resetNudge() {
  nudgeRun += 1;
  nudgeAbort?.abort();
  nudgeAbort = null;
  nudgeAsked = new Set();
  nudgeLines = new Map();
  nudgeAiKeys = new Set();
  nudgeRated = new Set();
  nudgeBusy = false;
}

function refreshNotes() {
  noteHolders.forEach((holder, index) => {
    if (holder.isConnected && index < draft.length) {
      fillNote(holder, index);
    }
  });
}

// Asks for one short question about a step that may hold two jobs. Only after a tap; one call per step text.
async function askNudge(index) {
  const text = draft[index];
  if (!canAskNudge({ text, asked: nudgeAsked, busy: nudgeBusy })) {
    return;
  }
  const key = nudgeKey(text);
  nudgeAsked.add(key);
  nudgeBusy = true;
  const run = nudgeRun;
  const abort = new AbortController();
  nudgeAbort = abort;
  refreshNotes();
  noteHolders[index]?.focus(); // the button is gone; keep the keyboard on the note
  const { facts, source } = nudgeFacts(text);
  const result = await runCoachMove({ moveKey: "splitNudge", facts, source }, abort.signal);
  if (run !== nudgeRun || result.aborted) {
    return;
  }
  nudgeBusy = false;
  nudgeAbort = null;
  if (result.line) {
    nudgeLines.set(key, result.line);
    nudgeAiKeys.add(key);
  } else if (result.trustedAdult) {
    nudgeLines.set(key, TRUSTED_ADULT_LINE);
  } // NOTHING or a fallback: the fixed line stays
  refreshNotes();
  if (document.activeElement === document.body) {
    noteHolders[index]?.focus();
  }
}

function fillNote(holder, index) {
  holder.replaceChildren();
  const note = noteFor(draft[index]);
  if (note === null || (note.kind === "split" && dismissed.has(draft[index]))) {
    return;
  }
  const key = nudgeKey(draft[index]);
  holder.append(el("span", note.kind === "split" && nudgeLines.has(key) ? nudgeLines.get(key) : note.text), " ");
  if (note.kind === "split" && nudgeAiKeys.has(key)) {
    holder.append(feedbackRow({ move: "splitNudge", what: "the AI's question", rated: nudgeRated.has(key), onRate: (rating, move) => { nudgeRated.add(key); rate(rating, move); } }), " ");
  }
  if (note.kind === "split") {
    const helper = coachHelper();
    if (helper && canAskNudge({ text: draft[index], asked: nudgeAsked, busy: nudgeBusy })) {
      holder.append(button(`${NUDGE_ASK_LABEL} about step ${index + 1}`, () => askNudge(index), "small"), " ", el("span", `This step is sent to ${helper.label}.`, { class: "hint" }), " ");
    } else if (nudgeBusy && nudgeAsked.has(key) && !nudgeLines.has(key)) {
      holder.append(el("span", "Thinking of a question...", { class: "hint" }), " ");
    }
    holder.append(
      button(`Keep step ${index + 1} as one`, () => {
        dismissed.add(draft[index]);
        fillNote(holder, index);
      }, "small"),
    );
  }
}

// True when the assignment gave lines worth checking, so the heading is worth showing.
function checkNumbers() {
  return checkSteps(getRequirements(), ["x"]) !== null;
}

function refreshCheck() {
  if (checkHolder !== null) {
    fillCheck(checkHolder, getRequirements(), cleanSteps(draft), addLineToEditor);
  }
}

function rowFor(index) {
  const n = index + 1;
  const row = el("li", undefined, { class: "editor-row" });
  const input = el("input", undefined, { type: "text", "aria-label": `Step ${n}`, maxlength: String(MAX_STEP_LENGTH) });
  input.value = draft[index];
  const noteHolder = el("p", undefined, { class: "editor-note", tabindex: "-1" });
  noteHolders[index] = noteHolder;
  input.addEventListener("input", () => {
    draft = setStepText(draft, index, input.value);
    fillNote(noteHolder, index);
    refreshCheck();
    onChange();
  });
  const actions = el("div", undefined, { class: "editor-actions" });
  const act = (label, name, change) =>
    actions.append(
      button(label, () => {
        draft = change(draft, index);
        focusTarget = `[data-name="${name}-${Math.min(index, draft.length - 1) + 1}"]`;
        status = "";
        render();
      }, "small"),
    );
  if (index > 0) {
    act(`Move step ${n} up`, "up", (steps, i) => moveStep(steps, i, -1));
    actions.lastChild.dataset.name = `up-${n}`;
  }
  if (index < draft.length - 1) {
    act(`Move step ${n} down`, "down", (steps, i) => moveStep(steps, i, 1));
    actions.lastChild.dataset.name = `down-${n}`;
  }
  act(`Split step ${n}`, "split", splitStepAt);
  actions.lastChild.dataset.name = `split-${n}`;
  if (index < draft.length - 1) {
    act(`Join step ${n} with the next`, "join", joinWithNext);
    actions.lastChild.dataset.name = `join-${n}`;
  }
  act(`Remove step ${n}`, "remove", removeStep);
  actions.lastChild.dataset.name = `remove-${n}`;
  input.dataset.name = `text-${n}`;
  fillNote(noteHolder, index);
  row.append(input, noteHolder, actions);
  return row;
}

// The good-step card: fixed words, never looks at what the student typed (design/step-count-w2.md).
// It redraws only itself, so focus stays where the student was.
function fillTips(holder, focusSelector) {
  holder.replaceChildren();
  if (tipsHidden) {
    holder.append(
      button("Show step tips", () => {
        tipsHidden = false;
        tipsOpen = true;
        saveStepTipsHidden(false);
        fillTips(holder, ".step-tips-toggle");
      }, "small"),
    );
  } else {
    const toggle = button(STEP_TIPS_TITLE, () => {
      tipsOpen = !tipsOpen;
      fillTips(holder, ".step-tips-toggle");
    }, "small");
    toggle.classList.add("step-tips-toggle");
    toggle.setAttribute("aria-expanded", String(tipsOpen));
    holder.append(toggle);
    if (tipsOpen) {
      const body = el("div", undefined, { class: "step-tips-body" });
      for (const line of STEP_TIPS_LINES) {
        body.append(el("p", line));
      }
      body.append(
        button("Got it", () => {
          tipsHidden = true;
          tipsOpen = false;
          saveStepTipsHidden(true);
          fillTips(holder, "#editor-heading");
        }, "small"),
      );
      holder.append(body);
    }
  }
  if (focusSelector) {
    const target = holder.querySelector(focusSelector) || editor.querySelector(focusSelector);
    if (target) {
      target.focus();
    }
  }
}

function render() {
  editor.replaceChildren();
  editor.append(el("h3", fresh ? OWN_EDITOR_TITLE : "Change my steps", { tabindex: "-1", id: "editor-heading" }));
  editor.append(
    el("p", fresh ? OWN_EDITOR_HINT : "Change the words, move a step, split it in two, or add your own. Nothing is saved until you press Start.", { class: "hint" }),
  );
  if (fresh && pastedText !== "") {
    editor.append(el("h4", PASTED_HEADING), el("p", pastedText, { class: "pasted-text" }));
  }
  const tips = el("div", undefined, { class: "step-tips" });
  fillTips(tips, null);
  editor.append(tips);
  const list = el("ol", undefined, { class: "editor-rows" });
  noteHolders = [];
  draft.forEach((_, index) => list.append(rowFor(index)));
  editor.append(list);

  const extra = el("div", undefined, { class: "editor-extra" });
  if (draft.length < MAX_STEPS) {
    extra.append(
      button("Add a step", () => {
        draft = addBlankStep(draft);
        focusTarget = `[data-name="text-${draft.length}"]`;
        status = "";
        render();
      }),
    );
  }
  if (!hasGetReady(draft) && draft.length < MAX_STEPS) {
    extra.append(
      button("Add a Get ready step", () => {
        draft = addGetReady(draft);
        focusTarget = `[data-name="text-1"]`;
        status = "";
        render();
      }),
    );
  }
  if (!hasPutAway(draft) && draft.length < MAX_STEPS) {
    extra.append(
      button("Add a Put it away step", () => {
        draft = addPutAway(draft);
        focusTarget = `[data-name="text-${draft.length}"]`;
        status = "";
        render();
      }),
    );
  }
  editor.append(extra);
  editor.append(ideaSection());

  checkHolder = el("div", undefined, { class: "steps-check", id: "editor-check", role: "status", "aria-live": "polite" });
  refreshCheck();
  if (checkNumbers()) {
    editor.append(el("h4", "Lines from your assignment"));
  }
  editor.append(checkHolder);

  editor.append(el("p", status, { class: "message", role: "status", "aria-live": "polite" }));
  const finish = el("div", undefined, { class: "editor-extra" });
  finish.append(
    button(fresh ? OWN_DONE_LABEL : "Done changing", finishEditing, "primary"),
    button(fresh ? OWN_LEAVE_LABEL : "Leave my steps as they were", leaveEditor),
  );
  editor.append(finish);

  if (focusTarget !== null) {
    const target = editor.querySelector(focusTarget) || editor.querySelector("#editor-heading");
    focusTarget = null;
    target.focus();
  }
  onChange();
}

function resetIdea() {
  ideaRun += 1;
  ideaAbort?.abort();
  ideaAbort = null;
  ideaText = "";
  ideaNote = "";
  ideaBusy = false;
}

async function giveIdea() {
  if (ideaBusy) {
    return;
  }
  const context = getIdeaContext();
  ideaText = "";
  ideaNote = "";
  if (String(context.assignment ?? "").trim() === "") {
    ideaNote = IDEA_NEEDS_TEXT_LINE;
    focusTarget = "#idea-status";
    render();
    return;
  }
  ideaBusy = true;
  ideaNote = IDEA_THINKING;
  const run = ideaRun;
  const abort = new AbortController();
  ideaAbort = abort;
  focusTarget = "#idea-status";
  render();
  const result = context.useAi !== false && coachHelper() ? await runIdea({ kind: context.kind, assignment: context.assignment, className: context.className, stepsSoFar: cleanSteps(draft), aboutMe: loadAbout() }, abort.signal) : { fallback: true };
  if (run !== ideaRun || result.aborted) {
    return;
  }
  ideaBusy = false;
  ideaAbort = null;
  if (result.idea) {
    ideaText = result.idea;
    ideaFromAi = true;
    ideaNote = "";
  } else if (result.trustedAdult) {
    ideaNote = TRUSTED_ADULT_LINE;
  } else {
    const have = new Set(cleanSteps(draft).map((step) => step.trim().toLowerCase()));
    ideaText = (context.builtIn?.() ?? []).find((step) => !have.has(step.trim().toLowerCase())) ?? "";
    ideaFromAi = false;
    ideaNote = ideaText === "" ? IDEA_NONE_LINE : "";
  }
  // A step being typed keeps the keyboard and the cursor; the idea is read out from its status line.
  const box = document.activeElement;
  const typing = editor.contains(box) && box.tagName === "INPUT" && box.type === "text";
  const at = typing ? [box.selectionStart, box.selectionEnd] : null;
  focusTarget = typing ? `[data-name="${box.dataset.name}"]` : "#idea-status";
  render();
  if (typing && document.activeElement?.type === "text") document.activeElement.setSelectionRange(...at);
}

function useIdea() {
  const placed = placeIdea(draft, ideaText, MAX_STEPS);
  if (placed.index === -1) {
    ideaNote = "Your list is full, so there is no room for this one.";
    ideaText = "";
    focusTarget = "#idea-status";
  } else {
    draft = placed.draft;
    usedIdea = usedIdea || ideaFromAi;
    ideaText = "";
    ideaNote = "";
    focusTarget = `[data-name="text-${placed.index + 1}"]`;
  }
  render();
}

// "Add as a step": the student chose a line of the assignment. It fills the first empty box, or goes at the end.
export function addLineToEditor(line) {
  const placed = placeIdea(draft, line, MAX_STEPS);
  if (placed.index === -1) return;
  draft = placed.draft;
  status = "";
  focusTarget = `[data-name="text-${placed.index + 1}"]`;
  render();
}

// The idea card: the button, what is sent, and the one idea with Use it / No thanks.
function ideaSection() {
  const wrap = el("div", undefined, { class: "idea" });
  const helper = getIdeaContext().useAi !== false ? coachHelper() : null;
  if (ideaText === "" && !ideaBusy) {
    const ask = button(IDEA_BUTTON, giveIdea);
    ask.id = "idea-ask";
    wrap.append(ask);
    if (helper) {
      wrap.append(el("p", `The assignment, the kind of work, the class and your steps so far${aboutIsSent(loadAbout()) ? ", and what you wrote in About how I work," : ""} are sent to ${helper.label}.`, { class: "hint" }));
    }
  }
  const status = el("p", undefined, { class: "gentle", id: "idea-status", tabindex: "-1", role: "status" });
  if (ideaText !== "") {
    status.append(el("span", `${ideaFromAi ? IDEA_FROM_AI : IDEA_BUILT_IN} `), el("strong", ideaText));
  } else {
    status.textContent = ideaNote;
  }
  wrap.append(status);
  if (ideaText !== "") {
    wrap.append(button(IDEA_USE, useIdea, "small"), button(IDEA_NO, () => {
      ideaText = "";
      focusTarget = "#idea-ask";
      render();
    }, "small"));
  }
  return wrap;
}

function finishEditing() {
  const steps = cleanSteps(draft);
  if (steps.length === 0) {
    status = fresh ? ownMissing(draft) : "Add at least one step to go on.";
    focusTarget = fresh ? '[data-name="text-1"]' : "#editor-heading";
    render();
    return;
  }
  const done = fresh ? freshDone : onDone;
  const withIdea = usedIdea;
  closeEditor();
  done(steps, withIdea);
}

// "Leave" in the normal editor keeps the steps; when writing from nothing it goes back to the paste box.
function leaveEditor() {
  const cancel = fresh ? freshCancel : null;
  closeEditor();
  if (cancel !== null) {
    cancel();
  } else {
    onChange(); // the steps as they were are what is kept
  }
}

// Shows the normal steps view again. Safe to call when the editor is not open.
export function closeEditor() {
  resetIdea();
  resetNudge();
  const wasOpen = !editor.hidden;
  editor.hidden = true;
  editor.replaceChildren();
  checkHolder = null;
  view.hidden = false;
  draft = [];
  usedIdea = false;
  fresh = false;
  pastedText = "";
  if (wasOpen) {
    openButton.focus();
  }
}

function openEditor() {
  resetIdea();
  resetNudge();
  draft = getSteps().slice();
  usedIdea = false;
  dismissed = new Set();
  tipsOpen = false;
  tipsHidden = loadStepTipsHidden();
  status = "";
  focusTarget = "#editor-heading";
  view.hidden = true;
  editor.hidden = false;
  render();
}

// True while the student is writing steps from nothing, so a second press keeps what they typed.
export function freshEditorOpen() {
  return fresh && !editor.hidden;
}

// What is in the open editor, or null: { steps, writing (from nothing), withIdea }.
export function editorDraft() {
  return editor.hidden ? null : { steps: draft.slice(), writing: fresh, withIdea: usedIdea };
}

// Opens the editor with one empty box, to write steps from nothing. text is the assignment (may be empty).
// quiet: put back when the page opens, so the keyboard is left alone.
export function openFreshEditor(text, startDraft, done, cancel, quiet = false) {
  resetIdea();
  resetNudge();
  draft = startDraft.slice();
  usedIdea = false;
  dismissed = new Set();
  tipsOpen = false;
  tipsHidden = loadStepTipsHidden();
  status = "";
  fresh = true;
  pastedText = text;
  freshDone = done;
  freshCancel = cancel;
  focusTarget = quiet ? null : '[data-name="text-1"]';
  view.hidden = true;
  editor.hidden = false;
  render();
}

// getStepList returns the steps now on screen; getRequirementLines the assignment's lines; done receives the cleaned edited list.
export function initStepsEditor(getStepList, getRequirementLines, done, getContext, changed) {
  if (changed) {
    onChange = changed;
  }
  if (getContext) {
    getIdeaContext = getContext;
  }
  getSteps = getStepList;
  getRequirements = getRequirementLines;
  onDone = done;
  openButton.addEventListener("click", openEditor);
}
