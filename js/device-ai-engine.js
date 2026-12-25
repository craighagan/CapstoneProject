// AI on this device (design/on-device-ai.md): finds and runs Chrome's built-in AI or Gemma 3 1B in this browser.
// Nothing here sends student text anywhere. The library is loaded from our own server (js/vendor/), only when
// the student has turned the feature on, and the Gemma model files come from Hugging Face once.
import { chooseEngine, buildDeviceMessages, readDeviceReply, buildDeviceChatMessages, readDeviceChatReply, GEMMA_MODEL, GEMMA_DTYPE, MAX_NEW_TOKENS, DEVICE_CHAT_MAX_TOKENS, REPEATS_LINE } from "./logic/device-ai.js";
import { describeDevice } from "./logic/keep-data.js";
import { NOT_PROCESS_LINE, shownReply, explainRejection } from "./logic/step-coach.js";

const CHROME_OPTIONS = { expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] };
const MODEL_CACHE = "transformers-cache"; // the library's own cache name
export const COULDNT_START = "The AI on this device couldn't start.";

let lastProblem = ""; // why the last start failed, for "What happened" in Settings (plain text, no student words)

export function lastStartProblem() {
  return lastProblem;
}

let detected = null; // Promise of "chrome" | "gemma" | null
let gemmaPipe = null; // Promise of the loaded text-generation pipeline

async function chromeState() {
  try {
    if (typeof globalThis.LanguageModel === "undefined") return null;
    return await globalThis.LanguageModel.availability(CHROME_OPTIONS);
  } catch {
    return null;
  }
}

async function hasWebGpu() {
  try {
    if (!globalThis.isSecureContext || !navigator.gpu) return false;
    return (await navigator.gpu.requestAdapter()) !== null;
  } catch {
    return false;
  }
}

// Which AI this device can run, checked once per page load.
export function detectEngine() {
  if (detected === null) {
    const { ios } = describeDevice({ userAgent: navigator.userAgent, touchPoints: navigator.maxTouchPoints });
    detected = (async () => chooseEngine({ chromeState: await chromeState(), webGpu: await hasWebGpu(), ios, memoryGb: navigator.deviceMemory }))();
  }
  return detected;
}

// Gets the engine ready, downloading the first time. onProgress(percent or null) is called as it goes.
// Returns true when ready, false when it could not start.
export async function prepareEngine(engine, onProgress = () => {}) {
  try {
    if (engine === "chrome") {
      const session = await globalThis.LanguageModel.create({
        ...CHROME_OPTIONS,
        monitor(m) {
          m.addEventListener("downloadprogress", (e) => onProgress(Math.round(e.loaded * 100)));
        },
      });
      session.destroy();
      return true;
    }
    if (engine === "gemma") {
      await loadGemma(onProgress);
      return true;
    }
  } catch (error) {
    gemmaPipe = null;
    lastProblem = String(error?.message ?? error ?? "unknown").slice(0, 400);
  }
  return false;
}

function loadGemma(onProgress) {
  if (gemmaPipe === null) {
    gemmaPipe = (async () => {
      const lib = await import("./vendor/transformers/transformers.min.js");
      lib.env.allowLocalModels = false;
      // Load the WebAssembly helper straight from our server. With the library's wasm cache on, it rebuilds the
      // helper as a blob: script, which the page rule (script-src 'self') blocks; we keep the rule strict.
      lib.env.useWasmCache = false;
      lib.env.backends.onnx.wasm.wasmPaths = {
        mjs: new URL("./vendor/transformers/ort-wasm-simd-threaded.asyncify.js", import.meta.url).href,
        wasm: new URL("./vendor/transformers/ort-wasm-simd-threaded.asyncify.wasm", import.meta.url).href,
      };
      const files = new Map(); // file name -> { loaded, total }, to show one percentage for the whole download
      return lib.pipeline("text-generation", GEMMA_MODEL, {
        device: "webgpu",
        dtype: GEMMA_DTYPE,
        progress_callback: (p) => {
          if (p.status !== "progress" || !p.total) return;
          files.set(p.file, { loaded: p.loaded, total: p.total });
          let loaded = 0;
          let total = 0;
          for (const f of files.values()) {
            loaded += f.loaded;
            total += f.total;
          }
          onProgress(Math.min(99, Math.round((loaded / total) * 100)));
        },
      });
    })();
    gemmaPipe.catch(() => {
      gemmaPipe = null; // a failed load can be tried again
    });
  }
  return gemmaPipe;
}

// messages: a system message, then alternating user and assistant messages ending with the user's.
async function generate(engine, messages, maxTokens = MAX_NEW_TOKENS) {
  if (engine === "chrome") {
    // A fresh session each time, so one request never carries into the next. Everything before the last
    // message is given as the session's opening prompts.
    const session = await globalThis.LanguageModel.create({ ...CHROME_OPTIONS, initialPrompts: messages.slice(0, -1) });
    try {
      return await session.prompt(messages.at(-1).content);
    } finally {
      session.destroy();
    }
  }
  const pipe = await loadGemma(() => {});
  const out = await pipe(messages, { max_new_tokens: maxTokens, do_sample: false });
  return out?.[0]?.generated_text?.at(-1)?.content ?? "";
}

// Suggest some to start on this device. Returns { steps }, { trustedAdult: true }, or { error, rejected? },
// the same shapes as askService, so the paste screen shows them the same way.
export async function askDevice(engine, { text, kind, className = "", count }, onProgress = () => {}) {
  if (!(await prepareEngine(engine, onProgress))) {
    return { error: COULDNT_START };
  }
  let content;
  try {
    content = await generate(engine, buildDeviceMessages({ kind, text, className, count }));
  } catch {
    return { error: COULDNT_START };
  }
  const reply = readDeviceReply(content, count);
  if (reply.steps || reply.trustedAdult) {
    return reply;
  }
  if (reply.fallback === "nothing") {
    return { error: "The AI on this device didn't suggest any steps." };
  }
  // Shown only in "What the AI said", never offered as steps (design/rejected-steps-view.md).
  const rejected = { ...shownReply(content), reason: explainRejection(content) };
  return { error: reply.fallback === "repeats" ? REPEATS_LINE : NOT_PROCESS_LINE, rejected };
}

// Talk on this device. request: { kindLabel, messages (as sentMessages gives them), step, about, aboutMe }.
// Returns the same shapes as askChat: { text }, { trustedAdult }, { answerRefused }, { repeatedNote }, { empty }
// or { error }. Nothing leaves the device.
export async function askDeviceChat(engine, request, onProgress = () => {}) {
  if (!(await prepareEngine(engine, onProgress))) {
    return { error: COULDNT_START };
  }
  let content;
  try {
    content = await generate(engine, buildDeviceChatMessages(request), DEVICE_CHAT_MAX_TOKENS);
  } catch {
    return { error: COULDNT_START };
  }
  const studentWords = (request.messages ?? []).filter((m) => m?.role === "user").map((m) => m.text).join(" ");
  return readDeviceChatReply(content, request.aboutMe ?? null, studentWords);
}

// Frees the space the Gemma download uses. Chrome's own AI is managed by Chrome. True when nothing is left.
export async function removeDownload() {
  gemmaPipe = null;
  try {
    if (!globalThis.caches) return true;
    await globalThis.caches.delete(MODEL_CACHE);
    return !(await globalThis.caches.has(MODEL_CACHE));
  } catch {
    return false;
  }
}
