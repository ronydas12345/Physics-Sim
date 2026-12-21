import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CAMERA, HUD_SAFE_X, HUD_SAFE_Y, OVERSCAN_PX, PE_LAYER, TELEMETRY, TELEMETRY_MAX_Y, peHorizonOf, peLayerOpts, supportsLiquidWater, waterPalette } from "./draw.js";
import { applyScenarioDefaults, evaluateScenarioGoal, extrasMarkup, snapCaveHeight } from "./sync.js";
import { createState, gravitationalPE } from "../../../lib/potential.js";

const here = dirname(fileURLToPath(import.meta.url));

test("3.3 HUD anti-collision keeps telemetry in the safe zone", () => {
  assert.equal(TELEMETRY.x, 16);
  assert.equal(TELEMETRY.y, 14);
  assert.equal(TELEMETRY.x + TELEMETRY.w, 245);
  assert.equal(TELEMETRY_MAX_Y, 185);
  assert.equal(HUD_SAFE_X, 255);
  assert.equal(HUD_SAFE_Y, 195);
});

test("cave height snaps to the four ledges", () => {
  assert.equal(snapCaveHeight(0), 0);
  assert.equal(snapCaveHeight(3.9), 4);
  assert.equal(snapCaveHeight(7.2), 8);
  assert.equal(snapCaveHeight(11.8), 12);
});

test("cave challenge is Ug = 1960 J on the 8 m ridge", () => {
  const state = createState();
  applyScenarioDefaults(state, "cave");
  assert.equal(state.mass, 25);
  assert.equal(state.height, 8);
  state.href = 0;
  assert.equal(evaluateScenarioGoal("cave", state).ok, true);
  assert.ok(Math.abs(gravitationalPE(25, 9.8, 8, 0) - 1960) < 1e-6);
});

test("slingshot challenge doubles Us at fixed k", () => {
  const state = createState();
  applyScenarioDefaults(state, "slingshot");
  assert.equal(evaluateScenarioGoal("slingshot", state).ok, false);
  state.x = -0.4;
  assert.equal(evaluateScenarioGoal("slingshot", state).ok, true);
  state.k = 200;
  assert.equal(evaluateScenarioGoal("slingshot", state).ok, false);
});

test("dam challenge stores 2.45 MJ relative to the river", () => {
  const state = createState();
  applyScenarioDefaults(state, "dam");
  assert.equal(state.mass, 10000);
  assert.equal(evaluateScenarioGoal("dam", state).ok, false);
  state.height = 25;
  state.href = 0;
  assert.equal(evaluateScenarioGoal("dam", state).ok, true);
});

test("peHorizonOf maps g to gravity families", () => {
  assert.equal(peHorizonOf(9.8).family, "earth");
  assert.equal(peHorizonOf(1.6).family, "airless");
  assert.equal(peHorizonOf(1.62).family, "airless");
  assert.equal(peHorizonOf(3.7).family, "mars");
  assert.equal(peHorizonOf(24.8).family, "jupiter");
  assert.equal(peHorizonOf(9.8, "moon").family, "airless");
});

test("open liquid water is stable on Earth-family surfaces only", () => {
  assert.equal(supportsLiquidWater(9.8), true);
  assert.equal(supportsLiquidWater(1.6), false);
  assert.equal(supportsLiquidWater(3.71), false);
  assert.equal(supportsLiquidWater(24.8), false);
});

test("waterPalette keeps Earth reservoir colors and tints off-Earth water", () => {
  const earth = waterPalette(peHorizonOf(9.8));
  assert.equal(earth.top, "#0284c7");
  assert.equal(earth.deep, "#0f294a");
  assert.equal(earth.lip, "#bae6fd");
  assert.equal(waterPalette(peHorizonOf(1.6)).top, "#155e75");
  assert.equal(waterPalette(peHorizonOf(3.7)).top, "#b45309");
  assert.equal(waterPalette(peHorizonOf(24.8)).top, "#d97706");
});

test("PE layers cache at 0.15x / 0.38x with 650px overscan and follow-only parallax", () => {
  assert.equal(PE_LAYER.SKY, 0.15);
  assert.equal(PE_LAYER.MID, 0.38);
  assert.equal(OVERSCAN_PX, 650);
  const origin = peLayerOpts({ cssW: 800, camera: { mode: CAMERA.ORIGIN } }, 120, PE_LAYER.SKY);
  assert.equal(origin.entityX, 400);
  assert.equal(origin.extraPx, 650);
  const follow = peLayerOpts({ cssW: 800, camera: { mode: CAMERA.FOLLOW, parallaxX: 40 } }, 120, PE_LAYER.MID);
  assert.equal(follow.entityX, 440);
  assert.equal(follow.factor, 0.38);
});

test("cave scene caches far layers, uses hero crate contrast, and never draws Ug as a force", () => {
  const src = readFileSync(join(here, "cave.js"), "utf8");
  assert.match(src, /withCachedLayer/);
  assert.match(src, /drawFar/);
  assert.match(src, /drawMid/);
  assert.match(src, /HERO_STROKE/);
  assert.match(src, /drawDimLine/);
  assert.match(src, /drawHrefLine/);
  assert.match(src, /Compare positions|ΔU_g/);
  assert.match(src, /#090d16/);
  assert.match(src, /drawPlanetHorizon/);
  assert.match(src, /drawFloor/);
  assert.match(src, /DUST_MAX = 60/);
  assert.match(src, /peLayerOpts/);
  assert.match(src, /strokeHeroContour/);
  assert.doesNotMatch(src, /U_g.*arrow/);
});

test("slingshot scene has a pouch, ±x ghost, and Test Release energy transfer", () => {
  const src = readFileSync(join(here, "slingshot.js"), "utf8");
  assert.match(src, /withCachedLayer/);
  assert.match(src, /startRelease/);
  assert.match(src, /Equal \|x\|/);
  assert.match(src, /TARGET ENERGY REACHED/);
  assert.match(src, /configuration energy/);
  assert.match(src, /drawDisplacementArrow/);
});

test("dam scene has a reservoir parcel, h0 datum, and config A pin", () => {
  const src = readFileSync(join(here, "dam.js"), "utf8");
  assert.match(src, /withCachedLayer/);
  assert.match(src, /pinConfig/);
  assert.match(src, /drawHrefLine/);
  assert.match(src, /drawDimLine/);
  assert.match(src, /parcelSize/);
  assert.match(src, /DAM_LAYER/);
  assert.match(src, /SKY: 0\.15/);
  assert.match(src, /MID: 0\.38/);
  assert.match(src, /reservoirPath/);
  assert.match(src, /upstreamX/);
  assert.match(src, /#0f294a/);
  assert.match(src, /#bae6fd/);
  assert.match(src, /drawFir/);
  assert.match(src, /#2f4838/);
  assert.match(src, /#5c6b54/);
  assert.match(src, /rgba\(15, 23, 42, 0\.85\)/);
  assert.match(src, /HERO_STROKE/);
  assert.match(src, /drawExposedBasin/);
  assert.match(src, /drawHazardStripes/);
  assert.match(src, /#facc15/);
  assert.match(src, /drawHabitatDome/);
  assert.match(src, /drawSteelCrossBeam/);
  assert.match(src, /cross-beam/);
  assert.match(src, /waterPalette/);
  assert.match(src, /supportsLiquidWater/);
  assert.match(src, /drawPlanetHorizon/);
  assert.match(src, /peLayerOpts/);
  assert.doesNotMatch(src, /globalAlpha = 0\.82/);
  assert.doesNotMatch(src, /blur:\s*1/);
});

test("dam extras expose gravity worlds like Cave", () => {
  const html = extrasMarkup("dam", { g: 9.8, href: 0, height: 18 });
  assert.match(html, /data-g-world="moon"/);
  assert.match(html, /data-g-world="mars"/);
  assert.match(html, /data-g-world="jupiter"/);
  assert.match(html, /data-dam-href="0"/);
});

test("3.3 mount wires Cave, Slingshot, and Dam into the lab", () => {
  const src = readFileSync(join(here, "../simulations/potential-energy.js"), "utf8");
  assert.match(src, /createCaveScene/);
  assert.match(src, /createSlingshotScene/);
  assert.match(src, /createDamScene/);
  assert.match(src, /bindVisualModeBar/);
  assert.match(src, /#sling-release/);
  assert.match(src, /visual-mode-host/);
});
