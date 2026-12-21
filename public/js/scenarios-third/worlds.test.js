import assert from "node:assert/strict";
import test from "node:test";
import { HUD_SAFE_X, TELEMETRY, THIRD_LAYER, thirdHorizonOf } from "./worlds.js";

test("2.3 layer factors keep far planes slow and the deck world-locked", () => {
  assert.equal(THIRD_LAYER.SKY, 0.15);
  assert.equal(THIRD_LAYER.MID, 0.38);
  assert.equal(THIRD_LAYER.TRACK, 0);
});

test("thirdHorizonOf bands g and lets an explicit non-Earth chip win", () => {
  assert.equal(thirdHorizonOf(9.8, "earth").family, "earth");
  assert.equal(thirdHorizonOf(1.62).family, "airless");
  assert.equal(thirdHorizonOf(3.71).family, "mars");
  assert.equal(thirdHorizonOf(23.1).family, "jupiter");
  assert.equal(thirdHorizonOf(9.8, "moon").family, "airless");
  assert.equal(thirdHorizonOf(3.7, "mars").family, "mars");
});

test("2.3 telemetry box matches the HUD contract", () => {
  assert.equal(TELEMETRY.x, 16);
  assert.equal(TELEMETRY.x + TELEMETRY.w, 245);
  assert.ok(HUD_SAFE_X > TELEMETRY.x + TELEMETRY.w);
});
