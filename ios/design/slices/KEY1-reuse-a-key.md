# KEY1 Use the same key for a second service on the same address (web: "Use the same key as ...")
Status: built 2026-11-28; parent said yes, as an option; gate 1 FIX FIRST (7) and gate 2 applied. Source: web `design/ai-helpers-file.md` and settings key step. Helps Gemma plus Gemini on one Google key.

## What the student sees and does
1. Adding a service whose address is on the same host as a saved service that already has a key shows a button "Use the same key as <label>" under the key box. It is not shown for a different host.
2. Tapping it fills nothing on screen (the key is never shown); a line says "The key from <label> will be used." Saving then stores a copy of that key under the new service in the Keychain.
3. Typing a key instead overrides it. Deleting either service removes only its own copy.

## Rules and safety
Rule 9 and D8: "one service's key is never sent to another service's address". Copying only within the exact same host keeps that true. Never across hosts, never shown, never logged, never in settings, backups or the app's files; Keychain only. If the source key cannot be read or the copy fails, saving fails with the existing "could not save the key" line and nothing is half-saved.

## Stores and sends
A second Keychain item under the new service's account. Nothing else. Nothing sent.

## Where in the code
`OwnAIModel.save(..., reuseKeyFrom: String?)`; `OwnAIModel.reusableKeySources(forEndpoint:)` (same host, has a key); the editor button; Words.

## Tests
Same host offers the source; different host and look-alike host do not; copy under the new account; failure leaves no half-saved service; delete removes only one copy; typed key wins; no key text in settings or any saved file.

## What was built
Adding or editing a service with no key, on exactly the same scheme, host and port as one that has a key, shows "Use the same key as <name> (<host>)" (the first match). Tapping it selects it and says "The key from <name> will be used. If you change that key later, copy it again."; tapping again unselects. A typed key always wins. A new address that no longer matches drops the choice. `OwnAIModel.save(reuseKeyFrom:)` re-checks everything at Save (the source still exists, is not the target, has a non-empty key, goes to the same origin as the address typed now, and the target has no key), reads the source first, and only then saves the copy and the service; any refusal returns `reuseKeyUnavailable` ("That key can't be used for this address any more. Paste the key instead.") and changes nothing. D6 and D8 reworded (same scheme, host and port only).

## Unverified
Only the first matching source is offered. No UI test saves with reuse and shows Ready. An orphan Keychain item is possible if the settings write fails after the key write (typed keys have the same gap; Delete everything removes it).

## Gates
Gate 1 FIX FIRST (7) and gate 2 applied. Full check result in `TASKS-coaching.md`.
