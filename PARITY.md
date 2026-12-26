# PARITY.md: keeping the website and the iPhone app equal

Decided by the parent, 2026-12-25: **the two apps may be built differently, but a student must be able to do the same things in both and get equivalent results.** This file holds the rule and the list of every difference we know about.

## The rule

1. **Same for the student, not same in the code.** Each app uses what suits it. What must match is what the student can do, what they get for the same input, and what the app promises.
2. **A change to what a student can do or gets goes to both apps.** Do both in the same piece of work, or add a row below before the first one is called done.
3. **A difference is allowed only with a row below** and one of these reasons:
   - **Can't:** the browser or the phone has no way to do it. Say what the student uses instead.
   - **Decided:** Ben (what the student sees) or the parent chose it. Give the date.
   - **Waiting:** the other app will get it. Say what is missing and what it waits for.
4. **Shared logic gets shared cases.** When both apps work something out from the same input (steps, Drifted, cleaning text), one set of cases is checked in both. Use one implementation when that is simpler. The step maker does: run `node scripts/build-ios-steps.mjs` after changing it, and never edit `ios/Shared/step-maker.js` by hand.
5. **Wording matches** for the same feature unless a row says otherwise.
6. **Fixing a bug in one app means checking the other** for the same bug.
7. **Parity never beats the eleven rules, the gates, or what may leave the device.** `DECISIONS.md` T8 (web) and `ios/DECISIONS.md` D8 (iPhone) are separate. A feature allowed to send something in one app is not thereby allowed to in the other.
8. "Done" says how each app stands: **built and tested**, **built, not run**, or **not built**. Never call the two equal from reading code alone.

## Known differences

Made on 2026-12-25 from both apps' notes, not from a side-by-side check. **It is not complete.** Checking each feature in both running apps is still to do.

| What the student gets | Website | iPhone | Reason |
|---|---|---|---|
| Add as a step, the main thing, the pick-up place, the look-back wording, stricter checks on AI steps | Built and tested | Built, not run | Waiting: the iPhone tests on a Mac, then Ben |
| Reading an AI's reply (tidying, the words a step may start with, the answer checks) | Built and tested | Built, not run | Waiting: the iPhone tests on a Mac |
| Steps made from the assignment, with no AI | Built and tested | Built; logic tests pass on a Mac at GitHub; screens tried only by hand | Waiting: the iPhone UI tests (`ios/checks/check.sh`), then Ben's go-ahead |
| The steps past the number picked | Show more steps, all at once | Give me an idea, one at a time | Waiting: Ben to say if this is fine or should match |
| "Not quite? Switch to:" after a few words | Built and tested. Under the steps | Written, not compiled. Above the steps, in the editor | Waiting: a build and the logic tests on a Mac |
| The trusted-adult line with no AI | Built and tested. In Talk the student's message stays on screen, unsaved | Written, not compiled. In Talk the message is taken off the screen, as before | Waiting: a build and the logic tests on a Mac |
| Apple's on-device AI | Chrome's own AI, or a model to download, where the device can run it; otherwise no AI | Apple's model on iPhone 15 Pro and later with iOS 26 | Can't |
| Calendar | Its own calendar in Plan, and a calendar file to download. A due date in the assignment opens its add form filled in, or Google's new-event page | Built, and tried by the parent on his iPhone: Apple's event sheet, filled in with a due date or a time to work | Can't: a website cannot open the phone's calendar sheet. Waiting on the wording (Ben and the parent) |
| Keeping data safe | Save a copy and Load a copy | The phone's own backup, with a switch | Can't |
| Where a helper's key is kept | Encrypted in the browser | iOS Keychain | Can't |
| Look it up (Wikipedia) | Built, switched off | Built | Waiting: the parent confirms the web's T8 row |
| AI helpers for classmates | None | None until the iPhone checks (T14) are done | Decided: parent, W-D2 and D8 |
| Vibration | None | Some | Can't |

## How to add a row

Name the thing as a student would, not by file. Give both apps' state, the reason, and for Waiting what would close it. Delete the row when both apps match and both have been run.
