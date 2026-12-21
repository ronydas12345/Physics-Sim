import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { isSceneHudOpen, setSceneHudOpen } from "./scene-hud.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

test("canvas HUD boxes stay visible in Node draw tests", () => {
  assert.equal(isSceneHudOpen(), true);
  assert.equal(setSceneHudOpen(false), false);
});

test("lab chrome hides advanced controls and gates canvas info boxes", () => {
  const kit = readFileSync(join(ROOT, "public", "js", "platform", "lab-kit.js"), "utf8");
  assert.match(kit, /enhanceLabUi/);
  assert.match(kit, /The Quiet Vector/);
  assert.match(kit, /tab-beta/);
  assert.match(kit, /Advanced controls/);
  assert.match(kit, /btn-scene-hud/);
  assert.match(kit, /btn-stage-fullscreen/);
  assert.match(kit, /target = stage/);
  assert.match(kit, /stage-fs-slot/);
  assert.match(kit, /--fs-scale/);
  assert.match(kit, /canvasLocalPoint/);
  assert.match(kit, /setStagePlaying/);
  const css = readFileSync(join(ROOT, "public", "css", "platform.css"), "utf8");
  assert.match(css, /\.stage:fullscreen/);
  assert.match(css, /--fs-scale/);
  assert.match(css, /\.control-panel:not\(\[open\]\) > \.control-panel-body/);
  assert.match(css, /\.metrics dd/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  const highlight = readFileSync(join(ROOT, "public", "js", "platform", "highlight-target.js"), "utf8");
  assert.match(highlight, /details\.control-panel/);
  for (const file of [
    "scenarios-1d/motion.js",
    "scenarios-cm/draw.js",
    "scenarios-motion/draw.js",
    "scenarios-relative/draw.js",
    "scenarios-represent/draw.js",
    "scenarios-potential/draw.js",
  ]) {
    const src = readFileSync(join(ROOT, "public", "js", file), "utf8");
    assert.match(src, /isSceneHudOpen/, `${file} should gate canvas info boxes`);
  }
});
