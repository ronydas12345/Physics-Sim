import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  GRAVITY_ENABLED,
  RIVER_WIDTH,
  SAFE_CAPTURE,
  STATION_X,
  apparentVelocity,
  applyParams,
  boatVelocityWater,
  captureEvent,
  captureSafe,
  closingSpeed,
  cmVelocity,
  crabAngleDeg,
  createState,
  crossingTime,
  evaluateChallenge,
  CLASSIC_CHALLENGE_TYPES,
  SCENARIO_CHALLENGE_TYPE,
  generateChallenge,
  generateScenarioChallenge,
  landingY,
  observerVelocity,
  screenShift,
  setFrame,
  snapshot,
  stepTo,
  timeToDock,
} from "./relative-motion.js";

describe("RelativeMotionState Galilean engine", () => {
  it("adds collinear walkway velocities v_PG = v_PW + v_WG", () => {
    const state = createState({ scenario: "airport", vPW: 1.5, vWG: 2, xP0: -8 });
    stepTo(state, 4);
    const snap = snapshot(state);
    assert.equal(snap.vPG, 3.5);
    assert.equal(snap.world.xP, -8 + 3.5 * 4);
  });

  it("leaves world motion unchanged when the observer frame switches", () => {
    const state = createState({ scenario: "airport", vPW: 1.2, vWG: 1.8, xP0: -5 });
    stepTo(state, 3);
    const xWorld = snapshot(state).world.xP;
    setFrame(state, "walkway");
    assert.equal(snapshot(state).world.xP, xWorld);
    setFrame(state, "passenger");
    assert.equal(snapshot(state).world.xP, xWorld);
  });

  it("gives apparent v_i = v_i,ground − v_O", () => {
    const state = createState({ scenario: "airport", vPW: 1.5, vWG: 2, frame: "walkway" });
    const app = apparentVelocity(state, 3.5, 0);
    assert.equal(app.vx, 1.5);
    setFrame(state, "passenger");
    const still = apparentVelocity(state, 3.5, 0);
    assert.equal(still.vx, 0);
  });

  it("has zero screen shift when the observer is at rest on the ground", () => {
    const state = createState({ scenario: "airport", frame: "ground", vPW: 2, vWG: 1 });
    stepTo(state, 5);
    const shift = screenShift(state);
    assert.equal(shift.x, 0);
    assert.equal(shift.y, 0);
  });

  it("scrolls the world by −v_O t in a moving frame and never uses wall-clock drift", () => {
    const state = createState({ scenario: "airport", frame: "walkway", vWG: 2, vPW: 1 });
    stepTo(state, 3);
    assert.equal(screenShift(state).x, -6);
    assert.equal(observerVelocity(state).vx, 2);
  });

  it("keeps Δt and relative acceleration invariant across frames", () => {
    const a = createState({ scenario: "airport", duration: 12, vPW: 1, vWG: 2 });
    const b = createState({ scenario: "airport", duration: 12, vPW: 1, vWG: 2, frame: "passenger" });
    stepTo(a, 4);
    stepTo(b, 4);
    assert.equal(a.time, b.time);
    assert.equal(snapshot(a).acceleration, 0);
    assert.equal(snapshot(b).acceleration, 0);
    assert.equal(a.duration, b.duration);
  });

  it("freezes the current in the water frame (buoy apparent velocity 0)", () => {
    const state = createState({ scenario: "ferry", vWS: 2.5, vBW: 4, headingDeg: 0, frame: "water" });
    const app = apparentVelocity(state, 0, 2.5);
    assert.equal(app.vx, 0);
    assert.equal(app.vy, 0);
    const shores = apparentVelocity(state, 0, 0);
    assert.equal(shores.vy, -2.5);
  });

  it("adds the 2D ferry triangle v_BS = v_BW + v_WS", () => {
    const bw = boatVelocityWater(4, 0);
    assert.equal(bw.vx, 4);
    assert.ok(Math.abs(bw.vy) < 1e-12);
    const state = createState({ scenario: "ferry", vBW: 4, headingDeg: 0, vWS: 2 });
    const snap = snapshot(state);
    assert.equal(snap.world.vBSx, 4);
    assert.equal(snap.world.vBSy, 2);
    assert.equal(crossingTime(state), RIVER_WIDTH / 4);
    assert.equal(landingY(state), 2 * (RIVER_WIDTH / 4));
  });

  it("computes the crab heading that cancels downstream drift", () => {
    const ang = crabAngleDeg(2, 4);
    assert.ok(ang != null);
    assert.ok(Math.abs(ang - 30) < 1e-6);
    const state = createState({ scenario: "ferry", vBW: 4, vWS: 2, headingDeg: ang });
    assert.ok(Math.abs(landingY(state)) < 1e-6);
  });

  it("forms relative docking velocity v_CS = v_CG − v_SG", () => {
    const state = createState({
      scenario: "docking",
      vCGx: 2.8,
      vSGx: 2,
      xC0: 0,
    });
    assert.ok(Math.abs(closingSpeed(state) - 0.8) < 1e-12);
    assert.equal(captureSafe(state), true);
    const t = timeToDock(state);
    assert.ok(Math.abs(t - (STATION_X - 6) / 0.8) < 1e-9);
  });

  it("flags closing speeds above the 1.0 m/s capture limit", () => {
    const state = createState({ scenario: "docking", vCGx: 3.4, vSGx: 2 });
    assert.equal(closingSpeed(state), 1.4);
    assert.equal(captureSafe(state), false);
    assert.ok(1.4 > SAFE_CAPTURE);
  });

  it("hides gravity: inertial frames only", () => {
    assert.equal(GRAVITY_ENABLED, false);
  });

  it("rebuilds x(t) slope when the observer frame changes", () => {
    const state = createState({ scenario: "airport", vPW: 1.5, vWG: 2, frame: "ground" });
    stepTo(state, 2);
    assert.equal(snapshot(state).velocity, 3.5);
    setFrame(state, "walkway");
    assert.equal(snapshot(state).velocity, 1.5);
    setFrame(state, "passenger");
    assert.equal(snapshot(state).velocity, 0);
  });

  it("does not auto-scroll the inertial grid when that frame is selected", () => {
    const state = createState({ scenario: "docking", frame: "inertial", vCGx: 2.8, vSGx: 2 });
    stepTo(state, 5);
    assert.equal(screenShift(state).x, 0);
    assert.equal(observerVelocity(state).vx, 0);
  });

  it("grades a walkway resultant challenge from the live snapshot", () => {
    const spec = generateChallenge(1, () => 0.1);
    const state = createState(spec.params);
    const measured = snapshot(state);
    const result = evaluateChallenge(measured, spec);
    assert.equal(result.ok, true);
  });

  it("grades ferry crossing time and docking relative velocity", () => {
    const ferrySpec = generateChallenge(3, () => 0.0);
    const ferry = createState(ferrySpec.params);
    assert.equal(evaluateChallenge(snapshot(ferry), ferrySpec).ok, true);
    const dockSpec = generateChallenge(4, () => 0.2);
    const dock = createState(dockSpec.params);
    const graded = evaluateChallenge(snapshot(dock), dockSpec);
    assert.equal(graded.ok, true);
  });

  it("locks each illustrated scenario to a single challenge type", () => {
    assert.deepEqual(SCENARIO_CHALLENGE_TYPE, {
      airport: "walkway-resultant",
      ferry: "ferry-cross",
      docking: "dock-rel",
    });
    for (let i = 0; i < 24; i += 1) {
      const rng = () => (i * 0.17 + 0.03) % 1;
      assert.equal(generateScenarioChallenge("airport", rng).type, "walkway-resultant");
      assert.equal(generateChallenge(4, rng, { scenario: "airport" }).type, "walkway-resultant");
      assert.equal(generateScenarioChallenge("ferry", rng).type, "ferry-cross");
      assert.equal(generateChallenge(1, rng, { scenario: "ferry" }).type, "ferry-cross");
      assert.equal(generateScenarioChallenge("docking", rng).type, "dock-rel");
      assert.equal(generateChallenge(2, rng, { scenario: "docking" }).type, "dock-rel");
    }
  });

  it("classic pool includes every scenario experiment", () => {
    const types = new Set();
    for (const level of [1, 2, 3, 4]) {
      for (let i = 0; i < 36; i += 1) {
        types.add(generateChallenge(level, () => (i * 0.11 + level * 0.07) % 1).type);
      }
    }
    for (const type of CLASSIC_CHALLENGE_TYPES) {
      assert.equal(types.has(type), true, type);
    }
  });

  it("treats station velocity and station x0 as docking inputs", () => {
    const state = createState({
      scenario: "docking",
      vCGx: 4.1,
      vSGx: 3.1,
      xC0: 10,
      xStation0: 50,
    });
    assert.ok(Math.abs(closingSpeed(state) - 1) < 1e-12);
    const t = timeToDock(state);
    assert.ok(Math.abs(t - (50 - 6 - 10) / 1) < 1e-9);
  });

  it("passes through the ring when collision is off", () => {
    const state = createState({
      scenario: "docking",
      vCGx: 2.8,
      vSGx: 2,
      allowCollision: false,
      duration: 50,
    });
    const t = timeToDock(state);
    stepTo(state, t + 2);
    const w = snapshot(state).world;
    assert.equal(w.docked, false);
    assert.equal(w.captureLight, false);
    assert.ok(Math.abs(w.vCGx - 2.8) < 1e-9);
    assert.ok(Math.abs(w.vSGx - 2) < 1e-9);
    assert.equal(captureEvent(state), null);
  });

  it("sticks at v_CM, turns the capture light on, and leaves the center of mass unchanged", () => {
    const mC = 4;
    const mS = 12;
    const vCGx = 2.8;
    const vSGx = 2;
    const vCMx = (mC * vCGx + mS * vSGx) / (mC + mS);
    const state = createState({
      scenario: "docking",
      vCGx,
      vSGx,
      mC,
      mS,
      allowCollision: true,
      duration: 50,
    });
    assert.ok(Math.abs(cmVelocity(state).vx - vCMx) < 1e-12);
    const tMeet = timeToDock(state);
    stepTo(state, tMeet - 0.05);
    const before = snapshot(state).world;
    assert.equal(before.docked, false);
    const xCM0 = before.xCM;
    stepTo(state, tMeet + 0.05);
    const after = snapshot(state).world;
    assert.equal(after.docked, true);
    assert.equal(after.captureLight, true);
    assert.ok(Math.abs(after.vCGx - vCMx) < 1e-9);
    assert.ok(Math.abs(after.vSGx - vCMx) < 1e-9);
    assert.ok(Math.abs(after.vCSx) < 1e-9);
    assert.ok(Math.abs(after.vCMx - vCMx) < 1e-9);
    assert.ok(Math.abs(after.xCM - (xCM0 + vCMx * 0.1)) < 1e-6);
    setFrame(state, "station");
    const inStation = snapshot(state);
    assert.ok(Math.abs(inStation.velocity) < 1e-9);
    assert.ok(Math.abs(inStation.extraVelocity) < 1e-9);
  });

  it("does not capture when the y-gap at the ring exceeds the capture window", () => {
    const state = createState({
      scenario: "docking",
      vCGx: 2.8,
      vSGx: 2,
      vCGy: 0.4,
      allowCollision: true,
      duration: 50,
    });
    const t = timeToDock(state);
    stepTo(state, t + 0.2);
    assert.equal(snapshot(state).world.docked, false);
  });

  it("keeps applyParams from leaking the previous scenario’s frame id", () => {
    const airport = createState({ scenario: "airport", frame: "walkway" });
    const ferry = applyParams(airport, { scenario: "ferry" });
    assert.equal(ferry.scenario, "ferry");
    assert.equal(ferry.frame, "shore");
  });
});
