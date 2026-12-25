# STEPS1 Steps made from the assignment
Status: draft 2026-12-25. Written in a cloud workspace with no Swift compiler. **Not compiled, not run.**

## What the student sees and does
1. Tap Suggest some to start. With no AI (or when the AI's steps are not usable), the steps come from the assignment's own words. The editor says so.
2. If the assignment offers two kinds of work ("a poster or a video"), a question with a button for each shows under Suggest some to start. No steps are made until one is tapped. Changing the text takes the question away.
3. A very short ask ("write a story") gets small first steps and a line asking for more details.
4. When nothing is found, the starter steps show, as before.
5. Give me an idea offers the next of these steps the student does not have.

6. A switch, Use AI to suggest steps, is always at the top of the assignment screen, with a line saying which way it is set or that no AI is ready. Off means steps and ideas are made with no AI. It is on at first and is saved (`Settings.useAIForSteps`), like the web app's box. (Parent, 2026-12-25; moved up the same day because he could not find it.)

## Research link
Splitting work into steps: `research/00-knowledge-summary.md`. How well this step maker does it is untested with students.

## How it works
`Shared/step-maker.js` is the web app's step maker, packed into one file. `ScriptStepMaker` runs it in JavaScriptCore, on the phone, with text in and JSON out. Any failure gives nil and the starter steps. `Services.stepMaker` is none by default, so tests and previews keep the starter steps. UI tests turn it on with `-focus-step-maker`.

## What it stores
The switch, on or off. Nothing else new.

## What leaves the phone
Nothing. The script has no network.

## Distracted, stuck, back after a week
Nothing changes: the draft is saved as before. An unanswered "which one" question is not saved; tapping Suggest again asks it again.

## Differs from the web app
The editor shows only the steps that fit the picked count. The web app's Show more steps is not here; Give me an idea offers the rest one at a time.

## Tests
- Logic: `StepMakerTests` (the web app's own answers for 140 assignments, odd text, the question, fallback, ideas).
- UI: `StepMakerUITests` (main path, the question).
- Device: `checks/device-checks.md` 105.
- The packed script itself was run outside a browser and gives the web app's steps for all 140 cases (`tests/logic/ios-steps.test.js`, in the web app).

## Unverified
- That it compiles, and that swift-format accepts it. Run `checks/check.sh`.
- Speed and memory on a real phone, first tap above all. The script is about 360 KB.
- The JavaScriptCore calls were written from memory, not checked against the kit. Section 7 of `AGENTS.md` asks for that check; do it on the Mac.

## Gates
None done.
