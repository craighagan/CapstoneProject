// Cuts a pasted assignment into pieces: one sentence, or one bullet or line (design/step-maker.md).
// Pure logic: no browser APIs. No regex lookbehind: older iPhones cannot parse it.

const MAX_TEXT = 6000;
const MAX_PIECES = 80;

// Menu words and buttons that come along when a class page is copied. A whole line must match.
const PAGE_LINE = new RegExp(
  "^(?:home|modules|grades|dashboard|courses|assignments?|people|announcements|syllabus|calendar|inbox|help|log ?(?:in|out)|sign (?:in|out)|search|menu|account|" +
    "skip to (?:main )?content|class comments?|private comments?|add (?:a )?(?:class|private)? ?comments?.*|your work|\\+? ?add or create|mark as done|open assignment|view (?:instructions|rubric|details)|" +
    "(?:reply|forward|reply all|print|share)(?: (?:reply|forward|reply all|print|share))*|turned in|assigned|missing|submitted|graded|stream|classwork|next|previous|reply|search entries or author|unread|submit(?: assignment)?|start assignment|file types?.*|" +
    "submitting an? .*|\\[?attachment.*|available (?:until|after|from).*|allowed attempts.*|attempts?.*|no due date|posted (?:by|on)?.*|edited .*|turned in \\d+.*|\\d+ (?:class )?comments?)[.…:]*$",
  "i",
);
const BREADCRUMB = /\s[>|›]\s.*\s?[>|›]?|^\s*home\s*[>|›]/i;
const BULLET = /^(?:[-–—*•◦▪●○‣·☐□✓]+|\(?\d{1,2}[.)](?!\d)|\(?[a-h][.)])\s*(?=\S)/i;
const SHORT_FORM = /(?:^|[\s(])(?:p|pp|pg|pgs|ch|chp|sec|no|vs|e\.g|i\.e|etc|mr|ms|mrs|dr|st|approx|act|ex|min|max|sent|wds|ex|[A-Z])\.$/i;
const WEB = /\.(?:com|org|edu|net|io|gov|pdf|docx?|pptx?|xlsx?|py|java|html?)\b/i;

export function tidy(text) {
  return String(text).replace(/\s+/g, " ").replace(/^[\s,;:.\-–—•*_~+]+|[\s,;:.!_*~]+$/g, "");
}

// A line that carries on the one before it (text from a photo, or an email with short lines).
function carriesOn(before, line, wrapped) {
  return before.length > (wrapped ? 20 : 60) && !/^[a-z/ ]{2,20}:/.test(line) && !BULLET.test(before) && !/[.!?:;]$/.test(before) && /^[a-z(]/.test(line) && !BULLET.test(line);
}

function sentencesOf(line) {
  const spaced = line.replace(/([a-z)]{2,})([.!?:])([a-z]{3,})/g, (all, a, mark, b) => (WEB.test(all) ? all : `${a}${mark} ${b}`));
  const parts = [];
  const end = /[.!?]+["”)]?\s+(?=\S)/g;
  let start = 0;
  let match = end.exec(spaced);
  while (match !== null) {
    const head = spaced.slice(start, match.index + 1);
    const next = spaced.slice(match.index + match[0].length);
    if (!SHORT_FORM.test(head) && !/^\.\.\.?\s+[a-z]/.test(match[0] + next) && !/^\d/.test(next.slice(0, 1) && /\bno\.$/i.test(head) ? next : "")) {
      parts.push(spaced.slice(start, match.index + match[0].trimEnd().length));
      start = match.index + match[0].length;
    }
    match = end.exec(spaced);
  }
  parts.push(spaced.slice(start));
  return parts;
}

// "(A) make a poster, or (B) record a video" and "1) Read 2) Write" on one line: each marked part on its own.
function markedParts(line) {
  const marks = line.match(/(?:^|\s)\(?(?:[A-Ea-e]|\d)\)\s/g) ?? [];
  return marks.length >= 2 ? line.split(/\s(?=\(?(?:[A-Ea-e]|\d)\)\s)/) : [line];
}

// The pieces of the text in order. Each: { text, bullet, mark, under }.
// bullet: it had a list mark. mark: that mark ("a", "2", "") . under: the last line ending in ":" above it, or "".
export function piecesOf(rawText) {
  const lines = [];
  const starts = String(rawText ?? "").split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "");
  const wrapped = starts.length > 3 && starts.filter((line) => /^[a-z]/.test(line)).length / starts.length > 0.4 && starts.every((line) => line.length < 90);
  const text = typeof rawText === "string" ? rawText.slice(0, MAX_TEXT) : "";
  for (const raw of text.replace(/\u00a0/g, " ").split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || PAGE_LINE.test(line) || (BREADCRUMB.test(line) && line.length < 80 && !/[.!?]$/.test(line) && !/\d/.test(line.replace(/\b\d+\b\s*$/, "")))) {
      lines.push("");
      continue;
    }
    const before = lines[lines.length - 1];
    if (before && /[a-z]{2}-$/.test(before) && /^[a-z]/.test(line)) {
      lines[lines.length - 1] = before.slice(0, -1) + line; // a word cut in two by a photo
    } else if (before && carriesOn(before, line, wrapped)) {
      lines[lines.length - 1] = `${before} ${line}`;
    } else {
      lines.push(line);
    }
  }
  const pieces = [];
  let under = "";
  for (const line of lines.filter((l) => l !== "").flatMap(markedParts)) {
    const found = BULLET.exec(line);
    const mark = found ? found[0].replace(/[^a-z0-9]/gi, "").toLowerCase() : "";
    for (const [i, sentence] of sentencesOf(found ? line.slice(found[0].length) : line).entries()) {
      if (/[a-z0-9]/i.test(sentence) && pieces.length < MAX_PIECES) {
        pieces.push({ text: sentence.replace(/\s+/g, " ").trim(), bullet: found !== null, mark: i === 0 ? mark : "", under });
      }
    }
    if (/:\W*$/.test(line)) {
      under = line;
    } else if (!found && (line.length > 70 || /[.!?]$/.test(line))) {
      under = "";
    }
  }
  return pieces;
}
