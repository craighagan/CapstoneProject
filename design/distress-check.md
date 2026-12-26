# A check for distress with no AI

**Built 2026-12-26 in both apps. The word list and the wording wait for the parent and Ben.** The website is tested. The iPhone is written, not compiled.

## Why
Rule 11 says distress text gets a "talk to an adult you trust" line. Until now only an AI could raise it, so with AI off, or when the AI missed it, nothing showed. On 2026-11-17 Ben decided a word list was over-building. The parent put it back on the backlog on 2026-12-25 and asked for it on 2026-12-26, before any classmate uses the app.

## What the student sees
The same line as before: "If something serious is going on, please talk to an adult you trust." It never says what was noticed, asks nothing, and gives no advice.

| Where they type | Sounds serious | Sounds worn down |
|---|---|---|
| A few words, then Suggest some to start | The line, and no steps. The words are not saved and go to no AI. A second press goes on, because the words may be from the assignment | The line, with the steps |
| A long pasted assignment | The line, with the steps | Nothing: most of it is the teacher's words |
| I'll write my steps | The line, and the editor opens | The same |
| Talk | The line. The message goes to no AI and is not saved. The chat goes on | Nothing extra; the AI's own check still runs |
| Stuck: I tried, I don't get | The line under the boxes while the words are there. Ask me a question and Tidy it send nothing | The same |
| The weekly look-back | The line in place of "Noted". Their answers are saved as before, and nothing goes to an AI | The same |
| Park a thought | "Saved for later", then the line | The same |

"What got in the way?" already shows a line like this all the time, so it has no check.

## How it works
`js/logic/distress.js` and `ios/FocusKit/Sources/FocusKit/Logic/Distress.swift` hold the same two lists of phrases: **serious** (danger, being hurt, not wanting to live) and **strained** (worn down). Words inside quotation marks are skipped. Nothing is stored, counted, sent or reported, so nobody holding the device can see that it happened. A website test fails if the two lists differ, and both apps run `ios/Shared/cases/distress.json`.

## Checked
- 59 cases: 28 serious, 10 strained, 21 ordinary. All right.
- 620 made-up assignments and 138 test assignments: none set it off.
- **All of these were written by AI agents.** No real student's words, and no counselor, have been near it.

## What it cannot do
It knows phrases, not meaning. It will miss other wordings, other languages, spelling it hasn't seen, and hints. It will sometimes show when nothing is wrong ("my mom is gonna kill me"). **It is a small net, not a safety system**, and must never be described as one.

## For the parent and Ben
1. Read both lists in `js/logic/distress.js`. Add or remove phrases.
2. Should the line name a helpline, such as 988? Nothing in the research files supports a particular number, so none is shown. That is the parent's call.
3. Is "If these words are from your assignment, press Suggest some to start again" the right way to go on?
