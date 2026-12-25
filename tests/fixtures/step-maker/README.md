# Test assignments for the step maker

`open.json`: 98 cases to read and learn from. `locked.json`: 50 cases that nobody may read or fix one by one; only the totals are shown (`design/step-maker.md`, "How it is tested"). All are made up, written by AI agents that had not seen the code. No real student or teacher is in them.

One case per line:
- `id`, `set`
- `text`: what the student pastes. `kind`: the kind button, or null. `count`: 3, 5 or 8 steps.
- `cover`: the jobs a good list must include. A job counts as found when the steps contain any of the words in `any`.
- `never`: words that must not appear in the steps.
- `choice`: true when the app should ask which kind of work the student is doing.
- `unsure_ok`: true when falling back to the starter steps is fine.

When you add real assignments, take out names, class links and anything else that points to a person. This repository is public.

`vague-open.json` and `vague-locked.json`: 40 very short, unspecific asks each (`id`, `text`), with slips left in on purpose. The same rule holds: nobody reads the locked file.
