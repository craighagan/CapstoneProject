// Calls the AI service a student chose, straight from this page (design/ai-endpoints.md,
// step 3; parent decision 2026-11-17). Only this file sends the student's text to a service.
// Every failure returns a plain reason and a kind; nothing is thrown to the screen, and the
// key is never put in a message. Requests do not follow redirects, so an address that
// redirects cannot move the key or the text to another place.
import { buildSuggestBody, readSuggestReply, NOT_PROCESS_LINE, REPEATS_LINE, shownReply, explainRejection } from "./logic/step-coach.js";
import { STEPS_REPEAT_LINE } from "./logic/about-me.js";
import { buildChatRequest, readChatReply } from "./logic/chat.js";
import { buildMoveBody, checkReply, buildIdeaBody, readIdeaReply } from "./logic/coach-move.js";
import { reasoningFor } from "./logic/ai-services.js";
import { failureKindForStatus } from "./logic/settings-flow.js";
import { failureLine, failureDetail } from "./logic/service-failure.js";

export const COULDNT_REACH = "Couldn't reach the service. Check the address and your connection. If the address is right, the service may need to allow this app (its CORS setting).";

// Slower services can take minutes. The page says it is still waiting; after this, a plain message.
export const TIMEOUT_MS = 180000;
export const MAX_TEXT = 6000;

// Turns an HTTP status into a plain line for the paste screen and Talk (js/logic/service-failure.js).
// chatUrl says which service answered (only OpenRouter's 402 means credit); otherReady says the student has
// another ready helper (a 429 line then points to it).
export function plainFailure(status, { chatUrl = "", otherReady = false } = {}) {
  return failureLine(status, { chatUrl, otherReady });
}

// The error result for a non-OK answer: the plain line plus the status and the service's own message,
// for the quiet "What the service said" view. Never the headers, the request or the key.
function httpError(result, service, key, otherReady, line = null) {
  const status = result.response.status;
  return { error: line ?? plainFailure(status, { chatUrl: service.url, otherReady }), ...failureDetail(status, result.errorText, key) };
}

// One request. Returns { response, data } (data is the parsed JSON body of an ok answer; badBody is
// true if it was not JSON) or { failed: "aborted" | "timeout" | "network" }. The timer and the
// caller's signal cover the whole exchange, body included, so Stop and the timeout work on a slow body.
async function request(url, init, signal) {
  if (signal?.aborted) {
    return { failed: "aborted" };
  }
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    if (!response.ok) {
      // The error body is read (cut short) so the app can show what the service said. It is never stored.
      let errorText = "";
      try {
        errorText = (await response.text()).slice(0, 4000);
      } catch {
        errorText = "";
      }
      return { response, errorText };
    }
    try {
      return { response, data: await response.json() };
    } catch (error) {
      if (signal?.aborted || timedOut || error?.name !== "SyntaxError") {
        throw error;
      }
      return { response, badBody: true };
    }
  } catch {
    return { failed: signal?.aborted ? "aborted" : timedOut ? "timeout" : "network" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

function postJson(service, key, body, signal) {
  return request(
    service.url,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    signal,
  );
}

// Sends the body with the helper's thinking effort added. Some AIs refuse the setting (a 400), so that one
// request is repeated once without it. effortRefused is true when that retry worked; the saved setting is
// never changed here. If the retry fails too, its failure is returned.
// Helpers (by id, model and effort) that refused the thinking setting during this visit. They are sent
// without it from then on, so a refusing server does not cost a failed request on every message.
const refusedEffort = new Set();

async function postWithThinking(service, key, body, signal) {
  const remembered = `${service.id ?? service.url}|${service.model}|${service.effort ?? ""}`;
  if (refusedEffort.has(remembered)) {
    const plain = await postJson(service, key, body, signal);
    return plain.response?.ok ? { ...plain, effortRefused: true } : plain;
  }
  const extra = reasoningFor(service);
  const first = await postJson(service, key, { ...body, ...extra }, signal);
  if (first.failed || first.response.status !== 400) {
    return first;
  }
  const retry = await postJson(service, key, body, signal);
  if (retry.response?.ok) {
    refusedEffort.add(remembered);
    return { ...retry, effortRefused: true };
  }
  return retry;
}

// Suggest some to start. Returns { steps }, { trustedAdult: true }, or { error } with a plain line (paste screen
// wording). effortRefused: true is added when the AI refused the thinking setting.
// input: { text, kind (an id such as "problem-set"), className (optional), count (3, 5 or 8) }.
export async function askService(service, key, { text, kind, className = "", count, otherReady = false, aboutMe = null, classSteps = [] }, signal) {
  if (text.length > MAX_TEXT) {
    return { error: "That text is too long to send. Shorten it and try again." };
  }
  const result = await postWithThinking(service, key, buildSuggestBody({ model: service.model, kind, text, className, count, maxTokens: 1500, aboutMe, classSteps }), signal);
  if (result.failed) {
    return { error: COULDNT_REACH };
  }
  if (!result.response.ok) {
    return httpError(result, service, key, otherReady);
  }
  if (result.badBody) {
    return { error: "The service answered in a way the app doesn't understand." };
  }
  const data = result.data;
  const reply = readSuggestReply(data?.choices?.[0]?.message?.content, count, aboutMe);
  if (reply.fallback === "nothing") {
    return { error: "The service didn't suggest any steps." };
  }
  if (reply.fallback === "notProcess" || reply.fallback === "repeats") {
    // The raw reply and the first failing line are returned only so the screen can show them (design/rejected-steps-view.md).
    const content = data?.choices?.[0]?.message?.content;
    return { error: reply.fallback === "repeats" ? REPEATS_LINE : NOT_PROCESS_LINE, rejected: { ...shownReply(content), reason: explainRejection(content) } };
  }
  if (reply.fallback === "repeatsNote") {
    return { error: STEPS_REPEAT_LINE };
  }
  return result.effortRefused ? { ...reply, effortRefused: true } : reply;
}

// One coaching move (js/logic/coach-move.js). Returns { line }, { nothing: true }, { trustedAdult: true },
// { fallback: true } (use the move's fixed line: any failure, an empty reply, or a reply that fails its checks)
// or { aborted: true }. A failure is never turned into a message that blames the student.
// facts: the quoted fact lines; source: the student's own text the line may borrow words from.
export async function askMove(service, key, { moveKey, facts, source = "", target = null, mustUse = [], parts = null }, signal) {
  const result = await postWithThinking(service, key, buildMoveBody({ model: service.model, moveKey, facts }), signal);
  if (result.failed === "aborted") {
    return { aborted: true };
  }
  if (result.failed || !result.response.ok || result.badBody) {
    return { fallback: true };
  }
  const checked = checkReply(result.data?.choices?.[0]?.message?.content, moveKey, { source, target, mustUse, parts });
  if (checked.outcome === "line") {
    return { line: checked.text };
  }
  if (checked.outcome === "nothing") {
    return { nothing: true };
  }
  if (checked.outcome === "trustedAdult") {
    return { trustedAdult: true };
  }
  return { fallback: true };
}

// Give me an idea: one next step. Returns { idea }, { trustedAdult: true }, { fallback: true } or { aborted: true }.
// Any failure is a fallback; nothing blames the student.
export async function askIdea(service, key, { kind, assignment, className = "", stepsSoFar = [], aboutMe = null }, signal) {
  const result = await postWithThinking(service, key, buildIdeaBody({ model: service.model, kind, assignment, className, stepsSoFar, aboutMe }), signal);
  if (result.failed === "aborted") {
    return { aborted: true };
  }
  if (result.failed || !result.response.ok || result.badBody) {
    return { fallback: true };
  }
  return readIdeaReply(result.data?.choices?.[0]?.message?.content, stepsSoFar, aboutMe);
}

export const SEARCH_NEEDS_CREDIT = "Web search needs credit on your OpenRouter account. Untick Search the web to keep chatting for free.";

// One chat turn. Returns { text, cutOff }, { empty, cutOff }, { trustedAdult }, { answerRefused }, { repeatedNote }, { aborted }, or { error }.
export async function askChat(service, key, { kind, guide, length, messages, search = false, step = "", about = {}, otherReady = false, aboutMe = null }, signal) {
  const result = await postWithThinking(service, key, buildChatRequest({ model: service.model, kind, guide, length, messages, search, step, about, aboutMe }), signal);
  if (result.failed === "aborted") {
    return { aborted: true };
  }
  if (result.failed === "timeout") {
    return { error: "The helper didn't answer in time." };
  }
  if (result.failed) {
    return { error: COULDNT_REACH };
  }
  if (!result.response.ok) {
    if (search && result.response.status === 402) {
      return httpError(result, service, key, otherReady, SEARCH_NEEDS_CREDIT);
    }
    return httpError(result, service, key, otherReady);
  }
  if (result.badBody) {
    return { error: "The service answered in a way the app doesn't understand." };
  }
  const data = result.data;
  const studentWords = messages.filter((m) => m?.role === "user").map((m) => m.text).join(" ");
  const reply = readChatReply(data, length, aboutMe, studentWords);
  return result.effortRefused ? { ...reply, effortRefused: true } : reply;
}

// A harmless check. Returns { ok: true } or { ok: false, kind, aborted? }.
// kind: key | notFound | credit | busy | network | timeout | emptyReply (see setupMessage).
// It reads the reply, because "answered" must mean "answered with text the app can use".
export async function testService(service, key, signal) {
  const result = await postWithThinking(
    service,
    key,
    {
      model: service.model,
      max_tokens: 1500,
      messages: [{ role: "user", content: "Reply with the word ok." }],
    },
    signal,
  );
  if (result.failed) {
    return { ok: false, kind: result.failed === "aborted" ? "stopped" : result.failed, aborted: result.failed === "aborted" };
  }
  if (!result.response.ok) {
    const status = result.response.status;
    return { ok: false, kind: failureKindForStatus(status, service.url), ...failureDetail(status, result.errorText, key) };
  }
  const data = result.data;
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim() === "") {
    return { ok: false, kind: "emptyReply" };
  }
  return { ok: true };
}

// Asks a service for its model names. The key is optional: OpenRouter's list is public, so its
// key is not sent. Returns { models } or { error, kind, aborted? }.
export async function listModels(key, modelsUrl, readIds, signal) {
  if (modelsUrl === null) {
    return { error: "The app can't find this service's model list from its address.", kind: "listFailed" };
  }
  const headers = key ? { Authorization: `Bearer ${key}` } : {};
  const result = await request(modelsUrl, { method: "GET", headers }, signal);
  if (result.failed) {
    return { error: COULDNT_REACH, kind: result.failed === "aborted" ? "stopped" : "listFailed", aborted: result.failed === "aborted" };
  }
  if (!result.response.ok) {
    return { error: plainFailure(result.response.status, { chatUrl: modelsUrl }), kind: failureKindForStatus(result.response.status) === "key" ? "key" : "listFailed" };
  }
  if (result.badBody) {
    return { error: "The model list isn't in a form the app understands.", kind: "listFailed" };
  }
  const data = result.data;
  const models = readIds(data);
  if (models.length === 0) {
    return { error: "The service didn't list any models.", kind: "listFailed" };
  }
  return { models };
}
