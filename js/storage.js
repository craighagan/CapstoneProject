// The only file that touches the browser's saved data (DECISIONS T3).
// One key, one object, with a schema number. Damaged data is kept under a backup
// key and the app starts fresh. Nothing here ever throws to the screen.
import { emptyProfile, normalizeProfile } from "./logic/profile.js";
import { normalizeServices } from "./logic/ai-services.js";
import { normalizeAssignment } from "./logic/assignment.js";
import { normalizeWork } from "./logic/work.js";
import { normalizeDraft } from "./logic/draft.js";
import { normalizeClassLabel } from "./logic/class-label.js";
import { normalizeHandledOn } from "./logic/return-visit.js";
import { normalizeParked, normalizeRecall } from "./logic/work-extras.js";
import { normalizeMoments, normalizeHelps } from "./logic/looking-back.js";
import { normalizeBlockAnswers } from "./logic/block-length.js";
import { normalizeIntake } from "./logic/focus-intake.js";
import { normalizeReflections } from "./logic/reflection.js";
import { normalizeCourses } from "./logic/courses.js";
import { normalizeChatSettings } from "./logic/chat-settings.js";
import { normalizeChats } from "./logic/chat-store.js";
import { normalizeAbout } from "./logic/about-me.js";
import { normalizeCalendarItems, normalizeCounts } from "./logic/calendar.js";
import { normalizeDeviceAi } from "./logic/device-ai.js";
import { normalizeVoice, voiceToSave } from "./logic/voice.js";
import { normalizeLearner, recordToSave, emptyRecord } from "./logic/learner-record.js";

export const STORAGE_KEY = "focusapp.v1";
export const BACKUP_KEY = "focusapp.v1.backup";
export const CHATS_KEY = "focusapp.v1.chats";
export const CHATS_BACKUP_KEY = "focusapp.v1.chats.backup";
export const SCHEMA_VERSION = 1;

// Sections that stay on this device when a copy is loaded (see importSections).
const THIS_DEVICE_SECTIONS = ["ai", "voice", "deviceAi", "deviceAiPick", "deviceAiTalk", "lookbackGoal", "lookbackGoalAi", "installHint", "useAiForSteps", "draft"];

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// Reads the whole saved object. state is one of:
// "ok" (usable), "empty" (nothing saved), "damaged" (not JSON, or not an object),
// "other-version" (an object with a different or missing schemaVersion),
// "unavailable" (the browser refused the read). raw is the stored text, if any.
function readAll(storage, key = STORAGE_KEY) {
  let raw;
  try {
    raw = storage.getItem(key);
  } catch {
    return { data: null, state: "unavailable", raw: null };
  }
  if (raw === null || raw === undefined) {
    return { data: null, state: "empty", raw: null };
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { data: null, state: "damaged", raw };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { data: null, state: "damaged", raw };
  }
  if (data.schemaVersion !== SCHEMA_VERSION) {
    return { data: null, state: "other-version", raw };
  }
  return { data, state: "ok", raw };
}

// Keeps the first unreadable copy. A later one must not overwrite it.
// Returns true when the raw text is safely in the backup (just written, or already there).
function backUpOnce(storage, raw, backupKey = BACKUP_KEY) {
  try {
    const existing = storage.getItem(backupKey);
    if (existing === null) {
      storage.setItem(backupKey, raw);
      return storage.getItem(backupKey) === raw;
    }
    return existing === raw;
  } catch {
    return false;
  }
}

// The section as saved, or undefined unless the whole store is usable.
function readSection(storage, name) {
  const { data, state } = readAll(storage);
  return state === "ok" ? data[name] : undefined;
}

// Saves one section and keeps all the others. A null value removes the section.
// Returns true only if the browser confirmed the save. Readable data from another
// version is never overwritten unless it is safely in the backup first. Unparseable
// text is overwritten even if it could not be backed up, so saving never gets stuck.
// overwriteOtherVersion (chats only) allows the same for other-version data, so a student can always save a chat.
function saveSection(name, value, storage, key = STORAGE_KEY, backupKey = BACKUP_KEY, overwriteOtherVersion = false) {
  if (!storage) {
    return false;
  }
  try {
    const { data, state, raw } = readAll(storage, key);
    if (state === "unavailable") {
      return false;
    }
    let base = { schemaVersion: SCHEMA_VERSION };
    if (state === "damaged") {
      // Unreadable text: keep the first copy as a backup, then start fresh.
      backUpOnce(storage, raw, backupKey);
    } else if (state === "other-version") {
      // Readable data this version does not understand. Only one version of the app
      // exists, so start fresh, but only once it is safely in the backup. If another
      // backup is already there, refuse rather than lose either copy.
      if (!backUpOnce(storage, raw, backupKey) && !overwriteOtherVersion) {
        return false;
      }
    } else if (state === "ok") {
      base = { ...data, schemaVersion: SCHEMA_VERSION };
    }
    delete base[name];
    const next = value === null ? base : { ...base, [name]: value };
    const text = JSON.stringify(next);
    storage.setItem(key, text);
    return storage.getItem(key) === text;
  } catch {
    return false;
  }
}

// Returns { profile, status }. status is one of:
// "ok" (loaded), "new" (nothing saved yet), "recovered" (damaged, another version,
// or a profile of the wrong shape: a copy is kept in the backup if it is free),
// "unavailable" (the browser will not store anything).
export function loadProfileState(storage = defaultStorage()) {
  if (!storage) {
    return { profile: emptyProfile(), status: "unavailable" };
  }
  const { data, state, raw } = readAll(storage);
  if (state === "unavailable") {
    return { profile: emptyProfile(), status: "unavailable" };
  }
  if (state === "empty") {
    return { profile: emptyProfile(), status: "new" };
  }
  if (state === "ok" && data.profile === undefined) {
    // Other sections are saved but no profile yet: nothing is damaged.
    return { profile: emptyProfile(), status: "new" };
  }
  if (state === "ok") {
    try {
      const profile = normalizeProfile(data.profile);
      if (profile) {
        return { profile, status: "ok" };
      }
    } catch {
      // Fall through to the recovery path below.
    }
  }
  // Damaged, from another version, or the wrong shape. Keep a copy; never write the main key.
  backUpOnce(storage, raw);
  return { profile: emptyProfile(), status: "recovered" };
}

// Returns true only if the browser confirmed the save. Other sections already in
// the saved object (for example, progress saved later) are kept as they are.
export function saveProfile(profile, storage = defaultStorage()) {
  return saveSection("profile", profile, storage);
}

// Calendar items live in their own section of the same object. Saving them keeps
// the profile and anything else already saved.
export function loadCalendarItems(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    return normalizeCalendarItems(readSection(storage, "calendar")?.items);
  } catch {
    return [];
  }
}

export function saveCalendarItems(items, storage = defaultStorage()) {
  const keptCounts = readSection(storage ?? null, "calendar")?.counts ?? {};
  return saveSection("calendar", { items, counts: keptCounts }, storage);
}

// Finished-item counts by day. Kept beside the items, and not changed when items are deleted.
export function loadCompletionCounts(storage = defaultStorage()) {
  if (!storage) {
    return {};
  }
  try {
    return normalizeCounts(readSection(storage, "calendar")?.counts);
  } catch {
    return {};
  }
}

export function saveCompletionCounts(counts, storage = defaultStorage()) {
  const items = readSection(storage ?? null, "calendar")?.items ?? [];
  return saveSection("calendar", { items, counts }, storage);
}

// The AI services a student added (addresses and names only; keys are stored separately).
// Kept in their own section, so saving them keeps everything else.
export function loadAiSettings(storage = defaultStorage()) {
  if (!storage) {
    return { services: [], chosenId: null };
  }
  try {
    return normalizeServices(readSection(storage, "ai") ?? null);
  } catch {
    return { services: [], chosenId: null };
  }
}

export function saveAiSettings(settings, storage = defaultStorage()) {
  return saveSection("ai", { services: settings.services, chosenId: settings.chosenId }, storage);
}

// Screen preferences. For now only whether the good-step card is hidden for good (design/step-count-w2.md).
// Anything that is not exactly true loads as false (the card is shown).
export function loadStepTipsHidden(storage = defaultStorage()) {
  if (!storage) {
    return false;
  }
  try {
    return readSection(storage, "tips")?.stepTipsHidden === true;
  } catch {
    return false;
  }
}

export function saveStepTipsHidden(hidden, storage = defaultStorage()) {
  return saveSection("tips", hidden === true ? { stepTipsHidden: true } : null, storage);
}

// "Use an AI helper to suggest steps" on the paste screen. On unless it was turned off.
export function loadUseAiForSteps(storage = defaultStorage()) {
  if (!storage) {
    return true;
  }
  try {
    return readSection(storage, "useAiForSteps")?.off !== true;
  } catch {
    return true;
  }
}

export function saveUseAiForSteps(on, storage = defaultStorage()) {
  return saveSection("useAiForSteps", on ? null : { off: true }, storage);
}

// Whether the weekly look-back shows the student's goal ("Show my goal here", design/reflection-ai-reply.md). On unless it
// was turned off: anything that is not exactly false loads as on. Only the off state is stored.
export function loadShowGoal(storage = defaultStorage()) {
  if (!storage) {
    return true;
  }
  try {
    return readSection(storage, "lookbackGoal")?.show !== false;
  } catch {
    return true;
  }
}

export function saveShowGoal(show, storage = defaultStorage()) {
  return saveSection("lookbackGoal", show === false ? { show: false } : null, storage);
}

// "Use my goal in the AI's reply" (the iPhone's sendGoalToAI): off unless exactly true was saved. Only on is stored.
export function loadSendGoal(storage = defaultStorage()) {
  if (!storage) {
    return false;
  }
  try {
    return readSection(storage, "lookbackGoalAi")?.send === true;
  } catch {
    return false;
  }
}

export function saveSendGoal(send, storage = defaultStorage()) {
  return saveSection("lookbackGoalAi", send === true ? { send: true } : null, storage);
}

// Whether the "add to your Home Screen" note on Today was hidden (design/keep-data-safe.md). This browser only: not in a
// saved copy. Anything that is not exactly true loads as not hidden.
export function loadInstallHintHidden(storage = defaultStorage()) {
  if (!storage) {
    return false;
  }
  try {
    return readSection(storage, "installHint")?.hidden === true;
  } catch {
    return false;
  }
}

export function saveInstallHintHidden(hidden, storage = defaultStorage()) {
  return saveSection("installHint", hidden === true ? { hidden: true } : null, storage);
}

// Whether the first-visit welcome note was hidden (design/tabs-w3.md). Anything that is not exactly true loads as not seen.
export function loadWelcomeSeen(storage = defaultStorage()) {
  if (!storage) {
    return false;
  }
  try {
    return readSection(storage, "welcome")?.seen === true;
  } catch {
    return false;
  }
}

export function saveWelcomeSeen(storage = defaultStorage()) {
  return saveSection("welcome", { seen: true }, storage);
}

// The student's steps and progress, in their own section. Pass null to clear them.
// Returns { work, savedOn } (work is null when nothing usable is saved).
export function loadWork(storage = defaultStorage()) {
  if (!storage) {
    return { work: null, savedOn: null };
  }
  try {
    const section = readSection(storage, "work") ?? null;
    const work = normalizeWork(section);
    return { work, savedOn: work && typeof section.savedOn === "string" ? section.savedOn : null };
  } catch {
    return { work: null, savedOn: null };
  }
}

export function saveWork(work, savedOn = new Date().toISOString(), storage = defaultStorage()) {
  return saveSection("work", work === null ? null : { steps: work.steps, nextId: work.nextId, savedOn, ...(work.kind ? { kind: work.kind } : {}), ...(normalizeClassLabel(work.classLabel) ? { classLabel: normalizeClassLabel(work.classLabel) } : {}), ...(normalizeAssignment(work.assignment) ? { assignment: normalizeAssignment(work.assignment) } : {}) }, storage);
}

// What the saved steps look like right now, to notice when another tab changed them. "" when none are saved.
export function workStamp(storage = defaultStorage()) {
  if (!storage) {
    return "";
  }
  return JSON.stringify(readSection(storage, "work") ?? "");
}

// The assignment not started yet (design/keep-data-safe.md, "Half-finished work"). Null when there is none; saving null
// removes it. This browser only: not in a saved copy.
export function loadDraft(storage = defaultStorage()) {
  if (!storage) {
    return null;
  }
  try {
    return normalizeDraft(readSection(storage, "draft"));
  } catch {
    return null;
  }
}

export function saveDraft(draft, storage = defaultStorage()) {
  return saveSection("draft", normalizeDraft(draft), storage);
}

// The day the weekly look-back card was last dealt with (Take a look, Not now, or the first visit).
// Loads as "" when nothing usable is saved. Only a date is kept (design/class-and-return-w11.md).
export function loadLookbackCardDate(nowMs = Date.now(), storage = defaultStorage()) {
  if (!storage) {
    return "";
  }
  try {
    return normalizeHandledOn(readSection(storage, "lookbackCard")?.on, nowMs);
  } catch {
    return "";
  }
}

export function saveLookbackCardDate(iso, storage = defaultStorage()) {
  return saveSection("lookbackCard", { on: iso }, storage);
}

// After "Delete everything" the page reloads once. That one load must not write the look-back date again,
// so nothing is left saved. The next visit starts the week as usual. Held in sessionStorage only.
const NO_CLOCK_KEY = "focusapp-no-clock";

export function skipNextLookbackClock() {
  try {
    globalThis.sessionStorage.setItem(NO_CLOCK_KEY, "1");
  } catch {
    // Only a courtesy: without it the date is written again, which holds no student text.
  }
}

export function takeSkipLookbackClock() {
  try {
    const skip = globalThis.sessionStorage.getItem(NO_CLOCK_KEY) === "1";
    globalThis.sessionStorage.removeItem(NO_CLOCK_KEY);
    return skip;
  } catch {
    return false;
  }
}

// Thoughts the student parked during work, and their own recall answers (design/work-extras-w4.md).
// Each loads as an empty list when nothing usable is saved. An empty list removes the section.
export function loadParked(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    return normalizeParked(readSection(storage, "parked"));
  } catch {
    return [];
  }
}

export function saveParked(items, storage = defaultStorage()) {
  return saveSection("parked", items.length === 0 ? null : items, storage);
}

export function loadRecall(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    return normalizeRecall(readSection(storage, "recall"));
  } catch {
    return [];
  }
}

export function saveRecall(items, storage = defaultStorage()) {
  return saveSection("recall", items.length === 0 ? null : items, storage);
}

// Looking back (design/looking-back-w6.md): one entry per finished step (kept only as counts) and the
// "did that help" marks. Each loads as an empty list when nothing usable is saved; an empty list removes the section.
export function loadMoments(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    return normalizeMoments(readSection(storage, "moments"));
  } catch {
    return [];
  }
}

export function saveMoments(items, storage = defaultStorage()) {
  return saveSection("moments", items.length === 0 ? null : items, storage);
}

export function loadHelps(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    return normalizeHelps(readSection(storage, "helps"));
  } catch {
    return [];
  }
}

export function saveHelps(items, storage = defaultStorage()) {
  return saveSection("helps", items.length === 0 ? null : items, storage);
}

// How the student said each countdown length felt (design/during-a-step-w12.md). Loads as an empty list
// when nothing usable is saved. An empty list removes the section.
export function loadBlockAnswers(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    return normalizeBlockAnswers(readSection(storage, "blocks"));
  } catch {
    return [];
  }
}

export function saveBlockAnswers(items, storage = defaultStorage()) {
  return saveSection("blocks", items.length === 0 ? null : items, storage);
}

// The four "How I like to work" picks (design/intake-saved.md). Loads as null ("no answers") when nothing
// usable is saved. Null removes the section.
export function loadIntake(storage = defaultStorage()) {
  if (!storage) {
    return null;
  }
  try {
    return normalizeIntake(readSection(storage, "intake"));
  } catch {
    return null;
  }
}

export function saveIntake(answers, storage = defaultStorage()) {
  const clean = normalizeIntake(answers);
  return saveSection("intake", clean, storage);
}

// The student's own answers to the two weekly questions (design/coach-weekly-reflection.md). An empty list
// removes the section.
export function loadReflections(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    return normalizeReflections(readSection(storage, "reflections"));
  } catch {
    return [];
  }
}

export function saveReflections(items, storage = defaultStorage()) {
  return saveSection("reflections", items.length === 0 ? null : items, storage);
}

// The steps the student used for each class (design/course-memory.md). Loads as an empty list when nothing
// usable is saved. An empty list removes the section.
export function loadCourses(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    return normalizeCourses(readSection(storage, "courses"));
  } catch {
    return [];
  }
}

export function saveCourses(items, storage = defaultStorage()) {
  return saveSection("courses", items.length === 0 ? null : items, storage);
}

// The learner record (design/memory-0-record.md): short lines about how this student works, in their own section.
// Damaged or old data loads as an empty record; a bad line is left out and the rest still load.
export function loadLearner(storage = defaultStorage()) {
  if (!storage) {
    return emptyRecord();
  }
  try {
    return normalizeLearner(readSection(storage, "learner"));
  } catch {
    return emptyRecord();
  }
}

// An empty record removes the section. Returns true only if the browser confirmed the save.
export function saveLearner(record, storage = defaultStorage()) {
  return saveSection("learner", recordToSave(record), storage);
}

// Delete everything the app remembers apart from the profile (the profile screen holds that):
// parked thoughts, recall answers, did-that-help marks and the finished-step counts.
// Returns true only if every section was confirmed gone.
export function deleteRemembered(storage = defaultStorage()) {
  const results = [saveParked([], storage), saveRecall([], storage), saveHelps([], storage), saveMoments([], storage), saveBlockAnswers([], storage), saveCourses([], storage), saveReflections([], storage), saveIntake(null, storage), saveLearner(emptyRecord(), storage)];
  return results.every(Boolean);
}

// The student's own chat guides and reply lengths, in their own section. Damaged entries are dropped one by one.
export function loadChatSettings(storage = defaultStorage()) {
  if (!storage) {
    return normalizeChatSettings(null);
  }
  try {
    return normalizeChatSettings(readSection(storage, "chat") ?? null);
  } catch {
    return normalizeChatSettings(null);
  }
}

export function saveChatSettings(settings, storage = defaultStorage()) {
  return saveSection("chat", { guides: settings.guides, lengths: settings.lengths }, storage);
}

// "About how I work": two boxes and a switch, in their own section. Old or damaged data loads empty and off.
export function loadAbout(storage = defaultStorage()) {
  if (!storage) {
    return normalizeAbout(null);
  }
  try {
    return normalizeAbout(readSection(storage, "about") ?? null);
  } catch {
    return normalizeAbout(null);
  }
}

// Returns true only if the browser confirmed the save. Text is cut to its limits.
export function saveAbout(about, storage = defaultStorage()) {
  return saveSection("about", normalizeAbout(about), storage);
}

// AI on this device (design/on-device-ai.md): only whether the student turned it on. Anything else loads as off.
export function loadDeviceAi(storage = defaultStorage()) {
  if (!storage) {
    return normalizeDeviceAi(null);
  }
  try {
    return normalizeDeviceAi(readSection(storage, "deviceAi") ?? null);
  } catch {
    return normalizeDeviceAi(null);
  }
}

// Off removes the section. Returns true only if the browser confirmed the save.
export function saveDeviceAi(on, storage = defaultStorage()) {
  return saveSection("deviceAi", on === true ? { on: true } : null, storage);
}

// Whether Suggest some to start uses the AI on this device rather than an AI helper (design/on-device-ai.md, "Alongside
// AI helpers"). Only true is stored; anything else loads as false. It has no effect unless the AI on this device is on.
export function loadDevicePicked(storage = defaultStorage()) {
  if (!storage) {
    return false;
  }
  try {
    return readSection(storage, "deviceAiPick")?.use === true;
  } catch {
    return false;
  }
}

export function saveDevicePicked(picked, storage = defaultStorage()) {
  return saveSection("deviceAiPick", picked === true ? { use: true } : null, storage);
}

// The same choice for Talk, kept apart, so a student can chat with a helper and get steps on the device, or the
// other way round. Only true is stored.
export function loadDeviceTalk(storage = defaultStorage()) {
  if (!storage) {
    return false;
  }
  try {
    return readSection(storage, "deviceAiTalk")?.use === true;
  } catch {
    return false;
  }
}

export function saveDeviceTalk(picked, storage = defaultStorage()) {
  return saveSection("deviceAiTalk", picked === true ? { use: true } : null, storage);
}

// Voice (design/voice.md): the Read aloud and Talk switches, the voice, the speed, and whether the privacy line was shown.
// Never audio and never the words. All off when nothing is saved. Not part of a saved copy: it belongs to this browser.
export function loadVoice(storage = defaultStorage()) {
  if (!storage) {
    return normalizeVoice(null);
  }
  try {
    return normalizeVoice(readSection(storage, "voice") ?? null);
  } catch {
    return normalizeVoice(null);
  }
}

// All defaults removes the section. Returns true only if the browser confirmed the save.
export function saveVoice(voice, storage = defaultStorage()) {
  return saveSection("voice", voiceToSave(voice), storage);
}

// Saved chats live in their own key, so a full chat store can never stop the steps, profile,
// or calendar from saving (design/chat-history.md). Bad chats and items are dropped one by one.
export function loadChats(storage = defaultStorage()) {
  if (!storage) {
    return [];
  }
  try {
    const { data, state, raw } = readAll(storage, CHATS_KEY);
    if (state === "damaged" || state === "other-version") {
      backUpOnce(storage, raw, CHATS_BACKUP_KEY);
    }
    return state === "ok" ? normalizeChats(data.chats) : [];
  } catch {
    return [];
  }
}

// Returns true only if the browser confirmed the save.
export function saveChats(chats, storage = defaultStorage()) {
  return saveSection("chats", chats, storage, CHATS_KEY, CHATS_BACKUP_KEY, true);
}

// Delete all my chats: an empty list, and the backup copy goes too. Returns true only if both are confirmed.
export function deleteAllChats(storage = defaultStorage()) {
  if (!saveChats([], storage)) {
    return false;
  }
  try {
    storage.removeItem(CHATS_BACKUP_KEY);
    return storage.getItem(CHATS_BACKUP_KEY) === null;
  } catch {
    return false;
  }
}

// Save a copy / Load a copy (design/me-export-w7.md). Everything a copy can hold, read for saving to a file.
// AI helpers are not included: their addresses and the end of each key never go in a copy.
export function loadForBackup(storage = defaultStorage()) {
  const { work, savedOn } = loadWork(storage);
  return {
    profile: loadProfileState(storage).profile,
    calendarItems: loadCalendarItems(storage),
    counts: loadCompletionCounts(storage),
    work,
    workSavedOn: savedOn,
    parked: loadParked(storage),
    recall: loadRecall(storage),
    moments: loadMoments(storage),
    helps: loadHelps(storage),
    blocks: loadBlockAnswers(storage),
    intake: loadIntake(storage),
    reflections: loadReflections(storage),
    courses: loadCourses(storage),
    learner: loadLearner(storage),
    chatSettings: loadChatSettings(storage),
    about: loadAbout(storage),
    tipsHidden: loadStepTipsHidden(storage),
    chats: loadChats(storage),
  };
}

// Replaces the saved sections with a checked copy (see parseBackup). The AI helper list stays as it is.
// The main object is written in one step. If saving the chats then fails, the main object is put back,
// so a failed load changes nothing. Returns true only if the browser confirmed everything.
export function importSections(sections, chats, storage = defaultStorage()) {
  if (!storage) {
    return false;
  }
  try {
    const { data, state, raw } = readAll(storage);
    if (state === "unavailable") {
      return false;
    }
    if (state === "damaged" || state === "other-version") {
      if (!backUpOnce(storage, raw)) {
        return false;
      }
    }
    const next = { schemaVersion: SCHEMA_VERSION };
    // Settings that belong to this device or switch something on, not to the student's data, stay as they are: the AI
    // helpers, the voice settings, the AI on this device, and the two goal switches. A copy never turns any of them on.
    if (state === "ok") {
      for (const name of THIS_DEVICE_SECTIONS) {
        if (data[name] !== undefined) next[name] = data[name];
      }
    }
    // Someone loading a copy has used the app before, so the first-visit note stays away (design/plan-tab-w13.md).
    next.welcome = { seen: true };
    for (const [name, value] of Object.entries(sections)) {
      if (value === null || value === undefined) continue;
      if (name === "work") {
        const { savedOn, ...rest } = value;
        next.work = { ...rest, savedOn: savedOn || new Date().toISOString() };
      } else {
        next[name] = value;
      }
    }
    const text = JSON.stringify(next);
    storage.setItem(STORAGE_KEY, text);
    if (storage.getItem(STORAGE_KEY) !== text) {
      throw new Error("not saved");
    }
    if (chats !== undefined) {
      const saved = saveChats(chats, storage);
      if (!saved) {
        if (raw === null) storage.removeItem(STORAGE_KEY);
        else storage.setItem(STORAGE_KEY, raw);
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

// Removes everything this app saved in localStorage: every key that starts with "focusapp", backups included.
// Returns true only if none is left.
export function deleteAllSaved(storage = defaultStorage()) {
  if (!storage) {
    return false;
  }
  try {
    const names = [];
    for (let i = 0; i < storage.length; i += 1) {
      const name = storage.key(i);
      if (typeof name === "string" && name.startsWith("focusapp")) names.push(name);
    }
    for (const name of names) storage.removeItem(name);
    return names.every((name) => storage.getItem(name) === null);
  } catch {
    return false;
  }
}
