import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  K_MAX,
  K_MIN,
  MASS_MAX,
  X_MAX,
  applyExperiment,
  clampK,
  clampX,
  createState,
  displacementForEnergy,
  elasticPE,
  energiesMatch,
  evaluateChallenge,
  evaluateForces,
  generateChallenge,
  gravitationalPE,
  heightForEnergy,
  kForEnergy,
  liveState,
  sampleElasticCurve,
  sampleGravityCurve,
  setMass,
  snapshot,
  springForce,
  stepTo,
  ugSlope,
} from "./potential.js";

function almost(actual, expected, eps = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= eps, `${actual} ≉ ${expected}`);
}

describe("3.3 potential energy", () => {
  it("computes Ug = mg(h − href)", () => {
    almost(gravitationalPE(2, 9.8, 5, 0), 98);
    almost(gravitationalPE(2, 9.8, 5, 2), 58.8);
    almost(gravitationalPE(2, 9.8, 2, 5), -58.8);
  });

  it("is linear in mass and in height at fixed reference", () => {
    almost(gravitationalPE(4, 9.8, 5, 0), 2 * gravitationalPE(2, 9.8, 5, 0));
    almost(gravitationalPE(2, 9.8, 10, 0), 2 * gravitationalPE(2, 9.8, 5, 0));
    almost(ugSlope(2, 9.8), 19.6);
  });

  it("shifts numerical Ug when the reference height changes", () => {
    const high = gravitationalPE(3, 10, 8, 0);
    const shifted = gravitationalPE(3, 10, 8, 2);
    almost(high - shifted, 3 * 10 * 2);
  });

  it("computes Us = ½kx² and is even in x", () => {
    almost(elasticPE(200, 0.4), 16);
    almost(elasticPE(200, -0.4), 16);
    almost(elasticPE(200, 0), 0);
  });

  it("quadruples Us when displacement doubles", () => {
    almost(elasticPE(100, 0.8), 4 * elasticPE(100, 0.4));
  });

  it("doubles Us when k doubles at fixed x", () => {
    almost(elasticPE(200, 0.5), 2 * elasticPE(100, 0.5));
  });

  it("uses this lab's k and x clamps, not the 2.8 spring lab", () => {
    almost(clampK(9), K_MIN);
    almost(clampK(600), K_MAX);
    almost(clampX(1), 1);
    almost(clampX(-1), -1);
    almost(clampX(2), X_MAX);
    almost(elasticPE(500, 1), 250);
  });

  it("measures spring displacement from equilibrium with Fs = −kx", () => {
    almost(springForce(100, 0.4), -40);
    almost(springForce(100, -0.4), 40);
    almost(springForce(100, 0), 0);
  });

  it("inverts Ug and Us for the challenge solvers", () => {
    almost(heightForEnergy(98, 2, 9.8, 0), 5);
    almost(displacementForEnergy(16, 200, 1), 0.4);
    almost(displacementForEnergy(16, 200, -1), -0.4);
    almost(kForEnergy(16, 0.4), 200);
  });

  it("treats equal |x| as matching stored energy", () => {
    assert.equal(energiesMatch(elasticPE(80, 0.6), elasticPE(80, -0.6)), true);
  });

  it("samples a linear gravity landscape and a parabolic spring landscape", () => {
    const gravity = sampleGravityCurve({ mass: 2, g: 10, href: 1, hMax: 20, steps: 4 });
    almost(gravity[0].U, 2 * 10 * (0 - 1));
    almost(gravity.at(-1).U, 2 * 10 * (20 - 1));
    const elastic = sampleElasticCurve({ k: 200, steps: 4 });
    const left = elastic[0];
    const right = elastic.at(-1);
    almost(left.U, right.U);
    const mid = elastic[Math.floor(elastic.length / 2)];
    assert.ok(mid.U <= left.U);
    almost(mid.x, 0, 1e-6);
  });

  it("balances Fg and N on a held platform", () => {
    const state = createState({ environment: "gravity", gravityConfig: "platform", mass: 2, g: 9.8 });
    const forces = evaluateForces(state);
    almost(forces.Fg, 19.6);
    almost(forces.N, 19.6);
    almost(forces.hold, 0);
  });

  it("puts a hold force on an incline so the object stays put", () => {
    const state = createState({ environment: "gravity", gravityConfig: "incline", mass: 2, g: 10, inclineDeg: 30 });
    const forces = evaluateForces(state);
    almost(forces.Fg, 20);
    almost(forces.N, 20 * Math.cos(Math.PI / 6));
    almost(forces.hold, 20 * Math.sin(Math.PI / 6));
  });

  it("does not treat potential energy as a force", () => {
    const live = liveState(createState({ mass: 4, height: 10, k: 100, x: 0.5 }));
    assert.equal("U" in live, true);
    assert.equal("Ug" in live, true);
    assert.ok(!("Fpe" in live));
    assert.ok(!("FU" in live));
  });

  it("loads each built-in experiment", () => {
    const state = createState();
    applyExperiment(state, "spring-x");
    assert.equal(state.environment, "elastic");
    almost(state.k, 100);
    applyExperiment(state, "compare");
    assert.equal(state.environment, "compare");
    const live = liveState(state);
    assert.ok(Number.isFinite(live.Ug) && Number.isFinite(live.Us));
  });

  it("scans height or displacement during play, then restores the set values", () => {
    const state = createState({ environment: "elastic", x: 0.5, k: 100 });
    stepTo(state, 2);
    assert.equal(state.running, true);
    almost(state.displayX, 0, 0.02);
    stepTo(state, 4);
    assert.equal(state.done, true);
    almost(state.displayX, 0.5);
    almost(snapshot(state).Us, elasticPE(100, 0.5));
  });

  it("clamps mass to the lab range", () => {
    const state = createState({ mass: 100 });
    almost(state.mass, MASS_MAX);
  });

  it("computes dam-scale gravitational energy without classic mass clamps", () => {
    almost(gravitationalPE(10000, 9.8, 18, 0), 1.764e6);
    almost(gravitationalPE(10000, 9.8, 25, 0), 2.45e6);
  });

  it("accepts cave mass bounds beyond the classic lab max", () => {
    const state = createState();
    setMass(state, 25, { min: 5, max: 100 });
    almost(state.mass, 25);
  });

  it("generates and evaluates each challenge type", () => {
    const types = new Set();
    for (let i = 0; i < 40; i += 1) {
      const spec = generateChallenge(() => (i % 5) / 5 + 0.01);
      types.add(spec.type);
      const measured = {};
      if (spec.type === "find-height" || spec.type === "match-ug") {
        measured.height = spec.targets.height;
        measured.Ug = spec.targets.Ug;
      } else if (spec.type === "find-x") {
        measured.x = -spec.targets.xMag;
        measured.Us = spec.targets.Us;
      } else if (spec.type === "find-k") {
        measured.k = spec.targets.k;
        measured.Us = spec.targets.Us;
      } else if (spec.type === "doubling") {
        if (spec.targets.kind === "height") {
          measured.height = spec.targets.height;
          measured.Ug = spec.targets.Ug;
        } else {
          measured.x = spec.targets.xMag;
          measured.Us = spec.targets.Us;
        }
      }
      assert.equal(evaluateChallenge(measured, spec).ok, true, spec.type);
    }
    assert.ok(types.has("find-height"));
    assert.ok(types.has("find-x"));
    assert.ok(types.has("find-k"));
    assert.ok(types.has("match-ug"));
    assert.ok(types.has("doubling"));
  });

  it("rejects a compressed-only answer when the energy does not match", () => {
    const spec = generateChallenge(() => 0.3);
    assert.equal(spec.type, "find-x");
    assert.equal(evaluateChallenge({ x: 0, Us: 0 }, spec).ok, false);
  });
});
