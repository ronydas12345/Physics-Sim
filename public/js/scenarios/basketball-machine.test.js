import assert from "node:assert/strict";
import test from "node:test";
import { buildChallenge, createLaunchState, launch, step } from "../../../lib/projectile.js";
import {
  CHEER_S,
  CREW_S,
  FLOOR_Y,
  POSES,
  WINDUP_S,
  audienceMoodFor,
  createBasketballMachine,
  hoopXFrom,
  mixPose,
  playerPoseFor,
} from "./basketball-machine.js";

function frame(extra = {}) {
  const pending = extra.pending ?? { v0: 20, angleDeg: 45, g: 9.8 };
  return {
    pending,
    sim: extra.sim ?? createLaunchState(pending),
    challenge: extra.challenge ?? { active: false, spec: null },
    ...extra,
  };
}

test("normal launch winds up, then releases physics", () => {
  let released = 0;
  const scene = createBasketballMachine();
  scene.cueLaunch({ onRelease: () => { released += 1; } });
  assert.equal(scene.phase(), "windup");
  scene.tick(WINDUP_S - 0.05, frame());
  assert.equal(released, 0);
  scene.tick(0.1, frame());
  assert.equal(released, 1);
  assert.equal(scene.phase(), "flight");
});

test("challenge launch rolls the hoop in before the shot", () => {
  const scene = createBasketballMachine();
  scene.cueLaunch({ challengeActive: true, onRelease: () => {} });
  assert.equal(scene.phase(), "crew");
  assert.equal(scene.state.hoopSlide, 0);
  scene.tick(CREW_S, frame());
  assert.equal(scene.phase(), "windup");
  assert.equal(scene.state.hoopSlide, 1);
});

test("a 90° launch skips the hoop and crew", () => {
  const scene = createBasketballMachine();
  scene.cueLaunch({ vertical: true, challengeActive: true, onRelease: () => {} });
  assert.equal(scene.phase(), "windup");
  assert.equal(scene.state.hoopSlide, 0);
  const x = hoopXFrom(frame({ pending: { v0: 20, angleDeg: 90, g: 9.8 } }));
  assert.equal(x, null);
});

test("pause freezes cinematic time until resume", () => {
  const scene = createBasketballMachine();
  scene.cueLaunch({ onRelease: () => {} });
  scene.togglePause();
  scene.tick(1, frame());
  assert.equal(scene.phase(), "windup");
  assert.ok(scene.state.t < 0.001);
  scene.togglePause();
  scene.tick(WINDUP_S, frame());
  assert.equal(scene.phase(), "flight");
});

test("decorative bounce settles on the physics floor, not below it", () => {
  const scene = createBasketballMachine();
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 45, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  scene.cueLaunch({ onRelease: () => {} });
  scene.skipToPhysics();
  scene.notifyLanded(frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  let hits = 0;
  for (let i = 0; i < 400; i += 1) {
    scene.tick(0.02, frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
    hits = Math.max(hits, scene.state.bounce?.n ?? 0);
  }
  assert.equal(scene.phase(), "settle");
  assert.ok(scene.state.bounce.y >= FLOOR_Y - 1e-9);
  assert.equal(scene.state.outcome, "hit");
  assert.ok(hits >= 5, "ball should bounce several times after it hits the floor");
});

test("crowd cheers on a make, then sits down after three seconds", () => {
  const sounds = [];
  const scene = createBasketballMachine({
    playSound(_frame, court) {
      sounds.push(court);
    },
  });
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 45, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  scene.notifyLanded(frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  assert.ok(sounds.includes("cheer"));
  assert.equal(audienceMoodFor(scene.state), "glad");
  scene.tick(CHEER_S - 0.05, frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  assert.equal(audienceMoodFor(scene.state), "glad");
  scene.tick(0.1, frame({ sim, pending: { v0: 20, angleDeg: 45, g: 9.8 } }));
  assert.equal(audienceMoodFor(scene.state), "watch");
});

test("poses keep matching two-bone arms and never stretch one side", () => {
  const keys = ["lift", "bend", "offLift", "offBend"];
  for (const pose of Object.values(POSES)) {
    for (const key of keys) assert.equal(typeof pose[key], "number");
    assert.equal("extend" in pose, false);
    assert.equal("arm" in pose, false);
  }
  const mid = mixPose(POSES.idle, POSES.shoot, 0.5);
  assert.ok(Math.abs(mid.lift - (POSES.idle.lift + POSES.shoot.lift) / 2) < 1e-9);
  const windup = playerPoseFor({ phase: "windup", t: WINDUP_S * 0.5 });
  assert.equal(typeof windup.lift, "number");
  assert.equal(typeof windup.offLift, "number");
});

test("challenge miss uses the existing goal check, not a second scorer", () => {
  const spec = buildChallenge({ type: "angle-range", v0: 20, angleDeg: 32, g: 9.8 });
  let sim = launch(createLaunchState({ v0: 20, angleDeg: 70, g: 9.8 }));
  while (sim.isRunning && !sim.landed) step(sim);
  const scene = createBasketballMachine();
  scene.notifyLanded(
    frame({
      sim,
      pending: { v0: 20, angleDeg: 70, g: 9.8 },
      challenge: { active: true, spec },
    }),
  );
  assert.equal(scene.state.outcome, "miss");
});
