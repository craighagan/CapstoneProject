import test from "node:test";
import assert from "node:assert/strict";
import { googleDayUrl, googleItemUrl } from "../../js/logic/google-calendar.js";
import { buildIcs } from "../../js/logic/ics.js";

const params = (url) => Object.fromEntries(new URL(url).searchParams);

test("a due date is one whole day, and only the words and the date are sent", () => {
  const url = googleDayUrl({ title: "Essay & notes due Monday #1", day: "2026-12-28" });
  assert.ok(url.startsWith("https://calendar.google.com/calendar/render?"));
  assert.deepEqual(params(url), { action: "TEMPLATE", text: "Essay & notes due Monday #1", dates: "20261228/20261229" });
  assert.equal(params(googleDayUrl({ title: "x", day: "2026-12-31" })).dates, "20261231/20270101");
});

test("a calendar item keeps its time; notes, links and class are never sent", () => {
  const url = googleItemUrl({ id: "a", title: "Read chapter 5", due: "2026-12-28T15:30", notes: "private", links: ["https://x.test"], classLabel: "History" });
  assert.deepEqual(params(url), { action: "TEMPLATE", text: "Read chapter 5", dates: "20261228T153000/20261228T160000" });
});

test("due at 11:59 PM is the whole day, in Google and in the calendar file", () => {
  const item = { id: "a", title: "Final draft", due: "2026-12-31T23:59" };
  assert.equal(params(googleItemUrl(item)).dates, "20261231/20270101");
  assert.match(buildIcs(item).text, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n/);
});

test("no link when there is no usable date or title", () => {
  for (const item of [null, {}, { title: "x", due: "soon" }, { title: "  ", due: "2026-12-28T15:30" }]) assert.equal(googleItemUrl(item), null);
  assert.equal(googleDayUrl({ title: "x", day: "2026-02-30" }), null);
});
