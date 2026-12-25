# Keeping the student's data safe (2026-12-02)

Basis: the parent's request: "to me the big deal is people not losing data", then "students are unlikely to remember to save/restore", then "go build those items". Design judgment, to be tested on real devices. What the browsers do is from MDN's page on storage quotas and eviction, MDN's `StorageManager.persist()`, and WebKit's tracking-prevention blog post (read 2026-12-02); Safari's behavior has not been tried on a real iPhone here.

## The risk
All of a student's data is in one browser's storage, under one web address. It is lost when: Safari clears a website's saved data after about 7 days of Safari use without a visit to that site; a browser clears storage under pressure or on request; the student opens the app at a different address (`www.cih.com` vs `cih.com`, `http` vs `https`, a different port); or they move to another browser or device. Chrome's own research (MDN) says data from sites used regularly is very rarely deleted. A Home Screen web app on iOS has its own usage counter and is not expected to lose data (WebKit).

## What was built
1. **Ask the browser to keep the data** (`js/keep-data.js`, called from `js/app.js`). Every time the app starts it calls `navigator.storage.persist()` (secure pages only; widely available since 2021). Chrome, Edge and Safari answer by themselves from how the site has been used, with no popup, and an early "no" does not stop a later "yes". Firefox shows the student a popup, so there it is only asked when the student presses **Ask my browser to keep my data** in Me. If the browser has no storage manager nothing happens.
2. **Me shows the answer** (a new **Keep my steps safe** section, `js/screens/me.js`): one calm line saying whether the browser has agreed to keep the data, one line about adding the app to the home screen, and a reminder that a saved copy is the one sure way. No red, no count of days, no warning words (a test checks).
3. **Installable app**: `manifest.webmanifest` and four icons in `icons/` (made by `scripts/make-icons.mjs`, no tools needed), linked from `index.html` with a theme colour and the iOS tags. The name is **Ben's Steps** (the iPhone app's name; changing it is one line in the manifest and one in `index.html`). `start_url`, `scope` and `id` are relative, so it works under any folder on the server. No service worker: Chromium reports no installability problem without one (checked with `Page.getInstallabilityErrors`), and a worker that keeps old files could bring back the load failure fixed in `design/load-guard.md`. Offline use is therefore not part of this.
4. **Add to Home Screen help**: in Me, the browser's own **Add to my home screen** button when Chrome or Edge offers one; the Share steps for Safari on iPhone and iPad, which also say why; a pointer to Safari for other iOS browsers. A quiet note on **Today** shows only in Safari on iOS, from the second visit (after the welcome note is gone, so there is one thing at a time), with **More about this** (opens Me) and **Hide this note** (remembered in this browser only, not in a copy).
5. **Save a copy is complete**: it now carries the steps used for each class (course memory) and the short lines the app kept about how the student works (including ratings). `FILE_VERSION` stays 1 (the new parts are optional, and an older copy still loads). What a copy still leaves out, on purpose: AI keys and AI helpers, the voice settings, the AI on this device and which AI is picked, the two goal switches, and the hidden-note flag. **Loading a copy now keeps those as they are on this device** (before, only the AI helpers were kept), so loading a copy never switches off voice or the on-device AI, and never turns on sending a goal to an AI.

## Two tabs (2026-12-25)
Each tab loaded the AI helpers, goals and calendar once, then saved the whole list from its own memory. So an older tab could wipe a helper or goal added in a newer one (reproduced in a real Chrome profile). Now `js/other-tabs.js` tells every screen when another tab saves, and it takes in the change. Words typed but not saved in a tab are kept. If the same goal was changed in both tabs, the last save wins.

Steps: before this tab writes the steps it checks whether the saved ones changed since it last read them (`workStamp` in `js/storage.js`, `catchUp` in `js/screens/work.js`). The same steps moved on: it takes them in and says so. Replaced by another assignment, or deleted: it writes nothing and shows home. A chat deleted in another tab is not sent or saved again.

## Half-finished work (2026-12-25, the parent asked for it)
The typed assignment, class, kind, number of steps picked, and steps not started yet are kept in the `draft` section of the same saved data (`js/logic/draft.js`), as on the iPhone. This replaces "a refresh goes back to 5" in `design/step-count-w2.md`. It is written shortly after each change, when the page is hidden, and when the student leaves home. It is gone after Start, and after Delete everything. Words that bring up the trusted-adult line are not kept. It is not part of a saved copy, and loading a copy leaves it alone.

An AI reply that arrives after the student moved on (wrote steps, opened the editor, changed the text, pressed Start) is not used. Suggest some to start asks before it replaces steps the student wrote.

Tests: `tests/browser/two-tabs.spec.js`, `tests/browser/keeps-work.spec.js`, `tests/logic/draft.test.js`.

## What it stores
`installHint: { hidden: true }` (only when hidden; this browser only). Since 2026-12-25 also `draft` (above). Nothing leaves the device: every call only asks this browser about this browser.

## Not built (the parent's server, or later)
One address for the site and the redirect from the others; `Cache-Control` rules; a server-set "seen before" cookie that would let the app say "it looks like your saved data was cleared" (Safari does not delete server-set cookies; needs an Apache line and the app side). Offline use, which needs a service worker.

## Distracted, stuck, back after a week
Nothing here needs the student to do anything. The note on Today can be hidden and is only shown where it helps. If the browser clears the data anyway, the app starts empty as for a new student; a saved copy brings it back.

## Review
Rules: no shame wording or day counts; no claim about attention (the manifest says so, a test checks the word "focus"); data stays on the device; no diagnosis. DECISIONS: T1 (no framework), T2 (no third-party code added), T3 (storage only through `js/storage.js`), T7 (no hosting choice made), T8 (nothing leaves the device). One thing on screen: a one-line note, only on Safari for iOS.

## Tests
`tests/logic/keep-data.test.js` (the words, the device kinds, the hidden note, a copy with classes and lines round trips, a bad copy is refused, loading keeps this device's settings, the manifest and icons match); `tests/browser/keep-data.spec.js` (the start-up ask, the three browser answers, the install button, the iPhone note and its Hide, the manifest, icons and installability); `tests/browser/copy-roundtrip.spec.js` (Save a copy, Delete everything, Load a copy through the real file); `tests/browser/built-site.spec.js` (the built site carries the manifest and icons).

## For tests/manual-checks.md
See the section "Keeping data safe" at the end of that file.
