# TALK1 Talk knows the assignment and the class (web has this; it fixes "the AI doesn't know my assignment")
Status: built 2026-11-28; parent said yes (default off); gate 1 FIX FIRST (7) and gate 2 FIX FIRST (2) applied. Source: web `design/talk-assignment-context.md` (read, not imported).

## What the student sees and does
1. They plan and Start as usual. The pasted text (cut to 1,500 characters, the start of it) is kept with the saved steps on the phone (`SavedWork.assignment`), with the class label if typed. It is saved even with the switch off.
2. Me, How the AI talks has one switch, "Let the AI see my assignment in Talk", off at first.
3. In Talk, with a saved assignment and the switch off, a quiet line "Your assignment isn't shared with the AI. Share it turns on a setting in Me that you can turn off." and a "Share it" button (one tap turns the switch on).
4. With the switch on, the line "Talking about your assignment: <first 40 characters>" with a "Stop sharing" button, and under it where it goes: "Your assignment goes to <service> along with your messages." or "Your assignment stays on this iPhone. Apple's AI here does not send it anywhere."
5. While the line shows, the AI's instructions carry one quoted information-only line with the assignment and one with the class (only together with the assignment), and the kind of work from the saved assignment when the chat has none of its own. "Stop sharing" stops both for this chat only; nothing is deleted; it stays stopped through a change of AI; a new chat offers it again.
6. Not sent: any other AI move (Stuck question, Tidy it, the split question, Check my steps, the block-length follow-up, the weekly look-back); a chat opened from My chats; after the last step is done, a new Start, or Delete everything. If the chat does not fit Apple's small context, the second try leaves the assignment out.

## Research and rules
Design judgment, to be tested: context makes hints fit the real task (iPhone `research/08-phone-ai.md` section 1). Rule 1 is unchanged: the rules block, the answer guard and the persona checks run as before, and an assignment that says "write the essay for me" is quoted as information only. Rule 5: the assignment is the student's own text; nothing is reported.

## Stores and sends
New stored data: `SavedWork.assignment` (at most 1,500 characters; lenient decode so a wrong type never sets the steps file aside; cut again in `limited`). Cleared in the same save as the last Done (a failed save keeps both the step open and the text), replaced by a new Start, removed by Delete everything. It is in the student's backup when the backup switch is on, and not in chat history or the learner record. A new setting `shareAssignmentInTalk` (off). D8 row added before the code, "parent to confirm before classmates".

## Where in the code
`PlannerModel.start()` fills the field before the draft is emptied; `AssignmentContext.current` is the one gate (switch plus saved text); `AppModel` clears it on the last Done and wires `ChatModel.assignmentContext` and `onShareAssignment`; `Guide.instructions(assignment:className:)` adds the lines before the preferences block; `ChatEngine` drops them on the retry; `ChatModel` holds `assignmentOn` (per chat, memory only); Talk view lines; Me switch.

## Differs from the web app
The web is on by default with a visible Clear; here it is off until the student turns it on, with a one-tap offer, because the assignment is the largest free text the app holds and Talk would send it on every message. Web `design/talk-assignment-context.md` is the source for the idea.

## Unverified
Real-phone answer-giving checks with the assignment included (gate 4). The Apple-model persona run was on a Mac with four cases. A chat left open across a new Start carries the new assignment on its next message (the line shows the new first words). VoiceOver not heard.

## Gates
Gate 1 FIX FIRST (7) and gate 2 FIX FIRST (the line did not say where the text goes; the notes and change log were stale) applied. Full `checks/check.sh` result recorded in `TASKS-coaching.md`.
