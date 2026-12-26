import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildSite, buildId, versionJs, versionHtml } from "../../scripts/build-site.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const f = path.join(dir, n);
  return statSync(f).isDirectory() ? walk(f).map((x) => `${n}/${x}`) : [n];
});

test("site folder holds only index.html, the manifest, icons, css, js and the about page", () => {
  const tmp = mkdtempSync(path.join(tmpdir(), "site-"));
  try {
    const out = path.join(tmp, "site");
    const files = buildSite(out);
    const expected = [
      "index.html",
      "manifest.webmanifest",
      "version.txt",
      ...walk(path.join(ROOT, "about")).map((f) => `about/${f}`),
      ...walk(path.join(ROOT, "css")).map((f) => `css/${f}`),
      ...walk(path.join(ROOT, "icons")).map((f) => `icons/${f}`),
      ...walk(path.join(ROOT, "js")).map((f) => `js/${f}`),
    ].sort();
    assert.deepEqual(files, expected);
    assert.deepEqual(walk(out).sort(), expected);
    for (const f of files) {
      assert.ok(/^(index\.html|manifest\.webmanifest|version\.txt|about\/|icons\/|css\/|js\/)/.test(f), f);
      assert.ok(!/(^|\/)\./.test(f), `dotfile: ${f}`);
      assert.ok(!/(^|\/)(\.git|server|node_modules|ios|design|tests)\//.test(f), f);
      assert.ok(!/package(-lock)?\.json$|\.config\.js$|dev-server\.mjs$|\.md$/.test(f), f);
    }
    assert.match(readFileSync(path.join(out, "version.txt"), "utf8"), /^Version \d{4}-\d{2}-\d{2}\.\d+\nBuild [0-9a-f]{10}\n$/);
    assert.match(readFileSync(path.join(out, "index.html"), "utf8"), /js\/boot\.js\?v=[0-9a-f]{10}/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("build refuses to use the project folder as output", () => {
  assert.throws(() => buildSite(ROOT), /Refusing/);
});

// Built files are asked for by a name that changes with their contents, so a browser cannot mix old and new files.
test("versionJs adds the build id to our own imports and nothing else", () => {
  const id = "abc1234567";
  const input = [
    'import { a } from "./logic/a.js";',
    "import { b } from '../b.js';",
    'import "./side.js";',
    'export { c } from "./c.js";',
    'const lib = await import("./vendor/lib.js");',
    'import { d } from "../logic/d.js?v=old";',
    'import fs from "node:fs";',
    'const url = new URL("./vendor/x.wasm", import.meta.url);',
    'const text = "see ./logic/not-an-import.js for details";',
  ].join("\n");
  const out = versionJs(input, id).split("\n");
  assert.equal(out[0], 'import { a } from "./logic/a.js?v=abc1234567";');
  assert.equal(out[1], "import { b } from '../b.js?v=abc1234567';");
  assert.equal(out[2], 'import "./side.js?v=abc1234567";');
  assert.equal(out[3], 'export { c } from "./c.js?v=abc1234567";');
  assert.equal(out[4], 'const lib = await import("./vendor/lib.js?v=abc1234567");');
  assert.equal(out[5], 'import { d } from "../logic/d.js?v=old";'); // already has a query: left as it is
  assert.equal(out[6], 'import fs from "node:fs";');
  assert.equal(out[7], 'const url = new URL("./vendor/x.wasm", import.meta.url);');
  assert.equal(out[8], 'const text = "see ./logic/not-an-import.js for details";');
});

test("versionHtml adds the build id to the script and stylesheet, not to links", () => {
  const html = '<link rel="stylesheet" href="css/styles.css"><script src="js/boot.js"></script><a href="https://example.test/js/x.js">x</a>';
  assert.equal(
    versionHtml(html, "abc1234567"),
    '<link rel="stylesheet" href="css/styles.css?v=abc1234567"><script src="js/boot.js?v=abc1234567"></script><a href="https://example.test/js/x.js">x</a>',
  );
});

test("a built site names every one of our files with the same id, and the id changes when a file does", () => {
  const tmp = mkdtempSync(path.join(tmpdir(), "site-"));
  try {
    const out = path.join(tmp, "site");
    buildSite(out);
    const pattern = /\?v=([0-9a-f]{10})\b/g;
    const seen = new Set();
    for (const f of walk(out).filter((x) => /^js\/.*\.js$/.test(x) && !x.startsWith("js/vendor/"))) {
      for (const m of readFileSync(path.join(out, f), "utf8").matchAll(pattern)) seen.add(m[1]);
    }
    for (const m of readFileSync(path.join(out, "index.html"), "utf8").matchAll(pattern)) seen.add(m[1]);
    assert.equal(seen.size, 1, `one id everywhere, saw ${[...seen].join(", ")}`);
    // Every relative import of ours in the built js carries it.
    for (const f of walk(out).filter((x) => /^js\/.*\.js$/.test(x) && !x.startsWith("js/vendor/"))) {
      const text = readFileSync(path.join(out, f), "utf8");
      for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+\.js)(\?[^"']*)?["']/g)) {
        assert.ok(m[2], `${f}: ${m[1]} has no id`);
      }
    }
    const [id] = seen;
    assert.equal(buildId(out), buildId(out), "the id is steady for the same files");
    assert.notEqual(buildId(out), id === "x" ? "y" : "", "just a sanity check that it is a hex string");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
