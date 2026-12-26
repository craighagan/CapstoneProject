// Builds the folder that goes on the web server: only what the app needs.
// Allowlist based: anything not listed here is never copied.
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyVendor } from "./copy-vendor.mjs";
import { VERSION } from "../js/version.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILES = ["index.html", "manifest.webmanifest"]; // copied when present
const DIRS = ["css", "js", "icons", "about"]; // copied when present

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function relativeRefs(file) {
  const text = readFileSync(file, "utf8");
  const refs = [];
  if (file.endsWith(".js")) {
    for (const m of text.matchAll(/(?:import|export)\s[^'"`;]*?from\s*["']([^"']+)["']|import\s*\(?\s*["']([^"']+)["']/g)) {
      refs.push(m[1] || m[2]);
    }
  } else if (file.endsWith(".html")) {
    for (const m of text.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) refs.push(m[1]);
  }
  return refs.filter((r) => !/^([a-z]+:|\/\/|#|data:)/i.test(r));
}

// Every address a page or script uses to load one of our own files gets "?v=<build id>" added, in the built copy only.
// The id comes from the files' contents, so it changes whenever any file does. A browser then cannot keep an old
// copy of one file next to a new copy of another (the 2026-12-01 manual run saw the app fail to start about one
// load in three after a deploy), whatever the server's cache rules are. Third-party files under js/vendor/ are
// left alone: they only change when the library is updated, and addresses built from import.meta.url are not touched.
export function buildId(dir) {
  const hash = createHash("sha256");
  for (const file of walk(dir).sort()) {
    hash.update(path.relative(dir, file).split(path.sep).join("/"));
    hash.update(readFileSync(file));
  }
  return hash.digest("hex").slice(0, 10);
}

const JS_SPECIFIER = /((?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["']))(\.{1,2}\/[^"'?#\n]+?\.js)\2/g;

export function versionJs(text, id) {
  return text.replace(JS_SPECIFIER, (_all, head, quote, spec) => `${head}${spec}?v=${id}${quote}`);
}

export function versionHtml(text, id) {
  return text.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["'])((?:js|css)\/[^"'?#]+)(["'])/gi, (_all, head, url, tail) => `${head}${url}?v=${id}${tail}`);
}

export function buildSite(outDir = path.join(ROOT, "site")) {
  const out = path.resolve(outDir);
  if (out === ROOT || ROOT.startsWith(out + path.sep)) throw new Error(`Refusing to use ${out} as the output folder.`);
  copyVendor(); // js/vendor/ is made from node_modules, never committed (design/on-device-ai.md)
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of FILES) if (existsSync(path.join(ROOT, f))) cpSync(path.join(ROOT, f), path.join(out, f));
  for (const d of DIRS) if (existsSync(path.join(ROOT, d))) cpSync(path.join(ROOT, d), path.join(out, d), { recursive: true });
  if (!existsSync(path.join(out, "index.html"))) throw new Error("index.html is missing.");

  const vendor = path.join(out, "js", "vendor") + path.sep; // minified third-party code: its strings are not our references
  const id = buildId(out);
  for (const file of walk(out).filter((f) => f.endsWith(".js") && !f.startsWith(vendor))) {
    writeFileSync(file, versionJs(readFileSync(file, "utf8"), id));
  }
  writeFileSync(path.join(out, "index.html"), versionHtml(readFileSync(path.join(out, "index.html"), "utf8"), id));

  // Says which version is on the server, readable without opening the app.
  writeFileSync(path.join(out, "version.txt"), `Version ${VERSION}\nBuild ${id}\n`);

  const problems = [];
  for (const file of walk(out).filter((f) => /\.(js|html)$/.test(f) && !f.startsWith(vendor))) {
    for (const ref of relativeRefs(file)) {
      const target = path.resolve(path.dirname(file), ref.split(/[?#]/)[0]);
      const inside = target.startsWith(out + path.sep);
      if (!inside || !existsSync(target) || !statSync(target).isFile()) {
        problems.push(`${path.relative(out, file)} refers to "${ref}", which is not in the site folder.`);
      }
    }
  }
  if (problems.length) throw new Error("Build failed:\n" + problems.join("\n"));
  return walk(out).map((f) => path.relative(out, f).split(path.sep).join("/")).sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const files = buildSite(process.argv[2]);
    console.log(`Built site/ with ${files.length} files. Version ${VERSION}.`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
