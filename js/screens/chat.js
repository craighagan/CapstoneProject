// The "Talk it through" screen and "My chats" (design/ai-chat.md, design/chat-history.md).
// A plain chat with the AI helper the student chose. Chats are saved on this device (up to 10).
// Replies are shown whole, as text, never as HTML. The screen is built once; new messages are added to
// the log and the status line is changed in place, so screen readers announce only what is new.
import { rate } from "../learner.js";
import { feedbackRow } from "../ui/feedback-row.js";
import { KINDS } from "../logic/starter-steps.js";
import { loadWork, loadChats, saveChats, deleteAllChats, loadChatSettings, loadAbout, loadDeviceAi, loadDeviceTalk, saveDeviceTalk } from "../storage.js";
import { detectEngine, askDeviceChat } from "../device-ai-engine.js";
import { inUseHelper, isReady, talkHelperMenu, effortRefusedLine } from "../logic/ai-services.js";
import { readKey } from "../keystore.js";
import { askChat } from "../ai-direct.js";
import { setTextWithSaid } from "../ui/service-said.js";
import { hasOtherReady } from "../logic/service-failure.js";
import { TALK_REPEAT_LINE } from "../logic/about-me.js";
import { MAX_MESSAGE, OPENING_QUESTION, TRUSTED_ADULT_LINE } from "../logic/chat.js";
import { heardDistress } from "../logic/distress.js";
import { HINTS_ONLY_LINE } from "../logic/answer-guard.js";
import { TALKING_ABOUT_ASSIGNMENT, ASSIGNMENT_CLEAR_LABEL, ASSIGNMENT_SENT_LINE, normalizeAssignment } from "../logic/assignment.js";
import { MAX_CHATS, titleFor, isPlaceholderTitle, upsertChat, deleteChat, trimItems, sentMessages, savableItems, hasContent, dateLabel, isToday } from "../logic/chat-store.js";
import { aboutLine, cleanStep, stepsFromChat, TALK_CLEAR, TALK_USE_STEPS, TALK_BACK_TO_STEP, STEP_SENT_LINE, EDITOR_BUSY_LINE } from "../logic/chat-steps.js";
import { isOpenRouter } from "../logic/settings-flow.js";
import { guideFor, lengthFor } from "../logic/chat-settings.js";
import { getAiSettings, openSettingsScreen, setChosenHelper, onAiChange } from "../settings.js";
import { el, button } from "../ui/dom.js";
import { showScreen } from "../ui/screens.js";
import { addMic, stopVoice } from "../voice.js";
import { where } from "../ui/helpers.js";

const chatBody = document.getElementById("chat-body");
const chatHeading = document.getElementById("chat-heading");
let getChosenKind = () => null; // set by initChat: the kind picked on the home screen
let useStepsInEditor = () => false; // set by initChat: opens the steps editor with these lines; false when it cannot
let chatBack = null; // set when the chat was opened from a step: { focusAfter } for "Back to my step"
let chat = null; // the open chat: { id, kind, title, startedOn, usedOn, items: [{ who, text, flagged? }], step?, useAssignment? } (step and useAssignment are in memory only, never saved)
let chatView = "chat"; // "chat" or "list" (My chats)
let chatCarry = null; // an older chat offered above a fresh one
let chatBusy = false;
let chatPending = false; // the student's message is on screen and its reply has not come yet
let chatListStatus = null; // the status line of My chats, made once
let chatRun = 0; // changes on New chat, Back, and Stop, so a late reply is ignored
let chatAbort = null;
let effortLineShown = false; // the thinking-setting line is shown once per visit to the chat
let chatSearch = false; // "Search the web" ticked; off at the start of every chat and when a chat is opened
let chatParts = null; // the pieces on screen: log, input, send, stop, status, carry, useHolder

function currentChatHelper() {
  const { services, chosenId } = getAiSettings();
  const helper = inUseHelper(services, chosenId);
  return helper && isReady(helper) ? helper : null;
}

// The AI on this device in Talk (design/on-device-ai.md, "Talk"): found once it is turned on.
const DEVICE_CHOICE = "device-ai";
let deviceEngine = null;

function refreshDeviceEngine() {
  if (!loadDeviceAi().on || deviceEngine !== null) return;
  detectEngine().then((engine) => {
    deviceEngine = engine;
  });
}

function deviceUsable() {
  return deviceEngine !== null && loadDeviceAi().on;
}

// Which AI answers in Talk: { device: engine }, { helper }, or null. The device when it is on and either picked
// in the menu or the only AI that is ready.
function chatAi() {
  const helper = currentChatHelper();
  if (deviceUsable() && (loadDeviceTalk() || !helper)) {
    return { device: deviceEngine };
  }
  return helper ? { helper } : null;
}

function blankChat(kind) {
  const now = new Date().toISOString();
  // useAssignment: this chat may send the saved assignment text (until Clear). In memory only.
  return { id: `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, kind, title: "", startedOn: now, usedOn: now, items: [], useAssignment: true };
}

// The assignment text and class saved with the student's steps, or null when there is none. Read when it is
// shown or sent, so it is always the current work's (design/talk-assignment-context.md).
function savedAssignment() {
  const work = loadWork().work;
  const assignment = normalizeAssignment(work?.assignment);
  return assignment === "" ? null : { assignment, className: work.classLabel ?? "" };
}

// What to send with the next message: the saved assignment while this chat is still about it, else nothing extra.
function aboutToSend() {
  return chat?.useAssignment === true ? (savedAssignment() ?? {}) : {};
}

// The kind saved with the student's steps, else the one chosen on the paste screen.
function defaultChatKind() {
  return loadWork().work?.kind ?? getChosenKind() ?? null;
}

// Cancels a reply that is still coming. The unanswered message was never saved: it is taken back out of
// the chat, and its words wait in the box if the student returns to this chat during this visit.
function resetChat() {
  chatRun += 1;
  chatAbort?.abort();
  chatBusy = false;
  if (chatPending && chat?.items.at(-1)?.who === "you") {
    chat.giveBack = chat.items.pop().text;
  }
  chatPending = false;
}

// Saves the open chat (or takes it out of the list when nothing is left in it). Returns true when confirmed.
// A title is only made from a saved message of the student's. With none, it is cleared and made again later.
function clearTitleIfNoMessage() {
  if (!savableItems(chat.items).some((item) => item.who === "you")) {
    chat.title = "";
  }
}

function saveChat() {
  clearTitleIfNoMessage();
  const stored = loadChats();
  if (deletedElsewhere(stored)) {
    startOver(); // deleted in another tab while the reply was coming: only what was just said is kept, as a new chat
  }
  if (!hasContent(chat.items)) {
    return stored.some((c) => c.id === chat.id) ? saveChats(deleteChat(stored, chat.id)) : true;
  }
  const items = savableItems(chat.items);
  if (chat.title === "" || isPlaceholderTitle(chat.title)) {
    chat.title = titleFor(chat.kind, items);
  }
  const saved = { id: chat.id, kind: chat.kind, title: chat.title, startedOn: chat.startedOn, usedOn: chat.usedOn, items: trimItems(items) };
  const next = upsertChat(stored, saved, new Date());
  chat.usedOn = next[0].usedOn;
  const ok = saveChats(next);
  chat.stored = chat.stored || ok;
  return ok;
}

// chat.stored (memory only): this chat has been in My chats. If it isn't there now, another tab deleted it.
function deletedElsewhere(stored = loadChats()) {
  return chat.stored === true && !stored.some((c) => c.id === chat.id);
}

// A new chat that keeps only the newest message and its reply.
function startOver() {
  const from = chat.items.map((item) => item.who).lastIndexOf("you");
  chat = { ...blankChat(chat.kind), step: chat.step, useAssignment: chat.useAssignment, items: from === -1 ? [] : chat.items.slice(from) };
}

// Words written in the box and not sent, or sent and not answered, when the student left Talk. In memory only.
let unsentWords = "";

function wordsInBox() {
  return [chat?.giveBack ?? "", chatParts?.input.value ?? ""].filter((text) => text.trim() !== "").join("\n");
}

function saveChatAndWarn() {
  if (!saveChat()) {
    setChatStatus("This chat couldn't be saved on this device. Deleting an old chat makes room.");
  }
}

function showChat() {
  chatHeading.textContent = chatView === "list" ? "My chats" : "Talk it through";
  if (chatView === "list") {
    renderChatList();
  } else {
    buildChat();
  }
}

function openChatScreen() {
  chatBack = null;
  resetChat();
  chatSearch = false;
  effortLineShown = false;
  showScreen("chat");
  chatView = "chat";
  const [recent] = loadChats();
  if (recent && isToday(recent.usedOn)) {
    chat = { ...recent, items: recent.items.map((item) => ({ ...item })), useAssignment: true, stored: true };
    chatCarry = null;
  } else {
    chat = blankChat(defaultChatKind());
    chatCarry = recent ?? null;
  }
  if (unsentWords !== "") {
    chat.giveBack = unsentWords;
    unsentWords = "";
  }
  showChat();
  chatHeading.focus();
}

function leaveChat() {
  resetChat();
  unsentWords = [unsentWords, wordsInBox()].filter((text) => text !== "").join("\n");
  chat = null;
  chatCarry = null;
  chatParts = null;
  chatBack = null;
  chatBody.replaceChildren();
}

function closeChat() {
  const step = chatBack?.work;
  leaveChat();
  if (step) {
    step.close(); // the chat came from a step: close that too, so home shows where the student is now
    return;
  }
  showScreen("home");
  document.getElementById("open-chat").focus();
}

// "Back to my step": the work screen is still as the student left it.
function backToStep() {
  const back = chatBack;
  leaveChat();
  showScreen("work");
  back?.focusAfter?.();
}

// True when a chat about a step can be opened: an AI helper is ready, or the AI on this device is on.
export function chatReady() {
  return chatAi() !== null;
}

// Opens a fresh chat about one step (the Stuck view's "Talk about this step"). The step is kept in memory
// for this chat only. focusAfter runs when the student comes back.
// work: { close, end } of the step screen behind this chat, for leaving to home instead of back to the step.
export function openChatAboutStep(stepText, kind, focusAfter, work = null) {
  resetChat();
  chatSearch = false;
  effortLineShown = false;
  const [recent] = loadChats();
  showScreen("chat");
  chatView = "chat";
  chat = blankChat(kind ?? defaultChatKind());
  chat.step = cleanStep(stepText);
  chatCarry = recent ?? null;
  chatBack = { focusAfter, work };
  showChat();
  chatHeading.focus();
}

function openSavedChat(id) {
  const found = loadChats().find((c) => c.id === id);
  if (!found) {
    return;
  }
  resetChat();
  chatSearch = false;
  chat = { ...found, items: found.items.map((item) => ({ ...item })), stored: true };
  chatCarry = null;
  chatView = "chat";
  showChat();
  chatParts.input.focus();
}

// "Clear": the chat is no longer about the step. A new chat starts; the old one stays in My chats.
function clearStep() {
  newChat();
}

function newChat() {
  resetChat();
  chatSearch = false;
  chat = blankChat(defaultChatKind() ?? chat.kind);
  chatCarry = null;
  buildChat();
  chatParts.input.focus();
}

function showChatList() {
  resetChat();
  const words = wordsInBox();
  if (words !== "") chat.giveBack = words;
  chatCarry = null;
  chatParts = null;
  chatView = "list";
  showChat();
  chatHeading.focus();
}

function backToChat() {
  chatView = "chat";
  showChat();
  chatParts.input.focus();
}

function setChatStatus(text) {
  if (chatParts) {
    chatParts.status.textContent = text;
  }
}

function setChatBusy(busy) {
  chatBusy = busy;
  if (chatParts) {
    chatParts.send.disabled = busy;
    chatParts.stop.hidden = !busy;
  }
  // The helper cannot change while a reply is coming, so the screen never names a different one.
  const helperSelect = document.getElementById("chat-helper");
  if (helperSelect) {
    helperSelect.disabled = busy;
  }
}

function addChatBubble(who, text, extra = {}) {
  chat.items.push({ who, text, ...extra });
  if (chatParts) {
    chatParts.carry.hidden = true;
    chatParts.log.append(chatBubble(who, text));
    chatParts.log.scrollTop = chatParts.log.scrollHeight;
  }
  refreshUseSteps();
}

// "Use these as my steps" shows under the chat only while the newest message is an AI reply that is a list.
function refreshUseSteps() {
  if (!chatParts) {
    return;
  }
  chatParts.useHolder.replaceChildren();
  const steps = stepsFromChat(chat.items);
  if (steps.length === 0) {
    return;
  }
  const use = button(TALK_USE_STEPS, () => {
    if (!useStepsInEditor(steps, chat.kind)) {
      setChatStatus(EDITOR_BUSY_LINE);
      return;
    }
    chatBack?.work?.end(); // the step behind this chat is saved; its countdown stops
    leaveChat(); // the home screen is showing, with the editor open
  });
  use.id = "chat-use-steps";
  chatParts.useHolder.append(use);
}

// The links under a reply. Titles are text. An address is used only if it is https, and the link opens
// in a new tab without passing anything on.
function sourcesNode(links) {
  const box = el("div", undefined, { class: "chat-sources" });
  box.append(el("span", "Sources", { class: "chat-who" }));
  const list = el("ul");
  for (const link of links) {
    if (typeof link.url !== "string" || !link.url.startsWith("https://")) continue;
    const a = el("a", link.title, { target: "_blank", rel: "noopener noreferrer" });
    a.href = link.url;
    const item = el("li");
    item.append(a);
    list.append(item);
  }
  box.append(list);
  return box;
}

function addSources(links) {
  if (links.length === 0) {
    return;
  }
  chat.items.push({ who: "sources", text: "", links });
  if (chatParts) {
    chatParts.log.append(sourcesNode(links));
    chatParts.log.scrollTop = chatParts.log.scrollHeight;
  }
}

function chatBubble(who, text) {
  const bubble = el("div", undefined, { class: `chat-msg chat-${who}` });
  if (who !== "note") {
    bubble.append(el("span", who === "you" ? "You" : "AI", { class: "chat-who" }));
  }
  bubble.append(el("p", text));
  return bubble;
}

function buildChat() {
  chatBody.replaceChildren();
  chatParts = null;
  const ai = chatAi();
  const helper = ai !== null; // some AI can answer: a helper or the AI on this device
  const hasSaved = loadChats().length > 0;
  const hasSavedHelper = getAiSettings().services.length > 0;
  if (!helper && !hasSaved && !hasSavedHelper) {
    chatBody.append(
      el("p", "Add an AI helper in Settings first.", { class: "hint" }),
      button("Open Settings", () => openSettingsScreen(), "primary"),
      button("Back to home", closeChat),
    );
    return;
  }
  let goesTo = null;
  if (helper) {
    goesTo = el("p", "", { class: "hint", id: "chat-goes-to" });
    chatBody.append(
      goesTo,
      el("p", "An AI can still get it wrong. If it gives you a finished answer, don't copy it.", { class: "hint" }),
    );
  } else {
    chatBody.append(
      el("p", hasSavedHelper ? "Finish setting up a helper in Settings." : "Add an AI helper in Settings first.", { class: "hint" }),
      el("p", "Your chats are saved on this device only. You can still read them.", { class: "hint" }),
    );
  }

  const carry = chatCarry
    ? button(`Carry on: ${chatCarry.title}`, () => openSavedChat(chatCarry.id), "chat-carry")
    : el("span");
  carry.hidden = chatCarry === null || chat.items.length > 0;
  chatBody.append(carry);

  const about = aboutLine(chat.step);
  if (about !== null) {
    const row = el("p", undefined, { class: "chat-about", id: "chat-about" });
    row.append(el("span", about), " ");
    const clear = button(TALK_CLEAR, clearStep, "small");
    clear.setAttribute("aria-label", `${TALK_CLEAR}: stop talking about this step`);
    row.append(clear);
    chatBody.append(row);
  }

  // "Talking about your assignment": shown only while this chat may send the saved assignment text.
  const assignmentRow = el("p", undefined, { class: "chat-about", id: "chat-assignment" });
  assignmentRow.append(el("span", TALKING_ABOUT_ASSIGNMENT), " ");
  const clearAssignment = button(TALK_CLEAR, () => {
    chat.useAssignment = false;
    assignmentRow.remove();
    drawHelper();
    chatParts?.input.focus();
  }, "small");
  clearAssignment.setAttribute("aria-label", ASSIGNMENT_CLEAR_LABEL);
  assignmentRow.append(clearAssignment);
  assignmentRow.hidden = !(chat.useAssignment === true && savedAssignment() !== null);
  chatBody.append(assignmentRow);

  const kinds = el("div", undefined, { class: "kind-buttons", role: "group", "aria-label": "What kind of work is this?" });
  const chatKindButtons = [];
  for (const kind of KINDS) {
    const b = button(kind.label, () => {
      chat.kind = kind.id;
      chatKindButtons.forEach((other, i) => other.setAttribute("aria-pressed", String(KINDS[i].id === chat.kind)));
      chatParts.input.focus();
    }, "kind");
    b.setAttribute("aria-pressed", String(kind.id === chat.kind));
    chatKindButtons.push(b);
    kinds.append(b);
  }
  chatBody.append(kinds);

  // The line about where messages go and the Search the web box follow the helper in use, and are redrawn
  // in place when another helper is picked, so a half-typed message stays.
  const searchBox = el("div", undefined, { class: "chat-search" });
  const drawHelper = () => {
    const now = chatAi();
    const current = now?.helper ?? null;
    if (goesTo && now?.device) {
      goesTo.textContent = "Your chats are saved on this device only. The AI runs inside this browser, so your messages stay on this device. Replies come from an AI, not a person.";
    } else if (goesTo && current) {
      goesTo.textContent = `Your chats are saved on this device only. Your messages go to the AI service ${where(current)}. Don't type your name or anything private. Replies come from an AI, not a person.${chat.step ? ` ${STEP_SENT_LINE}` : ""}${assignmentRow.isConnected && !assignmentRow.hidden ? ` ${ASSIGNMENT_SENT_LINE}` : ""}`;
    }
    searchBox.replaceChildren();
    searchBox.hidden = !(current && isOpenRouter(current.url));
    if (!searchBox.hidden) {
      const tick = el("input", undefined, { type: "checkbox", id: "chat-search" });
      tick.checked = chatSearch;
      tick.addEventListener("change", () => {
        chatSearch = tick.checked;
      });
      searchBox.append(
        tick,
        el("label", "Search the web", { for: "chat-search" }),
        el("p", "Uses your OpenRouter credit (about 1 cent per message).", { class: "hint" }),
      );
    }
  };
  // The "Which AI helper?" menu shows whenever a helper is saved, so the student can see which AI answers.
  // A helper that cannot answer yet is listed but disabled, with the reason. The next message goes to the
  // one chosen, even in the middle of a chat.
  // The AI on this device is listed too when it is on; picking it changes Talk only (not the chosen helper).
  const menu = talkHelperMenu(getAiSettings().services, getAiSettings().chosenId);
  const onDevice = Boolean(ai?.device);
  if (menu.show || deviceUsable()) {
    const select = el("select", undefined, { id: "chat-helper" });
    for (const item of menu.options) {
      const option = el("option", item.label, { value: item.id });
      option.disabled = item.disabled;
      option.selected = item.selected && !onDevice;
      select.append(option);
    }
    if (deviceUsable()) {
      const option = el("option", "AI on this device", { value: DEVICE_CHOICE });
      option.selected = onDevice;
      select.append(option);
    }
    select.addEventListener("change", () => {
      if (select.value === DEVICE_CHOICE) {
        saveDeviceTalk(true);
      } else {
        saveDeviceTalk(false);
        setChosenHelper(select.value);
      }
      drawHelper();
    });
    const row = el("p", undefined, { id: "chat-helper-row" });
    row.append(el("label", "Which AI helper?", { for: "chat-helper" }), " ", select);
    chatBody.append(row);
  }
  drawHelper();
  chatBody.append(searchBox);

  const log = el("div", undefined, { class: "chat-log", role: "log", "aria-live": "polite", "aria-label": "Chat" });
  const input = el("textarea", undefined, { id: "chat-input", rows: "3", "aria-label": "Your message" });
  input.addEventListener("keydown", (event) => {
    // Enter sends and Shift+Enter makes a new line, on a computer. On a phone Enter is a new line.
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing && globalThis.matchMedia?.("(pointer: fine)").matches) {
      event.preventDefault();
      sendChat();
    }
  });
  const send = button("Send", sendChat, "primary");
  send.id = "chat-send";
  const stop = button("Stop", stopChat);
  stop.hidden = true;
  const actions = el("div", undefined, { class: "kind-buttons" });
  actions.append(send, stop, button("New chat", newChat), button("My chats", showChatList));
  if (!helper) {
    actions.append(button("Open Settings", () => openSettingsScreen()));
  }
  if (chatBack) {
    actions.append(button(TALK_BACK_TO_STEP, backToStep));
  }
  actions.append(button("Back to home", closeChat));
  const status = el("p", "", { id: "chat-status", class: "message", role: "status", "aria-live": "polite" });
  const useHolder = el("div");
  chatBody.append(log, useHolder, input, actions, status);
  chatParts = { log, input, send, stop, status, carry, useHolder };
  addMic(input);

  log.append(chatBubble("ai", OPENING_QUESTION));
  for (const item of chat.items) {
    log.append(item.who === "sources" ? sourcesNode(item.links) : chatBubble(item.who, item.text));
  }
  log.scrollTop = log.scrollHeight;
  refreshUseSteps();
  if (chat.giveBack) {
    input.value = chat.giveBack;
    delete chat.giveBack;
  }
  setChatBusy(chatBusy);
}

// My chats: its own view, in place of the chat. ask is { id } or { all: true } while a second tap is wanted.
// message is announced in the status line, which stays on the screen between redraws so it is read out.
function renderChatList(ask = null, focusKey = null, message = "") {
  chatListStatus ??= el("p", "", { class: "message", role: "status", "aria-live": "polite" });
  const status = chatListStatus;
  status.textContent = "";
  for (const node of [...chatBody.childNodes]) {
    if (node !== status) node.remove();
  }
  if (status.parentNode !== chatBody) {
    chatBody.prepend(status);
  }
  const chats = loadChats();
  const refs = new Map();

  // Takes a deleted chat out of the open view too, so it cannot come back on the next message.
  const afterDelete = () => {
    if (!loadChats().some((c) => c.id === chat.id)) {
      const words = chat.giveBack;
      chat = blankChat(defaultChatKind() ?? chat.kind);
      if (words) chat.giveBack = words;
    }
  };
  const confirmRow = (label, onYes, onKeep, yesKey) => {
    const group = el("div", undefined, { class: "kind-buttons", role: "group", "aria-label": label });
    const yes = button("Yes, delete", onYes);
    refs.set(yesKey, yes);
    group.append(el("span", label), yes, button("Keep it", onKeep));
    return group;
  };

  if (chats.length === 0) {
    chatBody.append(el("p", "No saved chats yet."));
  } else {
    const list = el("ul", undefined, { class: "chat-list" });
    for (const c of chats) {
      const item = el("li");
      const open = el("button", undefined, { type: "button", class: "chat-open" });
      open.setAttribute("aria-label", `${c.title}, ${dateLabel(c.usedOn)}`);
      open.append(el("span", c.title, { class: "chat-row-title" }), el("span", dateLabel(c.usedOn), { class: "chat-row-date" }));
      open.addEventListener("click", () => openSavedChat(c.id));
      item.append(open);
      if (ask?.id === c.id) {
        item.append(confirmRow("Delete this chat?", () => {
          if (!saveChats(deleteChat(loadChats(), c.id))) {
            status.textContent = "That chat couldn't be deleted. Try again.";
            return;
          }
          afterDelete();
          renderChatList(null, "heading", "Chat deleted.");
        }, () => renderChatList(null, `del-${c.id}`), `yes-${c.id}`));
      } else {
        const del = button("Delete", () => renderChatList({ id: c.id }, `yes-${c.id}`));
        del.setAttribute("aria-label", `Delete: ${c.title}`);
        refs.set(`del-${c.id}`, del);
        item.append(del);
      }
      list.append(item);
    }
    chatBody.append(list);
    if (ask?.all) {
      chatBody.append(confirmRow("Delete all my chats?", () => {
        if (!deleteAllChats()) {
          status.textContent = "Your chats couldn't be deleted. Try again.";
          return;
        }
        afterDelete();
        renderChatList(null, "heading", "All chats deleted.");
      }, () => renderChatList(null, "all"), "yes-all"));
    } else {
      const all = button("Delete all my chats", () => renderChatList({ all: true }, "yes-all"));
      refs.set("all", all);
      chatBody.append(all);
    }
    chatBody.append(
      el("p", `Keeps your ${MAX_CHATS} most recent chats.`, { class: "hint" }),
      el("p", "Anyone using this browser can see these.", { class: "hint" }),
    );
  }
  chatBody.append(button("Back to the chat", backToChat, "primary"));
  (focusKey === "heading" ? chatHeading : refs.get(focusKey))?.focus();
  if (message !== "") {
    status.textContent = message;
  }
}

// Puts the student's own words back in the box, in front of anything typed since.
function giveBackWords(text) {
  const typed = chatParts.input.value;
  chatParts.input.value = typed.trim() === "" ? text : `${text}\n${typed}`;
}

// Takes the last (unsaved) message back out of the chat, and returns its words to the box.
function takeBackLastMessage() {
  const last = chat.items.pop();
  chatParts.log.lastElementChild?.remove();
  giveBackWords(last.text);
  clearTitleIfNoMessage();
  refreshUseSteps();
}

function stopChat() {
  chatRun += 1;
  chatAbort?.abort();
  setChatBusy(false);
  chatPending = false;
  // The last message was not answered: take it back out and return the words to the box.
  if (chat.items.at(-1)?.who === "you") {
    takeBackLastMessage();
  }
  setChatStatus("Stopped. Your message is back in the box.");
  chatParts.input.focus();
}

async function sendChat() {
  if (chatBusy || !chatParts) {
    return;
  }
  stopVoice();
  const text = chatParts.input.value.trim();
  if (text === "") {
    return;
  }
  if (text.length > MAX_MESSAGE) {
    setChatStatus("That message is long. Shorten it and try again.");
    return;
  }
  if (chat.kind === null) {
    setChatStatus("Tap the kind of work it is, then send again.");
    return;
  }
  if (deletedElsewhere()) {
    // Another tab deleted this chat: the old messages are not sent or saved again.
    chat = { ...blankChat(chat.kind), step: chat.step, useAssignment: chat.useAssignment };
    buildChat();
    chatParts.input.value = text;
  }
  // Checked here first, so a message that sounds serious is not sent to any AI (design/distress-check.md). The chat goes on.
  if (heardDistress(text) === "serious") {
    chatParts.input.value = "";
    addChatBubble("you", text);
    showChatResult({ trustedAdult: true }, null);
    chatParts.input.focus();
    return;
  }
  const ai = chatAi();
  if (ai?.device) {
    await sendOnDevice(text, ai.device);
    return;
  }
  const service = ai?.helper ?? null;
  setChatBusy(true); // set before waiting for the key, so a quick second tap sends nothing
  const run = (chatRun += 1);
  const key = service ? await readKey(service.id) : null;
  if (run !== chatRun) {
    return; // Back or New chat was pressed while the key was being read
  }
  if (!service || !key) {
    setChatBusy(false);
    setChatStatus("No AI helper is ready. Finish one in Settings first.");
    return;
  }

  chatParts.input.value = "";
  addChatBubble("you", text); // not saved yet: it is saved with its reply, so a refresh now loses only this message
  chatPending = true;
  const search = chatSearch && isOpenRouter(service.url);
  setChatStatus(search ? `Searching the web and asking ${service.label}...` : `Waiting for ${service.label}...`);
  chatAbort = new AbortController();
  chatParts.input.focus();
  const slowNote = setTimeout(() => {
    if (run === chatRun) {
      setChatStatus(`Still waiting for ${service.label}. Slower AIs can take a few minutes.`);
    }
  }, 10000);

  // Settings are read now, so a change made in Settings applies to the next message.
  const mine = loadChatSettings();
  const result = await askChat(service, key, { kind: chat.kind, guide: guideFor(mine, chat.kind), length: lengthFor(mine, chat.kind), messages: sentMessages(chat.items), search, step: chat.step ?? "", about: aboutToSend(), aboutMe: loadAbout(), otherReady: hasOtherReady(getAiSettings().services, service.id) }, chatAbort.signal);
  clearTimeout(slowNote);
  if (run !== chatRun) {
    return; // Stop, New chat, or Back was pressed: ignore a late answer
  }
  setChatBusy(false);
  chatPending = false;
  setChatStatus("");

  showChatResult(result, service);
}

// What came back, shown the same way whichever AI answered. service is the helper, or null for the AI on this device.
function showChatResult(result, service) {
  if (result.error || result.empty) {
    // Nothing usable came back: take the message back out and return the words to the box.
    takeBackLastMessage();
    if (result.error && chatParts) {
      setTextWithSaid(chatParts.status, `${result.error} Your message is back in the box.`, result);
      return;
    }
    setChatStatus(
      result.error
        ? `${result.error} Your message is back in the box.`
        : result.cutOff
          ? "The AI ran out of room before answering. Try again, or pick a different AI in Settings. Your message is back in the box."
          : "The AI sent an empty reply. Try again. Your message is back in the box.",
    );
  } else if (result.repeatedNote) {
    // The reply repeated the student's own "About how I work" words (or said they struggle): it is not shown as written.
    addChatBubble("note", TALK_REPEAT_LINE);
    saveChatAndWarn();
  } else if (result.trustedAdult) {
    // The student's message stays on screen for this visit only: it is not saved, not used in the
    // title, and not sent again with later ones. The adult line is shown and saved.
    chat.items.at(-1).flagged = true;
    addChatBubble("note", TRUSTED_ADULT_LINE);
    saveChatAndWarn();
  } else if (result.answerRefused) {
    // The reply looked like finished work. It is not shown or saved. The student's message stays on screen
    // for this visit only (like the adult-line case): not saved and not sent again with later ones.
    chat.items.at(-1).flagged = true;
    addChatBubble("note", HINTS_ONLY_LINE, { flagged: true });
  } else {
    addChatBubble("ai", result.text);
    // Under this live reply only: a reply in a reopened chat is not asked about again.
    if (chatParts) {
      chatParts.log.append(feedbackRow({ move: "chat", what: "the AI's reply", onRate: rate }));
      chatParts.log.scrollTop = chatParts.log.scrollHeight;
    }
    if (result.effortRefused && !effortLineShown) {
      effortLineShown = true;
      setChatStatus(effortRefusedLine(service));
    }
    addSources(result.sources ?? []);
    if (result.cutOff) {
      addChatBubble("note", "The reply was cut off by the AI service.");
    }
    saveChatAndWarn();
  }
}

// Talk on this device: the same steps as sendChat, with no key and nothing sent anywhere.
async function sendOnDevice(text, engine) {
  setChatBusy(true);
  const run = (chatRun += 1);
  chatParts.input.value = "";
  addChatBubble("you", text);
  chatPending = true;
  setChatStatus("Asking the AI on this device...");
  chatParts.input.focus();
  const kindLabel = KINDS.find((k) => k.id === chat.kind)?.label ?? "";
  let result;
  try {
    result = await askDeviceChat(engine, { kindLabel, messages: sentMessages(chat.items), step: chat.step ?? "", about: aboutToSend(), aboutMe: loadAbout() }, (percent) => {
      if (run === chatRun) setChatStatus(`Getting the AI on this device ready... ${percent}%`);
    });
  } catch {
    result = { error: "The AI on this device couldn't start." };
  }
  if (run !== chatRun) {
    return; // Stop, New chat, or Back was pressed: ignore a late answer
  }
  setChatBusy(false);
  chatPending = false;
  setChatStatus("");
  showChatResult(result, null);
}

// getChosenKind says which kind of work the student picked on the home screen.
export function initChat({ getChosenKind: getter, useSteps }) {
  getChosenKind = getter;
  useStepsInEditor = useSteps ?? useStepsInEditor;
  refreshDeviceEngine();
  onAiChange(refreshDeviceEngine);
  document.getElementById("open-chat").addEventListener("click", openChatScreen);
}
