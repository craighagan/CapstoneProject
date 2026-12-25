// What the home screen says when the app opens (design/home-screen.md). Pure logic.
// It never says how long the student was away.

import { KINDS } from "./starter-steps.js";

function sameLocalDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function pickupLine(savedOn, now = new Date()) {
  const then = new Date(savedOn);
  if (typeof savedOn !== "string" || Number.isNaN(then.getTime()) || sameLocalDay(then, now)) {
    return "Pick up where you left off.";
  }
  return "Welcome back. Pick up where you left off.";
}

// A short label for a step in the read-only list.
export function listLabel(step, isNext) {
  if (step.done) return `✓ ${step.text}`;
  return isNext ? `${step.text} (next)` : step.text;
}

// "Essay, step 2 of 5": where the student is, for the pick-up card. "" when there is no open step.
export function pickupWhere(work) {
  const steps = Array.isArray(work?.steps) ? work.steps : [];
  const next = steps.findIndex((step) => !step.done);
  if (next === -1) return "";
  const kind = KINDS.find((item) => item.id === work.kind && item.id !== "other")?.label;
  return `${kind ? `${kind}, step` : "Step"} ${next + 1} of ${steps.length}`;
}
