import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OVERSCAN_PX } from "./draw.js";

const here = dirname(fileURLToPath(import.meta.url));

test("2.2 far planes cache with ±650px overscan and follow-only parallax", () => {
  assert.equal(OVERSCAN_PX, 650);
  const draw = readFileSync(join(here, "draw.js"), "utf8");
  assert.match(draw, /extraPx: OVERSCAN_PX/);
  assert.match(draw, /cam\.mode === CAMERA\.FOLLOW/);
  assert.match(draw, /drawSceneForces/);
  assert.match(draw, /enabledForces/);
  assert.match(draw, /FORCE_EPSILON/);
});

test("clawbot classroom caches layers and draws a VEX chassis", () => {
  const src = readFileSync(join(here, "clawbot.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(src, /drawClawbot/);
  assert.match(src, /drawSceneForces/);
  assert.match(src, /ΣF = ma/);
  assert.match(src, /Fnet = ma/);
  assert.match(src, /drawPoster/);
  assert.match(src, /drawMonitor/);
  assert.match(src, /0\.72/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
});

test("maglev scene has a levitation rail and live FBD arrows", () => {
  const src = readFileSync(join(here, "maglev.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(src, /drawTrain/);
  assert.match(src, /drawSceneForces/);
  assert.match(src, /0\.66/);
  assert.match(src, /#38bdf8/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
});

test("gym mats scene has a conditioning sled and live FBD arrows", () => {
  const src = readFileSync(join(here, "gym.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(src, /drawSled/);
  assert.match(src, /drawSceneForces/);
  assert.match(src, /0\.7/);
  assert.match(src, /#166534/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
});

test("2.2 mount wires three reskins and bindCameraMode", () => {
  const src = readFileSync(join(here, "../simulations/forces-fbd.js"), "utf8");
  assert.match(src, /createClawbotScene/);
  assert.match(src, /createMaglevScene/);
  assert.match(src, /createGymScene/);
  assert.match(src, /bindVisualModeBar/);
  assert.match(src, /bindCameraMode/);
  assert.match(src, /CAMERA\.FOLLOW/);
  assert.match(src, /snapshot\(state\)/);
  assert.match(src, /state\.forces/);
  assert.doesNotMatch(src, /fbdForces/);
});
