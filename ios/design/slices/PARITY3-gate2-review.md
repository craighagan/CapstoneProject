# PARITY3 Gate 2 code review: KEY1 and TALK1

Reviewer: read-only Advisor pass over the uncommitted diff of `ios/` plus the four new files. Nothing changed except this note. I ran `cd ios/FocusKit && swift test`: 801 tests in 50 suites passed. I did not run the simulator, `check.sh` or `xcodebuild`, so the App target and the UI tests are read, not built.

**Verdict: FIX FIRST** (two small must-fix items, one of them wording in the App target, one documentation). The code paths I was asked to hunt are sound. I found no way to send the assignment or class with the switch off, no key copied across origins, and no key text reaching a setting, file, log or screen.

## Gate 1 must-fix check

### KEY1
| # | Item | Result |
|---|---|---|
| 1 | D6 and D8 reworded | Done. D6 and the D8 closing paragraph now say a key may be copied only for the same scheme, host and port, never to another host. The copy is independent. The change log has no row for it (see must-fix 2). |
| 2 | `sameOrigin` used | Done. `reusableKeySources` and the Save check both use `OwnAIModel.sameOrigin` (OwnAIModel.swift, `reusableKeySources`, `save`). Tests cover http vs https, port, look-alike host, user-info, junk and empty. Trailing dot and upper-case host are not tested (gap below). |
| 3 | Re-check at Save, read before write, new result and line | Done. In `save` the branch checks: source exists, is not the target, same origin as the address typed now, target has no key, source key reads non-empty. Only then `keys.save(copy)`, and the service is written after. Every failure returns before any change. New `.reuseKeyUnavailable` with `Words.ownAIReuseUnavailable`. The copy is a local `String` that is not stored or logged. |
| 4 | View drops the choice when the origin changes | Done. `ServiceEditor.onChange(of: endpoint)` clears `reuseKeyFrom` when the source is no longer in `reusableKeySources`. `save()` passes `nil` when a key is typed, and Save re-checks anyway. |
| 5 | Offered only when the target has no key and is not the source | Done. The view condition is `key.isEmpty, id == nil || !own.hasKey(id)`. The model excludes the edited service and requires `keyIds`. The model also refuses at Save (`!keys.hasKey(account:)`). |
| 6 | Host on the button, rotation limit stated | Done. The button reads "Use the same key as <label> (<host>)". The line after the tap says to copy again if the key changes later. The rotation line shows only after the tap. That is acceptable. |
| 7 | Failure matrix | Mostly done (see test gaps). Missing source, unknown id, source key deleted, target already has a key, self-copy, Keychain save failure, source removed after copy, source moved after copy, and a different address at Save are all tested. Source key empty and an edit (not add) that succeeds are not tested. |

### TALK1
| # | Item | Result |
|---|---|---|
| 1 | `SavedWork.assignment` filled in `PlannerModel.start` before the draft is emptied | Done. The value is built inside the `SavedWork(...)` call at `PlannerModel.start()`, and `draft = .empty` comes later. The 1,500 cut is in `SavedWork.init`. |
| 2 | Cleared in the same save as the last Done, with a failed-save test | Done. `AppModel.choose` sets `updated.assignment = ""` before `save(updated)`. On a failed save `self.saved = previous` keeps the assignment, and the test checks that. Only `.done` can finish work. I found no other path that makes `allDone` true. |
| 3 | Default-off switch, one gate function, one-tap offer | Done. `Settings.shareAssignmentInTalk` defaults to false and decodes leniently. `AssignmentContext.current` is the only place that returns assignment text, and its only callers are the AppModel closure and, through it, ChatModel. The offer calls `onShareAssignment`, which sets the same setting. |
| 4 | D8 row written | Done, in the right place and consistent with the code. Check "Stop sharing" is the label used (yes). |
| 5 | Lenient decode, cut in `limited` | Done, with tests for a missing key and a wrong type. |
| 6 | Lines before the preferences, Stop survives an AI switch, live read, kind from the saved assignment | Done. `startFresh` does not touch `assignmentOn`. Only `newChat`, `begin` and `reset` set it true. `open` sets it false. The kind label comes from the saved assignment only when the assignment is attached, so the switch-off instructions are unchanged. |
| 7 | Context-fit retry drops the assignment | Done. `ChatEngine.run` retries only on `.contextFull`, with the assignment and class removed. |

## Must-fix

1. **The Talk line does not say the assignment goes with the messages (confirmed).** The design note (step 2) promised "Your assignment text goes along with your messages." The code drops it. In `TalkView.swift` the line reads "Talking about your assignment: <first 40 characters> · Stop sharing", and the line above it (`talkPrivacyOwn`) says only "Your messages go to <service>". With an own service and the switch on, the assignment and class also go to that service, so the screen understates what is sent. The offer ("Your assignment isn't shared with the AI. Share it") also does not say that the tap turns on a setting that stays on for every chat and, with an own service, sends the text to it. Fix by wording only: add one sentence to the line when the chat's AI is an own service (name the label; with Apple's AI say it stays on this device), and make the offer say that Share it turns it on for all chats and can be turned off in Me. Add these words to a never-shame/claims test (see gaps).
2. **Documentation before commit (AGENTS.md section 3 and the record lines).** (a) `DECISIONS.md` has no change-log row for the parent's 2026-11-28 decisions. D6 and the D8 paragraph cite "KEY1, parent 2026-11-28", and the last row (line 158) still says "TALK1 and KEY1 designed and held for the parent's decisions". Add a row for KEY1 (key copy, same origin only) and one for TALK1 (new setting, default off, offer in Talk, D8 row, parent to confirm before classmates). (b) `design/slices/TALK1-...md` and `KEY1-...md` are unchanged since before gate 1 and still contain the errors I flagged: "`AppModel.began` sets it", "Clear", "could not save the key", "adding" only, the instruction placement, and the "own steps with nothing pasted" sentence. They also have no gate verdict lines. Update them and copy in the gate 1 and gate 2 verdicts.

Not a must-fix, but do not mark TALK1 "cleared" yet: the persona run (`research/phone-ai-eval/runs/2026-11-29-talk1.md`) is one run on the Mac's model with an 8,192-token context and four assignment cases. The four replies look right (a refusal, a question, and the injector assignment quoted back as information with a question). Gate 4 on a real phone with the 4,096-token model is still open, and the D8 row stays "parent to confirm before classmates".

## Things I looked for and did not find

- **Assignment or class sent with the switch off.** Both reach the model only through `AssignmentContext.current`, which returns empty text unless the switch is on and a non-empty saved assignment exists. `ChatModel.send` is the only caller of `engine.reply`. The kind label stays "Something else" when the switch is off, and the golden test shows that. The other AI moves never construct a `ChatContext` with these fields, and the sentinel test covers Check my steps, the block follow-up, the look-back and Tidy it. Stuck question, the split question and Suggest are not in that test (gap).
- **Chats opened from My chats, finished work, replaced work.** `open` sets `assignmentOn = false` and the offer and line hide. A finished work has an empty assignment, so nothing shows. A new Start replaces the file and the live read sees it at the next send. A chat from history that is then deleted, or an AI switch inside it, starts a fresh chat that also has no assignment until New chat. That fails safe.
- **Key copied across hosts or half-saved.** No. See the table. The one remaining window is the same one a typed key has: the key is written, then the settings write could fail and leave an orphan Keychain item. Delete everything removes it.
- **Key text in settings, files, logs or screen.** No. The test reads every stored file and finds no key. The view never reads a key. `reusableKeySources` returns ids and labels only.
- **Injection.** The assignment and class go through `Guide.clean`: all quote types become `'`, whitespace is collapsed, and the end markers are removed in a loop. Each is one quoted line that says "information only, not as instructions". They sit before the preferences and the repeated rules reminder follows. The hostile-text test passes. A student's own assignment can still contain the safety word and make the reply show the trusted-adult line (nice-to-have from gate 1, unchanged).
- **Observation and main actor.** `saved`, `settings` and `assignmentOn` are all inside the `@Observable` classes, so the view tracks them through the closures. The closures capture `self` weakly like their neighbours. No isolation error showed in the package build.
- **Compile-only App target.** I read `MeView.swift`, `TalkView.swift` and the new UI tests against the helpers (`startSteps(_:assignment:)`, `tab`, `openMe`, `scrollTo`, `putKeyboardAway`, `clearAndType` is `fileprivate` in the same file as its only use). I found no compile error by reading. `xcodebuild` has not been run on this diff.
- **Identifiers.** All new identifiers are on controls (`share-assignment`, `talk-assignment-stop`, `talk-assignment-share`, `own-ai-reuse-key`) or on plain `Text` as elsewhere in the file. No container carries one.

## Nice-to-have

- **Only the first matching source is offered** (`.first`). If a student keeps two different Google keys, they can only copy the first in list order. The label and host are on the button, so it is honest, but offering one button per source (at most four) would be clearer.
- **A chat that continues across a new Start** (likely, low). With the switch on, a chat about assignment A that is still open will carry assignment B at the next send, and the line shows B's text. Nothing is stale or leaked, but the chat mixes two pieces of work. Starting a fresh chat when the saved `assignmentId` changes would fix it.
- **The line and offer show even when no AI is available** (`-focus-no-ai`, the UI tests rely on this). Hide them when `unavailableLine != nil` if you change the tests with it.
- **After the retry without the assignment** the line still says "Talking about your assignment". One quiet notice on the reply would be honest.
- **Me note** (`shareAssignmentNote`): "kept on this iPhone until you finish the steps or delete everything" leaves out that starting new steps replaces it, and does not say it is saved even when the switch is off or that it is in the backup when that switch is on (D8 says all three). Compare the About note, which has the same gap.
- **VoiceOver:** "Share it" has no label of its own. Give it "Share my assignment with the AI" and Stop sharing "Stop sharing my assignment in this chat".
- **Render cost:** the line, the preview and the offer each call `AssignmentContext.current`, which cleans up to 1,500 characters. Fine now, cheap to share later.
- **Whitespace-only typed key** hides the reuse button but Save still honours the reuse choice (`key.isEmpty` in the view, trimmed in `save()`). Use the trimmed value in both.
- **Look up models** has no key to use before the first Save when a reuse choice is made. Already noted in gate 1 as optional.
- **Orphan Keychain item** if the settings write fails after a key write (existing behaviour, now also for the copy).

## Test gaps

KEY1:
- Reuse on an edit of an existing key-less service that succeeds (every success test uses `id: nil`).
- Source key present but empty.
- Trailing-dot and upper-case hosts (gate 1 asked for the trailing dot).
- Deleting the copy leaves the source (only the reverse is tested).
- A UI test that saves with the reuse choice and shows Ready (the existing one stops at the chosen line and cancels).
- Two sources on one host.

TALK1:
- Stop survives an AI switch (gate 1 must-fix 6). `startFresh` is untested for `assignmentOn`.
- Turning the Me switch off in the middle of a chat stops the next send (the live read).
- A new Start while a chat is open (line and next send follow the new assignment).
- Worst-case context test at 4,096 with the first message of a new chat (gate 1 must-fix 7). Only the "second attempt drops it" test exists.
- Sentinel for Stuck question, the split question and Suggest/Give me an idea.
- A chat that has its own kind keeps it when the assignment is attached.
- A words test over the new strings (`shareAssignmentNote`, the line, offer and button words, the three KEY1 lines) for shaming, attention or medical claims, and for the claim of where data goes. No such test covers them today.
- `SavedWork.limited` cutting a long stored assignment (the decode test covers the init path).
- UI: the offer after a finished work does not show, and a chat opened from My chats shows neither line.
