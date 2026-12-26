# PROGRESS.md (iPhone app)

Read this first in any session. It is the memory between sessions. Rewrite it each session; do not let it grow into a diary. Task history is in `TASKS.md`, `TASKS-steps-me.md` and `TASKS-coaching.md`, decisions in `DECISIONS.md`, older notes in `design/history/`.

**As of 2026-12-26.** Two numbers identify a build. The **version tag** (such as `2026-12-25.10`, under Me, About) says which code it is, and the website shows the same kind. The **build number** (`CURRENT_PROJECT_VERSION`, 29 in the project) is Apple's; go by the tag.

## Where things stand

| | State |
|---|---|
| Pull request 11, branch `no-ai-steps-v2` | **Open. Not compiled anywhere yet.** Short prompts, "Not quite? Switch to:" and the distress check |
| `main` | Tag `2026-12-25.11` |
| `testflight` | Tag `2026-12-25.10` |
| On the parent's iPhone | He ran `.6`, then said the next one worked as expected, calendar included (2026-12-25) |
| Newest change, `.11` (pull request 9) | Merged 2026-12-26. The parent compiled it and all 851 logic tests passed on his Mac. **Not tried with a real AI; UI tests not run** |
| TestFlight | App Store Connect listed builds 23 to 31 on 2026-12-18. **No build has the December work, as far as these notes know.** The parent turned Xcode Cloud back on on 2026-12-25; ask him whether a build was made. Nobody recorded which code builds 30 and 31 came from; they are above the project's 29 |

## Built in December 2026

- **STEPS1, steps from the assignment with no AI** (`design/slices/STEPS1-step-maker.md`). `Shared/step-maker.js` is made from the website's code and runs in JavaScriptCore. Never edit it here: change the website's files, then run `node ../scripts/build-ios-steps.mjs`.
- **The AI switch** at the top of the assignment screen, and the Made by AI / Made without AI / Some steps are from AI label, which is saved.
- **Review fixes** (`KeepsWorkTests`): late AI replies are dropped, Talk asks before replacing steps, the microphone belongs to one box, failed saves are not called saved, the timer ring keeps its scale.
- **WEB2** (`design/slices/WEB2-handoff-items.md`): Add as a step, the main thing, "Essay, step 2 of 5", stricter checks on AI steps, look-back wording.
- **CAL1** (`design/slices/CAL1-calendar-and-reminders.md`): Apple's event sheet, filled in with a due date or a time to work. No calendar permission.
- **Reading an AI's reply (tag `.11`):** `StepCoach.replyLines` tidies an AI's reply as the website does, more words may start a step, and `ProcessStep.tellVerbs` stops those words from introducing a fact.

Everything older is built: Today, the editor, Work, Stuck, Drifted, Talk, own AI services, voice, Me, Plan, iPad, and the coaching and memory moves. See `design/history/PROGRESS-to-2026-12-25.md`.

## Tests

- **GitHub's Mac, 2026-12-25, tag `.6`:** the app and its UI tests compiled, and all 850 logic tests passed. One line failed the format check and was fixed after.
- **The parent's Mac, 2026-12-26, tag `.11`:** compiled, and all 851 logic tests passed. One harmless warning in app code: `entry` is never used, `AppModel.swift` line 638.
- **UI tests:** last full pass on 2026-11-26. **Not run on any December work.** Run `checks/check.sh` on a Mac.
- **Pull request 11:** new tests in `DistressTests` and `StepMakerTests`, and new shared cases, written but never run.
- **Device checks 105 to 117** in `checks/device-checks.md` cover December. The parent has tried some by hand; none are recorded as done.
- GitHub's Mac check often fails with "The job was not acquired by Runner". That means no Mac was free. It says nothing about the code.

## Not cleared, not built, or worrying

- **T14, the answer-giving checks, has not been run for any AI.** The AI parts are "built, not cleared". D8 is still a draft.
- **Gates were skipped in December.** STEPS1, the review fixes, CAL1 and pull request 9 were built from a Linux workspace, with no fresh Checker and no UI run. Gates 2 and 3 are still owed.
- **An AI's steps are all or nothing.** One bad line and none are used. Tag `.11` should make that rarer.
- **Distress:** on `main`, the trusted-adult line depends on the AI. Pull request 11 adds a small phrase check with no AI (`../design/distress-check.md`). It is a small net, not a safety system, and the parent has not confirmed the phrases.
- **An external TestFlight group, "Bens Testers", has a public join link** (seen 2026-12-18). The rules hold outside testers until T14, D8 and permission are settled. Builds go to the internal group "Ben Testers" only.
- **Look it up** needs a real contact in `WikipediaLookUp.userAgent` before anyone but Ben uses the app.
- **Slow launch** on the parent's phone: no cause found in the code. Next: the App Launch template in Instruments, on the phone.
- **Two flaky tests:** the backup flag test (`BackupTests.theRealFolderResourceValueIsSetAndCleared`) and any run with two simulators at once.
- Not built: "How I want help" with presets, C3 comeback, C8 (deferred), M2 (skipped), and the plan in `design/coaching-roadmap-plan.md`.

## Waiting on

**The parent**
1. With a real AI on, count how many lists say "Made by AI" for five real assignments, and report any step that gives away an answer (device check 115).
2. A TestFlight build with Xcode Cloud (`release/TESTFLIGHT-SETUP.md`).
3. Confirm D8, including the calendar row, and the wording of CAL1. Run or arrange T14.
4. Whether a student's words may go to Google's free tier (its terms, read 2026-11-27, allow training use and ask for users aged 18 or older).

**Ben:** the name and icon; the words for Drifted, Stuck and the calendar buttons; whether voice starts off (it does now).

## Next (in order)

1. Get pull request 11 to compile and pass `swift test`.
2. Run `checks/check.sh` with the UI tests on everything from December. Fix what fails.
3. Gates 2 and 3 on the December work, by a fresh reviewer.
4. The first TestFlight build from `testflight`.
5. T14 for Apple's model and for each service that will be used, recorded word for word.

## Running things (learned the hard way)

- **Phone:** `xcrun devicectl list devices` shows the phone as `connected` or `available (paired)` when it can be used. `unavailable` means it is not reachable from the Mac right now. Install with `xcrun devicectl device install app --device <UDID> <path>.app`, launch with `xcrun devicectl device process launch --device <UDID> com.craighagan.benssteps`. Launch fails with "Locked" if the phone is locked; that is fine, unlock and open the app. The phone's id is in that list.
- **Simulator for tests:** `FDB37B2F-1E82-46E8-AA49-005A4A99BD93` (iPhone 15 Pro Max, iOS 26.5). iOS 18.2 simulators are too old.
- **The parent's phone runs an iOS 27 beta** (2026-11): installing from the Mac needs `DEVELOPER_DIR=/Applications/Xcode-beta.app/Contents/Developer`. The app needs **Xcode 27** to compile.
- **Minimum iOS is 18.0.** Below iOS 26, Apple's AI and dictation are off. `checks/check.sh` runs the iOS 26 simulator only; other simulators by name: iPhone 11 (iOS 18.2 and 26.5), iPhone SE 3rd generation (26.5), iPad Air 11-inch (26.5).
- **Long commands time out after about 2 minutes** in agent shells. Start `xcodebuild` and `swift test` detached: `nohup bash -c '… > /tmp/x.log 2>&1; echo "exit $?" >> /tmp/x.log' >/dev/null 2>&1 < /dev/null & disown`, then poll the log with short `sleep` calls (under about 60 seconds each).
- **Run the UI tests in pieces** if one hangs: `-only-testing:FocusAppUITests/<Class>` plus `-test-timeouts-enabled YES -default-test-execution-time-allowance 180`. A test that waits on a control hidden by the keyboard is the usual cause of a hang. The test helper `putKeyboardAway()` exists for this.
- **Archive:** `xcodebuild -project ios/App/FocusApp.xcodeproj -scheme FocusApp -configuration Release -destination "generic/platform=iOS" -archivePath /tmp/FocusApp.xcarchive -allowProvisioningUpdates archive`. Copy into `~/Library/Developer/Xcode/Archives/<YYYY-MM-DD>/"Bens Steps 0.1 (N).xcarchive"`. Do not upload from the command line (it fails); the parent uploads from the Organizer.
- **Build number:** bump `CURRENT_PROJECT_VERSION` in all four places in `App/FocusApp.xcodeproj/project.pbxproj` (verify the count is 4) before each archive.
- **Signing:** team `ANA76MNRSN`, automatic signing, bundle `com.craighagan.benssteps` (tests `com.craighagan.benssteps.UITests`). The parent owns the Apple account; agents never handle credentials (`AGENTS.md` section 9).
- **Swift name clash:** FocusKit has its own `Content` type. In SwiftUI code, use `Self.Content` when the name matters.
- **Reviewers:** the only independent reviewer available in these sessions was a read-only reviewer agent (`semantic_reviewer`). The builder agent (`general-task-execution`) sometimes fails with network errors; re-invoke it with a smaller task. A stronger model was not reachable from the builder's sessions. Note in every report whether the reviewer was the same model as the builder.
- **No Mac?** Swift cannot be compiled on Linux, and installing a Swift compiler was refused in the last workspace. Write the code, check shared behaviour with `Shared/cases/` through the website's tests, push, and ask the parent to build. Say "built, not compiled".
