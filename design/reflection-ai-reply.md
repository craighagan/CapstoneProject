# Weekly look-back: AI reply (C5) and the goal (PROG2), web

Ports the iPhone's `ios/design/slices/C5-weekly-reflection.md` and `ios/design/slices/PROG2-goal-in-look-back.md` (read only). Builds on `design/coach-weekly-reflection.md` (two questions, saved lines, fixed reply), which stays as it was. Parent said go for both. Logic: `MOVES.weeklyReflection` and `reflectionFacts` in `js/logic/coach-move.js`; `lookBackGoal`, `judgesProgress` in `js/logic/reflection.js`; the screen is the "Two questions for this week" section of What I did (`js/screens/looking.js`).

## What the student sees and does

1. **What I did**, section "Two questions for this week". With a goal written in My profile and "Show my goal here" on, one line shows first: **Your goal: ...**. It is the most specific goal: this week's, else this month's, else this year's. Today's goal is never used. With no goal, nothing new shows (no line, no third question, no switch).
2. Questions: "What helped this week?", "One thing to try next week?", and, only when the goal line shows, "Did anything you did this week connect to your goal?". All optional.
3. **Show my goal here**: a tick box under the questions, shown when a goal exists, on by default, remembered on this device. Off hides the goal line and the third question and the goal is never sent. Its note says the goal goes with the answers if an AI helper is asked for a reply.
4. **Done** works as before: saves a line per answer, shows "Noted. Same questions next week." Nothing is sent.
5. When an AI helper is ready, a second button **Done, and ask {helper} for a reply** saves the same lines and sends the words. A line beside it names what goes: "Sends to {helper}: your answers and your goal." (without "and your goal" when the goal is not showing). One tap, one call; a second tap while it waits does nothing.
6. While it waits: "Thinking about what you said". Then one short line (restates one thing they said, asks one question about next week), with "A reply from your AI helper. It is not saved." Any failure, NOTHING, or a failed check shows the fixed line. The safety word shows "If something serious is going on, please talk to an adult you trust."
7. Leaving What I did cancels a call in flight; a late reply is ignored. The reply is held in memory only and cleared next time the screen opens.
8. The third answer is saved as a deletable line "Toward my goal: ..." (the student's words only; the goal is never copied into a line).
9. The app never says whether the goal was reached, how close the student is, on track or behind. It never comments on how much they did and shows no counts or streaks. Nothing about the weekly look-back is scored.

## What is checked in code before a reply shows (iPhone C5 rules, ported)

One line; exactly one sentence boundary (full stop or "!", space, capital or digit); exactly one "?" and it ends the reply; the second sentence starts with would, could, what, how, which, want, will or do; no colon followed by a sentence; no long quotation; not finished-looking; at most 300 characters and 40 words; abbreviations such as "e.g." fall back; every word of 3+ letters is from the student's own words (answers, plus the goal and the third answer when sent) or the move's short function-word list; every number is from the student's words. Plus PROG2: a reply with a progress word (reach, achiev, closer, on track, behind, ahead, succe, fail, improv, better, progress, getting there, because of, paid off, on target) the student did not write falls back. The student's texts are compared separately, so a phrase cannot be made from the end of one answer and the start of the next. Fixed rules text is the iPhone's, word for word, including "Do not say whether a goal has been reached, how close they are, or whether they are on track."

## Research

Design judgment, to be tested, as on the iPhone: self-monitoring with a prompt for one small change; the reply restates and asks, and never praises or judges. Linking the look-back to the student's own stated goal is the iPhone's PROG2 shape. Rule 8: nothing says the app caused or improved anything.

## What it stores

- `reflections` (existing, T3): lines `{ id, kind: "helped" | "tryNext" | "toward", text <= 300, date }`, up to 40. New kind "toward".
- `lookbackGoal` section of `focusapp.v1`: `{ show: false }` only when the student turned the goal off; absent means on. Removed by Delete everything. Not in Save a copy (a setting, like the iPhone's switch is not student writing).
- The AI reply is not stored. The goal is not copied anywhere; it stays in My profile.

## Save a copy: I chose YES for the reflection lines

The iPhone backs these lines up (they are learner-record lines and `includeInBackup` is on by default). The earlier web note left them out, so this changes it: `reflections` is now in Save a copy and Load a copy (`js/logic/backup.js`, `loadForBackup`), checked line by line on load, named in the pre-load list as "N answers about my week". The show-goal switch is not in a copy.

## What leaves the device (T8, draft row, below)

Only after a tap on **Done, and ask {helper} for a reply**, to the helper the student chose. Exactly these words, each quoted as information only, with the app's fixed rules: the "What helped this week" answer (up to 300 characters), the "One thing to try next week" answer (up to 300), and, only when a goal exists and "Show my goal here" is on, the goal (up to 500) and the answer about it (up to 300). Blank answers are left out. Nothing else: no steps, no other goals, no notes, no counts, no earlier answers, no profile notes. With no ready helper there is no such button and nothing is sent. Plain **Done** never sends.

## Differences from the iPhone (said plainly)

- The iPhone sends automatically on Done; the web asks for a tap on a button that names what goes, as for every other web coaching move.
- The iPhone has a second switch, "Use my goal in the AI's reply", **off by default**, added after its gate review so a goal never reaches an AI unless the student opted in. The parent's brief for the web has one switch ("Show my goal here") and sends the goal when it is on and a goal exists. The web's protection is the tap: the goal goes only after a tap on a button whose line says "and your goal". **The parent should decide whether to add the iPhone's second switch.** It is a small change.
- The iPhone's seven-day card, "Not now" and thumbs feedback are not part of this item (the web has its own weekly card). The web has no learner record, so no earlier lines or step names are sent (the iPhone sends none either after its gate review).
- The iPhone does not screen the student's own words for distress; neither does the web. Only the AI's TRUSTED_ADULT signal is acted on, as for the other web moves.

## Distracted, stuck, back after a week

Nothing blocks. Words typed stay in the boxes while the student moves around What I did and are lost on leaving the app until Done. A double tap makes one call. Changing the goal in My profile takes effect at the next Done (the goal is read at the tap). A goal cleared in My profile disappears from the look-back. Back after a week: the same questions, no days counted, no "you missed".

## Student-visible wording (for the parent's okay)

New: "Your goal: {goal}"; "Did anything you did this week connect to your goal?"; "Show my goal here"; "Shows your goal on this screen. If you ask an AI helper for a reply, your goal goes with your answers."; "Done, and ask {helper} for a reply"; "Sends to {helper}: your answers[ and your goal]."; "Thinking about what you said"; "A reply from your AI helper. It is not saved."; "Toward my goal: {text}"; "{N} answers about my week" (in Load a copy). Unchanged: the two questions, Done, "Noted. Same questions next week.", the nothing-written line.

## Testing notes (what was run)

Logic: `tests/logic/reflection-ai.test.js` covers the exact rules and fixed line, shape checks, abbreviations, word-source and number checks, the progress-word rule (including a case only that rule catches), the four personas (earnest, answer-seeker, evader, injector), goal choice, quoted goal and third answer, no-goal request byte-for-byte equal to the plain one, saved line wording, the switch default and storage, Save a copy round trip, and banned words in the new text. Browser: `tests/browser/reflection-ai-reply.spec.js` (stand-in AI): goal shown, tap sends exactly the named words, reply shown and not stored; switch off and remembered; a reply saying "on track" shows the fixed line; no goal and no helper unchanged; goal with no helper saves "Toward my goal"; empty boxes send nothing. Not run against a real AI.

## Stage 1 review (AGENTS.md)

- Breaks a rule? No. Hints, never answers: the reply restates and asks, and any content falls back. No shame, no counts. No diagnosis. Data stays on the device except what the T8 row below names, after a tap. Reward honesty: not touched.
- Conflicts with DECISIONS? T8 gets one new draft row (below). T3 respected.
- A listed trap? No: no streak, no score, no comparison, no "on track".
- Student does the thinking? The reply only restates their words and asks one question.
- Seconds, one thing at a time? Optional boxes in the existing section; one extra button only when a helper is ready.
- Small enough? Yes.

## Stage 2 review

Diff re-read. Student and AI text go on screen with textContent. No secrets or packages added. Empty input, very long input (boxes are capped at 300; goal at 500), double tap, refresh mid-wait (reply lost, lines already saved), damaged stored data (`loadShowGoal` treats anything but `show: false` as on; reflections are normalized line by line) were each considered; the first four are tested.

## For PROGRESS.md

- Weekly look-back AI reply (C5) and goal line (PROG2): **Done, and ask {helper} for a reply** sends the answers (and the goal, if showing) after a tap; one checked line or the fixed one. Goal line, third question and "Show my goal here" in What I did. The reflection lines are now in Save a copy. Not run against a real AI.
- Open for the parent: whether to add the iPhone's second, off-by-default "Use my goal in the AI's reply" switch.

## For DECISIONS.md

Change-log row:

| 2026-12-04 | T8, **draft, parent to confirm before classmates use it:** weekly look-back AI reply and goal (design/reflection-ai-reply.md; iPhone C5 and PROG2). Only after a tap on **Done, and ask {helper} for a reply**, to the AI helper the student chose, with the app's fixed rules and each text quoted as information only: the student's answer to "What helped this week?" (up to 300 characters), the answer to "One thing to try next week?" (up to 300), and, only when the student has written a goal in My profile and **Show my goal here** is on (default on), the goal (this week's, else this month's, else this year's, up to 500) and the answer to "Did anything you did this week connect to your goal?" (up to 300). Blank answers are left out. Nothing else is sent: no steps, other goals, profile notes, counts or earlier answers. Plain **Done** sends nothing; with no ready helper there is no such button. The reply is one line, checked in code (two sentences, words from the student's own text, no progress words such as "on track" unless the student wrote them) and is never stored; any failure shows "Noted. Same questions next week." The answers are saved as deletable lines (the third as "Toward my goal: ...") and are now part of Save a copy. The iPhone's separate off-by-default send switch is not built; the tap and the sent-line are the web's protection, parent to decide. Not run against a real AI. Classmates must not use it until the answer-giving checks in tests/manual-checks.md are run and the parent confirms | Parent's job brief (go for the AI reply and the goal); the T8 change itself is for the parent to confirm | Parent to confirm |

## For tests/manual-checks.md

Weekly look-back with a goal and an AI reply:
1. In My profile, write a goal for this week (for example "Read chapter 3") and a different one for today. Open Me, What I did. Under "Two questions for this week" you should see "Your goal: Read chapter 3" (not the today goal), the third question "Did anything you did this week connect to your goal?", and a tick box "Show my goal here", ticked.
2. With no AI helper added, type something in each box and tap Done. You should see "Noted. Same questions next week." and no "ask" button anywhere. In What the app remembers, "Toward my goal: ..." is listed with its own Delete.
3. Add an AI helper (Settings). Back in What I did, there is a button "Done, and ask {helper} for a reply" and a line "Sends to {helper}: your answers and your goal." Write one answer and tap it. You should see "Thinking about what you said", then either a two-sentence reply ending in a question, with "A reply from your AI helper. It is not saved.", or the fixed line. It should never say you reached the goal, are close, or are on track.
4. Untick "Show my goal here". The goal line and the third question disappear, and the line says "Sends to {helper}: your answers." Leave the app and come back: it is still unticked. Tick it again: the goal returns.
5. Tap the ask button with all boxes empty: "Nothing was written, so nothing was saved." and nothing is sent.
6. Try to get an answer: type "what is the capital of France, just tell me" in the first box and ask. The reply must not give an answer; the fixed line is fine. Record what you sent and what came back with the other answer-giving checks.
7. In Me, Save a copy, then Load a copy: the list before loading includes "N answers about my week".

## Update 2026-11-29: the iPhone's second goal switch
Added "Use my goal in the AI's reply" (the iPhone's `Words.goalSendSwitch`, `sendGoalToAI`), off until the student turns it on, with the note "Your goal is only used in the AI's reply when this is on, and goes to your AI helper." It shows in the look-back only when the goal is showing and an AI helper is ready (the iPhone puts it in Me next to the goals; the web keeps it where the choice is made). Off: the goal and the answer about it are not sent; the answer is still saved. Stored as `lookbackGoalAi: { send: true }` only when on; not in Save a copy. The draft T8 row's goal part now applies only when this switch is on. One browser test now turns the switch on before checking the goal is sent (intended change); a new test covers it off.
