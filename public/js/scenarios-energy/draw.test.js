import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HUD_SAFE_X, HUD_SAFE_Y, OVERSCAN_PX, TELEMETRY, TELEMETRY_MAX_Y } from "./draw.js";

const here = dirname(fileURLToPath(import.meta.url));

test("3.4 HUD anti-collision keeps telemetry in the safe zone", () => {
  assert.equal(TELEMETRY.x, 16);
  assert.equal(TELEMETRY.y, 14);
  assert.equal(TELEMETRY.x + TELEMETRY.w, 245);
  assert.equal(TELEMETRY_MAX_Y, 185);
  assert.equal(HUD_SAFE_X, 255);
  assert.equal(HUD_SAFE_Y, 195);
  const draw = readFileSync(join(here, "draw.js"), "utf8");
  assert.match(draw, /drawHudLane/);
  assert.match(draw, /HUD_LANE_GAP = 6/);
  assert.match(draw, /allowTelemetry/);
  assert.match(draw, /toolbarKeepout/);
});

test("3.4 far planes cache with ±650px overscan", () => {
  assert.equal(OVERSCAN_PX, 650);
  const draw = readFileSync(join(here, "draw.js"), "utf8");
  assert.match(draw, /extraPx: OVERSCAN_PX/);
  assert.match(draw, /paintCachedBackdrop/);
});

test("3.4 parallax layers lock unless camera is follow", () => {
  const draw = readFileSync(join(here, "draw.js"), "utf8");
  assert.match(draw, /cam\.mode === CAMERA\.FOLLOW/);
  assert.match(draw, /parallaxX/);
  assert.match(draw, /entityX: follow \? tracked : center/);
  assert.match(draw, /CAMERA\.ORIGIN/);
  assert.match(draw, /drawGBadge/);
  assert.match(draw, /HUD_SAFE_X \+ 10/);
  assert.match(draw, /drawHudLane/);
  assert.match(draw, /drawCalloutLeaders/);
});

test("coaster scene caches layers, tints from live Eth, and never hardcodes joules", () => {
  const src = readFileSync(join(here, "coaster.js"), "utf8");
  const draw = readFileSync(join(here, "draw.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(draw, /extraPx: OVERSCAN_PX/);
  assert.match(src, /snap\.Eth/);
  assert.match(src, /snap\.mu/);
  assert.match(src, /drawUnmirroredLabels/);
  assert.match(src, /strokeHeroContour/);
  assert.match(src, /#5b6d82/);
  assert.match(src, /#475569/);
  assert.match(src, /#e2e8f0/);
  assert.match(src, /#334155/);
  assert.match(src, /#5c4938/);
  assert.match(src, /#3f3126/);
  assert.match(src, /#64748b/);
  assert.match(src, /bezierCurveTo/);
  assert.match(src, /quadraticCurveTo/);
  assert.match(src, /inTelemetryBox/);
  assert.match(src, /scorebugRect/);
  assert.match(src, /rectsOverlap/);
  assert.match(src, /drawForceComponents/);
  assert.match(src, /withSceneCamera/);
  assert.match(src, /paintEnergySky/);
  assert.match(src, /Coaster Crest/);
  assert.match(draw, /scorebugRect/);
  assert.match(draw, /#e2e8f0/);
  assert.match(draw, /drawForceComponents/);
  assert.match(draw, /snap\.Fx/);
  assert.match(draw, /snap\.fAngleDeg/);
  assert.match(draw, /FORCE_COLOR/);
  assert.match(draw, /θnet/);
  assert.match(draw, /escapeTelemetryLabel/);
  assert.doesNotMatch(src, /lineTo\(a\.x, a\.y \+ 4\)/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
  assert.doesNotMatch(src, /KE\s*=\s*\d+/);
});

test("pendulum scene is a spacesuit swing with yellow braces and live θ labels", () => {
  const src = readFileSync(join(here, "pendulum.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(src, /0°/);
  assert.match(src, /snap\.theta/);
  assert.match(src, /#eab308/);
  assert.match(src, /#ca8a04/);
  assert.match(src, /#0ea5e9/);
  assert.match(src, /drawAFrame/);
  assert.match(src, /drawSpacesuit/);
  assert.match(src, /Spacesuit Swing/);
  assert.match(src, /drawUnmirroredLabels/);
  assert.match(src, /drawForceComponents/);
  assert.match(src, /withSceneCamera/);
  assert.match(src, /paintEnergySky/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
  assert.doesNotMatch(src, /36px/);
});

test("sled scene is an orbital carrier catapult with Hooke's-law spring and live Us", () => {
  const src = readFileSync(join(here, "sled.js"), "utf8");
  const draw = readFileSync(join(here, "draw.js"), "utf8");
  assert.match(src, /paintCachedBackdrop/);
  assert.match(draw, /extraPx: OVERSCAN_PX/);
  assert.match(src, /ENERGY_COLOR\.Us/);
  assert.match(src, /snap\.Us/);
  assert.match(src, /snap\.KE/);
  assert.match(src, /snap\.Eth/);
  assert.match(src, /#1e293b/);
  assert.match(draw, /#0f766e/);
  assert.match(src, /#334155/);
  assert.match(src, /#0f172a/);
  assert.match(src, /shuttle/);
  assert.match(src, /launch/i);
  assert.match(src, /canted twin tails/i);
  assert.match(src, /JET_W = 112/);
  assert.match(src, /drawLaunchBar/);
  assert.match(src, /drawHudLane/);
  assert.match(src, /drawCalloutLeaders/);
  assert.match(src, /drawSafetyNet/);
  assert.match(src, /PARTICLE_CAP/);
  assert.match(src, /drawArrestorCables/);
  assert.match(src, /drawPeg/);
  assert.match(src, /gearDown/);
  assert.match(src, /drawUnmirroredLabels/);
  assert.match(src, /strokeHeroContour/);
  assert.match(src, /Orbital Carrier Catapult/);
  assert.match(src, /drawForceComponents/);
  assert.match(src, /withSceneCamera/);
  assert.match(src, /paintEnergySky/);
  assert.doesNotMatch(src, /#7f1d1d/);
  assert.doesNotMatch(src, /#1d4ed8/);
  assert.doesNotMatch(src, /#1e3a8a/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
  assert.doesNotMatch(src, /KE\s*=\s*\d+/);
});

test("3.4 mount wires three reskins, 1.5 camera modes, and live conservation snapshot", () => {
  const src = readFileSync(join(here, "../simulations/conservation-energy.js"), "utf8");
  assert.match(src, /createCoasterScene/);
  assert.match(src, /createPendulumScene/);
  assert.match(src, /createSledScene/);
  assert.match(src, /bindVisualModeBar/);
  assert.match(src, /bindCameraMode/);
  assert.match(src, /CAMERA\.FOLLOW/);
  assert.match(src, /CAMERA\.ORIGIN/);
  assert.match(src, /CAMERA\.STATIONARY/);
  assert.match(src, /parallaxX/);
  assert.match(src, /resetCamera/);
  assert.match(src, /snapshot\(state\)/);
  assert.match(src, /createArenaScoreboard/);
  assert.match(src, /read-fx/);
  assert.match(src, /fAngleDeg/);
  assert.doesNotMatch(src, /KE\s*=\s*\d+\s*J/);
});
