import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  accumulatePath,
  createState,
  dataTableRows,
  diagramLanes,
  distanceAt,
  evaluateAt,
  evaluateChallenge,
  generateChallenge,
  generateRepresentChallenge,
  intervalSnapshot,
  positionAt,
  reset,
  reversalTime,
  diagramSpacings,
  motionDiagramSamples,
  seekTo,
  setLiveAcceleration,
  signedAreas,
  stepTo,
  velocityAt,
} from "./kinematics1d.js";

describe("1.2 displacement, velocity, and acceleration", () => {
  it("keeps constant velocity: x₀=0, v₀=5, a=0, t=4", () => {
    const params = { initialPosition: 0, initialVelocity: 5, acceleration: 0 };
    const snap = evaluateAt(params, 4);
    assert.equal(snap.position, 20);
    assert.equal(snap.velocity, 5);
    assert.equal(snap.acceleration, 0);
    assert.equal(snap.displacement, 20);
    assert.equal(snap.averageVelocity, 5);
    assert.equal(snap.averageAcceleration, 0);
  });

  it("applies constant positive acceleration: x₀=0, v₀=0, a=2, t=5", () => {
    const params = { initialPosition: 0, initialVelocity: 0, acceleration: 2 };
    const snap = evaluateAt(params, 5);
    assert.equal(snap.position, 25);
    assert.equal(snap.velocity, 10);
    assert.equal(snap.acceleration, 2);
    assert.equal(snap.averageVelocity, 5);
    assert.equal(snap.averageAcceleration, 2);
  });

  it("keeps moving forward while slowing: v₀=10, a=−2, t=3", () => {
    const params = { initialPosition: 0, initialVelocity: 10, acceleration: -2 };
    const snap = evaluateAt(params, 3);
    assert.equal(snap.velocity, 4);
    assert.equal(snap.displacement, 21);
    assert.equal(snap.averageVelocity, 7);
    assert.equal(snap.averageAcceleration, -2);
    assert.ok(snap.velocity > 0);
  });

  it("slows while moving negative: v₀=−10, a=+2, t=3", () => {
    const params = { initialPosition: 0, initialVelocity: -10, acceleration: 2 };
    const snap = evaluateAt(params, 3);
    assert.equal(snap.velocity, -4);
    assert.equal(snap.displacement, -21);
    assert.equal(snap.averageVelocity, -7);
    assert.equal(snap.averageAcceleration, 2);
  });

  it("reverses at 5 s: v₀=10, a=−2, t=7, D=29 m, Δx=+21 m", () => {
    const params = { initialPosition: 0, initialVelocity: 10, acceleration: -2 };
    const snap = evaluateAt(params, 7);
    assert.equal(snap.velocity, -4);
    assert.equal(snap.displacement, 21);
    assert.equal(snap.distance, 29);
    assert.equal(reversalTime(params), 5);
    const atStop = evaluateAt(params, 5);
    assert.equal(atStop.velocity, 0);
  });

  it("is at rest with nonzero acceleration at t = 0", () => {
    const snap = evaluateAt({ initialPosition: 0, initialVelocity: 0, acceleration: 3 }, 0);
    assert.equal(snap.velocity, 0);
    assert.equal(snap.acceleration, 3);
  });

  it("moves in the negative direction at constant velocity", () => {
    const params = { initialPosition: 10, initialVelocity: -3, acceleration: 0 };
    const snap = evaluateAt(params, 2);
    assert.equal(snap.position, 4);
    assert.equal(snap.displacement, -6);
    assert.equal(snap.velocity, -3);
    assert.equal(snap.distance, 6);
  });

  it("reaches rest under negative acceleration: x₀=0, v₀=8, a=-2, t=4", () => {
    const params = { initialPosition: 0, initialVelocity: 8, acceleration: -2 };
    const snap = evaluateAt(params, 4);
    assert.equal(snap.position, 16);
    assert.equal(snap.velocity, 0);
    assert.equal(snap.acceleration, -2);
    assert.equal(reversalTime(params), 4);
  });

  it("reverses after stopping: x₀=0, v₀=8, a=-2, t=6", () => {
    const params = { initialPosition: 0, initialVelocity: 8, acceleration: -2 };
    const snap = evaluateAt(params, 6);
    assert.equal(snap.position, 12);
    assert.equal(snap.velocity, -4);
    assert.equal(snap.displacement, 12);
    assert.equal(snap.distance, 20);
    assert.equal(snap.averageVelocity, 2);
    assert.equal(snap.averageAcceleration, -2);
  });

  it("does not treat negative acceleration as automatically moving left", () => {
    const params = { initialPosition: 0, initialVelocity: 8, acceleration: -2 };
    const early = evaluateAt(params, 2);
    assert.ok(early.velocity > 0);
    assert.equal(early.acceleration, -2);
    assert.equal(positionAt(params, 2), 12);
    assert.equal(velocityAt(params, 2), 4);
  });

  it("accumulates sampled path 0 → +5 → +2 as D = 8 m, Δx = +2 m", () => {
    const path = accumulatePath([0, 5, 2]);
    assert.equal(path.position, 2);
    assert.equal(path.displacement, 2);
    assert.equal(path.distance, 8);
  });

  it("accumulates 0 → +5 → 0 → −3 as D = 13 m, Δx = −3 m", () => {
    const path = accumulatePath([0, 5, 0, -3]);
    assert.equal(path.position, -3);
    assert.equal(path.displacement, -3);
    assert.equal(path.distance, 13);
  });

  it("keeps distance non-negative", () => {
    const params = { initialPosition: 0, initialVelocity: -5, acceleration: 1 };
    assert.ok(distanceAt(params, 8) >= 0);
  });

  it("matches closed-form values when stepping at DT", () => {
    const state = createState({
      initialPosition: 0,
      initialVelocity: 8,
      acceleration: -2,
      duration: 8,
    });
    stepTo(state, 6);
    const snap = evaluateAt(state, 6);
    assert.ok(Math.abs(state.position - 12) < 1e-9);
    assert.ok(Math.abs(state.velocity + 4) < 1e-9);
    assert.ok(Math.abs(state.distance - snap.distance) < 0.05);
    assert.equal(state.reversed, true);
  });

  it("clears time, path, and history on reset", () => {
    const state = createState({
      initialPosition: 2,
      initialVelocity: 5,
      acceleration: -1,
      duration: 8,
    });
    stepTo(state, 3);
    const next = reset(state);
    assert.equal(next.time, 0);
    assert.equal(next.position, 2);
    assert.equal(next.velocity, 5);
    assert.equal(next.distance, 0);
    assert.equal(next.reversed, false);
    assert.equal(next.history.length, 1);
    assert.equal(next.history[0].time, 0);
  });

  it("does not rewind when pausing conceptually — stepTo ignores earlier targets", () => {
    const state = createState({ initialVelocity: 4, acceleration: 0, duration: 10 });
    stepTo(state, 2);
    const t = state.time;
    const x = state.position;
    stepTo(state, 1);
    assert.equal(state.time, t);
    assert.equal(state.position, x);
  });

  it("seekTo restores an earlier history sample instead of sliding the sprite", () => {
    const state = createState({ initialVelocity: 4, acceleration: 0, duration: 10 });
    stepTo(state, 3);
    seekTo(state, 1);
    assert.ok(Math.abs(state.time - 1) < 1e-9);
    assert.ok(Math.abs(state.position - 4) < 1e-9);
    assert.ok(Math.abs(state.velocity - 4) < 1e-9);
  });

  it("does not rewrite past history when acceleration changes mid-run", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 0, acceleration: 2, duration: 10 });
    stepTo(state, 2);
    const xAt2 = state.position;
    const frozen = state.history.map((row) => ({ ...row }));
    setLiveAcceleration(state, 0);
    stepTo(state, 4);
    assert.ok(Math.abs(xAt2 - 4) < 0.05);
    const past = frozen.find((row) => Math.abs(row.time - 2) < 0.02);
    const live = state.history.find((row) => Math.abs(row.time - 2) < 0.02);
    assert.ok(past);
    assert.ok(live);
    assert.ok(Math.abs(past.position - live.position) < 1e-9);
    assert.ok(Math.abs(state.velocity - 4) < 0.05);
    assert.ok(Math.abs(state.position - (xAt2 + 4 * 2)) < 0.15);
  });

  it("interval averages approach instantaneous values as the window shrinks", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 0, acceleration: 2, duration: 8 });
    stepTo(state, 4);
    const wide = intervalSnapshot(state, 0, 4);
    const tight = intervalSnapshot(state, 3.9, 4);
    assert.ok(Math.abs(wide.averageVelocity - 4) < 1e-6);
    assert.ok(Math.abs(wide.averageAcceleration - 2) < 1e-6);
    assert.ok(Math.abs(tight.averageVelocity - state.velocity) < 0.15);
    assert.ok(Math.abs(tight.averageAcceleration - 2) < 0.05);
  });

  it("accepts a stop-time challenge at v = 0", () => {
    const spec = generateChallenge(() => 0.1);
    assert.equal(spec.type, "stop-time");
    const snap = evaluateAt(spec.params, spec.targets.time);
    const result = evaluateChallenge(snap, spec);
    assert.equal(result.ok, true);
  });

  it("accepts a position-at-t challenge at the given time", () => {
    const spec = generateChallenge(() => 0.5);
    assert.equal(spec.type, "position-at-t");
    const snap = evaluateAt(spec.params, spec.targets.time);
    const result = evaluateChallenge(snap, spec);
    assert.equal(result.ok, true);
  });
});

describe("1.3 representations and wall collisions", () => {
  it("keeps equal motion-diagram spacing at constant velocity", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 4, acceleration: 0, duration: 6 });
    stepTo(state, 2);
    const dots = motionDiagramSamples(state, 0.5);
    const gaps = diagramSpacings(dots);
    assert.ok(gaps.length >= 3);
    for (const gap of gaps) assert.ok(Math.abs(gap - 2) < 0.05);
  });

  it("increases motion-diagram spacing while speeding up from rest", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 0, acceleration: 2, duration: 6 });
    stepTo(state, 2);
    const gaps = diagramSpacings(motionDiagramSamples(state, 0.5));
    for (let i = 1; i < gaps.length; i += 1) assert.ok(gaps[i] > gaps[i - 1]);
  });

  it("leaves the axis when collisions are off", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 15, acceleration: 0, duration: 4, collide: false });
    stepTo(state, 2);
    assert.ok(state.position > 20);
    assert.equal(state.bounces, 0);
  });

  it("elastically reverses velocity at the walls when collisions are on", () => {
    const state = createState({
      initialPosition: 0,
      initialVelocity: 10,
      acceleration: 0,
      duration: 8,
      collide: true,
    });
    stepTo(state, 3);
    assert.ok(Math.abs(state.position - 10) < 0.15);
    assert.ok(Math.abs(state.velocity + 10) < 0.15);
    assert.ok(state.bounces >= 1);
    assert.ok(state.position <= 20 + 1e-9);
    assert.ok(state.distance > 20);
  });

  it("keeps motion-diagram samples on the same history as the object", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 6, acceleration: -2, duration: 8 });
    stepTo(state, 3);
    const dots = motionDiagramSamples(state, 0.5);
    const at3 = dots[dots.length - 1];
    assert.ok(Math.abs(at3.position - state.position) < 0.05);
    assert.ok(Math.abs(state.velocity) < 0.05);
  });

  it("offsets return-path motion-diagram dots after a direction reversal", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 6, acceleration: -2, duration: 8 });
    stepTo(state, 5);
    const lanes = diagramLanes(motionDiagramSamples(state, 0.5));
    assert.ok(lanes.some((dot) => dot.lane === 0));
    assert.ok(lanes.some((dot) => dot.lane === 1));
    assert.ok(lanes.some((dot) => dot.turning));
  });

  it("applies piecewise acceleration cuts without rewriting earlier history", () => {
    const state = createState({
      initialPosition: 0,
      initialVelocity: 0,
      acceleration: 3,
      duration: 8,
      cuts: [
        { t: 3, a: 0 },
        { t: 6, a: -2 },
      ],
    });
    stepTo(state, 8);
    const at3 = state.history.find((row) => Math.abs(row.time - 3) < 0.02);
    assert.ok(at3);
    assert.ok(Math.abs(at3.velocity - 9) < 0.15);
    assert.ok(Math.abs(state.velocity - 5) < 0.15);
    const areas = signedAreas(state, 0, 8);
    assert.ok(Math.abs(areas.deltaV - 5) < 0.2);
    assert.ok(Math.abs(areas.displacement - (state.position - state.initialPosition)) < 0.2);
  });

  it("keeps signed v(t) area equal to displacement, including a reversal", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 6, acceleration: -2, duration: 8 });
    stepTo(state, 5);
    const win = signedAreas(state, 0, 5);
    assert.ok(Math.abs(win.displacement - (state.position - state.initialPosition)) < 0.05);
    assert.ok(win.distance > Math.abs(win.displacement) + 0.5);
    assert.ok(Math.abs(win.deltaV - (state.velocity - 6)) < 0.05);
  });

  it("samples a synchronized data table at 0.5 s", () => {
    const state = createState({ initialPosition: 0, initialVelocity: 4, acceleration: 0, duration: 4 });
    stepTo(state, 2);
    const rows = dataTableRows(state, 0.5);
    assert.equal(rows.length, 5);
    assert.ok(Math.abs(rows[4].x - 8) < 0.05);
    assert.ok(Math.abs(rows[4].v - 4) < 0.05);
  });

  it("grades a level-1 constant-speed representation challenge", () => {
    const spec = generateRepresentChallenge(() => 0, 1);
    assert.equal(spec.level, 1);
    assert.equal(spec.type, "motion-kind");
    const state = createState(spec.params);
    stepTo(state, spec.targets.time);
    const result = evaluateChallenge(
      {
        time: state.time,
        position: state.position,
        velocity: state.velocity,
        acceleration: state.acceleration,
      },
      spec,
    );
    assert.equal(result.ok, true);
  });

  it("grades a piecewise Δv challenge at t = 8 s", () => {
    const spec = generateRepresentChallenge(() => 0.9, 4);
    assert.equal(spec.type, "piecewise-a");
    const state = createState(spec.params);
    stepTo(state, 8);
    const result = evaluateChallenge(
      { time: state.time, position: state.position, velocity: state.velocity, acceleration: state.acceleration },
      spec,
    );
    assert.equal(result.ok, true);
  });
});
