import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { makeSteps } from "../../js/logic/step-maker.js";

const FOLDER = new URL("../../about/", import.meta.url);
const page = readFileSync(new URL("index.html", FOLDER), "utf8");

test("the example on the about page is what the app really gives", () => {
  const pasted = /<blockquote>(.*?)<\/blockquote>/.exec(page)[1];
  const shown = [...(/<ol>(.*?)<\/ol>/s.exec(page)[1]).matchAll(/<li>(.*?)<\/li>/g)].map((found) => found[1]);
  const { steps } = makeSteps(pasted, { kind: "project", count: 5 });
  assert.deepEqual(shown, steps.slice(0, shown.length));
  assert.equal(steps.length - shown.length, 4, 'the page says "and four more"');
});

test("the about page uses only our own files, and they exist", () => {
  for (const [, address] of page.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(!/^[a-z]+:|^\/\//.test(address), address);
    assert.ok(address === "../" || existsSync(new URL(address, FOLDER)), address);
  }
  assert.ok(!/<script/i.test(page));
});
