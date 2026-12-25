import test from "node:test";
import assert from "node:assert/strict";
import { fingerprint, readVersion, phoneTag, nextTag } from "../../scripts/set-version.mjs";

test("the version tag is up to date, and the same in both apps", () => {
  const { tag, made } = readVersion();
  assert.equal(made, fingerprint(), "run: node scripts/set-version.mjs");
  assert.match(tag, /^\d{4}-\d{2}-\d{2}\.\d+$/);
  assert.equal(phoneTag(), tag, "run: node scripts/set-version.mjs");
});

test("the count goes up within a day and starts again on a new one", () => {
  const day = new Date(2026, 11, 25, 9);
  assert.equal(nextTag("", day), "2026-12-25.1");
  assert.equal(nextTag("2026-12-25.9", day), "2026-12-25.10");
  assert.equal(nextTag("2026-12-24.3", day), "2026-12-25.1");
});
