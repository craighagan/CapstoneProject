// Turns the labelled lines into word-bucket features with the app's own code, for train.py.
// Run: node scripts/line-sorter/features.mjs   (writes scripts/line-sorter/features.json, which git ignores)
import { readFileSync, writeFileSync } from "node:fs";
import { featuresOf, LABELS } from "../../js/logic/line-sorter.js";
import { piecesOf } from "../../js/logic/assignment-lines.js";

const here = new URL("./", import.meta.url);
const assignments = JSON.parse(readFileSync(new URL("lines.json", here), "utf8"));
const rows = [];
assignments.forEach((lines, group) => {
  let under = "";
  for (const { t, l } of lines) {
    // Split as the app does: a labelled line may hold several pieces, which all take its label.
    for (const piece of piecesOf(t)) {
      const above = piece.bullet || !/[.!?]$/.test(piece.text) ? under : "";
      rows.push({ g: group, y: LABELS.indexOf(l), x: featuresOf({ ...piece, under: above }), t: piece.text });
    }
    if (/:\W*$/.test(t)) under = t;
    else if (/[.!?]$/.test(t)) under = "";
  }
});
writeFileSync(new URL("features.json", here), JSON.stringify(rows));
console.log(`${rows.length} pieces from ${assignments.length} assignments`);
