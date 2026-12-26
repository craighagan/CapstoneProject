// "How I like to work": four one-tap questions, then a first-guess card (design/focus-intake.md).
// Each answer is saved on this device as it is tapped (design/intake-saved.md). They are only starting picks.
import { QUESTIONS, cardLines, setIntakeAnswer, SAVED_NOTE } from "../logic/focus-intake.js";
import { loadIntake, saveIntake } from "../storage.js";
import { el, button } from "../ui/dom.js";
import { showScreen } from "../ui/screens.js";

const intakeScreen = document.getElementById("intake-screen");
const intakeBody = document.getElementById("intake-body");
const openIntake = document.getElementById("open-intake");

let intakeAnswers = {};
let intakeView = "start"; // "start", "card", or a question index
let intakeSaved = true;
let changingId = null; // set while a card line's Change button is in use
function renderIntake() {
  intakeBody.replaceChildren();
  intakeBody.append(button("Back to home", closeIntake, "quiet"));

  if (intakeView === "start") {
    intakeBody.append(
      el("p", "Four quick taps. They give a first guess, and you can change any line. There are no right answers.", { class: "hint" }),
      el("p", SAVED_NOTE, { class: "hint" }),
      button("Start", () => showIntakeView(0), "primary"),
    );
    return;
  }

  if (intakeView === "card") {
    intakeBody.append(el("h3", "My first guess", { tabindex: "-1" }));
    const list = el("ul", undefined, { class: "card" });
    for (const line of cardLines(intakeAnswers)) {
      const item = el("li");
      item.append(el("span", `${line.label}: ${line.value}`), " ");
      item.append(button("Change", () => changeLine(line.id), "small"));
      list.append(item);
    }
    intakeBody.append(
      list,
      el("p", "This is only a first guess. You can change any line any time.", { class: "hint" }),
      ...(intakeSaved ? [] : [el("p", "That could not be saved here, so it will be gone when you leave.", { class: "message" })]),
      el("p", SAVED_NOTE, { class: "hint" }),
      button("Go through the questions again", () => showIntakeView(0)),
      button("Back to home", closeIntake, "primary"),
    );
    return;
  }

  const index = intakeView;
  const question = QUESTIONS[index];
  intakeBody.append(el("h3", question.text, { tabindex: "-1" }));
  intakeBody.append(el("p", `Question ${index + 1} of ${QUESTIONS.length}`, { class: "hint" }));
  const choices = el("div", undefined, { class: "kind-buttons" });
  for (const option of question.options) {
    choices.append(
      button(option.label, () => answer(question.id, option.value), "kind"),
    );
  }
  intakeBody.append(choices);
  if (changingId !== null) {
    intakeBody.append(button("Back to my first guess", () => showIntakeView("card")));
  } else if (index > 0) {
    intakeBody.append(button("Back", () => showIntakeView(index - 1)));
  }
}

function showIntakeView(view) {
  intakeView = view;
  renderIntake();
  intakeBody.querySelector("h3")?.focus();
}

function answer(id, value) {
  intakeAnswers = setIntakeAnswer(intakeAnswers, id, value);
  intakeSaved = saveIntake(intakeAnswers);
  if (changingId !== null) {
    changingId = null;
    showIntakeView("card");
    return;
  }
  const next = QUESTIONS.findIndex((q) => q.id === id) + 1;
  showIntakeView(next < QUESTIONS.length ? next : "card");
}

function changeLine(id) {
  changingId = id;
  showIntakeView(QUESTIONS.findIndex((q) => q.id === id));
}

function openIntakeScreen() {
  intakeAnswers = loadIntake() ?? {};
  intakeSaved = true;
  changingId = null;
  showScreen("intake");
  // Saved picks come back as the first guess, so a student who returns sees what they chose, not an empty start.
  showIntakeView(cardLines(intakeAnswers).length > 0 ? "card" : "start");
  intakeScreen.scrollIntoView({ block: "start" });
}

function closeIntake() {
  intakeAnswers = {};
  changingId = null;
  intakeBody.replaceChildren();
  showScreen("home");
  openIntake.focus();
}
export function initIntake() {
  openIntake.addEventListener("click", openIntakeScreen);
}
