import assert from "node:assert/strict";
import test from "node:test";
import { createFacilityMachine } from "./facility-machine.js";

test("facility scene releases physics immediately so guided lab can hear launch", () => {
  const scene = createFacilityMachine();
  let released = 0;
  scene.cueLaunch({
    onRelease: () => {
      released += 1;
    },
  });
  assert.equal(released, 1);
  assert.equal(scene.isCinematic(), false);
  scene.tick(0.2);
  scene.reset();
});

test("facility scene is never cinematic", () => {
  const scene = createFacilityMachine();
  assert.equal(scene.isCinematic(), false);
  assert.equal(scene.isPaused(), false);
  assert.equal(scene.togglePause(), false);
});
