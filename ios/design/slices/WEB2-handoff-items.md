# WEB2 Items from the web session's hand-off (2026-12-12)
Status: built 2026-11-29; gate 2 FIX FIRST (2 must-fix, 4 should-fix) applied (`WEB2-gate2-review.md`). Full check result in `TASKS-coaching.md`. Source: `/Users/hagan/Documents/ben-project/HANDOFF-ios-from-web-2026-12-12.md` (outside `ios/`; the web session did not read `ios/`). Its research claims were not verified and are not used here. Each item below was checked against the iPhone code first.

## Built here
| Item | What the student sees | iPhone code |
|---|---|---|
| Q1 Add as a step | Each line in "What your assignment says" gets "Add as a step"; so does each line "Check my steps" says has no step. It appends that line (cut to the step limit) as a step; the student chose it, the app writes nothing. A line already added shows "Added". | `PlannerModel.addRequirementAsStep`, EditorView |
| Q2 main thing | When the first sentence starts with a task word (write, read, solve, ...), the card opens with "The main thing: <that sentence>", copied exactly. Also "3-page", "5-paragraph", "10-minute" now count as a number plus a unit. | `Heuristics.coreTask`, number-and-unit pattern |
| Q8 pick-up place | The pick-up screen adds a small line "Essay, step 2 of 5" under the welcome line. | `AppModel.pickupWhere`, NextStepView |
| C1 first words | The steps the AI suggests may start with Develop, Determine, Analyze, Analyse, Compose, Examine, Prepare, Submit, Double-check, and a few clear process words. The other guards stay (worked results, quotations, colon sentences, length, answer phrases). | `ProcessStep.verbs` |
| C2 repeated steps | A reply that repeats a step (same words, ignoring case and punctuation) is not used; the starter steps show instead. | `StepCoach.parse` |
| C4 look-back wording | The fixed reply says "Same questions next week", because the screen shows three questions when a goal is on. | `Words.reflectionFixed`, `content.json` fallback |
| C6 starter steps | A test checks that none of the app's own starter steps trips its own "looks like two steps" check. Fixed if one does. | tests |

## Checked, nothing to build on the iPhone
- **C3 Drifted prefill:** the iPhone's Drifted box starts empty, so there is no fragment to start from.
- **C5 and Q9 "Did that help" after every step:** the iPhone asks "Was N minutes about right?" only when a countdown ends, not after every step.
- **C7 backup:** the iPhone backup is the whole app folder (steps, the learner record and course lines are in it), controlled by one switch.
- **A1 tab bar:** the native tab bar; **A3** every new control is at least 44 points tall; **A5** the app has no confetti or motion to reduce.
- **Q10 intake counts:** the iPhone has pickers on one screen, no "Question N of 4".

## Held or declined
- **Q3 due dates to the calendar:** built with CAL1 on 2026-12-25 (not run).
- **Q4 make Done the main button:** declined. It breaks rule 6 (reward honesty equally).
- **Section B (Q5, B2, B3, B7, Q7, Q9 timing, B4, B5, Q11):** waits for Ben. B4 (worked example in Stuck hints) carries a rule 1 risk.

## Rules
Rule 1: only the student's own pasted words and the app's fixed words are shown; the extra process verbs sit behind the same answer checks. Rule 2: no shame wording; "Added" is plain. Rule 8: no claims. Nothing new is stored or sent.

## Tests
Logic: add-as-step (limit, cut, guards, double tap, not outside the editor); coreTask on the web's kinds of text and hostile input; "3-page" and friends; pickupWhere for a kind, no kind, finished work; every new verb accepted and answer-like first words still refused; a repeated AI step falls back; reflection wording; starter steps never flagged. One screen test for Add as a step.

## Unverified
Not heard on VoiceOver; wording awaits the parent before classmates.

## Gate 2 changes (2026-11-29)
- **The step filter was widened safely.** The new first words are develop, determine, analyze, analyse, compose, examine, prepare, submit, double-check, evaluate, design, revisit, refine (confirm, verify and consider were left out). A claim-taking verb may not be followed by the word "that" ("Develop the thesis that courage is ..."); any colon other than the one in a time such as 3:30, and any double-quoted words, now refuse a step ("Compose: courage is bravery"); a colon followed by four or more words also refuses it in the coaching moves. Known residue, recorded: a plain sentence behind an allowed verb ("Compose a topic sentence saying courage is fear plus action") can still pass; the same gap already existed for "write" and "list". The five answer-giving checks and the answer guard remain the real safeguards.
- **"Added" is worked out from the draft,** so deleting or replacing the step shows "Add as a step" again.
- **The main thing** skips a first sentence cut at an abbreviation ("Read ch. 4"), and "Do not ..." rules.
- **A repeated step** makes the AI list unusable even for a plan that legitimately repeats "Take a break"; the starter steps show instead. Accepted.
- **Docs:** the old "Same two questions" wording is gone from the notes and `checks/device-checks.md`.
- The main-thing line has no Add button; the hand-off said each line, and the main thing is usually also the plan.

## 2026-12-25
Combined with `main` on the branch `assignment-lines`, with the website half. The main thing is now hidden when it is the whole assignment, the task words are one list in both apps, and "i need to ..." on its own is not a requirement line. Not compiled or run since combining.
