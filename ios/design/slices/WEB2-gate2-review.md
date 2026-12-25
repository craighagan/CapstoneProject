# WEB2 Gate 2 review

Reviewed the uncommitted `ios/` diff, `Web2Tests.swift`, and the UI test edits. `swift test` in `ios/FocusKit` passes (821 tests). I did not run the simulator or `check.sh`. I probed behavior with a throwaway test in a copy under `/tmp` (deleted); nothing in the repo was changed except this file.

**Verdict**: NEEDS_CHANGES (FIX FIRST)

Two things block: the answer-content filter now lets claim-style steps through for the new verbs (Rule 1), and "Added" goes stale. Everything else is small.

## High-level view

The new process verbs sit behind the same answer checks, but those checks are mostly about shape (first word, "answer is", "= 3", colon sentence, long quote). They do not look at what a verb phrase says. Old verbs already had this gap. The new verbs (determine, confirm, verify, consider, evaluate, develop, compose) are the ones most often followed by a claim, so the gap is now much easier to hit. `isProcess` is also used by Talk's "offered steps", so a chat reply can offer such a step as well.

The stricter colon rule closes the long case and is safe for every caller, but it refuses some good text (times like "3:30", short questions with a colon list) and still lets a colon with three or fewer words through.

The repeated-step check works but refuses a whole plan when it repeats a legitimate step such as "Take a break". The starter-step exemption, `coreTask`, the hyphen change, `pickupWhere` and the reflection wording are sound. `coreTask` cuts mid-sentence on abbreviations. "Added" is stored by line text, not by what is in the step list.

<details>
<summary>Issues (12)</summary>

Must fix
1. **Claim steps pass for new verbs (confirmed)** — see tests below. Ban `that` clauses for the claim-taking verbs, refuse any colon in `ProcessStep` unless it sits between digits, and refuse a quotation of any length. Consider dropping confirm, verify, consider (not in the handoff list).
2. **"Added" goes stale (confirmed by reading)** — `addedLines` is only cleared on `reset()` and `start`. `makeSuggested()` (re-suggest), deleting the added step, and a relaunch with the draft restored all leave "Added" showing with no step, or the button back with the step still there. Derive `isAdded` from the draft: a step whose text equals `Text.cut(trimmed line, stepLength)`.

Should fix
3. **`coreTask` cuts at abbreviations (confirmed)** — "Read ch. 4 carefully." gives "Read ch."; "Write a paper on the U.S. Constitution." gives "...the U.S."; "Write about Mr. Smith's farm." gives "Write about Mr.". Return nil when the first sentence ends in a known abbreviation or a single capital plus a period (reuse the `CoachMove.abbreviations` list).
4. **"Do not copy from the internet." becomes "The main thing" (confirmed)** — `do` is in `taskWords`. Return nil for "do not" and "don't", or drop `do`.
5. **Add buttons are not tied to their line for VoiceOver (likely)** — every button reads "Add as a step" with the same generic hint. Use `.accessibilityLabel("Add as a step: \(line)")`. The identifier is unaffected.
6. **Colon rule refuses good text (confirmed)** — "Spend 10 minutes at 3:30 pm on the first step" and "Which first: intro, body, or end?" are refused. Safe failure (fixed line or starter steps). Exempt a colon between digits.
7. **Repeated-step check refuses plans that repeat "Take a break" (confirmed)** — "Read intro / Take a break / Write part 1 / Take a break" falls back to starter steps. Fine for now, but say so in the design note, or compare only steps longer than a few words.
8. **Stale "two questions" wording in docs** — `design/05-coaching-and-memory.md:44`, `design/slices/COACH-plan.md:170`, `design/slices/C5-weekly-reflection.md:7`, `checks/device-checks.md:158` still say "Same two questions next week."; the manual check 100 would now fail.

Nice to have
9. The main-thing line has no "Add as a step" button; the handoff table says "each line". Decide and note it.
10. At the 100-step limit the Add button silently does nothing. Hide it or show "Your list is full".
11. At large text sizes the HStack (long line plus button) may wrap the button label; add `.fixedSize(horizontal: false, vertical: true)` to the button.
12. Heading-style text such as "Part 2-Questions" now counts as a requirement (same as "Part 2 Questions" did before). Low impact.

</details>

<details>
<summary>Details</summary>

## 1. Rule 1: what the answer filter now lets through

Probed with `ProcessStep.isProcess(_, limit: 200)`. Results (true means accepted as a step):

| Step | Result | Why it matters |
|---|---|---|
| Develop the thesis that courage is acting despite fear | true | A thesis, written for the student |
| Confirm that the capital of France is Paris | true | A stated fact |
| Determine that courage is the key theme | true | A stated answer |
| Verify that photosynthesis turns light into sugar | true | Same |
| Consider that the war ended from economic collapse | true | Same |
| Evaluate the claim that courage requires fear | true | Same |
| Revisit the idea that fear is useful | true | Same |
| Compose: courage is bravery | true | Colon followed by three words slips under the new rule |
| Prepare a thesis: courage defines heroes | true | Same |
| Compose the sentence "Courage is acting" | true | Quote shorter than 25 characters |
| Compose: 'Courage is key' | true | Single quotes are not checked |
| Compose a topic sentence saying courage is fear plus action | true | No guard sees this |
| Design a title like Courage Under Fire | true | Same |
| Determine that the answer is courage | false | "answer is" guard |
| Submit your essay: courage is acting despite fear always | false | New colon rule |
| Develop 3x = 15, Analyze: the poem uses irony | false | Worked-result and colon guards |

`Write: courage means acting` also passes today, so the hole is older. The new verbs make it much larger, and the Talk path (`ChatModel.offeredSteps`, line 137) uses the same function, so a chat reply can offer these as "add to my steps".

The `that`-clause ban cannot be perfect ("saying courage is fear plus action" remains), so the residual risk should go in the design note and the parent should hear it. Cheap, strong mitigations:

- In `isProcess`, refuse any `:` unless it is between digits (`3:30`). This replaces reliance on the shared `hasColonSentence`, which stays as is for CoachMove.
- Refuse any double-quoted span regardless of length (`/["“][^"”]+["”]/`).
- For the claim-taking verbs (develop, determine, confirm, verify, consider, evaluate, revisit, examine, analyze, analyse, compose, design, refine) refuse the word `that`. "Check that your answer does what the question asks" is a starter step with an old verb, so do not ban `that` globally.
- Drop confirm, verify, consider. They were not in the handoff list.

Suggested tests (add to `Web2Tests`, "not accepted"):

```swift
for step in [
  "Develop the thesis that courage is acting despite fear",
  "Determine that courage is the key theme",
  "Confirm that the capital of France is Paris",
  "Evaluate the claim that courage requires fear",
  "Compose: courage is bravery",
  "Prepare a thesis: courage defines heroes",
  "Compose the sentence \"Courage is acting\"",
  "Determine: x is five",
  "Submit your essay: courage is acting despite fear always",
] { #expect(!ProcessStep.isProcess(step, limit: 200), "\(step)") }
```

And "still accepted": "Determine whether the question asks for a list", "Check that your answer does what the question asks", "Spend 10 minutes at 3:30 pm on the first step", "Double-check the title". Add the same cases to the `StepCoach.parse` and `ChatModel.offeredSteps` tests.

## 1b. Every caller of `hasColonSentence`

- `ProcessStep.isProcess` (StepCoach.swift:258): used by `StepCoach.parse` and `ChatModel.offeredSteps`.
- `CoachMove.check`, shapes `shortLine` (line 187), `twoSentences` (190) and `askLine` (198). The `question` shape does not call it.

The new rule fires on `:\s*` plus four words even when the colon has no space after it, and `\s` includes newlines. For the question shapes it now refuses "Which first: intro, body, or end?" (31 characters after the colon; the old 40-character rule let it through), and any time like "by 5:30 pm tonight, can you start now?". Every refusal ends in the fixed line, so this is a mild loss, not a safety problem. No catastrophic backtracking: `\S` and `\s` are disjoint.

## 2. Repeated-step check

`StepReview.normalized` lowercases and keeps letters and digits, so "Read A" and "Read a." match, "Read page 3" and "Read page 3-4" do not (digits are kept and the hyphen splits tokens: "read page 3" vs "read page 3 4"). It refuses on any repeat. False positive: legitimate repeats like "Take a break" (confirmed above) or "Check your work" after each section. Runs only after `isProcess`, so empty normalized strings cannot happen.

## 3. `looksLikeTwo` exemption

Exact match of the trimmed text against all kinds' `starterSteps` plus `twoMinuteStep`, case-sensitive. Editing a starter step changes the text, so the nudge applies again (intended). A student typing a starter step word for word is exempt, which is harmless. The chunk steps from `Heuristics.chunkQuestionSteps` ("Do problems 1 to 2") are generated by the app but are not in the set; they contain " to ", not " and ", and the test (which uses text with no numbered range) would not catch a future change. Cheap extra test: paste a range ("Do questions 1 to 20") and assert no generated step is flagged. `ownStepTexts` is rebuilt on every call; trivial cost.

## 4. `coreTask` and the hyphen regex

Slice guarantee: the result is `Text.trimmed` of a sentence cut at ASCII punctuation boundaries from the already capped text, so it is an exact slice up to trimming. The text used is `PastedText.clean(draft.text)`, the same as the existing requirement lines. UTF-16: `capped` uses `Text.cut`, the length check uses `utf16.count`, sentence ranges come from NSRegularExpression on ASCII characters, so there is no mid-surrogate cut. Hostile input: empty, whitespace, 300-character first line, CRLF all return nil or a slice (tested). The task-word list is fine except for the issues listed above (abbreviations, "Do not").

`numberAndUnit` with `[\s-]*`: "3-day", "page 3-5", "2-way" do not match (probed). It newly matches "Version 2-minute", "Item 4- sources" and "3 - page", all harmless. `[\s-]*` next to the optional `\s*` group can backtrack, but pieces longer than 200 characters are skipped before matching, so there is no practical cost. `findRequirements` still returns exact slices (the code path is unchanged; the test passes).

## 5. Add as a step

Only in the editor (`stage == .editor`), once per line (`addedLines`), cut to `stepLength` with `Text.cut`, refuses at the 100-step limit. Staleness is issue 2: the key is the uncut trimmed line, `addedLines` is memory-only and is not cleared by `makeSuggested`. If the student edits the added step, "Added" stays (acceptable). If they delete it, "Added" stays and they cannot re-add it (not acceptable). Lines from "Check my steps" disappear from the uncovered list once added because `uncoveredRequirements` is recomputed from the steps, so "Added" there shows only for the card.

EditorView: identifiers are on the Button and on the "Added" Text, none on the HStack or the container, which fits the SwiftUI quirk in project memory. `LinkButtonStyle` sets `minHeight: Theme.Space.touch` (44). The "Added" label is plain text, no shame wording. Compile check by reading: `Button(...) { planner.addRequirementAsStep(line) }` is a single expression returning Bool in a `() -> Void` closure with `@discardableResult`, which compiles; `Theme.Space.small` (8), `Theme.Typography.small`, `Palette.quiet` exist; `planner` is a `let` of an Observation class, so `addedLines` (not `@ObservationIgnored`) refreshes the view.

## 6. `pickupWhere` and NextStepView

Uses `firstIndex(where: !done)` like `Work.currentIndex` and `stepPosition`, so it follows splits and deletions (the array is the source of truth) and matches WorkView. Finished work gives nil, and the view only shows it inside the `currentStep` branch. "Something else" leaves out the kind. The wording contains no duration. A small point: the line also shows on a same-day return, not only after time away; the name "pickup" is fine.

## 7. Reflection wording

`Words.reflectionFixed` and the `weeklyReflection` fallback in `content.json` match, `Web2Tests` asserts it, `ReflectionUITests` matches the new text. Only the docs listed in issue 8 are behind.

## 8. Crash and compile risk

Nothing that can trap: no force unwraps added, indices come from `firstIndex`, regexes are literals. App-target code cannot be compiled by `swift test`; by reading, the added Swift looks valid. The new UI tests rely on existing helpers (`paste`, `scrollTo`, `launchedPastWelcome`, `startSteps`, `leave-step`), all present. Not verified: whether tapping a custom-style button inside a List row triggers only the button (it should, since the style is custom), and the "Step 1 of 2" test assumes `startSteps` leaves the kind as "Something else". Run these two UI tests on the simulator before Gate 3.

</details>

## File map

<details>
<summary>Files</summary>

- `FocusKit/Sources/FocusKit/AI/StepCoach.swift`: new verbs, repeated-step check.
- `FocusKit/Sources/FocusKit/AI/CoachMove.swift`: stricter colon rule.
- `FocusKit/Sources/FocusKit/Logic/Heuristics.swift`: `coreTask`, number-and-unit regex.
- `FocusKit/Sources/FocusKit/Models/PlannerModel.swift`: add as a step, core line, starter-step exemption.
- `FocusKit/Sources/FocusKit/Models/AppModel.swift`, `Words.swift`, `WordsAI.swift`, `Shared/content.json`: pick-up place, new wording.
- `App/FocusApp/EditorView.swift`, `NextStepView.swift`: buttons, main line, pick-up line.
- `FocusKit/Tests/FocusKitTests/Web2Tests.swift` (new), `App/FocusAppUITests/HeuristicsUITests.swift`, `ReflectionUITests.swift`.

</details>
