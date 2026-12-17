import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HUD_SAFE_X, HUD_SAFE_Y, TELEMETRY, TELEMETRY_MAX_Y } from "./draw.js";
import { applyScenarioDefaults, evaluateScenarioGoal, snapCaveHeight } from "./sync.js";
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

test("cave scene caches far layers, uses hero crate contrast, and never draws Ug as a force", () => {
  const src = readFileSync(join(here, "cave.js"), "utf8");
  assert.match(src, /withCachedLayer/);
  assert.match(src, /drawFar/);
  assert.match(src, /drawMid/);
  assert.match(src, /HERO_STROKE/);
  assert.match(src, /drawDimLine/);
  assert.match(src, /drawHrefLine/);
  assert.match(src, /Compare positions|ΔU_g/);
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
