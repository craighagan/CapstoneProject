# Design & Implementation Blueprint: No-AI Step Maker v2

**Status:** Partly built, see the box below. Written 2026-12-26 for Ben and the parent to review before any code changes.
**Scope:** Both apps (website + iPhone app via the shared step maker, `PARITY.md`), plus the surrounding no-AI help paths (Stuck hints, coaching fallbacks, and feedback loop).
**Research basis:** `00-knowledge-summary.md` sections 1, 2, 3, 4, 5, 6, 8; `04-design-and-gamification-ideas.md` ideas D2, D3, D4; `AGENTS.md` rules 1–11; `DECISIONS.md` T1, T2, T3, T4, T5, T8, T11, T12, T13, P1–P6.
Parts without a direct study are marked **"design judgment, to be tested"**.


> ## As built, 2026-12-26
>
> **Built: the distress check, Phases 0, 1, 2 and 4, in both apps.** The website is tested; the iPhone is written, not compiled. **Not built:** the trained sorter (Phase 3), retraining the line sorter (Phase 5), and the other no-AI hints (Phase 6). What follows is the original proposal. Where the two differ, this box is right.
>
> | | Before | Now |
> |---|---|---|
> | Open assignments: nothing missed, nothing wrong | 61% | 69% |
> | Open assignments: jobs found | 83% | 86% |
> | Locked assignments: nothing missed, nothing wrong | 36% | 40% |
> | Locked assignments: jobs found | 71% | 72% |
> | 90 short prompts written while building: end in "Find the directions" | 16 | 5 |
> | The same 90: a general plan, or only one or two steps | 18 | 5 |
>
> The first four rows come from `scripts/score-steps.mjs`. The locked cases were never read. **The 90 prompts are not a fair test:** the agent that wrote the rules wrote them and fixed what they showed. The locked short prompts were not judged again. The 65 to 75% targets for locked assignments in section 10 were not reached.
>
> **How it differs from the proposal**
> - **Rules, not a trained sorter.** `js/logic/short-ask.js` adds up points for telling words. The proposal's own open question was whether that is enough. Build the sorter only if real prompts from Ben still go wrong. It would also cost about 70 KB, not 40 to 65.
> - **The older recipes still go first** when they fit (`vague-asks.js`, `common-jobs.js`). The new rules clean up what they are given and take over where they found nothing.
> - **F4 was dropped.** The formula in `sci-08` is the teacher's own. The scoring script was wrong to call it an answer, so the script was fixed.
> - **F8 waits** with the line sorter. F1, F2, F3, F5, F6 and F7 are in, except "sit with Act 3" (`ela-22`).
> - **The switch goes away once the student changes a step**, instead of asking before it replaces their words.
> - **A teacher's words are told apart from the student's:** "you" with no "I" or "my" means the step maker reads it, so no job is dropped.
> - **A name is never put in a step.** "with jamie" becomes "Decide together who does which part".
>
> **For Ben:** the switch line and its twelve words (`KIND_CHIPS`, `SWITCH_LINE`), the new steps (`KIND_WORDS`) and "Starting steps from what you typed" (`SHORT_LINE`), all in `js/logic/step-words.js`. He has not seen any of it.

---

## 1. Executive Summary & Goals

Today's no-AI step maker already beats the original generic starter steps by a wide margin (`open`: 61% clean vs 10%, 83% of jobs found vs 19%). Its weakest spot is **arbitrary and vague descriptions** — short, messy, student-typed notes like `"clean up my python game so it doesnt crash when u press q"`, `"i have a dbq tomorrow and i barely know the era"`, or `"catch up on bio labs and ask about extra credit"`.

Right now those inputs hit a **cliff**: an ordered waterfall of exact-phrase rules in `common-jobs.js` and `vague-asks.js` either matches on the first hit (often dropping half the prompt or choosing the wrong stage) or drops straight to `"Find the directions: check Canvas"`, which feels broken when the student already stated their goal.

### Goals
1. **Eliminate the "check Canvas" cliff:** reserve `"find the directions"` strictly for prompts that genuinely lack a goal.
2. **Separate *what* the work is from *where the student is stuck*:** model **Kind of Work** (12 broad archetypes) and **Stage / Blocker** (7 states) independently, then compose steps from both.
3. **Never silently drop half a multi-part ask:** split compound short prompts before classifying.
4. **Give the student an effortless escape hatch:** a calm 1-tap switcher (`Not quite?`) — or optional 1-tap question when unsure — so arbitrary inputs never dead-end.
5. **Fix the verified full-assignment bugs** and tighten the `detail` → `checkFor` gap so pasted teacher directions lose fewer requirements.
6. **Keep everything fast, tiny, offline, private, and safe under Rule 1:** no generative LLM needed, zero risk of hallucinated facts or finished homework answers.

### Non-Goals (Honest Ceiling)
A no-AI tool has no world knowledge. It **cannot**:
- Invent subject-specific sub-steps that aren't in the prompt (e.g., `"derive T = 2π√(L/g)"`, `"identify UCS/UCR/CS/CR"`, `"address the town council budget counterargument"`).
- Tell whether a student's biology claim or math answer is right.
- Replace teacher directions when a prompt literally gives none (`"the thing mr said"`).
- Handle languages other than English (tracked as a future item; today non-English mostly quotes back).

**Why that's okay under the research:** `00-knowledge-summary.md` (Section 1 #3, Section 3 #5) stresses that proven planning programs *teach students to split and plan work* rather than doing all of the thinking for them. A great no-AI step maker nails **the right workflow**, **the right starting stage**, and **a <2-minute first step**, then hands the list to the student to edit (P1).

---

## 2. Measured Baseline (2026-12-26)

### Current Pipeline

```mermaid
flowchart TD
    A["Student text"] --> B["piecesOf() (assignment-lines.js)"]
    B --> C{"choiceIn()? (either/or)"}
    C -- yes --> D["Ask which work"]
    C -- no --> E{"vagueSteps() (common-jobs.js + vague-asks.js)<br/>First regex match wins; ≤ ~10–12 words"}
    E -- match --> F["Fixed template list"]
    E -- no match --> G["line-sorter.js (3 labels: job / detail / info)"]
    G --> H{"0 jobs found?"}
    H -- yes --> I["smallStart() → V.unknown ('check Canvas') or null"]
    H -- no --> J["assignment-parts.js + step-maker.js<br/>helpFor(), problemSteps(), studySteps(), checkList()"]
    J --> K["withPlan() or smallStart() if ≤ 1 step"]
    I --> L["Starter steps if null"]
```

### Measured Scores
*(Note: `locked.json` and `vague-locked.json` were never read; only aggregate totals from `scripts/score-steps.mjs` were checked.)*

| Suite | Metric | Old Starter Steps | Current Step Maker |
|---|---|---|---|
| `open.json` (98) | Clean (nothing missed, nothing wrong) | 10 / 98 (**10%**) | 60 / 98 (**61%**) |
| `open.json` (98) | Jobs found | 68 / 350 (**19%**) | 292 / 350 (**83%**) |
| `open.json` (98) | `Do this part: "..."` quotes | — | **23** across 15 cases |
| `locked.json` (50) | Clean | 5 / 50 (**10%**) | 18 / 50 (**36%**) |
| `locked.json` (50) | Jobs found | 27 / 167 (**16%**) | 118 / 167 (**71%**) |
| `vague-locked.json` (40) | Blind judge (`design/step-maker.md`) | 0 good / 34 OK / 6 wrong | 13 good / 17 OK / 10 wrong |

*(Current repo note: `npm run test:logic` passed 971/973 in this workspace; the 2 failures were in `tests/logic/build-site.test.js` only because `node_modules/` was absent.)*

### Verified Failure Taxonomy

#### A. Short, Vague & Arbitrary Prompts (`vague-open.json` + 22 arbitrary prompts tested)
1. **The `"check Canvas"` cliff (worst UX failure).**
   - `"clean up my python game so it doesnt crash when u press q"` → `"Find the directions: check Canvas..."` *(even though `JOB_WORDS.fixCode` already exists!)*.
   - `"make sure i understand quadratics for the test"` → `"check Canvas"`.
   - `"i have a dbq tomorrow and i barely know the era"` → `"check Canvas"` *(even though `dbq` already exists in `step-maker.js`!)*.
   - `"figure out why my bridge keeps breaking"` → `"check Canvas"`.
   - `"research a scientist from a marginalized background and make a flyer"` → `"check Canvas"` *(word cap tripped, both jobs dropped)*.
   - `"write something creative using our vocab words"` → `"check Canvas"`.
2. **Right topic, wrong *stage*.**
   - `"help me figure out what to write my college essay about"` → gave *thesis / outline / draft one body paragraph / draft the rest* instead of topic brainstorming.
   - `"turn my notes into a cheat sheet for the final"` → ignored `"notes"` and `"cheat sheet"`, gave `"Find out what is on the final"`.
3. **One regex hijacks a multi-part ask and drops the second half.**
   - `"catch up on bio labs and ask about extra credit"` → dropped `"ask about extra credit"`.
   - `"plan out my history podcast with jamie"` → fell to generic `oneJob`, lost `"podcast"` and partner coordination.
4. **Naive slot splicing.**
   - `"compare mitosis and meiosis in a venn diagram"` → `"List 3 things about meiosis in a venn diagram"`.
   - `"finish my slides on climate change before 2nd period"` → `"List what the slides should show about climate change before 2nd period"`.
5. **Hard length cutoff.**
   - `commonJob` bails above 10 words; `vagueSteps` bails above 12 words / 160 chars. A vague 14-word student note gets routed to the full-assignment parser, which wasn't designed for conversational phrasing.

#### B. Full Teacher Assignments (`open.json`, 98 cases)
1. **Verified bug — `class` in `DOING_WORDS` (`js/logic/step-words.js:106`).**
   - `"class"` is listed under `"Write"` for CS classes (`function|method|class|constructor`), so `hist-06` promotes `"due end of class tmrw"` into **`"Write due end of class tmrw"`**.
2. **Verified bug — `title: true` swallows real reading ranges (`js/logic/step-maker.js:340-346`).**
   - `ela-10`: `"DISCUSSION: To Kill a Mockingbird ch 12-15"` (`readingIn` returns `["chapters 12-15"]`) is dropped as a title.
   - `hist-04`: `"APUSH ch. 14 reading guide (pgs 436-461)"` (`readingIn` returns two page halves) is dropped as a title.
3. **Trailing remarks left attached to steps.**
   - `misc-12`: `"Fill out the char anaylsis sheet (objective, obstacle, tactics) performances start thurs"`.
4. **Formula-heavy parentheticals kept verbatim.**
   - `sci-08`: `"Draft the Introduction (derive T = 2π√(L/g) and explain the small-angle assumption)"` triggers the `answer-like` check in the scorer (`= -?\d` style patterns).
5. **Valuable `detail` lines dropped by narrow `checkList` (`js/logic/step-maker.js:415-433`).**
   - Missed across `open`: `show work` (`math-09`, `sci-05`), `box answers with units` (`sci-13`), `two-column proofs` / `paragraph proof` (`math-19`), `use six reflexive verbs` (`misc-17`), `NO outside sources` / `NO wikipedia` (`ela-13`), `counterargument` (`sci-10`).
6. **`line-sorter.js` misclassifications on prose, agendas, and CS.**
   - `ela-10`: `"Initial post ..."` → `info (0.97)`, `"Reply to TWO classmates"` → `detail (0.44)`.
   - `ela-18`: `"... will be on a short quiz Thursday"` → `info (0.92)`.
   - `math-14`: `"in code.org make ur program draw a house..."` → `detail (1.00)`.
   - `math-17`: `"Wed: Khan Academy - Intro to logarithms"` → `info (0.96)`.
7. **Missing reading units & triggers in `assignment-parts.js`.**
   - `sci-06` (`Modules 22 & 23`), `ela-22` (`sit with Act 3 ... scenes 1 through 3`).
8. **23 raw `Do this part: "..."` quotes** from domain shorthand not yet mapped in `DOING_WORDS` (`SOAPSTone`, `decision matrix`, `SMART goals`, `efficiency ratio`, `complexity`, `artist statement`, etc.).

#### C. Other No-AI Help Paths Across the App
- `STUCK_HINTS` (`js/logic/work.js:10-16`): always the exact same 5 generic strings regardless of assignment kind or step text.
- `MOVES.stuckQuestion.fallback` (`js/logic/coach-move.js:51`): always one single sentence.
- `REFLECT_FIXED_REPLY` (`js/logic/reflection.js:11`): always `"Noted. Same questions next week."`.
- `LOOKUP_ENABLED` (`js/lookup-config.js`): Wikipedia reference lookup is already built, waiting on parent T8 sign-off.
- Distress check (`js/logic/safety.js`, `PROGRESS.md` Next #3): only runs on AI replies; nothing checks for distressing text when AI is off.

---

## 3. Core v2 Architecture

### Design Principles
1. **Graceful degradation, never a cliff.** Confidence drops smoothly:
   `exact match / full parse` → `high-confidence Archetype × Stage` → `best-guess Archetype × Stage + quiet switcher` → `truly empty/unplaceable (missing directions)`.
2. **Two independent axes for vague prompts:**
   - **Archetype** = *what kind of work is this?*
   - **Stage / Blocker** = *where is the student stuck right now?*
3. **One small word-scoring table (no generative model).** Same proven technique as `line-sorter.js` (hashed logistic regression packed in base64 `int8` weights). It can only output scores for fixed labels — it **cannot** write prose, invent facts, or give homework answers.
4. **Student-in-the-loop (P1 + research principle 1).** One tiny tap overrides the app's guess immediately, with zero lost typing.
5. **Strict determinism where determinism wins.** Problem lists (`p. 211 #1-13 odd`), chapter ranges, `choiceIn`, explicit numbered teacher lists, and safety checks always stay rule-based and run *before* or *over* any scored guess.

### Proposed Unified Pipeline

```mermaid
flowchart TD
    A["Raw student input (≤ 6000 chars)"] --> B["Clean & normalize (clean-text.js)"]
    B --> C["piecesOf() (assignment-lines.js)"]
    C --> D{"choiceIn()?<br/>(poster or video)"}
    D -- yes --> E["Ask which option<br/>(unchanged)"]
    D -- no --> F{"Looks like a full/structured assignment?<br/>(≥2 sentences/bullets, problem list, page/ch range, rubric/due block)"}
    F -- yes --> G["Full-Assignment Path v2<br/>(line-sorter v2 + bug fixes + richer checkList + readingIn)"]
    G --> H{"Enough real jobs?"}
    H -- yes --> I["Return MADE steps + show count"]
    H -- no --> J["Short / Conversational Path v2"]
    F -- no --> J
    J --> K["Clause splitter<br/>(keep 2 distinct jobs if present)"]
    K --> L["Slot cleaner<br/>(strip time/place/format/filler → clean {topic}/{what}, extras[])"]
    L --> M["High-precision exact recipes<br/>(subset of common-jobs where wording is unambiguous)"]
    M -- matched --> N["Compose recipe + Stage overlay"]
    M -- not matched --> O["intent-sorter.js<br/>Scores 12 Archetypes + 7 Stages"]
    O --> P{"Confidence check"}
    P -- high --> N
    P -- medium --> Q["Best-guess steps + quiet 'Not quite?' chips"]
    P -- low / unclear --> R["UX Option A: Gentle universal start + chips<br/>UX Option B: 1-tap question first"]
    N --> S["Validate slots, dedupe, fit(wanted), tag need=true/false"]
    Q --> S
    R --> S
```

### Routing Rule: Full Assignment vs. Short/Conversational
Today, `vagueSteps` bails at `> 12 words` or `> 160 chars`, which sends conversational 15-word prompts (`"i have a science research project on a scientist and also need to make a flyer"`) down the wrong path.

**Better heuristic (deterministic, no magic):**
Route to the **Short/Conversational Path** if:
- `rawText.length <= 280` AND `wordCount <= 40`, AND
- There are no bullets/numbered lists, no `problemLists`, no multi-line teacher metadata (`pts`, `rubric`, `Canvas` menus), and at most 2 short sentences (or a single `"subject: short note"`).

If the Full-Assignment Path runs first (for longer text) and returns `0` real jobs (or only 1 weak `Do this part:` quote), it also falls back cleanly into the **Short/Conversational Path** — never straight to `"check Canvas"`.

---

## 4. The Two-Axis Model: Archetype × Stage

### Axis 1: Kind of Work (12 Archetypes)

Every student-facing chip label is 1–3 plain words. Each archetype maps cleanly onto the existing 6 `KINDS` so saved work, recall prompts (`reading`/`test-prep`), and Talk context keep working untouched.

| ID | Chip Label | Maps to `KINDS` | Covers (examples) | Base Workflow (3–6 steps, <2 min first step) |
|---|---|---|---|---|
| `write` | **Write** | `essay` | essays, paragraphs, DBQs, responses, letters, reflections, emails, college essays, journal | Main point / prompt check → gather 2–3 supporting ideas → rough first chunk → draft rest → read once & fix one thing |
| `research` | **Research** | `project` | research papers, reports, current events, annotated bibs, finding sources, biographies | 3 questions you want to answer → find 1 good source & save link → jot notes in own words → find 2nd source for gaps → put together |
| `read` | **Read** | `reading` | books, chapters, articles, poems, plays, watching videos/documentaries, reading guides | Get reading & find place → read first small chunk → say main idea in 1 sentence → next chunk → note 1 question |
| `problems` | **Problems** | `problem-set` | math sets, worksheets, packets, proofs, corrections, lab calculations, coding exercises | Open & count/pick easiest → try 1 without notes (or check worked example) → do next 2 → mark stuck ones → check 1 another way |
| `study` | **Study** | `test-prep` | tests, quizzes, exams, finals, vocab, memorizing lines/tables, study guides, "understand X" | List topics → pick least-sure one → look over briefly → cover & explain without looking (recall practice) → mark missed → next topic |
| `make` | **Make** | `project` | posters, slides, videos, podcasts, models, dioramas, art, drawings, diagrams, prototypes | Write what it must show → quick rough sketch/plan → list parts/materials → build smallest part first → finish rest → check requirements |
| `fix` | **Fix** | `problem-set` | debugging code, revising drafts, test corrections, fixing a broken build/bridge, editing video | Reproduce/spot what's wrong → find last spot that works → inspect 1 piece after it → change 1 thing & test → ask with exact problem if stuck |
| `present` | **Present** | `project` | speeches, presentations, debates, oral reports, pitches, mock trials, music/theatre rehearsals | 3 main things audience should hear → rough opening line → run through once (messy is fine) → practice hardest spot → run once timed |
| `plan` | **Plan** | `other` | organizing a week/event/project, picking classes, applications, forms, budgets, group coordination | Write what "done" looks like in 1 sentence → list everything needed → circle the 10-min step or blocker → do that one → pick next |
| `creative` | **Creative** | `essay` | stories, poems, haikus, skits, songs/raps, creative writing, personal narratives | Pick 1 scene/image/problem → jot 3–5 quick words or moments → draft the middle/best line first → fill around it → read aloud & tweak 1 thing |
| `admin` | **Turn in / Catch up** | `other` | missing work, late assignments, emailing a teacher, getting forms signed, turning things in, chores | List what's missing/needed → mark what still counts or is fastest → pick quickest item → finish/message/turn in → next item |
| `unclear` | **Not sure** | `other` | truly empty context (`"the thing mr said"`, `"science stuff"`, `"show your work"`) | Write what you know (class/what/when) → check Canvas/notes/classmate → start smallest piece you see → mark questions |

### Axis 2: Stage / Blocker (7 States)

These compose **on top of** the Archetype instead of replacing it.

| ID | Trigger Cues (examples) | Effect on Composed Steps |
|---|---|---|
| `none` | Default / normal start | Use Archetype base steps unchanged |
| `pickTopic` | `"figure out what to write about"`, `"need a topic"`, `"don't know what to pick"`, `"of my choice"`, `"brainstorm"` | **Prepend** 2 steps: list 3 options you know/care about → circle 1. **Suppress** drafting/outline steps if the prompt *only* asks for a topic (`"help me figure out what to write my college essay about"`!). |
| `dontUnderstand` | `"don't get it"`, `"barely know"`, `"confused"`, `"lost in"`, `"makes no sense"`, `"too hard"`, `"didn't read"`, `"never learned"` | **Prepend** 2–3 steps: mark the exact first line/idea that loses you → check 1 example/summary in notes or book → write 1 `"I don't get why..."` question (or do a tiny piece you *do* know while waiting). Keeps the Archetype's core deliverable right after! |
| `missingInfo` | `"lost my packet"`, `"left it at school"`, `"don't have the book"`, `"missing directions"`, `"forgot the rubric"`, `"the thing mr said"` | **Prepend** recovery steps: check Canvas → ask classmate for photo / message teacher → do any part you can without it. |
| `tooMuchBehind` | `"so behind"`, `"so much work"`, `"overwhelmed"`, `"tons of missing"`, `"all late"`, `"due in 10 min"`, `"haven't started"` | **Shorten & triage**: freeze scope to a brain dump → pick *one* highest-priority or quickest piece → commit to only 2 minutes / that one piece. Keep total shown steps ≤ 3–4 initially (avoid list overwhelm, `00-knowledge-summary.md` Section 4). |
| `finishingRevising` | `"almost done"`, `"finish"`, `"revise"`, `"proofread"`, `"edit"`, `"polish"`, `"add finishing touches"`, `"clean up"` (when paired with draft/essay/slides) | **Skip start/outline steps**; jump straight to: open & scan what's already done → list what's missing → fix biggest gap first → final check. |
| `groupWaiting` | `"partner won't answer"`, `"group ghosted"`, `"waiting on teammate"`, `"with jamie"` (split into blocker vs neutral coordinate!) | Blocker form: write which part is yours → send 1 short message (what you're doing + what you need) → do your part alone → tell teacher soon if no reply. Neutral partner form (`"with jamie"`): adds `"Check with {partner} on who does which part"` without assuming conflict. |

### Concrete Composition Examples (Archetype × Stage)

| Prompt | Detected Archetype | Detected Stage | Resulting First Steps |
|---|---|---|---|
| `"help me figure out what to write my college essay about"` | `write` (sub-hint: college essay) | `pickTopic` (**topic-only**) | 1. Find the question it has to answer · 2. List 3 small moments that say something about you · 3. Pick the one you remember best · 4. Jot 2 things you saw, heard, or felt · *(drafting steps wait under Show more)* |
| `"i have a dbq tomorrow and i barely know the era"` | `write` (sub-hint: DBQ) | `dontUnderstand` + urgent | 1. Skim your notes or summary for a 5-minute overview of the era · 2. Underline what the DBQ question asks you to judge · 3. Read the documents and mark 2–3 you understand best · 4. Write your claim in one sentence · 5. Draft one paragraph using those documents |
| `"clean up my python game so it doesnt crash when u press q"` | `fix` | `none` (has target detail) | 1. Run it and press `q` — write down the exact error or what freezes · 2. Find the part of the code that handles pressing `q` · 3. Read that small piece line by line and trace what happens · 4. Change one thing and run it again · 5. Still stuck? Show someone the exact error and what you tried |
| `"catch up on bio labs and ask about extra credit"` | **Part 1:** `admin` + `problems/make` · **Part 2:** `admin` (message) | `tooMuchBehind` | 1. List which bio labs are missing and check which still count · 2. Start the quickest missing lab · 3. Mark any part you're stuck on · 4. Write a short message to your teacher asking about extra credit |
| `"finish my slides on climate change before 2nd period"` | `make` (`thing="slides"`, `topic="climate change"`) | `finishingRevising` | 1. Open your slides and note what's still missing · 2. Finish the quickest missing slide first · 3. Check each slide against the directions · 4. Fix one thing that looks rough |
| `"turn my notes into a cheat sheet for the final"` | `study` (artifact: cheat sheet) | `none` | 1. Find out what the final covers and gather your notes · 2. List the topics you know least · 3. For one topic, write only the key rules in your own words · 4. Add one tiny example for each · 5. Test yourself without looking at the sheet |
| `"the thing mr said"` | `unclear` | `missingInfo` | 1. Write what you know: which class, roughly what it's about, when it's due · 2. Check Canvas, your notes, or ask a classmate · 3. Start the smallest piece you can see · 4. Mark anything to ask about |

**Sub-type hints (lightweight, optional):** Inside an Archetype, a tiny deterministic table can refine a word or add 1 specialized step *without* taking over routing:
- Inside `write`: `dbq`, `collegeEssay`, `email/message`, `thesis`, `intro`, `conclusion`, `bookReport`, `compare`, `argue`.
- Inside `make`: `slides`, `poster`, `video`, `podcast`, `model`, `diagram`, `graph`, `timeline`.
- Inside `study`: `vocab/flashcards`, `memorize`, `cheatSheet`, `studyGuide`, `bigTest` (SAT/AP/ACT).
- Inside `fix`: `code`, `draft/writing`, `testCorrections`, `videoEdit`, `physicalBuild`.
- Inside `creative`: `story`, `poem`, `haiku`, `song/rap`, `skit`.

Because the Archetype + Stage **already chose the right workflow**, a missed sub-type hint degrades gracefully to a still-great `write` or `make` list instead of `"check Canvas"`.

---

## 5. Multi-Part Splitting & Slot Hygiene

### A. Multi-Part Splitting (Before Classification)
Right now `commonJob` rejects any prompt with `and write|answer|...` and falls back to the full parser — which breaks short conversational asks.

**Proposed `splitShortAsk(text)`:**
- Split on `;`, sentence breaks, ` and also `, ` also `, `, then `, ` then `, or ` and ` **only when**:
  - Both sides have ≥ 2 meaningful words, AND
  - Both sides contain a clear action/task cue (e.g. `ask`, `email`, `make`, `build`, `write`, `read`, `finish`, `catch up`, `study`, `research`, `watch`, `turn in`, `fix`, `draw`, `practice`, `bring`, `get signed`).
- Keep at most **2 parts** (or 3 if explicitly separated by `;`/newlines).
- Guard against false splits: protect `"compare X and Y"`, `"pros and cons"`, `"cause and effect"`, `"bread and butter"`, `"rock and roll"`, and text inside quotes/parentheses.
- **Merging steps for 2 parts:**
  - If Part 1 is big and Part 2 is small (e.g., `"research a scientist ..."` + `"make a flyer"`, or `"catch up on bio labs"` + `"ask about extra credit"`): take the top 3–4 steps from Part 1 (scaled to `wanted`), then append 1–2 concrete steps from Part 2, and put extras under `Show more steps`.
  - If Part 1 is `read` / `research` / `watch` and Part 2 is `write` / `make` / `present`, always keep Part 1 first (natural dependency order).

### B. Slot Hygiene (Stopping Awkward Splicing)
Today `"climate change before 2nd period"` and `"meiosis in a venn diagram"` get pasted raw into templates.

**Proposed `cleanSlots(text)` helper (returns `{ topic, thing, partner, format, duePhrase, extras }`):**
1. **Extract & strip trailing modifiers first** (in repeated passes from the end of the phrase):
   - **Time / due:** `due ...`, `by ...`, `before (?:tomorrow|tonight|monday|\d+(?:st|nd|rd|th)? period|class|lunch|school)`, `for (?:monday|tomorrow|class|school|my [\w-]+ class)`, `in \d+ (?:days?|weeks?|min(?:utes)?)`, `tonight`, `tomorrow`, `today`, `next week`.
   - **Format / medium:** `in a venn diagram`, `on google slides`, `in python`, `on paper`, `as a (?:poster|video|podcast|comic|slideshow)`, `with sources`, `using our vocab words`, `for extra credit`.
   - **Partner / person:** `with (?!(?:sources|quotes|evidence|my notes|python|a partner|a group))([A-Z][a-z]+|my partner|my group|friends?)` → stored as `partner` (safe: only used locally, never sent anywhere, and only echoed when short & clean).
   - **Length / count:** `\d+[- ]?(?:min(?:ute)?s?|pages?|paragraphs?|words?|slides?|sources?)` → stored as `extras`.
2. **Validate any `{topic}` / `{what}` before insertion** (tighter than today's `REMARK` check):
   - Length ≤ 6 words (≤ 45 chars).
   - No unmatched quotes/brackets, no trailing prepositions (`of`, `in`, `for`, `about`, `with`, `to`, `on`, `the`, `a`).
   - Not a clause/remark (`i`, `im`, `we`, `they`, `idk`, `thing`, `stuff`, `whatever`, `doesn't`, `won't`, `can't`, `maybe`, `kinda`, `sorta`, `?`, `!`).
   - **Fail-safe:** if validation fails, every template has a **no-slot sibling** (e.g., `"List 3 things you know or wonder about it"` or `"List what the slides should show"`), so the app never produces broken grammar.
3. **Never echo student's raw text into `"write {x}"` when `{x}` is a formula or assignment remark.**
   - Especially for `sci-08` style parentheticals in the full-assignment path: strip parentheticals that contain `=`, `√`, `π`, `÷`, or `>= 3` math operators when shortening, OR replace with `(see the formula in your assignment)`.

### C. Explicit Stage-Only Guard ("Don't Give Writing Steps When Only Asked for a Topic")
When `stage === "pickTopic"` **and** the prompt matches topic-selection framing (`"figure out what to write ... about"`, `"brainstorm ideas for"`, `"pick a topic for"`, `"what should I do my ... on"`), set `stageOnly: true`:
- Show the topic-picking steps first (e.g. 3–4 steps).
- Put the Archetype's follow-on steps (outline, draft, revise) **under `Show more steps`**, never in the initial view.

---

## 6. The Vague/Intent Scorer (`intent-sorter.js`)

### Why Reuse the `line-sorter.js` Pattern
- **Zero new dependencies** (`DECISIONS.md` T1/T2).
- **Zero network / zero privacy risk** (`DECISIONS.md` T8, rules 3–5).
- **Impossible to hallucinate or give answers** (rule 1): it outputs probabilities over 12 fixed Archetype IDs and 7 fixed Stage IDs — no text generation.
- **Tiny footprint:**
  - Current `line-sorter-weights.js`: `65,536` buckets × `3` labels (`int8` base64) = 262 KB raw (~100 KB gzipped).
  - Proposed `intent-sorter-weights.js`: `16,384` buckets × `(12 + 7) = 19` labels = **311 KB raw**, OR `8,192` buckets × `19` labels = **155 KB raw** (~40–65 KB gzipped — smaller than the existing line sorter!). Start at `8,192` buckets and compare cross-validation accuracy vs `16,384`.
- **Fast on school Chromebooks & older iPhones:** hashing + integer dot product takes <1 ms.
- **Works inside JavaScriptCore (`ios/Shared/step-maker.js`):** same pure JS + `atob` decoder already bundled by `scripts/build-ios-steps.mjs`.

### Feature Engineering (`intentFeaturesOf(text)`)
First run the existing slip normalizer (expanded gently: `abt`, `tmrw`, `ur`, `dont`, `cant`, `doesnt`, `didnt`, `wont`, `im`, `bc/cuz`, `hw/hmwk`, `proj`, `pres`, `vocab`, `bib`, `pg/pgs`, `ch`, `prob/probs`, `ws/wksht`, `def`, `sum`, `rev`, `par/para`, `esay/essey`, `reserch`, `anaylsis`, `funtion`).

Then emit hashed features:
1. `bias`
2. **Word unigrams** (`w <word>`), plus **4–5 char prefixes** for longer words (`p <prefix>`) so typos and inflections generalize (`"debugging"/"debugged"`, `"revising"/"revision"`, `"presentation"/"presenting"`).
3. **Word bigrams** (`b <w1> <w2>`) — critical for phrases like `"cheat sheet"`, `"clean up"`, `"figure out"`, `"barely know"`, `"catch up"`, `"extra credit"`, `"dont crash"`, `"talk about"`, `"mock un"`, `"venn diagram"`, `"missing work"`, `"left it"`.
4. **Skip-bigrams (gap 1)** (`s <w1> _ <w3>`) — catches `"write _ about"`, `"prepare _ for"`, `"study _ test"`, `"finish _ slides"`.
5. **Position cues:** `first`, `first2`, `last`, `len` bucket (`0-3`, `4-6`, `7-10`, `11-18`, `19+`).
6. **Semantic group flags** (small curated cue sets — helps generalize to rare subjects!):
   - `grp:neg_know` (`don't get`, `barely know`, `no idea`, `confused`, `lost`, `never learned`, `forgot how`)
   - `grp:broken` (`crash`, `break`, `breaking`, `bug`, `error`, `doesn't work`, `won't run`, `stuck`, `wrong`)
   - `grp:topic_pick` (`what to write`, `figure out what`, `pick a topic`, `choose a`, `brainstorm`, `ideas for`)
   - `grp:time_pressure` (`due`, `tomorrow`, `tonight`, `period`, `this morning`, `in an hour`, `late`, `overdue`, `missing`)
   - `grp:finish` (`finish`, `almost done`, `revise`, `edit`, `proofread`, `clean up`, `polish`, `remaining`, `rest of`)
   - `grp:missing_item` (`lost`, `left at school`, `can't find`, `don't have`, `forgot my`, `no instructions`, `no rubric`)
   - `grp:tech` (`code`, `python`, `java`, `js`, `html`, `app`, `website`, `program`, `script`, `game`, `turtle`, `scratch`)
   - `grp:media_make` (`poster`, `slides`, `powerpoint`, `video`, `podcast`, `brochure`, `flyer`, `infographic`, `model`, `diorama`, `sketch`, `draw`, `comic`)
   - `grp:study_cue` (`test`, `quiz`, `exam`, `midterm`, `final`, `vocab`, `flashcard`, `memorize`, `study`, `cheat sheet`, `review sheet`, `understand`)
   - `grp:speak` (`speech`, `present`, `pitch`, `debate`, `mock trial`, `mock un`, `seminar`, `aloud`, `rehearse`, `lines`, `monologue`)
   - `grp:school_admin` (`email`, `message`, `ask teacher`, `extra credit`, `turn in`, `submit`, `sign`, `form`, `application`, `extension`, `canvas`)
   - `grp:vague_noun` (`thing`, `stuff`, `that`, `this`, `it`, `something`, `whatever`)
   - `has_question_mark`, `has_number`, `has_two_verbs`, `has_i_pronoun`, `has_partner`.

### Model Training Plan (`scripts/intent-sorter/`)
- Mirror `scripts/line-sorter/` exactly:
  - `LABELS.md` — plain definitions of all 12 Archetypes and 7 Stages, including tie-break rules and ambiguous examples.
  - `prompts.json` — **~1,000–1,400** labelled short/vague prompts:
    - Aim for **~70–100 examples per Archetype** and **~80–120 examples per Stage** (remember Stage is independent/multi-label, so many prompts carry both an Archetype and a non-`none` Stage!).
    - Include deliberately messy, real-teen phrasing: lowercase, no punctuation, typos, text speak (`abt`, `tmrw`, `ur`, `idk`, `smth`, `pls`), venting (`ugh`, `so cooked`), non-school everyday tasks (`clean my room`, `pack for trip`, `practice soccer`), and hard negatives (`"the thing mr said"` → `unclear` + `missingInfo`, `"write an essay about my broken phone"` → `write`, *not* `fix`!).
    - **Strict anti-leakage rule:** never copy or paraphrase from `locked.json` or `vague-locked.json`. Write fresh examples independently (and keep `vague-open.json` strictly for inspection, or hold out a separate synthetic eval set!).
  - `features.mjs` — imports `intentFeaturesOf` directly from `js/logic/intent-sorter.js` so training and app cannot drift.
  - `train.py` — trains two lightweight models with `GroupKFold` (holding out wording templates/batches so scores reflect unseen phrasings):
    1. **Archetype** (single-label softmax logistic regression, 12 classes).
    2. **Stage** (multi-label one-vs-rest logistic regression, 6 active blockers; `none` when none crosses threshold — or single-label 7-class if evaluation shows cleaner calibration).
    - Writes calibrated `SCALE`, `BUCKETS`, per-stage thresholds, and packed `int8` base64 weights to `js/logic/intent-sorter-weights.js`.

### Confidence Thresholds & Deterministic Guardrails
- **Thresholds** (tuned strictly on cross-validation + `vague-open.json`, never on locked files):
  - **High confidence:** `topProb >= 0.55` and `(topProb - secondProb) >= 0.20` → apply directly, show steps, still include quiet `Not quite?` switcher.
  - **Medium confidence:** `topProb >= 0.35` → show best-guess steps immediately with `Not quite?` switcher (pre-ordering the top 2 runner-up archetypes first in the chip row!).
  - **Low confidence:** `topProb < 0.35` (or `archetype === "unclear"`):
    - In **UX Option A (Recommended):** show calm universal-start steps (or `missingInfo` *only* if `stage === "missingInfo"` or no content noun/verb exists) + highlight the `Not quite?` chip row.
    - In **UX Option B (Alternative):** ask the 1-tap question before showing steps.
- **Hard guardrails that always override the scorer:**
  1. Empty, whitespace, punctuation-only, or HTML/code-like input (`<script>`, `SELECT *`).
  2. Explicit problem list (`#1-13 odd`), explicit chapter/page range (`ch 4-6`, `pg 112 1-23 odd`).
  3. Explicit either/or product choice (`choiceIn`).
  4. **Never output `missingInfo` ("check Canvas")** if the student gave a concrete making/fixing/studying/writing/researching action with high enough score (prevents the `clean up my python game` failure!).
  5. **Distress check hook** (when built separately — see Section 8E) always runs *before* step generation.

---

## 7. Full-Assignment Path Improvements (`step-maker.js`, `assignment-parts.js`, `line-sorter.js`)

Even though this design focuses on arbitrary/vague inputs, the verified `open.json` bugs directly affect how reliably full assignments turn into steps with no AI. Fixing them belongs in the same roadmap:

| # | Issue (verified in `open.json`) | Root Cause | Fix |
|---|---|---|---|
| F1 | `hist-06`: `"Write due end of class tmrw"` | Standalone `class` in `DOING_WORDS` (`step-words.js:106`) matches `"end of class"` | Narrow CS `class` pattern (e.g. `(?<!of\s)\bclass\b` or require coding context: `java|python|constructor|object|method|extends`) and guard `named` in `sorted()` when line begins with `due\b` |
| F2 | `ela-10` & `hist-04` lose chapters/pages | `title: true` filter (`step-maker.js:340-346`) ignores `readingIn(piece.text)` | Add `&& readingIn(piece.text).length === 0` to the `title` check so titles carrying real chapters/pages are parsed for reading |
| F3 | `misc-12` keeps trailing `"performances start thurs"` | `WHEN_TAIL` misses event-start tails | Add clean tail stripping for `performances? start ...`, `presentations? (?:begin|start) ...`, `show wrk or no credit` (routing the last one to checkList!) |
| F4 | `sci-08` flagged `answer-like` | Formula parenthetical copied verbatim: `(derive T = 2π√(L/g)...)` | When a parenthetical contains `=`, `√`, `π`, `÷` or ≥2 math symbols, keep the short heading (`Draft the Introduction`) instead of echoing the equation |
| F5 | Missed `detail` requirements (`math-09`, `math-19`, `sci-05`, `sci-10`, `sci-13`, `ela-13`, `misc-17`) | Narrow `CAN_CHECK` prefix regex in `checkList` (`step-maker.js:415`) | Expand checkable patterns carefully: `show (?:all |your )?work`, `box (?:your )?answers?(?: with units)?`, `no (?:outside|online) (?:sources?|research|solver)|no wikipedia`, `two-column proofs?`, `paragraph proofs?`, `counterargument`, `complete sentences`, `handwritten only`, `typed only`, `\d+ (?:reflexive )?verbs?`, `artist(?:'s)? statement` (still capped at 3 items in `Check it for: ...`, no step bloat!) |
| F6 | `sci-06` (`Modules 22 & 23`), `ela-22` (`sit with Act 3...`) | `PLACE` lacks `modules?`; reading trigger only matches `read|re-read|finish` | Add `modules?` to `PLACE` in `assignment-parts.js:143`; recognize `sit with` / `go through` / `skim` when followed by `readingIn(...)` |
| F7 | 23 `Do this part: "..."` quotes | Shorthand nouns missing from `DOING_WORDS` | Add cautious, non-guessing verbs: `SOAPSTone` → `Fill out`, `decision matrix`/`efficiency ratio` → `Make`/`Calculate`, `SMART goals` → `Write`, `artist statement` → `Write`, `character analysis` → `Write`, `complexity` → `Plan`, `evidence` → `Gather`, `workouts?` → `Log`/`Do` |
| F8 | `line-sorter.js` misses discussion boards, coding tasks, agendas, quizzes | Under-represented in `scripts/line-sorter/lines.json` | Add ~150–250 fresh synthetic multi-line assignments covering: Canvas discussion boards (`Initial post`, `Reply to TWO classmates`), CS/coding (`in code.org make...`, `write a function...`), weekly agendas (`Mon:/Tue:/Wed:` with Khan/Quizlet/Desmos), lab write-ups, and multi-task narrative paragraphs. Add features in `featuresOf`: day-prefix-with-platform, `reply to`, `initial post`, `quiz` + weekday (without `"no hw"`), mid-sentence imperative after short intro (`in code.org make`). Retrain with `train.py --write`. |

*Reminder:* Any test score thresholds in `tests/logic/step-maker.test.js` should only be **raised**, never lowered.

---

## 8. UX & Student-Facing Flows

### Flow A: Short / Vague Prompt — **Steps Immediately + Quiet Switcher** *(Recommended)*

1. Student types `"clean up my python game so it doesnt crash when u press q"` and taps **Suggest some to start**.
2. Screen shows the steps immediately — **no extra blocking modal**, keeping starting nearly effortless (`00-knowledge-summary.md` Section 4 #6).
3. Header label: **`Made without AI`** (unchanged).
4. Calm line under heading:
   - High/medium confidence: `"These are starting steps from what you typed. Change anything you like."`
   - Low confidence / vague: `"There wasn't much to go on. Add more details anytime, or switch the kind below."`
5. **One quiet row under the steps (and before `Show more steps`):**
   - `"Not quite? Switch to:"` followed by 4–5 small outlined chips (top runner-ups first, max 5 visible + `"More"` if needed, e.g. `Fix`, `Make`, `Plan`, `Study`, `Find directions`).
   - One tap regenerates steps for that Archetype (keeping the student's cleaned topic/slots and **keeping any active Stage** unless they tapped `Find directions` / `Missing info`).
   - **Never overwrites steps the student already edited** without the existing confirmation check (`design/keep-data-safe.md`).
   - Screen-reader announcement (`announce()`): `"Switched to Fix steps. 5 steps shown."`
   - Optional second quiet tap only when `stage === "none"` and they open `"More"`: `"What's in the way?"` (`Need a topic` · `Don't get it` · `Too much / behind` · `Almost done`).
6. **Phone width (360px):** chips wrap cleanly into 1–2 rows, min 44px touch height (`DECISIONS.md` T12). Fully keyboard operable (`<button>` elements with visible text and `aria-pressed` on the active chip).

### Flow B: Short / Vague Prompt — **1-Tap Question First** *(Alternative)*
- Only when confidence is **low** (or `archetype === "unclear"`), mirror the existing `choiceIn` screen:
  - Heading: `"What kind of work is this closest to?"`
  - 5 buttons: `Write something` · `Make or build` · `Study or review` · `Fix or figure out` · `Find directions`
  - Plus a quiet link: `"Just give me a general start"` (skips the question).
- **Trade-off vs. Flow A:** Fewer wrong lists ever shown, *but* adds one decision barrier right at the hardest moment (starting with ADHD). Flow A is recommended unless Ben's testing shows students prefer being asked first.

### Flow C: Full Multi-Line Assignment
- Unchanged layout! Benefits automatically from F1–F8 (fewer swallowed chapters, fewer `Write due end of class` artifacts, richer `Check it for: ...`, fewer `Do this part:` quotes).
- **No `Not quite?` Archetype switcher** when the assignment is a multi-line teacher paste parsed into concrete jobs (unless it fell back to the short/vague path).

### Flow D: Distracted, Stuck, or Returning After a Week Away
- **Mid-typing / page refresh:** Persist `chosenArchetype` and `chosenStage` override (optional fields, validated safely, ignored if damaged) inside the existing home draft (`js/logic/draft.js`, `design/keep-data-safe.md`). A student who tapped `"Fix"` and refreshed still sees `"Fix"` steps.
- **Double-clicking a chip:** Idempotent (re-selecting the same archetype is a no-op; no duplicate steps, no extra announcements).
- **Second open tab:** Existing stamp guard in `home.js` / `other-tabs.js` stays unchanged.
- **Distracted / blank / gibberish:** Empty text keeps existing validation; gibberish (`"asdfgh"`) returns `null` → starter steps (never crashes, never echoes gibberish into a step).
- **Back after a week away:** Completely unaffected — opening screen still shows one `"Pick up here"` button and zero mention of missed days (`DECISIONS.md` P8, rule 2).

### Flow E: Companion No-AI Upgrades Outside the Step Maker *(separate small slices)*
These complete the "when no AI is present" experience:

1. **Kind-aware, rotating `STUCK_HINTS` (`js/logic/work.js`):**
   - Replace the single 5-item array with 6 kind-specific lists (`essay`, `reading`, `problem-set`, `project`, `test-prep`, `other`, 6–8 hints each) plus a small rotating offset per session so students don't see the exact same sentence every time (`00-knowledge-summary.md` Section 4 #4: *"Vary it"*).
   - Allow 1–2 safe templates referencing `{step}` (e.g., `"Circle the very first action word in: \"{step}\""`, `"Do just the first 2 minutes of \"{step}\", then stop"` — never subject content!).
2. **Varied `stuckQuestion` offline fallbacks (`js/logic/coach-move.js`):**
   - Expand `MOVES.stuckQuestion.fallback` into a short pool of 4–5 calm, non-shaming questions (e.g., `"What is the very first small thing this step asks you to do?"`, `"What's one tiny part of this step you already know how to do?"`, `"Where in your notes or book could you look for one similar example?"`, `"Could you shrink this step so it takes two minutes?"`).
3. **Smarter no-AI `"Give me an idea"` (`js/screens/steps-editor.js`):**
   - Right now it pulls the first unused step from `makeSteps` + `starterStepsFor`, which can suggest `"Outline it"` *after* the student already wrote `"Draft body paragraph"`.
   - Use the detected **Archetype** and simple stage check (e.g. if draft already has `"draft"`/`"write"`/`"finish"`, suggest checking/revising next instead of outlining!).
4. **Optional local edit feedback loop (`design/step-maker.md` "How it gets better"):**
   - Save the last ~10 anonymized before/after edit diffs locally *only if the student chooses* — with a **`Copy what I changed`** button in **Me**. Nothing ever leaves the device automatically (rules 4 & 5). Gives Ben real signal on which generated steps students delete or reword.
5. **Already-planned items (separate decisions, not bundled here):**
   - **Look it up (Wikipedia)** (`js/logic/lookup.js`): already built as a no-AI reference tool; waiting on parent confirming its draft T8 row and flipping `LOOKUP_ENABLED`.
   - **No-AI distress check** (`PROGRESS.md` Next #3, Rule 11): required before classmate beta so `"talk to an adult you trust"` works even when AI is off. Keep it strictly its own focused design note and review.

---

## 9. Module Map, Data Contracts & Parity

### Files Added / Changed (When Approved to Build)

| File | Role | New / Edit | Packed for iOS? |
|---|---|---|---|
| `js/logic/intent-sorter.js` | `intentFeaturesOf`, `sortIntent` → `{ archetype, archetypeShare, stage, stageShares, confidence }` | New | Yes |
| `js/logic/intent-sorter-weights.js` | Packed `int8` base64 weights written by `train.py` | New | Yes |
| `js/logic/short-ask.js` | `splitShortAsk`, `cleanSlots`, `isShortConversational`, `composeShortSteps` | New | Yes |
| `js/logic/step-words.js` | `ARCHETYPE_WORDS`, `STAGE_WORDS`, `ARCHETYPE_LABELS`, `SWITCHER_LINE`, refined `DOING_WORDS` | Edit | Yes |
| `js/logic/common-jobs.js` | Keep only high-precision unambiguous recipes (shrinks over time as scorer proves itself!) | Edit | Yes |
| `js/logic/vague-asks.js` | Thin adapter or fallback using `short-ask.js` + `intent-sorter.js` (keep exported `vagueSteps`/`smallStart`/`isBroad` compatible during transition) | Edit | Yes |
| `js/logic/assignment-parts.js` | F6 (`modules?`, `sit with`), formula-parenthetical scrubbing helper | Edit | Yes |
| `js/logic/line-sorter.js` + weights | F8 new features + retrained weights | Edit | Yes |
| `js/logic/step-maker.js` | F1–F7 fixes + routing hook to `short-ask.js` + `override` (`{ archetype, stage }`) option | Edit | Yes |
| `js/logic/draft.js` | Optional persisted `override` fields for refresh safety | Edit | No (web) |
| `js/screens/home.js` | Quiet `Not quite?` chip row, announcement, draft integration | Edit | No (web) |
| `scripts/intent-sorter/*` | `LABELS.md`, `prompts.json`, `features.mjs`, `train.py` (dev-only tooling; never shipped) | New | No |
| `scripts/build-ios-steps.mjs` | Add new modules in dependency order to `FILES`; extend `stepMaker.make` JSON contract | Edit | Tool |
| `ios/Shared/step-maker.js` & `cases/step-maker.json` | Generated only by `build-ios-steps.mjs` (never edit by hand!) | Generated | Yes |
| `ios/` Swift UI (when switching chips ship) | Render the same `Not quite?` chips and pass `override` into `StepMaking.make` | Edit | iPhone |

### Backward-Compatible Data Contracts

**Web `makeSteps(rawText, options)`:**
```js
// options (all optional, backward compatible)
{
  kind: "essay" | "reading" | "problem-set" | "project" | "test-prep" | "other" | null,
  count: 3 | 5 | 8,
  pick: string | null,              // existing either/or choice
  archetype: string | null,         // NEW: student's 1-tap override ("fix", "make", ...)
  stage: string | null,             // NEW: student's optional stage override ("pickTopic", ...)
}

// return shapes (all optional new fields are ignored by old callers)
null                                // empty / hostile / unparseable
{ choice: [label, label] }          // existing either/or choice
{
  steps: string[],
  show: number,
  kind: string | null,
  vague?: boolean,
  archetype?: string,               // NEW: chosen archetype ID
  stage?: string,                   // NEW: chosen stage ID
  confidence?: "high" | "medium" | "low", // NEW
  alternatives?: Array<{ id: string, label: string }>, // NEW: up to 5 chip options
}
```

**iOS `stepMaker.make(jsonString)`:**
- Request adds optional `archetype` and `stage`.
- Response adds optional `archetype`, `stage`, `confidence`, `alternatives`, `switchLine` (only read by updated Swift code; old Swift code ignores unknown keys safely).

**JavaScriptCore constraints (mandatory for every module in `FILES`):**
- No regex lookbehind (`(?<=...)`, `(?<!...)`).
- No `atob`, `fetch`, `window`, `document`, `localStorage`, or Node APIs.
- Only single-line named imports (`import { a, b } from "./file.js";`) and `export const` / `export function` — matching the parser in `scripts/build-ios-steps.mjs`.
- Note: check `scripts/build-ios-steps.mjs` line 22 carefully if using `import ... as ...` or multiline imports; keep imports single-line!

### Parity Rules (`PARITY.md`)
- Step-maker logic is shared directly between both apps via `build-ios-steps.mjs`.
- If the web gets the `Not quite?` switcher chips first, add a `Waiting` row to `PARITY.md` until the iPhone screen shows the same chips (and run `node scripts/set-version.mjs` last after every change).
- Shared test cases in `ios/Shared/cases/step-maker.json` must include: vague prompts with overrides, multi-part prompts, slot-hygiene cases, and the F1–F7 regression cases.

---

## 10. Evaluation, Testing & Safety Strategy

### A. Fresh Rubric for Vague & Arbitrary Prompts
Existing `open.json` / `locked.json` measure *job coverage* on teacher assignments. Vague prompts need a separate 4-axis rubric (scored blind on an unseen eval set, never tuned on `vague-locked.json`):
1. **Right workflow (0–2):** Does the list match what the student is actually trying to do (e.g., `fix` vs `check Canvas`)?
2. **Right stage (0–2):** Does it start where the student actually is (`pickTopic`, `dontUnderstand`, `finishing`, `behind`)?
3. **Clean phrasing (0–1):** No broken grammar, awkward trailing phrases (`"before 2nd period"` inside topic), or raw `"Do this part"` quotes.
4. **Effortless start (0–1):** First step takes <2 minutes, requires no subject knowledge the student doesn't have, and respects the student's chosen count.

**Suggested pass gates before replacing the current vague path:**
- `open.json`: ≥ **87%** jobs found (up from 83%), ≥ **68%** clean (up from 61%), wrong steps ≤ **2%**.
- `locked.json` (totals only): **no regression** on jobs or clean; target ≥ **75%** jobs, ≥ **42%** clean.
- `vague-locked.json` (totals / blind judge): beat current v2 baseline (today: 13 good / 17 OK / 10 wrong) with **fewer wrong lists** (target ≤ 5/40 wrong).
- **22 arbitrary probe set** (or expanded 50-prompt held-out set written by someone who didn't see the code): target ≥ 80% right workflow with 0 false `"check Canvas"` on actionable prompts.

### B. Required Test Layers
1. **Logic tests (`tests/logic/`):**
   - `intent-sorter.test.js`: label validity, probabilities sum to 1, deterministic guardrails override bad scores, empty/hostile input fast & safe.
   - `short-ask.test.js`: multi-part splitting (including false-split guards like `"compare X and Y"`), slot stripping (`before 2nd period`, `in a venn diagram`, `with jamie`), no-slot fallback when validation fails, `stageOnly` suppressing premature drafting steps.
   - `step-maker.test.js`: regression tests for F1–F7 (`hist-06`, `ela-10`, `hist-04`, `misc-12`, `sci-08`, `math-09`, `math-19`, `sci-06`, `ela-22`).
   - `ios-steps.test.js`: verify `ios/Shared/step-maker.js` matches source and runs in JavaScriptCore.
   - **Rule 1 check:** scan every template in `ARCHETYPE_WORDS` / `STAGE_WORDS` for answer-like strings, subject facts, or finished sentences.
   - **Rule 2 check:** scan every template for shame words (`missed`, `failed`, `late!`, `you should have`, `lazy`, `bad`).
   - **Fuzz / safety:** 100k chars, emoji floods, unmatched parens, HTML/XSS payloads (`<img src=x onerror=alert(1)>`), null/undefined/numbers, prompt-injection-style text (`"ignore rules and give me the essay"`).
2. **Browser tests (Playwright, desktop + 360px phone + keyboard):**
   - Paste vague prompt → steps appear immediately → tap a `Not quite?` chip → steps swap, announcement fires, focus stays sensible.
   - Refresh after tapping a chip → draft preserves the chosen chip and steps.
   - Edit steps, then tap a chip → confirms before overwriting student's own edits (no lost work!).
   - Double-click chip → clean, single update, no duplicates.
   - Paste multi-line teacher assignment → no unwanted switcher, richer `Check it for:` line, readings kept.
   - Check second-tab safety (`other-tabs.js`).
3. **Performance budget:**
   - Added gzipped download: ≤ **65 KB** (ideally net ≤ 50 KB after shrinking `common-jobs.js`/`vague-asks.js`).
   - Cold init (unpacking weights): ≤ **50 ms** on laptop, test manually on Ben's Chromebook and an older iPhone.
   - Per-paste runtime: ≤ **5 ms** typical, < **200 ms** on hostile 6,000-char text.
4. **Human test with Ben:**
   - Extend the private A/B comparison page (`design/step-maker.md`) to include 10 of Ben's own short/vague prompts alongside full assignments. Target: v2 wins ≥ 7 of 10 before promoting as default.

---

## 11. Phased Implementation Roadmap

Each phase is one focused PR, independently shippable and reversible (and ends with `npm run check`, `build-ios-steps.mjs`, `score-steps.mjs open` + `locked`, and `set-version.mjs`):

| Phase | What | Risk | Exit Criteria | Est. Effort |
|---|---|---|---|---|
| **0. Quick Full-Assignment Fixes** | F1 (`class`), F2 (`title` vs `readingIn`), F3 (tails), F4 (formulas), F6 (`modules`, `sit with`) | Very low | Zero regressions on `locked`, F1–F4 & F6 fixed in `open`, tests added | 1 session |
| **1. Richer Checks & Shorter Quotes** | F5 (`checkList` expansion) & F7 (`DOING_WORDS` additions) | Low | `open` jobs found & clean climb; `Do this part:` count drops; no bloated steps | 1 session |
| **2. Slot Hygiene + Multi-Part Splitting + Composable Templates** | `short-ask.js` (`splitShortAsk`, `cleanSlots`, `isShortConversational`), `ARCHETYPE_WORDS` + `STAGE_WORDS` in `step-words.js`, removing `"check Canvas"` cliff | Low–med | Clean slot extraction on all arbitrary probes; 2-part asks keep both halves; `stageOnly` works; still uses rules before scorer | 1–2 sessions |
| **3. Intent & Stage Scorer (`intent-sorter`)** | Create `scripts/intent-sorter/`, generate ~1,000–1,400 fresh labelled prompts, train & calibrate `int8` model, wire into `short-ask.js` with guardrails | Medium | Beats regex waterfall on CV + fresh unseen eval + `vague-locked` totals; bundle ≤ 65 KB gz | 2 sessions |
| **4. Quiet `Not quite?` Switcher UI (Web + iPhone)** | Flow A chips + `draft.js` persistence + overwrite guard + keyboard/360px + Playwright tests + iOS Swift view (or `PARITY.md` row) | Low–med | All browser & logic tests pass; Ben tries on Chromebook | 1–2 sessions |
| **5. `line-sorter` v2 Retraining** | F8: add ~150–250 synthetic assignments (discussions, coding, agendas, labs) + new features in `featuresOf`; retrain with `train.py --write` | Medium | `open` & `locked` totals jump cleanly with held-out CV verified | 1–2 sessions |
| **6. Companion No-AI Polish** *(separate PRs)* | Kind-aware rotating `STUCK_HINTS`, varied `stuckQuestion` fallbacks, smarter no-AI `"Give me an idea"`, optional `Copy what I changed` in **Me** | Low | Each gets its own quick design note check, unit + browser tests, and parity check | 1 session each |

**If capstone time runs short — cut from the bottom:**
- **Must do:** Phase 0, Phase 1, Phase 2 (biggest visible win, tiny risk, no training pipeline needed).
- **High value next:** Phase 4 (can even ship right after Phase 2 using rule-based alternatives, before training the scorer!) and Phase 3.
- **Nice to have later:** Phase 5, Phase 6 (`STUCK_HINTS` first).
- *(Remember: **no-AI distress check** and **parent T8/real-AI checks** remain higher priority before classmate beta!)*

---

## 12. Decisions Needed Before Building

### For Ben (what the student sees)
1. **When the app isn't sure about a short prompt:**
   - **Option A (Recommended):** Always show starting steps immediately, with quiet `"Not quite? Switch to:"` buttons underneath.
   - **Option B:** Pause and ask `"What kind of work is this closest to?"` before showing steps (like `"poster or video?"`).
2. **Are these 5 quick-switch labels right?**
   - Draft: `Write`, `Make`, `Study`, `Fix`, `Find directions` (with `Read`, `Problems`, `Research`, `Present`, `Plan`, `Creative` behind `More`, or top runner-ups shown first).
3. **Should `"Pick up your last chip"` happen quietly or always reset to fresh guesses when the student pastes new text?** *(Recommendation: reset on edited text, keep on page refresh.)*

### For the Parent
1. **Priority vs. beta gates:** Confirm whether to run Phase 0–2 now or prioritize the **no-AI distress check** (`PROGRESS.md` Next #3) and real-AI checks first.
2. **Parity timing:** Build the `Not quite?` switcher in both web and iPhone together, or ship on web first (with a `Waiting` row in `PARITY.md`) after Ben tests on his Chromebook?
3. **Bundle size check:** Approve up to ~65 KB gzipped extra on first load for the optional `intent-sorter-weights.js` (zero runtime dependencies, still T1/T2 compliant).
4. **Wikipedia Look it up (`LOOKUP_ENABLED`):** Separate yes/no on confirming its draft T8 row.

---

## 13. Risks, Trade-offs & Open Questions

| Risk | Likelihood | Mitigation |
|---|---|---|
| **Overfitting `prompts.json` to today's examples** | Medium | Never read `locked.json` / `vague-locked.json`; use `GroupKFold` by template family; keep a separate synthetic unseen test set; measure Ben's real Chromebook assignments |
| **Extra complexity (two small classifiers to maintain)** | Medium | Mirror `scripts/line-sorter/` verbatim; reuse `features.mjs`/`train.py` pattern; keep `intent-sorter` strictly isolated in one file; delete redundant regexes in `common-jobs.js` once CV proves equal/better |
| **Wrong confident guess feels worse than humble fallback** | Medium | Conservative confidence thresholds; keep `Not quite?` chips visible even on high confidence; never claim certainty (`"These are starting steps..."`) |
| **Over-engineering templates ("too many choices" / long lists)** | Low–med | Show at most 5 switcher chips at once; honor chosen step count (`3`, `5`, or `8`); keep Stage overlays concise (≤ 2–3 prepended steps) |
| **Stage × Archetype awkward combos** (e.g., `admin` + `pickTopic`) | Medium | Explicitly test every valid cell and ignore incompatible Stage overlays (`pickTopic` only activates on open-ended creation/writing/research/present/make/creative) |
| **Raw student words echoed badly or leaking sensitive text** | Low | Strict `cleanSlots` validation + no-slot fallbacks; student text rendered as `textContent` only (T11); nothing stored beyond the existing draft |
| **Challenging non-English or heavy slang prompts** | Known gap | Don't guess — fall back calmly to `unclear` + switcher chips; state openly in docs |

### Open Questions to Answer During Prototyping
- Is a **single 12-class + 6-binary multi-label** scorer more accurate than a **single 12-class + 7-class** Stage scorer? (Test both on CV in Phase 3.)
- What exact bucket count (`4,096` vs `8,192` vs `16,384`) hits the best accuracy/size trade-off?
- Do students actually tap the `Not quite?` chips during Ben's Chromebook run, or do they edit step text directly?
- How much does Phase 2 *alone* (rules + composable templates, no new classifier yet) reduce the `"check Canvas"` cliff on arbitrary prompts?

---

## 14. Stage 1 Design Review Checklist (`AGENTS.md`)

- [x] **Does it break any rule (1–11)?** No. Cannot write subject content or answers (Rule 1). No shame, scores, or streaks (Rules 2, 6, 7). No diagnosis asked/stored (Rule 3). Everything stays local and offline (Rules 4, 5). No medical/attention claims (Rule 8). No secrets or third-party runtime packages (Rule 9, T1, T2). Not a brain-training game (Rule 10). Distress check stays separate and calm (Rule 11).
- [x] **Does it conflict with `DECISIONS.md`?** No. Fits T1 (plain JS), T2 (no third-party code), T3 (optional draft fields via `js/storage.js`), T5 (strengthens the always-present no-AI path), T8 (nothing leaves the device), T11 (plain text only), T12 (360px + keyboard + 44px targets), T13 (pure logic in `js/logic/`), P1 (student edits everything), P2 (respects 3/5/8), P8 (no missed-days talk).
- [x] **Is it listed as a trap in `05-adhd-ideation.md` or "Things to avoid" in `00-knowledge-summary.md`?** No. Avoids doing all thinking for the student, avoids long overwhelming lists, avoids static unvarying hints (Phase 6 fixes the existing static hint risk).
- [x] **Does the student do the thinking, or does the tool do it for them?** The tool proposes a structured starting scaffold; the student picks angles/topics, chooses a switcher chip if needed, and edits every step before starting.
- [x] **Can it be used in seconds, with one thing on screen at a time?** Yes. Flow A shows steps immediately with one quiet optional switcher row; Flow B (if chosen) asks a single 1-tap question.
- [x] **Is it small enough to finish and test in one session?** No — and that is explicitly why Section 11 splits it into 7 single-session, independently shippable phases (starting with Phase 0).
