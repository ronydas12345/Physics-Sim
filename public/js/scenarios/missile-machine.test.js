import assert from "node:assert/strict";
import test from "node:test";
import { buildChallenge, createLaunchState, launch, step } from "../../../lib/projectile.js";
import {
  CREW_S,
  FLOOR_Y,
  PREP_S,
  chargeMouthWorld,
  createMissileMachine,
  shiftTrail,
  tankRaiseLayout,
  tankXFrom,
} from "./missile-machine.js";

function frame(extra = {}) {
  const pending = extra.pending ?? { v0: 20, angleDeg: 45, g: 9.8 };
  return {
    pending,
    sim: extra.sim ?? createLaunchState(pending),
    challenge: extra.challenge ?? { active: false, spec: null },
    ...extra,
  };
}

test("prep opens the launcher doors before the missile leaves", () => {
  const scene = createMissileMachine();
  scene.cueLaunch({ onRelease: () => {} });
  assert.equal(scene.state.hatch, 0);
  scene.tick(PREP_S * 0.3, frame());
  assert.ok(scene.state.hatch > 0.5);
  assert.equal(scene.phase(), "prep");
});

test("normal launch opens the hatch, then releases physics", () => {
  let released = 0;
  const scene = createMissileMachine();
  scene.cueLaunch({ onRelease: () => { released += 1; } });
  assert.equal(scene.phase(), "prep");
  scene.tick(PREP_S - 0.05, frame());
  assert.equal(released, 0);
  scene.tick(0.1, frame());
  assert.equal(released, 1);
  assert.equal(scene.phase(), "flight");
});

test("challenge launch rolls the tank in before the shot", () => {
  const scene = createMissileMachine();
  scene.cueLaunch({ challengeActive: true, onRelease: () => {} });
  assert.equal(scene.phase(), "crew");
  assert.equal(scene.state.targetSlide, 0);
  scene.tick(CREW_S, frame());
  assert.equal(scene.phase(), "prep");
  assert.equal(scene.state.targetSlide, 1);
});

test("a 90° launch skips the tank and crew", () => {
  const scene = createMissileMachine();
  scene.cueLaunch({ vertical: true, challengeActive: true, onRelease: () => {} });
  assert.equal(scene.phase(), "prep");
  assert.equal(scene.state.targetSlide, 0);
  const x = tankXFrom(frame({ pending: { v0: 20, angleDeg: 90, g: 9.8 } }));
  assert.equal(x, null);
});

test("pause freezes cinematic time until resume", () => {
  const scene = createMissileMachine();
  scene.cueLaunch({ onRelease: () => {} });
  scene.togglePause();
  scene.tick(1, frame());
  assert.equal(scene.phase(), "prep");
  assert.ok(scene.state.t < 0.001);
  scene.togglePause();
  scene.tick(PREP_S, frame());
  assert.equal(scene.phase(), "flight");
});

test("a make plays the hit burst at the physics floor", () => {
  const scene = createMissileMachine();
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 45, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  scene.cueLaunch({ onRelease: () => {} });
  scene.skipToPhysics();
  scene.notifyLanded(frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  assert.equal(scene.state.outcome, "hit");
  assert.ok(scene.state.burst.length > 0);
  assert.ok(scene.state.burst.every((bit) => bit.y >= FLOOR_Y - 1e-9));
  assert.equal(scene.state.tankWreck, true);
  assert.equal(scene.state.truckWreck, false);
  for (let i = 0; i < 80; i += 1) {
    scene.tick(0.02, frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  }
  assert.equal(scene.state.tankWreck, true);
});

test("prep plays hatch, turret, charge, blast, then a looping thruster", () => {
  const sounds = [];
  const scene = createMissileMachine({
    playSound(_frame, court) {
      sounds.push(court);
    },
  });
  scene.cueLaunch({ onRelease: () => {} });
  scene.tick(0.05, frame());
  assert.ok(sounds.includes("hatch"));
  scene.tick(0.3, frame());
  assert.ok(sounds.includes("turret"));
  assert.ok(sounds.includes("charge"));
  scene.tick(PREP_S, frame());
  assert.ok(sounds.includes("blast"));
  assert.ok(scene.state.turretRaise > 0.95);
});

test("challenge crew rolls tracks and raises the turret", () => {
  const sounds = [];
  const scene = createMissileMachine({
    playSound(_frame, court) {
      sounds.push(court);
    },
  });
  scene.cueLaunch({ challengeActive: true, onRelease: () => {} });
  scene.tick(0.2, frame());
  assert.ok(sounds.includes("tracks"));
  assert.ok(scene.state.turretRaise < 0.2);
  scene.tick(1.2, frame());
  assert.ok(sounds.includes("turret"));
  assert.ok(scene.state.turretRaise > 0.5);
});

test("a hit and a 90° wreck both play boom", () => {
  const sounds = [];
  const scene = createMissileMachine({
    playSound(_frame, court) {
      sounds.push(court);
    },
  });
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 45, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  scene.notifyLanded(frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  assert.ok(sounds.includes("boom"));

  const vertical = [];
  const up = createMissileMachine({
    playSound(_frame, court) {
      vertical.push(court);
    },
  });
  let sim90 = launch(createLaunchState({ v0: 20, angleDeg: 90, g: 9.8 }));
  while (sim90.isRunning && !sim90.landed) step(sim90);
  up.notifyLanded(frame({ sim: sim90, pending: { v0: 20, angleDeg: 90, g: 9.8 } }));
  assert.ok(vertical.includes("boom"));
});

test("a 90° landing wrecks the truck into rubble", () => {
  const scene = createMissileMachine();
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 90, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  scene.notifyLanded(frame({ sim, pending: { v0: 20, angleDeg: 90, g: 9.8 } }));
  assert.equal(scene.state.outcome, "vertical");
  assert.equal(scene.state.truckWreck, true);
  scene.tick(1, frame({ sim, pending: { v0: 20, angleDeg: 90, g: 9.8 } }));
  assert.equal(scene.state.truckWreck, true);
});

test("raise animates barrel pitch while the turret roof stays level", () => {
  const down = tankRaiseLayout(0);
  const up = tankRaiseLayout(1);
  assert.equal(down.turretPitch, 0);
  assert.equal(up.turretPitch, 0);
  assert.ok(down.barrelPitch > up.barrelPitch);
  assert.equal(up.barrelPitch, 0);
});

test("charge trail teleports with the missile to the ground launch point", () => {
  const scene = createMissileMachine();
  scene.cueLaunch({ onRelease: () => {} });
  for (let i = 0; i < 18; i += 1) scene.tick(0.05, frame());
  assert.ok(scene.state.trail.length > 2);
  const mouth = chargeMouthWorld(45);
  assert.ok(scene.state.trail.every((pt) => Math.hypot(pt.x - mouth.x, pt.y - mouth.y) < 2));
  scene.tick(PREP_S, frame());
  assert.equal(scene.phase(), "flight");
  assert.equal(scene.state.trailFrom, null);
  assert.ok(scene.state.trail.length > 2);
  assert.ok(scene.state.trail.every((pt) => Math.hypot(pt.x, pt.y) < 2));
  assert.ok(scene.state.trail.every((pt) => Math.hypot(pt.x - mouth.x, pt.y - mouth.y) > 0.8));
});

test("shiftTrail moves every sample by the teleport delta", () => {
  const trail = [
    { x: 2, y: 1 },
    { x: 2.2, y: 1.1 },
  ];
  shiftTrail(trail, { x: 2, y: 1 }, { x: 0, y: 0 });
  assert.equal(trail[0].x, 0);
  assert.equal(trail[0].y, 0);
  assert.ok(Math.abs(trail[1].x - 0.2) < 1e-9);
  assert.ok(Math.abs(trail[1].y - 0.1) < 1e-9);
});

test("challenge miss uses the existing goal check, then retaliates", () => {
  const spec = buildChallenge({ type: "angle-range", v0: 20, angleDeg: 32, g: 9.8 });
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 70, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  const scene = createMissileMachine();
  scene.notifyLanded(
    frame({
      sim,
      pending: { v0: 20, angleDeg: 70, g: 9.8 },
      challenge: { active: true, spec },
    }),
  );
  assert.equal(scene.state.outcome, "miss");
  for (let i = 0; i < 120; i += 1) {
    scene.tick(0.02, frame({ sim, pending: { v0: 20, angleDeg: 70, g: 9.8 }, challenge: { active: true, spec } }));
  }
  assert.ok(scene.state.truckHit > 0 || scene.phase() === "settle");
  assert.equal(scene.state.truckWreck, true);
});
