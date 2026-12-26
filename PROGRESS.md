# PROGRESS.md

The memory between sessions for the **website**, and for work that spans both apps. Rewrite it; do not let it grow into a diary. The iPhone app's own state is in `ios/PROGRESS.md`. Older notes are in `design/history/`.

**As of 2026-12-26.** How branches, releases and testing work: `AGENTS.md`, "Taking over".

## Where things stand

| | State |
|---|---|
| `main` | Version `2026-12-25.11`. Tested on the website; compiled and logic-tested on the iPhone |
| The live website | `2026-12-25.10`, put up by the parent on 2026-12-25. The about page is at `about/` |
| `testflight` (iPhone releases) | `2026-12-25.10`, without the about page, which is only for the website |
| Newest change, `.11` (pull request 9) | Uses more of an AI's good steps, in both apps (`design/rejected-steps-view.md`). Merged 2026-12-26. **Not yet on the live website or in `testflight`, and not tried with a real AI** |
| The original repository, `GreenDemond/CapstoneProject` | Last updated 2026-12-12. The parent wants everything on `main` sent there by pull request (2026-12-26) |
| Ben | Has not signed off on anything from December. The parent said he will have Ben try the site on his Chromebook |

If this table and GitHub disagree, GitHub is right: `git fetch`, then look at the branches and open pull requests.

## Built in December 2026

Each has a design note, and rows in `DECISIONS.md`.

- **Steps made from the assignment, with no AI**, in both apps (`design/step-maker.md`). One set of code: `js/logic/step-maker.js` with `assignment-parts.js`, `line-sorter.js`, `vague-asks.js`, `common-jobs.js` and `step-words.js`. It covers full assignments, very short prompts ("build an iphone app"), about 55 everyday jobs, and one big job written in a few sentences.
- **The AI switch at the top of the home screen** ("Use AI to suggest steps"), and a label on every list: Made by AI, Made without AI, or Some steps are from AI. Off means no request is sent.
- **Unfinished work is kept** until Start: the assignment, the picks and the steps (`design/keep-data-safe.md`). Two open tabs no longer undo each other's steps. 19 bugs from a review on 2026-12-25 were fixed.
- **Lines from the assignment** (`design/suggestions-batch.md`): the main thing, Add as a step, due dates into the calendar form, and "Essay, step 2 of 5" when picking work back up.
- **Add to Google Calendar** beside due dates and on items in Plan (`design/google-calendar.md`). The parent tried it: it works.
- **A page about the app** at `about/` (`design/about-page.md`). A test fails if its example stops matching the step maker.
- **One version tag for both apps** (`scripts/set-version.mjs`), shown at the bottom of Me and in `version.txt` on the server.
- **Removed as unused:** `server/` and `lab/`. They are still in Git's history.

Everything older (chat, helpers, profile, calendar, coaching moves, voice, on-device AI and the rest) is built. See the design notes, and `design/history/PROGRESS-to-2026-12-24.md` for how each stood.

## Tests, last run 2026-12-26 on this branch

- `npm run lint`: clean. Logic tests: 973 of 973.
- Browser tests, desktop size, in Linux Chrome: 545 of 545.
- iPhone logic tests, on the parent's Mac: 851 of 851.

## Not checked

- **Any real AI.** All AI tests use a stand-in. The answer-giving and distress checks in `tests/manual-checks.md` have not been recorded for any AI.
- Phone-width browser tests since the December work, voice, a screen reader, AI on this device on real hardware, the browser's Back button.
- Whether a school Chromebook keeps saved work after the student signs out, and whether a school account may use Add to Google Calendar.

## Known problems

- **An AI's steps are all or nothing.** One line that fails the check and none are used, so the student may see "Made without AI" with AI on. Version `.11` should make this much rarer; it was checked with made-up replies only. "What the AI said" on the steps screen shows which line failed.
- **The answer check is partial.** It refuses "Explain that courage is acting despite fear" but not "Explain how heat makes magma rise". The rules sent to the AI are the main control.
- **The step maker still needs the student's edits.** On assignments nobody tuned for, 36% of lists have nothing missed and nothing wrong. Weak spots: reports on unusual topics, and prompts that are not schoolwork.
- **"Put it on my calendar" may mislead on the website.** It saves only to this app's calendar, with no reminder. If Ben expects it on his phone, rename it to "Add to Plan".
- **Three names are in use:** "Focus app" (`index.html`), "Ben's Steps" (the manifest, the about page, the iPhone) and "Focus Steps" (`js/logic/ics.js`). Ben picks; then all must match.
- OpenRouter search uses a feature OpenRouter has deprecated (`ROADMAP.md` item S1).
- A 450-character word with no spaces in a profile note makes Save unreachable at phone width.

## Waiting on

**Ben**
1. Try the site on his Chromebook with real assignments: do the steps fit, are they still there after signing out and in, does Add to Google Calendar work with his school account?
2. "If you press Put it on my calendar, where do you think it goes?"
3. The app's name. The wording of everything built in December. The look, and how progress shows.
4. His comparison of old and new steps on 10 of his own assignments (the pass mark is 7). The parent has the private page for it.

**The parent**
1. With a real AI on, make steps for five real assignments in each app. Count how many say "Made by AI", and report any step that gives away an answer. Then deploy `.11`.
2. Confirm the draft T8 rows in `DECISIONS.md`. Run the answer-giving and distress checks before any classmate uses an AI part. Teacher approval and written parent permission come first too.
3. Whether to turn on Look it up (`LOOKUP_ENABLED` in `js/lookup-config.js`).
4. `design/deploy.md` shows an old server address. He chose to leave it for now (2026-12-25). Ask him for the current one; don't guess.

## Next, in order

1. Act on what the parent finds with a real AI. A step that gives away an answer comes first. If lists say "Made by AI" but look like the built-in ones, improve what is sent to the AI (`STEP_RULES` in `js/logic/step-coach.js`, `stepCoach.rules` in `ios/Shared/content.json`; keep them the same).
2. Fix what Ben reports from his Chromebook. Add his assignments to `tests/fixtures/step-maker/open.json` with names taken out, only if he agrees. This repository is public.
3. **Backlog, the parent decides when: a check for distressing text that needs no AI**, in both apps. Today the "talk to an adult you trust" line shows only when an AI raises it. Settle this before classmates use either app.
4. Put the coaching memory in Save a copy.
5. Housekeeping, with the parent's yes: old branches (`AGENTS.md`, "Taking over"), extra folders on his Mac, and `web-app/` if it is still there.
