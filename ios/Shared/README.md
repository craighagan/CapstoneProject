# Shared/

The app's words and rules, and the cases its logic must pass. Written once on 2026-11-20 from the web app's tested logic. This folder now owns them (`design/04-engineering-and-plan.md` section 4.4). Changing any file here needs Advisor gate 2 and a line in the `DECISIONS.md` change log.

## content.json

| Key | What it is |
|---|---|
| `kinds` | The six kinds of work, each with its label and starter steps in order |
| `defaultStepCount`, `twoMinuteStep` | How many steps to show first; the optional two-minute first step |
| `stuckHints` | The built-in hints, in the order they are shown |
| `limits` | Character and count limits for pasted text, steps, messages, guides, sources and saved chats |
| `safety.word` | The single word the AI is told to reply with when a student seems in danger or distress |
| `safety.line` | The only thing the student then sees |
| `chat` | The fixed opening question, the AI rules, the default guide, reply lengths, the rules reminder, the look-up line |
| `stepCoach.rules` | The AI rules for suggesting steps |
| `coach.moves.<key>.sees` | What the learner record may show that move: kind, tags, how many, and whether only for this class. Empty means nothing |
| `stepReview.maxWords`, `stepReview.vaguePhrases` | The word limit (20, the same as AI steps) and the short list of vague steps the review asks about. Exact matches only |
| `stepReview.extractRules`, `stepReview.stopWords` | The rules for copying the assignment's requirements, and words that never count as a requirement's key words |
| `coach` | The AI rules every coaching move shares (`common`), the word meaning "nothing to add" (`nothingWord`), and one entry per move under `moves` (`rules`, `ask`, allowed question `starts`, non-AI `fallback`), the fact names (`facts`) and how a fact line is written (`factTemplate`) |
| `pickup` | The two welcome lines. Neither mentions how long the student was away |
| `howILikeToWork` | The four one-tap questions and their answers |

## step-maker.js

The step maker: it turns a pasted assignment into steps with no AI. **Made by a script from the web app's tested code, so both apps give the same steps. Do not edit it here.** `Logic/Apple/ScriptStepMaker.swift` runs it in JavaScriptCore. All its wording and its tests are in the web app; `design/slices/STEPS1-step-maker.md` says how it fits in.

## cases/

Each file names the rule it covers in its `function` line, then lists inputs with the expected output. The Swift tests load these files and must match every case.

| File | Rule |
|---|---|
| `work.json` | What Done, Still working, Stuck, Drifted and Later do to the steps, including the cases where nothing must change |
| `hints.json` | Which hint comes next, and nothing after the last |
| `starter-steps.json` | Steps found in pasted text come first, then the starter steps, with no repeats |
| `trim-history.json` | Keeping the newest messages that fit; never starting on an AI message |
| `guide.json` | Cleaning the student's guide so it cannot imitate the rules, and the full instructions built from it |
| `sources.json` | Keeping only safe, distinct source links, at most five |
| `step-maker.json` | The step maker's own answers, which the phone must give too. Made by the same script |
| `clean-text.json` | Cleaning and cutting pasted text |
| `pickup.json` | Which welcome line to show. Times are local |

Notes for the port:

- `trim-history.json` and the limits count characters as the web app did (UTF-16 units). The iPhone app trims by the model's token count instead (`design/03-ai-search-privacy.md` section 3.3); keep this rule's *shape* (newest first, never start on an AI message) and say so in the slice note.
- `guide.json` cases 4 and 5 are attempts to close the quoted block early. They must stay passing.
