import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

test("planet floors paint craters, fog, and rocky detail", () => {
  const src = fs.readFileSync(new URL("./planet-surface.js", import.meta.url), "utf8");
  assert.match(src, /function drawCraters/);
  assert.match(src, /function drawGasFog/);
  assert.match(src, /function drawRockyDetail/);
  assert.match(src, /kind === "crater"/);
  assert.match(src, /kind === "gas"/);
});

test("drawTree call sites outside 1.1 Earth scenery are Earth-gated", () => {
  const files = walk(path.join(root, "public/js"));
  for (const file of files) {
    if (file.endsWith(".test.js")) continue;
    const src = fs.readFileSync(file, "utf8");
    if (!src.includes("drawTree(")) continue;
    const rel = path.relative(root, file).replaceAll("\\", "/");
    if (rel.includes("scenarios-1d/train.js")) continue;
    for (const call of src.matchAll(/drawTree\(/g)) {
      const idx = call.index;
      if (/\bfunction\s+$/.test(src.slice(Math.max(0, idx - 16), idx))) continue;
      const window = src.slice(Math.max(0, idx - 90), idx);
      assert.match(window, /earth|treesOnPlanet/, `unguarded tree in ${rel}`);
    }
  }
});
