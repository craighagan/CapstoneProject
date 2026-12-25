// The "How the AI talks" screens inside Settings (design/ai-chat.md): a short list (All kinds, then
// the six kinds), one screen per row to read and change the guide and reply length, and a short
// question-by-question helper that drafts a guide. Text is shown with textContent only.
// Nothing is saved until Save, and "saved" is shown only when the browser confirmed it.
import { loadChatSettings, saveChatSettings, loadAbout, saveAbout } from "./storage.js";
import { announce } from "./ui/dom.js";
import { LENGTHS, MAX_GUIDE } from "./logic/chat.js";
import { MAX_HOW, MAX_EXAMPLE } from "./logic/about-me.js";
import {
  IDS, ALL, labelFor, rowState, guideFor, lengthFor, setFor, clearFor, SETUP_QUESTIONS, guideFromAnswers,
} from "./logic/chat-settings.js";

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (name === "class") node.className = value;
    else if (name === "text") node.textContent = value;
    else if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (value != null && value !== false) node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

function button(text, onClick, { primary = false, label = null, id = null } = {}) {
  return el("button", { type: "button", class: primary ? "primary" : "", text, onclick: onClick, "aria-label": label, id });
}

const RULES_LINE = "The app always adds its own rules: hints, not answers. Your guide is meant to change how the AI talks, not those rules. An AI can still get it wrong. If it gives you a finished answer, don't copy it.";

const ABOUT_NOTE = "Only you write this. It stays in this browser. When you chat or ask for steps with an AI service you added, it is sent to that service with your messages.";
const HOW_HINT = "Where you get stuck and where you do well. For example: I start fine but lose track in the middle. I do better when the first step is tiny.";
const EXAMPLE_HINT = "A time something worked or didn't, in your own words.";

let root = null;
let leave = null;
let settings = null;

export function renderTalkSettings(rootNode, onBack) {
  root = rootNode;
  leave = onBack;
  settings = loadChatSettings();
  showList();
}

function showList(message = "", focusId = null) {
  root.replaceChildren();
  const heading = el("h3", { tabindex: "-1", id: "talk-heading", text: "How the AI talks" });
  const rows = el("ul", { class: "helper-cards" });
  const live = el("p", { class: "setup-message", role: "status", "aria-live": "polite" });
  for (const id of IDS) {
    rows.append(
      el(
        "li",
        { class: "helper-card" },
        el("strong", { text: labelFor(id) }),
        el("p", { class: "status", text: rowState(settings, id) }),
        el("div", { class: "actions" }, button("Change", () => showEdit(id), { label: `Change ${labelFor(id)}`, id: `talk-${id}` })),
      ),
    );
  }
  root.append(
    el("p", {}, button("Back", leave, { id: "talk-back" })),
    heading,
    el("p", { class: "hint", text: "This guide shapes how the AI talks with you in Talk it through. Each kind of work can have its own. A kind without one uses All kinds, then the built-in guide." }),
    el("p", { class: "hint", text: RULES_LINE }),
    rows,
    aboutSection(),
    live,
  );
  announce(live, message);
  (focusId ? root.querySelector(`#${focusId}`) : null)?.focus();
  if (!focusId) heading.focus();
}

// draft: { text, length, dirty }
function showEdit(id, draft = null, message = "") {
  const current = draft ?? { text: guideFor(settings, id), length: lengthFor(settings, id), dirty: false };
  root.replaceChildren();
  const heading = el("h3", { tabindex: "-1", id: "talk-edit-heading", text: `${labelFor(id)}: how the AI talks` });
  const box = el("textarea", { id: "guide-text", rows: "6", maxlength: String(MAX_GUIDE), "aria-describedby": "guide-count" });
  box.value = current.text;
  const countText = (n) => `${n} of ${MAX_GUIDE} characters${n >= MAX_GUIDE ? ". That's the limit. Anything longer was cut off." : ""}`;
  const count = el("p", { class: "hint", id: "guide-count", text: countText(current.text.length) });
  const live = el("p", { class: "setup-message", role: "status", "aria-live": "polite" });

  const lengthGroup = el("fieldset", { class: "kinds" }, el("legend", { text: "Reply length" }));
  const choices = el("div", { class: "kind-buttons" });
  const pickLength = (value) => {
    current.length = value;
    current.dirty = true;
    for (const b of choices.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.value === value));
  };
  for (const [value, info] of Object.entries(LENGTHS)) {
    const b = button(info.label, () => pickLength(value));
    b.className = "kind";
    b.dataset.value = value;
    b.setAttribute("aria-pressed", String(value === current.length));
    choices.append(b);
  }
  lengthGroup.append(choices);

  box.addEventListener("input", () => {
    current.text = box.value;
    current.dirty = true;
    count.textContent = countText(box.value.length);
  });

  const save = () => {
    const next = setFor(loadChatSettings(), id, box.value, current.length); // as saved now: another tab may have changed another row
    if (saveChatSettings(next)) {
      settings = next;
      current.dirty = false;
      showEdit(id, { text: guideFor(settings, id), length: lengthFor(settings, id), dirty: false }, "Saved on this device.");
    } else {
      live.textContent = "Couldn't save here. Your changes are still on this screen.";
    }
  };
  const inherits = id !== ALL && Boolean(settings.guides[ALL] || settings.lengths[ALL]);
  let armed = false;
  const useDefault = () => {
    if (!armed) {
      // One tap is not enough: this throws away the guide and any typing on this screen.
      armed = true;
      live.textContent = `Press again to ${inherits ? "use your All kinds guide" : "use the default"}. Your own words for this row will be cleared.`;
      return;
    }
    const next = clearFor(loadChatSettings(), id);
    if (saveChatSettings(next)) {
      settings = next;
      showEdit(id, null, inherits ? "Using your All kinds guide." : id === ALL ? "Using the built-in guide." : "Using the default for this kind.");
    } else {
      live.textContent = "Couldn't save here.";
    }
  };
  let warned = false;
  const back = () => {
    if (current.dirty && !warned) {
      warned = true;
      live.textContent = "You have changes that aren't saved. Press Save first, or press Back again to leave.";
      return;
    }
    showList("", `talk-${id}`);
  };

  root.append(
    el("p", {}, button("Back", back, { id: "talk-edit-back" })),
    heading,
    el("p", { class: "hint", text: "This is your part of what the AI is told. Change it however works for you." }),
    el("p", { class: "hint", text: "It is sent to your AI helper with each message. Don't put your name or anything private in it." }),
    el("p", { class: "hint", text: RULES_LINE }),
    el("label", { for: "guide-text", class: "visually-hidden", text: "Your guide for the AI" }),
    box,
    count,
    lengthGroup,
    el(
      "div",
      { class: "kind-buttons" },
      button("Save", save, { primary: true, id: "guide-save" }),
      button("Help me write it", () => showSetup(id, 0, {}, current), { id: "guide-help" }),
      button(inherits ? "Use my All kinds guide" : "Use the default", useDefault, { id: "guide-default" }),
    ),
    live,
  );
  if (message) announce(live, message);
  heading.focus();
}

// One question at a time. At the end, the drafted guide fills the editor, unsaved, for the student to read and change.
function showSetup(id, index, answers, current) {
  root.replaceChildren();
  const question = SETUP_QUESTIONS[index];
  const heading = el("h3", { tabindex: "-1", text: question.text });
  const options = el("div", { class: "kind-buttons" });
  question.options.forEach((option, i) => {
    options.append(
      button(option.label, () => {
        const next = { ...answers, [question.id]: i };
        if (index + 1 < SETUP_QUESTIONS.length) {
          showSetup(id, index + 1, next, current);
          return;
        }
        const draft = guideFromAnswers(next);
        showEdit(id, { text: draft.text, length: draft.length, dirty: true }, "Here's a first draft. Read it, change anything, then press Save.");
      }),
    );
  });
  root.append(
    el("p", {}, button("Back", () => (index === 0 ? showEdit(id, current) : showSetup(id, index - 1, answers, current)))),
    el("p", { class: "hint", text: `Question ${index + 1} of ${SETUP_QUESTIONS.length}. The draft replaces what is in the box, and you can change it afterwards. Back or Cancel keeps what you had.` }),
    heading,
    options,
    el("p", {}, button("Cancel", () => showEdit(id, current), { id: "guide-help-cancel" })),
  );
  heading.focus();
}

// "About how I work" (design/about-how-i-work.md): two boxes, a switch that is off until the student turns it on,
// and Clear. It saves as the student types; the quiet line confirms only when the browser confirmed it.
function aboutSection() {
  let about = loadAbout();
  const live = el("p", { class: "setup-message", role: "status", "aria-live": "polite", id: "about-status" });
  let saved = true;
  // Starts from what is saved now, so a change made in another tab is kept (unless the last save here failed).
  const persist = (change, confirm = false) => {
    about = { ...(saved ? loadAbout() : about), ...change };
    saved = saveAbout(about);
    if (!saved) {
      live.textContent = "Couldn't save here. Your changes are still on this screen.";
    } else if (confirm) {
      live.textContent = "Saved on this device.";
    }
  };
  const field = (id, label, hint, limit, value, key) => {
    const box = el("textarea", { id, rows: "4", maxlength: String(limit), "aria-describedby": `${id}-hint ${id}-count` });
    box.value = value;
    const count = el("p", { class: "hint", id: `${id}-count`, text: `${value.length} of ${limit} characters` });
    box.addEventListener("input", () => {
      count.textContent = `${box.value.length} of ${limit} characters`;
      persist({ [key]: box.value });
    });
    box.addEventListener("change", () => persist({ [key]: box.value }, true));
    return { box, nodes: [el("label", { for: id, text: label }), el("p", { class: "hint", id: `${id}-hint`, text: hint }), box, count] };
  };
  const how = field("about-how", "How I work", HOW_HINT, MAX_HOW, about.how, "how");
  const example = field("about-example", "An example or two", EXAMPLE_HINT, MAX_EXAMPLE, about.example, "example");
  const on = el("input", { type: "checkbox", id: "about-on" });
  on.checked = about.on;
  on.addEventListener("change", () => persist({ on: on.checked }, true));
  const clear = button(
    "Clear",
    () => {
      // Empties both boxes; the switch stays as it was.
      how.box.value = "";
      example.box.value = "";
      how.box.dispatchEvent(new Event("input"));
      example.box.dispatchEvent(new Event("input"));
      persist({ how: "", example: "" }, true);
    },
    { id: "about-clear" },
  );
  return el(
    "section",
    { class: "about-me", "aria-labelledby": "about-heading" },
    el("h4", { id: "about-heading", text: "About how I work" }),
    ...how.nodes,
    ...example.nodes,
    el("p", { class: "hint", text: ABOUT_NOTE }),
    el("p", {}, on, " ", el("label", { for: "about-on", text: "Use this when the AI helps me" })),
    el("div", { class: "kind-buttons" }, clear),
    live,
  );
}
