// Tells a screen when another tab of the app saved something (design/keep-data-safe.md, "Two tabs"). Each screen keeps what
// it loaded in memory and saves it whole, so without this an older tab would write old settings over newer ones.
// The browser sends "storage" only to the other tabs, never to the one that saved.
const listeners = [];

function tell() {
  for (const fn of listeners) fn();
}

globalThis.addEventListener("storage", (event) => {
  // A null key means everything was cleared.
  if (event.key === null || event.key.startsWith("focusapp")) tell();
});
// A page brought back with the Back button was asleep and missed any changes.
globalThis.addEventListener("pageshow", (event) => {
  if (event.persisted) tell();
});

export function onOtherTabSaved(fn) {
  listeners.push(fn);
}
