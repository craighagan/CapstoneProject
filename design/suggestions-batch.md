# Suggestions batch

**2026-12-25: brought into both apps on the branch `assignment-lines`** (first built 2026-12-12 on `suggestions-now`, web, and on the parent's Mac, iPhone). Merged to `main` the same day (parent) so Ben can try it; he has not seen it yet. Changed since: "Added" shows while the line is a step; adding while the editor is open keeps the student's changes; the main thing is hidden when it is the whole assignment; due dates also read "December 14" and offer nothing when no day can be told; the pick-up line is the iPhone's "Essay, step 2 of 5"; a due date never replaces something half typed in the calendar; "i need to build an app" is not shown as something the assignment says. Both apps run the same cases (`ios/Shared/cases/assignment-lines.json`, `due-dates.json`, `process-steps.json`).

Source: an outside review file (`capstone-improvement-suggestions.md`). Its research claims were not read or checked, so none are used here. Every item below is "design judgment, to be tested".

## What the student sees and does
1. **Add as a step (Q1).** On "What your assignment says", each copied line has an **Add as a step** button. Pressing it puts that line, word for word, at the end of the steps. It then says **Added**, so a double press adds it once. The same button shows on each open line of **Check my steps against the assignment**.
2. **The main thing (Q2).** If the pasted text starts with a task sentence ("Write...", "Complete..."), it shows once as "The main thing: ...". It is not shown if it is already in the list below it. "3-page" now counts as a size requirement.
3. **Due dates (Q3).** For "due Monday", "due 11/30" or "due December 14", a quiet button `Put "..." on my calendar` opens the calendar's add form with the title and date filled in. The student changes anything and presses save. The time is filled in as 11:59 PM, because the form needs one; it goes to a phone or Google calendar as the whole day. Nothing is saved for them. A weekday means the next one after today. At most 3 buttons.
4. **Pick-up card (Q8).** One line above the next step: "Essay, step 2 of 5".
5. **Intake (Q10).** Each question says "Question 1 of 4". Only one Back to home is on a question screen (the top one).
6. **Tab bar (A1).** One Tab stop for the whole bar (the selected tab); arrow keys move between tabs.
7. **Favicon (A5).** The page names its icon, so browsers stop asking for a missing `/favicon.ico`.
8. **Tap size (A3).** A test checks that visible buttons and links are at least 24 by 24.

## Data stored
Nothing new. An added line is just a step, saved like any step. A calendar draft is saved only if the student saves it.

## Distracted, stuck, away a week
- Nothing pasted or nonsense pasted: no task line, no due dates, no extra buttons.
- Leaving mid-step or a refresh: the steps and the pick-up card are as before; the pick-up line is worked out from saved steps.
- Back after a week: pick-up card says the same kind and step; no count of days away.
- Damaged saved steps: the pick-up line is left empty instead of failing.

## Rule review
- Rule 1 (hints, never answers): no AI involved; lines are the assignment's own words.
- Rule 2 (never shame): no red, no missed counts. Rule 6: Done and Drifted are untouched (Q4 "make Done the main button" was refused for this reason).
- Rules 3, 4, 5, 7, 8, 10, 11: no diagnosis, nothing leaves the device, no sharing, no comparison, no claims, no games, no counseling.
- The student does the thinking: they pick which lines become steps and which dates go on the calendar.
- Text is put on screen as text, never HTML.

## Not built (waits on Ben)
Q5, Q7, Q9, B2, B3, B4, B5, B7, Q11. See `PROGRESS.md`.
