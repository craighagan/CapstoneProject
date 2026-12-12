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

// "Essay, now on 2 of 5 steps" for the pick-up card: the kind of work and where the student is. No due date: the app does not
// keep one. Parts that are not known are left out.
export function pickupProgress(work) {
  const steps = Array.isArray(work?.steps) ? work.steps : [];
  if (steps.length === 0) {
    return "";
  }
  const next = steps.findIndex((step) => !step.done);
  const at = next === -1 ? steps.length : next + 1;
  const kind = KINDS.find((item) => item.id === work.kind)?.label ?? "";
  return `${kind ? `${kind}, ` : ""}now on ${at} of ${steps.length} steps`;
}
