// The "Add to Google Calendar" link. It opens in a new tab, so the app stays where it was.
import { GOOGLE_LABEL } from "../logic/google-calendar.js";
import { el } from "./dom.js";

export function googleLink(url, title) {
  return el("a", GOOGLE_LABEL, { href: url, target: "_blank", rel: "noopener noreferrer", class: "google-link", "aria-label": `${GOOGLE_LABEL}: ${title} (opens in a new tab)` });
}
