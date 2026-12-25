# Coaching move 6: weekly reflection (web), questions and fixed reply only

Port of the iPhone's C5 (`ios/design/slices/C5-weekly-reflection.md`; `coach.moves.weeklyReflection`) **without its AI part**.

## What exists on the web (checked)

`design/class-and-return-w11.md` and `js/screens/looking.js`: the weekly card "A quick look back at your week" opens **What I did**, which shows counts and fixed "Your week" lines (`design/looking-back-w6.md`). The web has **no** two typed questions ("Not built: the iPhone weekly reflection with typed answers", W6 note). The brief says: if the web lacks the questions, add the questions and the fixed fallback only, and note the AI part as not done. That is what this move does.

## What the student sees and does

1. On **What I did**, under "Your week", a section **Two questions for this week**: "What helped this week?" and "One thing to try next week?" Each has a box (300 characters). A line says both are optional and the words stay on this device.
2. **Done** saves what was written, as one line per answer, and shows the fixed line **Noted. Same questions next week.** Nothing is read by an AI and nothing is sent anywhere. The boxes clear after a save.
3. With both boxes empty, Done saves nothing and says "Nothing was written, so nothing was saved. You can come back to these any time."
4. The saved lines show in **What the app remembers** under "My answers about my week", each with its own Delete, and go with Delete all and Delete everything.
5. The answers are never used to judge: no praise, no "on track", nothing about a goal or attention (the fixed line is the only reply).

## Not done (the AI part)

The optional two-sentence AI reply (a restatement and a question about next week; shape `twoSentences`, words only from the student's answers, no judging of progress) is **not built**. The brief makes it conditional on the web already having the questions. It needs its own T8 row (the two answers would leave the device) and the `twoSentences` shape check, which this job did not port. The fixed reply is already the iPhone's fallback line, so adding the AI later changes only what shows after Done.
Also not done: the seven-day timing is the web's existing look-back card (unchanged); the answers are not in "Save a copy of my data".

## Research

Design judgment, to be tested. The iPhone slice (`COACH-plan.md` COACH-5, `MEMORY-plan.md`): self-monitoring with a prompt for one small change; the reply restates and asks, never praises or judges. The web only records the student's words.

## What it stores

`reflections` section of `focusapp.v1` (T3, `js/storage.js`): up to 40 lines `{ id, kind: "helped" | "tryNext", text (<=300), date }`. Damaged lines are dropped one by one on load. Deleted line by line, by Delete all, and by Delete everything. Not in Save a copy.

## What leaves the device

Nothing.

## Distracted, stuck, back after a week

- Optional and never blocking. Typed words stay in the boxes while the student moves around What I did, and are lost on leaving the app (memory only until Done).
- A double press of Done saves once per press with new words only: after a save the boxes are empty, so a second press says nothing was written.
- Back after a week: the same two questions, no count of days.

## Student-visible wording (for the parent's okay)

- Two questions for this week
- What helped this week? / One thing to try next week?
- Both are optional. Write in one or both. Your words stay on this device.
- Done
- Noted. Same questions next week. (fixed reply)
- Nothing was written, so nothing was saved. You can come back to these any time.
- That could not be saved here. Your words are still in the boxes.
- My answers about my week (heading in What the app remembers)

## Stage 1 review

- Breaks a rule? No: no shame, no judging, no diagnosis, the student owns and deletes the data.
- Conflicts with DECISIONS? No new T8 data. T3 respected.
- A listed trap? No.
- Student does the thinking? Yes, entirely.
- Seconds, one thing at a time? Two optional boxes in a section at the bottom of a screen.
- Small enough? Yes.
