import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OVERSCAN_PX } from "./draw.js";

const here = dirname(fileURLToPath(import.meta.url));

test("2.3 far planes cache with ±650px overscan and follow-only parallax", () => {
  assert.equal(OVERSCAN_PX, 650);
  const draw = readFileSync(join(here, "draw.js"), "utf8");
  assert.match(draw, /extraPx: OVERSCAN_PX/);
  assert.match(draw, /cam\.mode === CAMERA\.FOLLOW/);
  assert.match(draw, /drawPairForces/);
  assert.match(draw, /FORCE_EPSILON/);
  assert.match(draw, /PAIR_EPS/);
  assert.match(draw, /scaleForceMagnitude/);
});

test("coupler scene caches layers and draws a tow-bar pair", () => {
  const src = readFileSync(join(here, "coupler.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(src, /drawTractor/);
  assert.match(src, /drawTrailer/);
  assert.match(src, /drawTowBar/);
  assert.match(src, /drawPairForces/);
  assert.match(src, /-20/);
  assert.match(src, /\+20|<= 20/);
  assert.match(src, /0\.7/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
});

test("lander scene clips a planetary limb and keeps the pair on different targets", () => {
  const src = readFileSync(join(here, "lander.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(src, /drawLimb/);
  assert.match(src, /clip\(\)/);
  assert.match(src, /drawProbe/);
  assert.match(src, /drawPairForces/);
  assert.match(src, /Different Targets/);
  assert.match(src, /#d97706/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
});

test("dock scene has a ribbed fender and optional extras as F_ext", () => {
  const src = readFileSync(join(here, "dock.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(src, /drawDolly/);
  assert.match(src, /drawCargo/);
  assert.match(src, /drawPairForces/);
  assert.match(src, /#0f766e/);
  assert.match(src, /#ea580c/);
  assert.match(src, /0\.7/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
});

test("2.3 mount wires three reskins, 1.5 camera, and arena scoring", () => {
  const src = readFileSync(join(here, "../simulations/third-law.js"), "utf8");
  assert.match(src, /createCouplerScene/);
  assert.match(src, /createLanderScene/);
  assert.match(src, /createDockScene/);
  assert.match(src, /bindVisualModeBar/);
  assert.match(src, /bindCameraMode/);
  assert.match(src, /objectCount: 1/);
  assert.match(src, /CAMERA\.FOLLOW/);
  assert.match(src, /snapshot\(state\)/);
  assert.match(src, /createArenaScoreboard/);
  assert.match(src, /FORCE_EPSILON|PAIR_EPS|forcePair/);
  assert.doesNotMatch(src, /fbdForces/);
});
