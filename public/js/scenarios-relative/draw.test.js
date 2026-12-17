import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { TARMAC_FAR, TARMAC_NEAR, GATE_PERIOD, airportApparentRange, gateOpsAt } from "./airport.js";
import { CAMERA } from "../../../lib/camera.js";
import { createState, GRAVITY_ENABLED, stepTo } from "../../../lib/relative-motion.js";
import { EARTH_CX, EARTH_CY_EXTRA, EARTH_R, STATION_H, STATION_W, CRAFT_W, CRAFT_H } from "./docking.js";
import { FERRY_VIEW_PAD, FERRY_VIEW_Y_MAX, FERRY_VIEW_Y_MIN, projectionShoreY } from "./ferry.js";
import { DIR_CUE_X, HUD_SAFE_X, HUD_SAFE_Y, TELEMETRY, TELEMETRY_MAX_Y } from "./draw.js";

test("1.4 HUD anti-collision keeps the direction cue clear of telemetry", () => {
  assert.equal(TELEMETRY.x, 16);
  assert.equal(TELEMETRY.y, 14);
  assert.equal(TELEMETRY.x + TELEMETRY.w, 245);
  assert.equal(TELEMETRY_MAX_Y, 185);
  assert.equal(DIR_CUE_X, 255);
  assert.equal(HUD_SAFE_X, 255);
  assert.equal(HUD_SAFE_Y, 195);
  assert.ok(DIR_CUE_X >= TELEMETRY.x + TELEMETRY.w);
});

test("inertial lab does not enable gravity", () => {
  assert.equal(GRAVITY_ENABLED, false);
});

test("airport tarmac uses two ground-frame parallax planes", () => {
  assert.equal(TARMAC_FAR, 0.14);
  assert.equal(TARMAC_NEAR, 0.28);
  const src = fs.readFileSync(new URL("./airport.js", import.meta.url), "utf8");
  assert.match(src, /function drawConcourseWalkers/);
  assert.match(src, /bag: true/);
  assert.match(src, /bag: false/);
  assert.match(src, /function drawFarOps/);
  assert.match(src, /function drawFollowMe/);
  assert.match(src, /function drawCateringTruck/);
  assert.match(src, /CAMERA\.FIT/);
});

test("airport gate ops retract the jetway and luggage before takeoff", () => {
  const docked = gateOpsAt(1, GATE_PERIOD);
  assert.equal(docked.plane, "docked");
  assert.equal(docked.jetway, 1);
  assert.equal(docked.gse, 0);
  const takeoff = gateOpsAt(8, GATE_PERIOD);
  assert.equal(takeoff.plane, "takeoff");
  assert.ok(takeoff.jetway < 0.05);
  assert.ok(takeoff.gse > 0.95);
  const landing = gateOpsAt(18, GATE_PERIOD);
  assert.equal(landing.plane, "landing");
  assert.ok(landing.jetway < 0.05);
  const back = gateOpsAt(25, GATE_PERIOD);
  assert.equal(back.plane, "docked");
  assert.ok(back.jetway > 0.8);
});

test("airport fit camera keeps passenger and staff in the view", () => {
  const state = createState({ scenario: "airport", vPW: 1.5, vWG: 2, xP0: -8, duration: 14 });
  stepTo(state, 14);
  const range = airportApparentRange(state, { mode: CAMERA.FIT });
  const xP = -8 + (1.5 + 2) * 14;
  const xS = -4 + 1.2 * 14;
  assert.ok(range.lo <= xP && range.hi >= xP);
  assert.ok(range.lo <= xS && range.hi >= xS);
  assert.ok(range.span + 1e-9 >= 32);
});

test("ferry v_BS projection is collinear with the resultant and hits y_land", () => {
  assert.equal(projectionShoreY(100, 200, 400, 4, 2, 1, 1), 200 + 150);
  assert.equal(projectionShoreY(100, 200, 400, 4, 0, 1, 1), 200);
  const sy = projectionShoreY(0, 0, 60, 4, 2, 6, 5);
  assert.equal(sy, 60 * ((2 * 5) / (4 * 6)));
});

test("ferry view pads ±30 m landing marks inside the canvas", () => {
  assert.equal(FERRY_VIEW_Y_MIN, -35);
  assert.equal(FERRY_VIEW_Y_MAX, 35);
  assert.equal(FERRY_VIEW_PAD, 18);
});

test("docking Earth limb uses a full sphere that closes the bottom-left canvas", () => {
  assert.equal(EARTH_R, 515);
  assert.equal(EARTH_CX, -130);
  assert.equal(EARTH_CY_EXTRA, 295);
  const H = 440;
  const distCorner = Math.hypot(0 - EARTH_CX, H - (H + EARTH_CY_EXTRA));
  assert.ok(distCorner < EARTH_R);
  const src = fs.readFileSync(new URL("./docking.js", import.meta.url), "utf8");
  assert.match(src, /function drawDetailedOrbitalEarth/);
  assert.match(src, /rgba\(34, 211, 238, 0\.32\)/);
  assert.match(src, /drawCloudRibbon/);
  assert.match(src, /rgba\(253, 224, 71, 0\.65\)/);
  assert.match(src, /function drawStation/);
  assert.match(src, /ATV-04/);
});

test("docking capture light and center-of-mass marker are drawn", () => {
  const src = fs.readFileSync(new URL("./docking.js", import.meta.url), "utf8");
  assert.match(src, /function drawCenterOfMass/);
  assert.match(src, /CM · shared v/);
  assert.match(src, /snap\.world\?\.docked/);
  const telemetry = fs.readFileSync(new URL("./draw.js", import.meta.url), "utf8");
  assert.match(telemetry, /CAPTURE LIGHT ON/);
  assert.match(telemetry, /v_CM/);
});

test("docking spacecraft sprites match the hardware scale", () => {
  assert.equal(CRAFT_W, 76);
  assert.equal(CRAFT_H, 40);
  assert.equal(STATION_W, 135);
  assert.equal(STATION_H, 195);
});
