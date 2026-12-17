import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { tankRaiseLayout } from "./missile-machine.js";

const missileSrc = fs.readFileSync(new URL("./missile.js", import.meta.url), "utf8");

test("raise tilts the barrel only, not the turret roof", () => {
  assert.equal(tankRaiseLayout(0).turretPitch, 0);
  assert.equal(tankRaiseLayout(1).turretPitch, 0);
  assert.ok(tankRaiseLayout(0).barrelPitch > 0.5);
  assert.match(missileSrc, /pose\.barrelPitch/);
  assert.equal(missileSrc.includes("rotate((1 - raise)"), false);
});

test("the fire trail draws behind the launcher box and missile body", () => {
  const render = missileSrc.slice(missileSrc.indexOf("function render(canvas, frame)"));
  const trailAt = render.indexOf("drawTrail(ctx");
  const truckAt = render.indexOf("drawTruck(ctx");
  const missileAt = render.indexOf("drawMissile(ctx");
  assert.ok(trailAt > 0 && truckAt > trailAt && missileAt > truckAt);
});

test("non-Earth missile exhaust is cold-gas white and gray", () => {
  assert.match(missileSrc, /flameCore: "#f8fafc"/);
  assert.match(missileSrc, /flameGlow: "#94a3b8"/);
  assert.equal(missileSrc.includes("#c9a8ff"), false);
  assert.equal(missileSrc.includes("#3d6bff"), false);
  assert.match(missileSrc, /drawTrail\(ctx, view, state\.trail, colors\)/);
});

test("the proving ground uses four cached depth planes", () => {
  assert.match(missileSrc, /const RANGE_FAR = 0;/);
  assert.match(missileSrc, /const RANGE_MID = 0;/);
  assert.match(missileSrc, /const RANGE_NEAR = 0;/);
  assert.match(missileSrc, /factor: RANGE_FAR/);
  assert.match(missileSrc, /factor: RANGE_MID/);
  assert.match(missileSrc, /factor: RANGE_NEAR/);
  assert.match(missileSrc, /withCachedLayer/);
  assert.match(missileSrc, /createParallaxCache/);
  assert.match(missileSrc, /function drawRangeFar/);
  assert.match(missileSrc, /function drawRangeMid/);
  assert.match(missileSrc, /function drawRangeNear/);
  assert.match(missileSrc, /function drawRangeFore/);
  assert.match(missileSrc, /OVERSCAN_PX/);
  assert.match(missileSrc, /entityX: startX/);
  assert.match(missileSrc, /CIRRUS_DRIFT_PX_S = 0\.15/);
  const render = missileSrc.slice(missileSrc.indexOf("function render(canvas, frame)"));
  assert.equal(render.includes("entityX: proj.x"), false);
});

test("the Moon sky shows a small detailed Earth instead of a cut-out crescent", () => {
  assert.match(missileSrc, /from "\.\/lunar-earth\.js"/);
  assert.match(missileSrc, /planetId === "moon"\) drawEarthFromMoon/);
  assert.equal(missileSrc.includes("function drawCrescentBody"), false);
  assert.equal(missileSrc.includes("drawPlanetHorizon"), false);
  assert.equal(missileSrc.includes("planet-horizon.js"), false);
});

test("off-Earth launchers use NASA hard-surface vehicles", () => {
  assert.match(missileSrc, /function drawAeroLauncher/);
  assert.match(missileSrc, /function drawAeroRover/);
  assert.match(missileSrc, /const AERO_INK = "#181c22"/);
  assert.match(missileSrc, /#e2e5e9/);
  assert.match(missileSrc, /#d97706/);
  assert.match(missileSrc, /#d96b27/);
  assert.equal(missileSrc.includes("#00ffff"), false);
  assert.equal(missileSrc.includes("#3ee0f0"), false);
});
