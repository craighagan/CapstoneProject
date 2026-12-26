# Steps made from the assignment, with no AI (web)

**Status: an experiment on the branch `try-step-maker` in the parent's fork. Ben has not said yes to it.** He decides after comparing lists on his own assignments ("How Ben decides", below). Built 2026-12-24.

Basis: rule 1 (hints, never answers) and P1 (the app suggests, the student edits). Breaking work into steps is idea D2 in `04`. No study tested this step maker.

## What the student sees
- Pasting an assignment gives steps in the assignment's own words and numbers: "Do problems 3 to 9 (odd only) on page 211", "Read chapter 5 of Of Mice and Men". Before, it gave the starter steps for the kind of work.
- One line says where they came from: `MADE_LINE` in `js/logic/step-words.js`.
- If the assignment offers different kinds of finished work ("a poster or a short video"), the app asks which one before it makes steps.
- When it can't tell what to do with a line, it shows the teacher's words in quotation marks: `Do this part: "..."`. It doesn't guess.
- When it finds nothing to do, the student gets the starter steps, as before.
- The number of steps is a guide. Up to 3 more show at first; the rest wait under **Show more steps**. Nothing found is dropped silently. A short assignment shows only its own steps, and the starter steps wait under **Show more steps**.
- It works offline, on any device the app runs on, with nothing to download or turn on.

## How it works
1. `assignment-lines.js` cuts the paste into lines and sentences and leaves out menu and page text.
2. `line-sorter.js` sorts each line: a job, a detail about the finished work, or information. It is a small trained model that ships inside the code.
3. `assignment-parts.js` reads problem lists, page ranges, lengths, topics and either/or choices.
4. `step-maker.js` turns jobs into steps, adds the app's own help steps for essays, labs, slides and so on where there is room, and removes repeats.
5. `step-words.js` holds all the wording. **This is the file to change when Ben wants different words.**

It adds about 100 KB to the first load (compressed; 336 KB on disk). On the build machine it took 1 ms for a typical assignment and 43 ms for the first one. **Not timed on a school Chromebook or an iPhone 12.**

## Why not a small AI model
A model that writes was tried first: SmolLM2-135M, about 98 MB, the smallest that could plausibly do it. On 26 real assignments, 2 of its replies passed the app's own step check. It invented facts and often repeated the assignment. A model big enough to do better is hundreds of megabytes, which breaks "no extra downloads".

The line sorter is the part of AI that does fit: it chooses between three labels and can't write anything, so it can't invent an answer (rule 1). More training examples made it better. Making it bigger with ready-made word lists (0.4 to 2 MB) did not.

The optional AI helpers stay as they were. When one fails, the student now gets these steps.

## Vague asks
"Write an essay about the color blue" or "do my math homework" gives nothing to work from, and handing it back as a step helps nobody. `vague-asks.js` spots short asks like these and gives a small start instead (all wording in `VAGUE_WORDS`, `step-words.js`):
- A broad topic: list 3 things, pick one, then write. The student picks the angle; the app never suggests one (rule 1).
- No directions: find out what was assigned first.
- Something in the way ("i dont get it", "my group wont answer", "left it at school"): that comes before the work.
- A few words it can't place: write what you know about it, then find the directions.

It shows exactly the number of steps the student picked, and a line asks for more details (`VAGUE_LINE`). It reads common slips ("abt", "tmrw", "reserch").

Tested on 80 vague prompts written by an agent that had not seen the code (40 open, 40 locked in `vague-locked.json`). A blind judge compared the locked 40 with the starter steps, just before the last small fixes: new better 21, old better 10, same 9. New: 13 good, 17 OK, 10 wrong. Old: 0 good, 34 OK, 6 wrong. **So it helps more often, but also misses more often.** The judge's notes on an earlier version were used to improve it, so this is not a fully fresh score. Usual faults: the wrong kind of steps, or the student's odd wording put inside a step.

## How it is tested
Other AI agents wrote 148 made-up assignments with the jobs each one asks for, without seeing the code. 98 are open (`tests/fixtures/step-maker/open.json`). 50 are locked (`locked.json`): **don't read them or fix cases in them**, because they show whether a change helps on assignments nobody tuned for. `tests/logic/step-maker.test.js` fails if a score falls.

| | Before | Now |
|---|---|---|
| Open: jobs found | 19% | 86% |
| Open: lists with nothing missed and nothing wrong | 10% | 69% |
| Locked: jobs found | 16% | 72% |
| Locked: lists with nothing missed and nothing wrong | 10% | 40% |

Another agent, who didn't know which list was which, compared both lists for the 50 locked assignments. Close to the final version: new list better 30 times, old better 11, same 9. Average score 2.7 out of 5 against 2.1. It called 12 of the 50 new lists ready to use or nearly ready, and none of the old ones. **So it beats the starter steps, but most lists still need the student's edits.** The usual faults: a help step for the wrong kind of work, a title or fragment shown as a step, a requirement near the end left out.

All of these assignments and judgments are AI-made. No student has used it yet.

To see the scores: `node scripts/score-steps.mjs open --show 5` prints the first five open lists with problems; `locked` prints totals only.

## How Ben decides
A private page shows both lists in random order for an assignment he pastes. He picks one, then sees which was which. The pass mark was set before he started: the new list has to win at least 7 of his first 10 assignments. If it doesn't, this doesn't go in.

## How it gets better
Each of these ends the same way: the assignment, with names removed, becomes a new open or locked case, and the score has to hold.
1. **Ben's comparison page** copies his picks, the steps he marked bad and his notes. The assignments go in only if he ticks the box.
2. **Not built, needs Ben's yes:** the steps editor already sees what a student deletes, rewords or adds. The app could keep the last few on the device and offer **Copy what I changed** in Me. Nothing would be sent (rules 4 and 5).
3. **Beta classmates** send that text to Ben if they choose to.
4. **Sorting mistakes** go into `scripts/line-sorter/lines.json` with the right label, and the sorter is trained again.

A student deleting a step doesn't prove it was bad; they may already have done it. Look for the same change from several people.

## Training the line sorter
`scripts/line-sorter/`: `lines.json` (620 made-up assignments, about 5,100 labelled lines, all written by AI agents), `LABELS.md` (what the labels mean), `features.mjs` and `train.py`. It labels 78% of lines correctly on assignments it hasn't seen. Run both after any change to `featuresOf` or `piecesOf`. Nothing here ships in the app.

## Also changed: AI on this device
The 860 MB model is no longer offered on an iPhone or iPad, or when the browser reports less than 8 GB of memory. It isn't likely to run there. Not confirmed on a real device.

## Rules check
- 1: the sorter can't write; steps come from the assignment or from `step-words.js`. A test looks for answer-like steps.
- 2, 6, 7, 8, 10: nothing here scores, compares or judges the student.
- 3, 4, 5: nothing new is saved or sent.

## Not done
- The iPhone app. It needs its own copy in Swift, tested on a Mac, and only after the wording is settled.
- Languages other than English. A Spanish assignment mostly gets its lines quoted back.
- A run on a real phone or Chromebook.

## Browser test results (2026-12-24, Chrome 158 in the build workspace)
- Desktop width: all pass except one. `built-site.spec.js:44` fails the same way without this change (that Chrome asks for a file the site doesn't have). `learner-record.spec.js:43` fails now and then, with or without this change.
- Phone width: only the 12 spec files that touch steps were run. 91 pass and 19 fail; the same 19 fail without this change, because that Chrome says other text covers a button. Run `npm run check` on the usual machine before merging.

## Everyday jobs (2026-12-25, the parent asked for it)

Typing 105 everyday prompts showed the vague-ask rules had good starts, but common jobs ("read the great gatsby", "memorize the periodic table", "fix my code", "email my teacher about an extension") all fell into one general plan or the wrong one. `js/logic/common-jobs.js` now names about 55 kinds of job, each with its own plan in `JOB_WORDS` (`js/logic/step-words.js`). It runs before the vague-ask rules and only on short, single jobs: a text with two jobs, a sentence break, or something in the way ("I can't find...") goes to the other rules. The scores on full assignments did not change (open 98: 83% of jobs, 61% clean; locked 50: 71%, 36%).

Memorizing, studying and flash cards use looking away and trying to recall (recall practice, `00-knowledge-summary.md`). The rest are design judgment, to be tested by Ben. Not judged by anyone but their author yet.

## Short prompts, second version (2026-12-26)
`js/logic/short-ask.js` now reads a few words first, before `vague-asks.js` and `common-jobs.js`. It takes off "due friday" and "with jamie", keeps both halves of "do this and do that", and uses the kind of work instead of "Find the directions". What was built, the numbers and what was left out: `design/no-ai-steps-v2.md`, "As built". The blind comparison above was made before this.
