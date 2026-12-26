# Showing what the AI said when steps are left out, and a more forgiving reader (web)

Basis: the parent's question, "how do I know what the ai responded with?", when Gemma's reply was rejected by the process-step check ("The AI's suggestions weren't steps you can do, so I left them out."). Design judgment; no study is involved. The brief is `/tmp/rejected-steps-brief.md`. **Note on sources:** the brief asks to read the iPhone's `StepCoach.swift`, `StepReview.swift` and `ProcessStep`; the parent's other hand-off forbids reading anything under `ios/`, so this was done from the web's own port (`js/logic/chat-steps.js` `VERBS` and checks, `js/logic/step-coach.js`). No verb was added to the list, so there is no deliberate difference from the iPhone to record. No real Gemma sample was available (`/tmp/gemma-sample-reply.txt` did not exist); the fixtures are the shapes chat models typically return.

## What the student sees
- Unchanged: the starter steps and the line "The AI's suggestions weren't steps you can do, so I left them out. Here are the starter steps instead."
- New, under that line, only when the reply was left out by the process-step check: a quiet, **closed** `<details>` named **What the AI said**. Inside: one line saying which check failed first, the reply as plain text in a wrapping box (`<pre>`, `textContent`, cut at 3,000 characters with "(cut)"), and "This is shown so you can see why the steps were left out. It was not used as steps."
- The reason lines: `Line 2 didn't start with a doing word: "Understanding the causes of..."` (quotes at most 80 characters, then an ellipsis), `Line 3 looked like finished work.`, `Line 1 was longer than a step should be.` Line numbers count the lines after the opening line and marks are taken off.
- It is not shown when the steps were accepted, when the reply was the trusted-adult signal (that reply is never shown), when the request failed (no reply; the service view of `design/out-of-turns.md` applies instead), when the AI gave nothing, or when a step repeated the student's own note.
- Nothing is saved. It disappears when the message changes (choosing a kind, starting new steps), when the student leaves the paste screen and when the home screen refreshes.

## Why it is allowed
- **Rule 1 (hints, never answers):** the text is information about why steps were left out. It has no Use, Copy or Add button, is never turned into steps, and the starter steps are what is offered. It sits behind a closed disclosure. The reply already reached the screen's memory; nothing new is requested or sent.
- **T8:** nothing new leaves the device. **T11:** text only, via `textContent`. **Rule 2:** the lines are calm and factual, they blame neither the student nor the AI.

## The forgiving reader (same safety)
Before the process-step check, `readReplyLines` (`js/logic/step-coach.js`) takes off: thinking text (`<think>...</think>`), code fence lines, heading marks, bold and italic marks, bullets, "N." and "N)", and "Step N:" (a label on its own line disappears). An **opening line** is dropped when it ends with ":" or starts with Here is/are/'s, Sure, Okay, Certainly or Below, is at most 20 words, is not itself a step and holds no answer content. **Closing lines** at the end that start with "Let me know", "I hope", "Hope this", "Good luck", "Feel free" or "Happy to help" are dropped. A **trailing explanation** after " - ", " – ", " — " or ": " is dropped only when the part before it is a real step of two or more words and the explanation holds no finished-work wording, long quotation or worked result (`looksLikeAnswerContent`). Not relaxed: the doing-word rule and verb list, the 20-word and 200-character limits, finished-work phrases, quotation, worked result, and the colon-then-sentence rule. "Write: <a sentence>" is still refused. One bad line still means no AI steps. `parseSteps` (used by Give me an idea) is unchanged.

## Wording for the parent's okay
"What the AI said"; "This is shown so you can see why the steps were left out. It was not used as steps."; "(cut)"; the three reason lines above.

## Not verified
No real Gemma call. Whether Gemma's actual replies now pass depends on its real shape: if a reply is still left out, the new view shows exactly why. Browser spec `tests/browser/rejected-steps-view.spec.js` is written, not run.

## Self-review (AGENTS.md Stage 1)
No rule broken; not a listed trap; small enough for one session.

## 2026-12-25: more ordinary words, and the same reader on the iPhone
- "First,", "Then", "Next", "Finally" and the like are taken off when a doing word follows.
- About 40 doing words were added to the list in both apps. Thirteen of them can introduce a fact (Explain, Describe, Understand, Include, Remember...), so a line starting with one is refused when it says "that" straight after, "the idea/fact/claim that", "because", or "is/are/means" with no what, why, how, whether, which, who or where before it.
- Known gap, as before: the check is partial. "Describe courage as acting despite fear" and "Explain how heat makes magma rise" pass. The rules sent to the AI are the main control.
- Still refused on purpose: any line with quoted words, such as Search for "volcano types".
- The iPhone (`StepCoach.replyLines`) now reads a reply the same way. Give me an idea uses the same reader in both.
