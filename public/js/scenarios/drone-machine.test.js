import assert from "node:assert/strict";
import test from "node:test";
import { buildChallenge, createLaunchState, launch, step } from "../../../lib/projectile.js";
import {
  ARRIVE_S,
  FLOOR_Y,
  HOVER_ABOVE_PAD_PX,
  PREP_S,
  createDroneMachine,
  droneScreenLayout,
  droneWorldAnchor,
  holdingPackage,
  padXFrom,
  recipientMood,
} from "./drone-machine.js";

function frame(extra = {}) {
  const pending = extra.pending ?? { v0: 20, angleDeg: 45, g: 9.8 };
  return {
    pending,
    sim: extra.sim ?? createLaunchState(pending),
    challenge: extra.challenge ?? { active: false, spec: null },
    ...extra,
  };
}

test("normal launch charges, then the drone carries the package", () => {
  let released = 0;
  const scene = createDroneMachine();
  scene.cueLaunch({ onRelease: () => { released += 1; } });
  assert.equal(scene.phase(), "prep");
  scene.tick(PREP_S * 0.4, frame());
  assert.equal(scene.state.claw, 0);
  assert.equal(holdingPackage(scene.state), true);
  assert.equal(released, 0);
  scene.tick(PREP_S, frame());
  assert.equal(released, 1);
  assert.equal(scene.phase(), "flight");
  assert.equal(scene.state.claw, 0);
  assert.equal(holdingPackage(scene.state), true);
  assert.equal(scene.state.depart, 0);
});

test("challenge launch flies the drone in and reveals the pad before release", () => {
  const scene = createDroneMachine();
  scene.cueLaunch({ challengeActive: true, onRelease: () => {} });
  assert.equal(scene.phase(), "arrive");
  assert.equal(scene.state.padSlide, 0);
  assert.equal(scene.state.droneX, 0);
  scene.tick(ARRIVE_S, frame());
  assert.equal(scene.phase(), "prep");
  assert.equal(scene.state.padSlide, 1);
  assert.equal(scene.state.droneX, 1);
});

test("a 90° launch skips the pad", () => {
  const scene = createDroneMachine();
  scene.cueLaunch({ vertical: true, challengeActive: true, onRelease: () => {} });
  assert.equal(scene.phase(), "prep");
  assert.equal(scene.state.padSlide, 0);
  const x = padXFrom(frame({ pending: { v0: 20, angleDeg: 90, g: 9.8 } }));
  assert.equal(x, null);
});

test("pause freezes cinematic time until resume", () => {
  const scene = createDroneMachine();
  scene.cueLaunch({ onRelease: () => {} });
  scene.togglePause();
  scene.tick(1, frame());
  assert.equal(scene.phase(), "prep");
  assert.ok(scene.state.t < 0.001);
  scene.togglePause();
  scene.tick(PREP_S, frame());
  assert.equal(scene.phase(), "flight");
});

test("decorative bounce settles on the physics floor", () => {
  const scene = createDroneMachine();
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 45, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  scene.cueLaunch({ onRelease: () => {} });
  scene.skipToPhysics();
  scene.notifyLanded(frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  for (let i = 0; i < 240; i += 1) {
    scene.tick(0.02, frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  }
  assert.equal(scene.phase(), "settle");
  assert.ok(scene.state.bounce.y >= FLOOR_Y - 1e-9);
  assert.equal(scene.state.outcome, "hit");
  assert.ok(scene.state.collect > 0.9);
});

test("a make starts the rotor hum, then a ding; a miss uses the goal check", () => {
  const sounds = [];
  const scene = createDroneMachine({
    playSound(_frame, court) {
      sounds.push(court);
    },
  });
  scene.cueLaunch({ onRelease: () => {} });
  scene.tick(0.05, frame());
  assert.ok(sounds.includes("hum"));
  assert.ok(sounds.includes("drone-charge"));
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 45, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  scene.notifyLanded(frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  assert.ok(sounds.includes("ding"));
  assert.equal(recipientMood(scene.state), "glad");

  const spec = buildChallenge({ type: "angle-range", v0: 20, angleDeg: 32, g: 9.8 });
  let miss = launch(createLaunchState({ v0: 20, angleDeg: 70, g: 9.8 }));
  while (miss.isRunning && !miss.landed) step(miss);
  const missScene = createDroneMachine();
  missScene.notifyLanded(
    frame({
      sim: miss,
      pending: { v0: 20, angleDeg: 70, g: 9.8 },
      challenge: { active: true, spec },
    }),
  );
  assert.equal(missScene.state.outcome, "miss");
  assert.equal(recipientMood(missScene.state), "sad");
});

test("drone holds the package on the trajectory until landing", () => {
  const scene = createDroneMachine();
  scene.cueLaunch({ onRelease: () => {} });
  scene.skipToPhysics();
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 45, g: 9.8 }));
  for (let i = 0; i < 40; i += 1) step(sim);
  assert.equal(sim.landed, false);
  scene.tick(0.4, frame({ sim }));
  assert.equal(scene.phase(), "flight");
  assert.equal(holdingPackage(scene.state), true);
  assert.equal(scene.state.depart, 0);
  assert.equal(scene.state.claw, 0);
  const pose = droneWorldAnchor(scene.state, sim);
  assert.equal(pose.held, true);
  assert.equal(pose.fly, 0);
  assert.equal(pose.x, sim.x);
  assert.equal(pose.y, sim.y);
});

test("after drop the drone stays in a low hover over the pad", () => {
  const scene = createDroneMachine();
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 45, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  scene.cueLaunch({ onRelease: () => {} });
  scene.skipToPhysics();
  scene.notifyLanded(frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  assert.equal(holdingPackage(scene.state), false);
  assert.equal(scene.state.claw, 1);
  const dropX = scene.state.liftX;
  scene.tick(1.2, frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  const mid = droneWorldAnchor(scene.state, sim);
  assert.equal(mid.held, false);
  assert.equal(mid.x, dropX);
  assert.equal(mid.fly, 0);
  scene.tick(2, frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  const done = droneWorldAnchor(scene.state, sim);
  assert.equal(done.fly, 0);
  assert.equal(done.held, false);
  assert.equal(done.x, dropX);
});

test("before pickup the screen layout keeps the drone at sit height", () => {
  const sit = droneScreenLayout({
    held: true,
    riding: false,
    hoverX: 120,
    hoverY: 340,
    droneScale: 30,
  });
  assert.equal(sit.x, 120);
  assert.equal(sit.y, 340);
});

test("screen layout pins the drone to the package, then climbs before hovering above the pad", () => {
  const ride = droneScreenLayout({
    held: true,
    riding: true,
    hoverX: 80,
    hoverY: 300,
    packageScreen: { x: 220, y: 140 },
    droneScale: 30,
  });
  assert.equal(ride.x, 220);
  assert.equal(ride.y, 140 - 30 * 0.55);

  const liftOff = droneScreenLayout({
    held: false,
    riding: false,
    hoverX: 80,
    hoverY: 300,
    dropScreen: { x: 410, y: 360 },
    droneScale: 30,
    ascend: 0,
  });
  assert.equal(liftOff.x, 410);
  assert.equal(liftOff.y, 360 - 30 * 0.55);

  const hover = droneScreenLayout({
    held: false,
    riding: false,
    hoverX: 80,
    hoverY: 300,
    dropScreen: { x: 410, y: 360 },
    ascend: 1,
    droneScale: 30,
  });
  assert.equal(hover.x, 410);
  assert.equal(hover.y, 360 - HOVER_ABOVE_PAD_PX);
  assert.ok(hover.y < liftOff.y);
  assert.ok(hover.y > 0);
  assert.ok(HOVER_ABOVE_PAD_PX > 80);
});
