// Sorts one line of an assignment into "job", "detail" or "info" (design/step-maker.md).
//   job: something to do or make. detail: how the finished work must be. info: dates, points, menus and the rest.
// It is a very small trained model: a table of numbers in line-sorter-weights.js, added up for the words in the line.
// It only picks one of three labels. It cannot write words, so it cannot give an answer (AGENTS.md rule 1).
// Pure logic: no browser APIs, no network, nothing saved.

import { WEIGHTS, SCALE, BUCKETS } from "./line-sorter-weights.js";

export const LABELS = ["job", "detail", "info"];

const DOES =
  /^(?:please |then |also |now |first,? |next,? |finally,? )?(?:read|re-?read|write|create|make|build|design|draw|sketch|complete|finish|answer|solve|do|study|review|choose|pick|select|research|find|describe|explain|compare|analy[sz]e|evaluate|discuss|prepare|present|give|record|summari[sz]e|list|define|identify|watch|take|bring|submit|turn|hand|upload|print|memori[sz]e|practice|revise|edit|outline|draft|calculate|graph|interview|annotate|respond|reply|reflect|post|sign|label|fix|correct|redo|leave|mark|highlight|set|collect|test|type|translate|conjugate|listen|learn|get|go|look|start|continue|come|plan|photograph|measure|log|track|perform|rehearse|organi[sz]e|email|send|install|run|code|survey)\b/i;

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return (h >>> 0) % BUCKETS;
}

// The features of one piece, as bucket numbers. Used here and by scripts/line-sorter (the same code for both).
export function featuresOf(piece) {
  const text = piece.text.toLowerCase().replace(/[’]/g, "'");
  const words = text.replace(/\d+(?:[.:]\d+)*/g, "#").match(/#|[a-z']+|[!?:&+]/g) ?? [];
  const names = ["bias"];
  words.forEach((word, i) => {
    names.push(`w ${word}`);
    if (word.length > 5) names.push(`p ${word.slice(0, 5)}`);
    if (i + 1 < words.length) names.push(`b ${word} ${words[i + 1]}`);
  });
  if (words.length > 0) names.push(`first ${words[0]}`, `last ${words[words.length - 1]}`);
  if (words.length > 1) names.push(`first2 ${words[0]} ${words[1]}`);
  names.push(`len ${Math.min(6, Math.floor(words.length / 3))}`);
  if (DOES.test(text)) names.push("does");
  if (piece.bullet) names.push("bullet");
  if (piece.under) names.push("under", ...(/\b(?:need|include|bring|come|do|complete|turn in|must|checklist|to do|hw|homework|parts?|steps?)\b/i.test(piece.under) ? ["under-need"] : []));
  if (/\b(?:p|pg|pgs|pp|page|pages|ch|chapter|chapters|section|unit|#)\b\.?\s*#?\d/.test(text)) names.push("place");
  if (/#\s*\d|\b(?:odds?|evens?)\b/.test(text)) names.push("numbers");
  if (/\bdue\b|\d\s?(?:am|pm)\b|\b(?:mon|tues?|wed|thurs?|fri|sat|sun)(?:day|nesday|sday|urday)?\b/.test(text)) names.push("when");
  if (/\d\s*(?:pts?|points?)\b|\bpoints?\b|\b\d+\s*%/.test(text)) names.push("points");
  if (/^[^a-z]*[A-Z][^a-z]*$/.test(piece.text) && piece.text.length > 3) names.push("caps");
  if (/:$/.test(text)) names.push("header");
  if (/\?$/.test(text)) names.push("asks");
  if (/\b(?:not|no|don't|do not|never|without)\b/.test(text)) names.push("not");
  if (/\bI\b/.test(piece.text)) names.push("teacher");
  return [...new Set(names.map(hash))];
}

// { label, sure } where sure is how far ahead the winner is, 0 to 1.
export function sortLine(piece) {
  const totals = LABELS.map(() => 0);
  for (const bucket of featuresOf(piece)) {
    for (let i = 0; i < totals.length; i += 1) {
      totals[i] += WEIGHTS[bucket * LABELS.length + i];
    }
  }
  const top = Math.max(...totals);
  const shares = totals.map((total) => Math.exp((total - top) * SCALE));
  const sum = shares.reduce((a, b) => a + b, 0);
  const best = totals.indexOf(top);
  return { label: LABELS[best], share: Object.fromEntries(LABELS.map((label, i) => [label, shares[i] / sum])) };
}
