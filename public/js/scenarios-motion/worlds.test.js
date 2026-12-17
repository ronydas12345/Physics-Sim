import assert from "node:assert/strict";
import test from "node:test";
import { motionWorld, worldIds } from "./worlds.js";

test("every supported world has its own sky and ground", () => {
  const skies = new Set();
  for (const id of worldIds()) {
    const world = motionWorld(id);
    assert.equal(world.id, id);
    assert.ok(world.skyTop);
    assert.ok(world.ground);
    skies.add(`${world.skyTop}|${world.ground}|${world.asphalt}`);
  }
  assert.equal(skies.size, worldIds().length);
});

test("Earth is the only world without suits and with trees", () => {
  assert.equal(motionWorld("earth").suits, false);
  assert.equal(motionWorld("earth").trees, true);
  assert.equal(motionWorld("moon").suits, true);
  assert.equal(motionWorld("moon").trees, false);
  assert.equal(motionWorld("mars").trees, false);
  assert.equal(motionWorld("jupiter").trees, false);
});

test("Moon shows a flag cue; gas giants use fog", () => {
  assert.equal(motionWorld("moon").flag, true);
  assert.equal(motionWorld("earth").flag, false);
  assert.equal(motionWorld("jupiter").fog, true);
  assert.equal(motionWorld("mars").fog, false);
  assert.equal(motionWorld("mars").craters, true);
});
