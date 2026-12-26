// The assignment being worked on before Start: what is typed, the picks, and any steps not started yet
// (design/keep-data-safe.md, "Half-finished work"). Pure logic. Kept on this device only, and gone once Start is pressed.
import { KINDS } from "./starter-steps.js";
import { MAX_STEPS, MAX_STEP_LENGTH } from "./step-editor.js";
import { normalizeStepCount, DEFAULT_PICKED_COUNT } from "./step-count.js";
import { BY_AI, KIND_CHIPS, SOME_AI, WITHOUT_AI } from "./step-words.js";

export const MAX_DRAFT_TEXT = 20000;
const MAX_CLASS = 40;

const words = (value, limit) => (typeof value === "string" ? value.slice(0, limit) : "");

// Returns a clean draft, or null when there is nothing worth keeping. Never throws.
export function normalizeDraft(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const text = words(raw.text, MAX_DRAFT_TEXT);
  const className = words(raw.className, MAX_CLASS);
  const kind = KINDS.some((item) => item.id === raw.kind) ? raw.kind : null;
  const count = normalizeStepCount(raw.count);
  const writing = raw.writing === true;
  // Suggested lists can be longer than the editor allows, so only a very long list is cut.
  let steps = Array.isArray(raw.steps) ? raw.steps.filter((step) => typeof step === "string").slice(0, MAX_STEPS * 4).map((step) => step.slice(0, MAX_STEP_LENGTH)) : [];
  if (!writing) steps = steps.filter((step) => step.trim() !== "");
  if (steps.every((step) => step.trim() === "")) steps = [];
  if (text.trim() === "" && className.trim() === "" && steps.length === 0 && kind === null && count === DEFAULT_PICKED_COUNT) return null;
  const draft = { text, className, kind, count };
  if (steps.length === 0) return draft;
  const shown = Number.isInteger(raw.shown) && raw.shown > 0 ? Math.min(raw.shown, steps.length) : steps.length;
  const kept = { ...draft, steps, shown, writing, mine: raw.mine === true, source: [BY_AI, SOME_AI, WITHOUT_AI].includes(raw.source) ? raw.source : "" };
  // The kind they switched to under "Not quite?", when they did.
  return typeof raw.as === "string" && Object.hasOwn(KIND_CHIPS, raw.as) ? { ...kept, as: raw.as } : kept;
}
