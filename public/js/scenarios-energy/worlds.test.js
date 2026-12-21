import assert from "node:assert/strict";
import test from "node:test";
import { ENERGY_LAYER, energyHorizonOf, HUD_SAFE_X, TELEMETRY, TELEMETRY_MAX_Y } from "./worlds.js";

test("3.4 layer factors keep far planes slow and the track world-locked", () => {
  assert.equal(ENERGY_LAYER.SKY, 0.15);
  assert.equal(ENERGY_LAYER.MID, 0.38);
  assert.equal(ENERGY_LAYER.TRACK, 0);
  assert.equal(ENERGY_LAYER.FORE, 0);
});

test("energyHorizonOf bands g and lets an explicit non-Earth chip win", () => {
  assert.equal(energyHorizonOf({ g: 9.8, planetId: "earth" }).family, "earth");
  assert.equal(energyHorizonOf({ g: 1.62 }).family, "airless");
  assert.equal(energyHorizonOf({ g: 1.62 }).planetId, "moon");
  assert.equal(energyHorizonOf({ g: 3.72 }).family, "mars");
  assert.equal(energyHorizonOf({ g: 20 }).family, "chamber");
  assert.equal(energyHorizonOf({ g: 3.7, planetId: "mercury" }).family, "airless");
  assert.equal(energyHorizonOf({ g: 3.72, planetId: "mars" }).family, "mars");
  assert.equal(energyHorizonOf({ g: 9.8, planetId: "moon" }).family, "airless");
});

test("g badge stays clear of the telemetry box", () => {
  assert.equal(TELEMETRY.x, 16);
  assert.equal(TELEMETRY.y, 14);
  assert.equal(TELEMETRY.x + TELEMETRY.w, 245);
  assert.equal(TELEMETRY_MAX_Y, 185);
  assert.ok(HUD_SAFE_X > TELEMETRY.x + TELEMETRY.w);
});
