import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { hasAtmosphere, spaceHabitatStyle, treesOnPlanet } from "../../../lib/planets.js";

const droneSrc = fs.readFileSync(new URL("./drone.js", import.meta.url), "utf8");

test("space habitats use white-orange on solid worlds and black-blue on gas giants", () => {
  assert.equal(spaceHabitatStyle("moon"), "white-orange");
  assert.equal(spaceHabitatStyle("mars"), "white-orange");
  assert.equal(spaceHabitatStyle("jupiter"), "black-blue");
  assert.match(droneSrc, /function drawSpaceHabitat/);
  assert.match(droneSrc, /spaceHabitatStyle\(planetId\)/);
  assert.match(droneSrc, /style === "black-blue"/);
  assert.equal(droneSrc.includes("ctx.arc(x + s * 1.55, y - s * 0.85"), false);
});

test("the Moon habitat raises a U.S. flag", () => {
  assert.match(droneSrc, /function drawUSFlag/);
  assert.match(droneSrc, /planetId === "moon"\) drawUSFlag/);
});

test("the delivery crate is a large 20x18 parcel", () => {
  assert.match(droneSrc, /const PARCEL_W = 20/);
  assert.match(droneSrc, /const PARCEL_H = 18/);
  assert.match(droneSrc, /drawPackage\(ctx, bx, by, PARCEL_W, PARCEL_H/);
  assert.match(droneSrc, /const DRONE_BODY_W = 48/);
  assert.match(droneSrc, /const DRONE_BODY_H = 13/);
});

test("the delivery crate is an axis-aligned rectangle", () => {
  const start = droneSrc.indexOf("function drawPackage");
  const end = droneSrc.indexOf("function drawTrajectory");
  const body = droneSrc.slice(start, end);
  assert.match(body, /strokeFillRect\(ctx, left, top, w, h/);
  assert.equal(body.includes("roundRect"), false);
  assert.match(droneSrc, /ctx\.arcTo\(x0, y0 \+ bh, x0, y0, rad\)/);
});

test("houses use axis-aligned rects for doors and windows", () => {
  assert.match(droneSrc, /function strokeFillRect/);
  assert.match(droneSrc, /houseBottomY - doorH/);
  assert.match(droneSrc, /function drawWindowRect/);
  assert.match(droneSrc, /drawPlanetBadge\(ctx, scene\.name/);
  assert.match(droneSrc, /y: 16/);
});

test("off-Earth drone horizons use planet terrain instead of city skylines", () => {
  assert.match(droneSrc, /drawPlanetHorizon/);
  assert.match(droneSrc, /horizonFamily\(frame\.planetId\) === "earth"/);
  assert.match(droneSrc, /function drawFarSkyline/);
  assert.match(droneSrc, /#060913/);
  assert.match(droneSrc, /lander: false/);
});

test("drone suburbs use four depth planes and edge bleed", () => {
  assert.match(droneSrc, /const DRONE_FAR = 0;/);
  assert.match(droneSrc, /const DRONE_MID = 0;/);
  assert.match(droneSrc, /const DRONE_NEAR = 0;/);
  assert.match(droneSrc, /factor: DRONE_FAR/);
  assert.match(droneSrc, /factor: DRONE_MID/);
  assert.match(droneSrc, /factor: DRONE_NEAR/);
  assert.match(droneSrc, /withCachedLayer/);
  assert.match(droneSrc, /createParallaxCache/);
  assert.match(droneSrc, /function drawSuburbFar/);
  assert.match(droneSrc, /function drawSuburbNear/);
  assert.match(droneSrc, /DISPATCH HUB/);
  assert.match(droneSrc, /function inLampGap/);
  assert.match(droneSrc, /OVERSCAN_PX/);
  assert.match(droneSrc, /CIRRUS_DRIFT_PX_S = 0\.15/);
  assert.match(droneSrc, /TRAFFIC_PX_S = 18/);
  assert.match(droneSrc, /entityX: startX/);
});

test("the drone stays low until after drop, then climbs to hover", () => {
  assert.match(droneSrc, /const hoverY = sitY/);
  assert.equal(droneSrc.includes("parkLift"), false);
  assert.match(droneSrc, /ascend: state.depart/);
});

test("the Moon sky shows a detailed Earth instead of a crescent", () => {
  assert.match(droneSrc, /from "\.\/lunar-earth\.js"/);
  assert.match(droneSrc, /planetId === "moon"\) drawEarthFromMoon/);
  assert.equal(droneSrc.includes("function drawEarthFromMoon"), false);
  assert.equal(droneSrc.includes("function drawCrescentEarth"), false);
});

test("RCS exhaust plumes are long and bright", () => {
  assert.match(droneSrc, /function drawHoverPlume/);
  assert.match(droneSrc, /function drawExhaustPlume/);
  assert.match(droneSrc, /plen = s \* \(0\.72 \+ 0\.58 \* pulse\)/);
  assert.match(droneSrc, /#fff7ed/);
  assert.match(droneSrc, /#fb923c/);
});

test("airless worlds swap propellers for RCS thrusters", () => {
  assert.equal(hasAtmosphere("moon"), false);
  assert.equal(hasAtmosphere("mercury"), false);
  assert.equal(hasAtmosphere("earth"), true);
  assert.equal(hasAtmosphere("mars"), true);
  assert.match(droneSrc, /function drawRcsThruster/);
  assert.match(droneSrc, /hasAtmosphere\(frame\.planetId\)/);
  assert.match(droneSrc, /rcs: !hasAtmosphere/);
  assert.match(droneSrc, /if \(opts\.rcs\)/);
  assert.match(droneSrc, /function drawRotor/);
});

test("off-earth drone uses NASA materials instead of neon cyan", () => {
  assert.match(droneSrc, /function drawPlanetaryCraft/);
  assert.match(droneSrc, /const AERO_INK = "#181c22"/);
  assert.match(droneSrc, /#d97706/);
  assert.match(droneSrc, /#e2e8f0/);
  assert.match(droneSrc, /#d96b27/);
  const kitStart = droneSrc.indexOf("function kit(look)");
  const kit = droneSrc.slice(kitStart, kitStart + 900);
  assert.equal(kit.includes("#3ee0f0"), false);
  assert.equal(kit.includes("#7ae7ff"), false);
  assert.match(droneSrc, /blur: 0\.8/);
  assert.match(droneSrc, /opacity: 0\.6/);
});

test("trees stay on Earth in the drone scene", () => {
  assert.equal(treesOnPlanet("earth"), true);
  assert.equal(treesOnPlanet("moon"), false);
  assert.match(droneSrc, /treesOnPlanet\(frame\.planetId\)/);
  assert.equal(/else \{\s*drawTree/.test(droneSrc), false);
  for (const call of droneSrc.matchAll(/drawTree\(/g)) {
    const idx = call.index;
    if (/\bfunction\s+$/.test(droneSrc.slice(Math.max(0, idx - 16), idx))) continue;
    const window = droneSrc.slice(Math.max(0, idx - 80), idx);
    assert.match(window, /earth/);
  }
});
