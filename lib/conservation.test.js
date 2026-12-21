import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPreset,
  coasterGeom,
  coasterHeight,
  createState,
  elasticPE,
  gravitationalPE,
  kineticEnergy,
  snapshot,
  stepTo,
  totalEnergy,
} from "./conservation.js";

function almost(a, b, eps = 0.2) {
  assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b} (eps ${eps})`);
}

test("energy identities are live ½mv², mgh, ½kx², and their sum", () => {
  almost(kineticEnergy(2, 4), 16, 1e-9);
  almost(gravitationalPE(2, 9.8, 5, 0), 98, 1e-9);
  almost(elasticPE(100, 0.4), 8, 1e-9);
  almost(totalEnergy(16, 98, 8, 2), 124, 1e-9);
  const state = createState({ model: "coaster", mass: 2, hStart: 5, mu: 0, g: 9.8, curvature: 0.08 });
  const snap = snapshot(state);
  almost(snap.Ug, gravitationalPE(2, 9.8, snap.h, 0), 1e-6);
  almost(snap.KE, kineticEnergy(2, snap.v), 1e-6);
  almost(snap.Etotal, snap.KE + snap.Ug + snap.Us + snap.Eth, 1e-6);
  almost(snap.Etotal, snap.E0, 1e-6);
});

test("frictionless coaster returns to the starting height", () => {
  const state = createState({ model: "coaster", preset: "smooth-crest", mu: 0, hStart: 6, curvature: 0.08 });
  const h0 = snapshot(state).h;
  stepTo(state, 4.5);
  let peak = 0;
  for (const row of state.history) {
    if (row.x > 0) peak = Math.max(peak, row.h);
  }
  assert.ok(peak > 5.2, `other-side peak ${peak} too low`);
  almost(peak, h0, 0.45);
  const snap = snapshot(state);
  assert.ok(snap.Eth < 0.05);
  assert.equal(snap.conserved, true);
});

test("nonzero μk raises Eth and caps the far apex", () => {
  const smooth = createState({ model: "coaster", hStart: 6, curvature: 0.08, mu: 0, mass: 2 });
  const rough = createState({ model: "coaster", hStart: 6, curvature: 0.08, mu: 0.12, mass: 2 });
  stepTo(smooth, 4.5);
  stepTo(rough, 4.5);
  let peakSmooth = 0;
  let peakRough = 0;
  for (const row of smooth.history) if (row.x > 0) peakSmooth = Math.max(peakSmooth, row.h);
  for (const row of rough.history) if (row.x > 0) peakRough = Math.max(peakRough, row.h);
  assert.ok(snapshot(rough).Eth > 2, "rough track should store thermal energy");
  assert.ok(peakRough < peakSmooth - 0.3, `rough apex ${peakRough} should be below smooth ${peakSmooth}`);
  assert.equal(snapshot(rough).conserved, true);
});

test("undamped pendulum keeps Eth = 0 while Etotal holds", () => {
  const state = createState({ model: "pendulum", damping: 0, theta0: 50, length: 2, mass: 2 });
  stepTo(state, 3);
  const snap = snapshot(state);
  assert.ok(snap.Eth < 0.05);
  assert.equal(snap.conserved, true);
  assert.ok(snap.KE + snap.Ug > 1);
});

test("damped pendulum moves mechanical energy into Eth", () => {
  const state = createState({ model: "pendulum", damping: 0.25, theta0: 50, length: 2, mass: 2 });
  const e0 = snapshot(state).Emech;
  stepTo(state, 6);
  const snap = snapshot(state);
  assert.ok(snap.Eth > 0.5);
  assert.ok(snap.Emech < e0 - 0.4);
  assert.equal(snap.conserved, true);
});

test("arrestor sled turns Us into Eth over fk d after launch", () => {
  const mass = 1.5;
  const k = 120;
  const x0 = -0.3;
  const mu = 0.22;
  const g = 9.8;
  const state = createState({ model: "sled", mass, k, x0, mu, g });
  const Us0 = snapshot(state).Us;
  almost(Us0, elasticPE(k, x0), 1e-6);
  stepTo(state, 8);
  const snap = snapshot(state);
  almost(snap.Eth, Us0, 0.8);
  const expectD = Us0 / (mu * mass * g);
  almost(snap.runway, expectD, 0.35);
  assert.ok(snap.stopped || snap.v < 0.2);
  assert.equal(snap.conserved, true);
});

test("ice launch leaves Eth near zero after the spring expands", () => {
  const state = createState({ model: "sled", preset: "ice-launch", mu: 0 });
  stepTo(state, 1.2);
  const snap = snapshot(state);
  assert.ok(snap.x > 0);
  assert.ok(snap.Eth < 0.05);
  assert.ok(snap.KE > 1);
  assert.equal(snap.conserved, true);
});

test("applyPreset switches models without baking energy numbers", () => {
  let state = createState({ model: "coaster" });
  state = applyPreset(state, "undamped-swing");
  assert.equal(state.model, "pendulum");
  const src = String(createState);
  assert.equal(src.includes("98.00"), false);
});

test("snapshot net force is F = ma of the live constraint, including rest", () => {
  const sled = snapshot(createState({ model: "sled", preset: "ice-launch", k: 120, x0: -0.3, mass: 1.5 }));
  almost(sled.Fx, 120 * 0.3, 1e-6);
  almost(sled.Fy, 0, 1e-6);
  almost(sled.Fnet, 36, 1e-6);
  almost(sled.fAngleDeg, 0, 1e-6);

  const pend = snapshot(createState({ model: "pendulum", theta0: 50, length: 2, mass: 2, g: 9.8, damping: 0 }));
  const theta = (50 * Math.PI) / 180;
  almost(pend.Fnet, 2 * 9.8 * Math.abs(Math.sin(theta)), 0.05);
  almost(pend.Fx, -2 * 9.8 * Math.sin(theta) * Math.cos(theta), 0.05);
  almost(pend.Fy, -2 * 9.8 * Math.sin(theta) ** 2, 0.05);

  const coast = createState({ model: "coaster", hStart: 6, curvature: 0.08, mu: 0, mass: 2, g: 9.8 });
  const rest = snapshot(coast);
  const geom = coasterGeom(coast.x, coast.curvature);
  almost(rest.Fnet, 2 * 9.8 * Math.abs(geom.sinTheta), 0.08);
  assert.ok(rest.Fx > 1, `valley-ward Fx ${rest.Fx}`);
  assert.ok(rest.Fy < -1, `downhill Fy ${rest.Fy}`);
});

test("coaster valley net force points up from curvature", () => {
  const state = createState({ model: "coaster", hStart: 6, curvature: 0.08, mu: 0, mass: 2 });
  let valley = snapshot(state);
  for (let t = 0.05; t <= 3; t += 0.05) {
    stepTo(state, t);
    const snap = snapshot(state);
    if (Math.abs(snap.x) < Math.abs(valley.x)) valley = snap;
    if (Math.abs(snap.x) < 0.25) {
      valley = snap;
      break;
    }
  }
  assert.ok(Math.abs(valley.x) < 0.8, `closest x ${valley.x}`);
  assert.ok(valley.Fy > 2, `expected centripetal +Fy at valley, got ${valley.Fy}`);
  assert.ok(valley.Fnet > 2);
});
