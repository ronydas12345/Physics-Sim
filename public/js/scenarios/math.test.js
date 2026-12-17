import assert from "node:assert/strict";
import test from "node:test";
import { analytical, buildChallenge, createLaunchState, launch, step } from "../../../lib/projectile.js";
import { challengeOutcome, hoopWorldX, launchRange, targetWorldX } from "./math.js";

test("normal hoop sits at the closed-form range for the current launch", () => {
  const x = hoopWorldX({ v0: 20, angleDeg: 45, g: 9.8 });
  assert.equal(x, analytical(20, 45, 9.8).range);
  assert.equal(launchRange(20, 30, 9.8), analytical(20, 30, 9.8).range);
});

test("tank markers reuse the hoop's closed-form range", () => {
  const x = targetWorldX({ v0: 20, angleDeg: 45, g: 9.8 });
  assert.equal(x, hoopWorldX({ v0: 20, angleDeg: 45, g: 9.8 }));
});

test("a 90° launch has no hoop", () => {
  assert.equal(hoopWorldX({ v0: 20, angleDeg: 90, g: 9.8, vertical: true }), null);
  assert.equal(hoopWorldX({ v0: 20, angleDeg: 90, g: 9.8 }), null);
});

test("challenge hoop uses the secret launch, not the student guess", () => {
  const secrets = { v0: 20, angleDeg: 32, g: 9.8 };
  const student = { v0: 20, angleDeg: 65, g: 9.8 };
  const hoop = hoopWorldX({
    ...student,
    challengeActive: true,
    secrets,
  });
  assert.equal(hoop, analytical(20, 32, 9.8).range);
  assert.notEqual(hoop, analytical(20, 65, 9.8).range);
});

test("challenge success uses the existing goal tolerance, not a second scorer", () => {
  const spec = buildChallenge({ type: "angle-range", v0: 20, angleDeg: 32, g: 9.8 });
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 32, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  const hit = challengeOutcome(sim, spec);
  assert.equal(hit.close, true);

  sim = launch(createLaunchState({ v0: 20, angleDeg: 70, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  const miss = challengeOutcome(sim, spec);
  assert.equal(miss.close, false);
});
