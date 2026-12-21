import assert from "node:assert/strict";
import test from "node:test";
import { FBD_LAYER, HUD_SAFE_X, TELEMETRY, fbdHorizonOf } from "./worlds.js";

test("2.2 layer factors keep far planes slow and the floor world-locked", () => {
  assert.equal(FBD_LAYER.SKY, 0.15);
  assert.equal(FBD_LAYER.MID, 0.38);
  assert.equal(FBD_LAYER.TRACK, 0);
});

test("fbdHorizonOf bands g and lets an explicit non-Earth chip win", () => {
  assert.equal(fbdHorizonOf(9.8, "earth").family, "earth");
  assert.equal(fbdHorizonOf(1.62).family, "airless");
  assert.equal(fbdHorizonOf(3.71).family, "mars");
  assert.equal(fbdHorizonOf(23.1).family, "jupiter");
  assert.equal(fbdHorizonOf(9.8, "moon").family, "airless");
  assert.equal(fbdHorizonOf(3.7, "mars").family, "mars");
});

test("2.2 telemetry box matches the HUD contract", () => {
  assert.equal(TELEMETRY.x, 16);
  assert.equal(TELEMETRY.x + TELEMETRY.w, 245);
  assert.ok(HUD_SAFE_X > TELEMETRY.x + TELEMETRY.w);
});
