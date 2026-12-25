// Gives both apps the same version tag, such as 2026-12-25.2 (the date, then a count for that day).
// Run after changing either app: node scripts/set-version.mjs   (it does nothing when no app file changed)
// tests/logic/version.test.js fails when the tag is out of date, so it can't go stale unnoticed.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = "js/version.js";
const PHONE = "ios/FocusKit/Sources/FocusKit/Models/AppTag.swift";
// What the student gets: the website's files, and the iPhone app's code, shared files and settings.
const PARTS = ["index.html", "manifest.webmanifest", "css", "js", "icons", "ios/Shared", "ios/FocusKit/Sources", "ios/App/FocusApp", "ios/App/Info-Extra.plist"];
const LEFT_OUT = new Set([WEB, PHONE]);

function walk(relative) {
  const full = path.join(ROOT, relative);
  if (!existsSync(full) || relative === "js/vendor" || path.basename(relative).startsWith(".")) return [];
  return statSync(full).isDirectory() ? readdirSync(full).flatMap((name) => walk(`${relative}/${name}`)) : [relative];
}

// Changes whenever any app file does. Line endings don't count.
export function fingerprint() {
  const hash = createHash("sha256");
  for (const file of PARTS.flatMap(walk).filter((name) => !LEFT_OUT.has(name)).sort()) {
    hash.update(file);
    hash.update(readFileSync(path.join(ROOT, file), "latin1").replace(/\r\n/g, "\n"));
  }
  return hash.digest("hex").slice(0, 12);
}

export function readVersion() {
  const text = existsSync(path.join(ROOT, WEB)) ? readFileSync(path.join(ROOT, WEB), "utf8") : "";
  return { tag: /VERSION = "([^"]+)"/.exec(text)?.[1] ?? "", made: /files: (\w+)/.exec(text)?.[1] ?? "" };
}

export function phoneTag() {
  return /value = "([^"]+)"/.exec(readFileSync(path.join(ROOT, PHONE), "utf8"))?.[1] ?? "";
}

export function nextTag(old, now = new Date()) {
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [oldDay, count] = old.split(".");
  return `${day}.${oldDay === day ? Number(count) + 1 : 1}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = fingerprint();
  const { tag, made } = readVersion();
  if (made === files && phoneTag() === tag) {
    console.log(`Still ${tag}: no app file changed.`);
  } else {
    const next = nextTag(tag);
    writeFileSync(path.join(ROOT, WEB), `// The version shown at the bottom of Me. Written by scripts/set-version.mjs; don't edit it by hand. files: ${files}\nexport const VERSION = "${next}";\n`);
    writeFileSync(path.join(ROOT, PHONE), `/// The version shown under About, the same tag as the website's. Written by\n/// \`scripts/set-version.mjs\` in the repository root; don't edit it by hand.\npublic enum AppTag {\n  public static let value = "${next}"\n}\n`);
    console.log(`Now ${next}.`);
  }
}
