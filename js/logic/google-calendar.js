// The address of Google Calendar's own "new event" page, filled in (design/google-calendar.md). Nothing is sent until
// the student opens it; then Google gets the words and the date, and nothing else (DECISIONS T8). Notes and links are
// left out on purpose. Pure logic: no browser APIs.
import { END_OF_DAY, parseDue, parseDay, isEvent } from "./calendar.js";
import { TIMED_MINUTES } from "./ics.js";

export const GOOGLE_LABEL = "Add to Google Calendar";
export const GOOGLE_HINT =
  "Add to Google Calendar opens Google's page with the words and the date filled in. Google gets those when you press it. You still press Save there.";
const PAGE = "https://calendar.google.com/calendar/render";
const MAX_TITLE = 200;

const pad = (n) => String(n).padStart(2, "0");
const dayPart = (date) => `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
const timePart = (date) => `${dayPart(date)}T${pad(date.getHours())}${pad(date.getMinutes())}00`;

function allDay(fromText, toText) {
  const from = parseDay(fromText);
  const to = parseDay(toText);
  if (!from || !to || to < from) return null;
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  // Google, like a calendar file, wants the day after the last one.
  return `${dayPart(new Date(fy, fm - 1, fd))}/${dayPart(new Date(ty, tm - 1, td + 1))}`;
}

function address(title, dates) {
  const words = typeof title === "string" ? title.trim().slice(0, MAX_TITLE) : "";
  if (words === "" || dates === null) return null;
  return `${PAGE}?${new URLSearchParams({ action: "TEMPLATE", text: words, dates })}`;
}

// A whole day: { title, day: "2026-12-28" }. Null when there is no such day.
export function googleDayUrl({ title, day }) {
  return address(title, allDay(day, day));
}

// A calendar item, at its own time, or null when it has no usable date.
export function googleItemUrl(item) {
  if (!item || typeof item !== "object") return null;
  if (isEvent(item)) return address(item.title, allDay(item.start, item.end));
  const due = typeof item.due === "string" ? parseDue(item.due.slice(0, 10), item.due.slice(11, 16)) : null;
  if (!due) return null;
  if (item.due.slice(11, 16) === END_OF_DAY) return address(item.title, allDay(item.due.slice(0, 10), item.due.slice(0, 10)));
  const end = new Date(due.getTime() + TIMED_MINUTES * 60 * 1000);
  return address(item.title, `${timePart(due)}/${timePart(end)}`);
}
