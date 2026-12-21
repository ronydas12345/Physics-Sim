/**
 * Conservation of energy for Simulation 3.4.
 * Live identities only: KE = ½mv², Ug = mgh, Us = ½kx², Eth from dissipation,
 * Etotal = KE + Ug + Us + Eth. No hardcoded joule values.
 */

import { DT, DURATION_MAX, DURATION_MIN, PLAYBACK_SPEEDS } from "./forces.js";
import { clamp, formatSigned, formatUnsigned } from "./kinematics1d.js";

export {
  DT,
  DURATION_MAX,
  DURATION_MIN,
  PLAYBACK_SPEEDS,
  clamp,
  formatSigned,
  formatUnsigned,
};

export const G_DEFAULT = 9.8;
export const MASS_MIN = 0.5;
export const MASS_MAX = 20;
export const G_MIN = 1;
export const G_MAX = 25;
export const MU_MAX = 0.6;
export const ENERGY_EPSILON = 0.12;
export const V_STOP = 0.03;
export const COASTER_SPAN = 10;
export const CURVE_MIN = 0.03;
export const CURVE_MAX = 0.18;
export const H_MIN = 1;
export const H_MAX = 12;
export const L_MIN = 0.6;
export const L_MAX = 4;
export const THETA_MIN = 8;
export const THETA_MAX = 80;
export const DAMP_MAX = 1.2;
export const K_MIN = 20;
export const K_MAX = 400;
export const X0_MIN = -0.55;
export const X0_MAX = -0.04;
export const SLED_MAX_X = 8;

export const MODELS = Object.freeze([
  { id: "coaster", label: "Coaster Crest", scene: "coaster" },
  { id: "pendulum", label: "Spacesuit Swing", scene: "pendulum" },
  { id: "sled", label: "Orbital Carrier Catapult", scene: "sled" },
]);

export const PRESETS = Object.freeze([
  {
    id: "smooth-crest",
    model: "coaster",
    label: "Frictionless crest",
    mass: 2,
    g: G_DEFAULT,
    hStart: 6,
    curvature: 0.08,
    mu: 0,
  },
  {
    id: "rough-track",
    model: "coaster",
    label: "Rough track",
    mass: 2,
    g: G_DEFAULT,
    hStart: 6,
    curvature: 0.08,
    mu: 0.12,
  },
  {
    id: "high-drop",
    model: "coaster",
    label: "High drop",
    mass: 3,
    g: G_DEFAULT,
    hStart: 9,
    curvature: 0.1,
    mu: 0,
  },
  {
    id: "undamped-swing",
    model: "pendulum",
    label: "Undamped swing",
    mass: 2,
    g: G_DEFAULT,
    length: 2,
    theta0: 50,
    damping: 0,
  },
  {
    id: "damped-swing",
    model: "pendulum",
    label: "Damped swing",
    mass: 2,
    g: G_DEFAULT,
    length: 2,
    theta0: 50,
    damping: 0.18,
  },
  {
    id: "ice-launch",
    model: "sled",
    label: "Ice launch",
    mass: 1.5,
    g: G_DEFAULT,
    k: 120,
    x0: -0.3,
    mu: 0,
  },
  {
    id: "arrestor",
    model: "sled",
    label: "Arrestor bed",
    mass: 1.5,
    g: G_DEFAULT,
    k: 120,
    x0: -0.3,
    mu: 0.22,
  },
]);

function modelById(id) {
  return MODELS.some((m) => m.id === id) ? id : "coaster";
}

export function presetById(id) {
  return PRESETS.find((p) => p.id === id) || PRESETS[0];
}

export function presetsFor(model) {
  return PRESETS.filter((p) => p.model === modelById(model));
}

export function clampMass(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 2;
  return clamp(n, MASS_MIN, MASS_MAX);
}

export function clampG(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return G_DEFAULT;
  return clamp(n, G_MIN, G_MAX);
}

export function clampMu(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return clamp(n, 0, MU_MAX);
}

export function clampCurvature(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0.08;
  return clamp(n, CURVE_MIN, CURVE_MAX);
}

export function clampHeight(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 6;
  return clamp(n, H_MIN, H_MAX);
}

export function clampLength(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 2;
  return clamp(n, L_MIN, L_MAX);
}

export function clampThetaDeg(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 50;
  return clamp(n, THETA_MIN, THETA_MAX);
}

export function clampDamping(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return clamp(n, 0, DAMP_MAX);
}

export function clampK(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 120;
  return clamp(n, K_MIN, K_MAX);
}

export function clampX0(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return -0.3;
  return clamp(n, X0_MIN, X0_MAX);
}

export function kineticEnergy(mass, speed) {
  const v = Number(speed) || 0;
  return 0.5 * Math.max(clampMass(mass), 1e-9) * v * v;
}

export function gravitationalPE(mass, g, h, href = 0) {
  return clampMass(mass) * clampG(g) * ((Number(h) || 0) - (Number(href) || 0));
}

export function elasticPE(k, x) {
  const d = Number(x) || 0;
  return 0.5 * clampK(k) * d * d;
}

export function totalEnergy(KE, Ug, Us, Eth) {
  return (Number(KE) || 0) + (Number(Ug) || 0) + (Number(Us) || 0) + (Number(Eth) || 0);
}

export function coasterHeight(x, curvature) {
  return clampCurvature(curvature) * (Number(x) || 0) ** 2;
}

export function coasterGeom(x, curvature) {
  const c = clampCurvature(curvature);
  const xx = Number(x) || 0;
  const yp = 2 * c * xx;
  const mag = Math.hypot(1, yp) || 1;
  return {
    x: xx,
    h: c * xx * xx,
    slope: yp,
    sinTheta: yp / mag,
    cosTheta: 1 / mag,
    angle: Math.atan(yp),
  };
}

export function coasterStartX(hStart, curvature) {
  const c = Math.max(clampCurvature(curvature), 1e-6);
  const h = clampHeight(hStart);
  return -Math.min(COASTER_SPAN, Math.sqrt(h / c));
}

export function pendulumHeight(theta, length) {
  return clampLength(length) * (1 - Math.cos(Number(theta) || 0));
}

function energiesOf(state) {
  const mass = clampMass(state.mass);
  const g = clampG(state.g);
  let h = 0;
  let Us = 0;
  let speed = Number(state.v) || 0;
  if (state.model === "pendulum") {
    h = pendulumHeight(state.theta, state.length);
    speed = clampLength(state.length) * (Number(state.omega) || 0);
  } else if (state.model === "sled") {
    h = 0;
    const x = Number(state.x) || 0;
    Us = x < 0 ? elasticPE(state.k, x) : 0;
    speed = Number(state.v) || 0;
  } else {
    h = coasterHeight(state.x, state.curvature);
    speed = Number(state.v) || 0;
  }
  const KE = kineticEnergy(mass, speed);
  const Ug = gravitationalPE(mass, g, h, 0);
  const Eth = Math.max(0, Number(state.Eth) || 0);
  const Emech = KE + Ug + Us;
  const Etotal = totalEnergy(KE, Ug, Us, Eth);
  return { KE, Ug, Us, Eth, Emech, Etotal, h, speed };
}

function sampleHistory(state, extra) {
  return {
    time: state.time,
    KE: extra.KE,
    Ug: extra.Ug,
    Us: extra.Us,
    Eth: extra.Eth,
    Emech: extra.Emech,
    Etotal: extra.Etotal,
    h: extra.h,
    v: extra.speed,
    x: state.x,
    theta: state.theta,
  };
}

function pushHistory(state, extra) {
  const last = state.history[state.history.length - 1];
  if (last && state.time - last.time < 0.04) return;
  state.history.push(sampleHistory(state, extra));
  if (state.history.length > 800) state.history.splice(0, state.history.length - 800);
}

function defaultsFrom(params = {}) {
  const model = modelById(params.model ?? params.scenario);
  const fallback = presetsFor(model)[0];
  const preset = PRESETS.find((p) => p.id === params.preset && p.model === model) || fallback;
  return {
    model,
    preset: params.preset && PRESETS.some((p) => p.id === params.preset) ? params.preset : preset.id,
    mass: clampMass(params.mass ?? preset.mass),
    g: clampG(params.g ?? preset.g),
    href: 0,
    hStart: clampHeight(params.hStart ?? preset.hStart ?? 6),
    curvature: clampCurvature(params.curvature ?? preset.curvature ?? 0.08),
    mu: clampMu(params.mu ?? preset.mu ?? 0),
    length: clampLength(params.length ?? preset.length ?? 2),
    theta0: clampThetaDeg(params.theta0 ?? preset.theta0 ?? 50),
    damping: clampDamping(params.damping ?? preset.damping ?? 0),
    k: clampK(params.k ?? preset.k ?? 120),
    x0: clampX0(params.x0 ?? preset.x0 ?? -0.3),
    duration: clamp(Number(params.duration) || 12, DURATION_MIN, DURATION_MAX),
    planetId: params.planetId || "earth",
    showVectors: params.showVectors !== false,
    showPie: Boolean(params.showPie),
  };
}

function initialPose(base) {
  if (base.model === "pendulum") {
    const theta = (base.theta0 * Math.PI) / 180;
    return { x: 0, v: 0, theta, omega: 0, path: 0, runway: 0, stopped: false };
  }
  if (base.model === "sled") {
    return { x: base.x0, v: 0, theta: 0, omega: 0, path: 0, runway: 0, stopped: false };
  }
  return {
    x: coasterStartX(base.hStart, base.curvature),
    v: 0,
    theta: 0,
    omega: 0,
    path: 0,
    runway: 0,
    stopped: false,
  };
}

export function createState(params = {}) {
  const base = defaultsFrom(params);
  const pose = initialPose(base);
  const state = {
    ...base,
    ...pose,
    time: 0,
    Eth: 0,
    E0: 0,
    history: [],
    running: false,
    done: false,
  };
  const extra = energiesOf(state);
  state.E0 = extra.Etotal;
  state.history = [sampleHistory(state, extra)];
  return state;
}

export function reset(state) {
  return createState(state);
}

export function applyPreset(state, id) {
  const preset = presetById(id);
  return createState({ ...state, ...preset, preset: preset.id, model: preset.model });
}

export function setModel(state, id) {
  const model = modelById(id);
  const preset = presetsFor(model)[0];
  return createState({ ...state, ...preset, model, preset: preset.id });
}

function coasterAccel(x, v, curvature, g, mu) {
  const geom = coasterGeom(x, curvature);
  const friction = mu > 0 && Math.abs(v) > V_STOP ? mu * g * Math.abs(geom.cosTheta) * Math.sign(v) : 0;
  return -g * geom.sinTheta - friction;
}

function stepCoaster(state, dt) {
  const g = clampG(state.g);
  const mu = clampMu(state.mu);
  const c = clampCurvature(state.curvature);
  if (state.stopped) return;
  const geom = coasterGeom(state.x, c);
  const a = coasterAccel(state.x, state.v, c, g, mu);
  if (Math.abs(state.v) < V_STOP && a * Math.sign(state.v || geom.sinTheta || 1) >= 0 && mu > 0) {
    state.v = 0;
    state.stopped = true;
    return;
  }
  const k1v = a * dt;
  const k1x = state.v * geom.cosTheta * dt;
  const midX = state.x + k1x;
  const midV = state.v + k1v;
  const geom2 = coasterGeom(midX, c);
  const a2 = coasterAccel(midX, midV, c, g, mu);
  const k2v = a2 * dt;
  const k2x = midV * geom2.cosTheta * dt;
  const ds = Math.abs(0.5 * (k1x / (geom.cosTheta || 1e-9) + k2x / (geom2.cosTheta || 1e-9)));
  state.v += 0.5 * (k1v + k2v);
  state.x += 0.5 * (k1x + k2x);
  if (Math.abs(state.x) > COASTER_SPAN) {
    state.x = Math.sign(state.x) * COASTER_SPAN;
    state.v = 0;
    state.stopped = true;
  }
  if (mu > 0) {
    const nFactor = g * Math.abs(geom.cosTheta);
    state.Eth += clampMass(state.mass) * mu * nFactor * ds;
    state.path += ds;
  }
  if (Math.abs(state.v) < V_STOP * 0.4 && mu > 0) {
    state.v = 0;
    state.stopped = true;
  }
}

function stepPendulum(state, dt) {
  const L = clampLength(state.length);
  const g = clampG(state.g);
  const m = clampMass(state.mass);
  const b = clampDamping(state.damping);
  const alpha = -(g / L) * Math.sin(state.theta) - (b / m) * state.omega;
  state.omega += alpha * dt;
  state.theta += state.omega * dt;
  const speed = L * state.omega;
  if (b > 0) {
    state.Eth += b * speed * speed * dt;
    state.path += Math.abs(speed) * dt;
  }
}

export function netForceOf(state) {
  const m = clampMass(state.mass);
  const g = clampG(state.g);
  let ax = 0;
  let ay = 0;
  if (state.model === "pendulum") {
    const L = clampLength(state.length);
    const theta = Number(state.theta) || 0;
    const omega = Number(state.omega) || 0;
    const b = clampDamping(state.damping);
    const alpha = -(g / L) * Math.sin(theta) - (b / m) * omega;
    ax = L * (alpha * Math.cos(theta) - omega * omega * Math.sin(theta));
    ay = L * (alpha * Math.sin(theta) + omega * omega * Math.cos(theta));
  } else if (state.model === "sled") {
    const forces = sledForces(state);
    ax = !forces.moving && Math.abs(state.v) < V_STOP ? 0 : (forces.Fs + forces.Fk) / m;
    ay = 0;
  } else {
    const geom = coasterGeom(state.x, state.curvature);
    const v = Number(state.v) || 0;
    const aS = state.stopped ? 0 : coasterAccel(state.x, v, state.curvature, g, clampMu(state.mu));
    const mag = Math.hypot(1, 2 * clampCurvature(state.curvature) * (Number(state.x) || 0)) || 1;
    const kappa = (2 * clampCurvature(state.curvature)) / mag ** 3;
    ax = aS * geom.cosTheta - v * v * kappa * geom.sinTheta;
    ay = aS * geom.sinTheta + v * v * kappa * geom.cosTheta;
  }
  const Fx = m * ax;
  const Fy = m * ay;
  const Fnet = Math.hypot(Fx, Fy);
  const fAngleDeg = Fnet < 1e-9 ? 0 : (Math.atan2(Fy, Fx) * 180) / Math.PI;
  return { Fx, Fy, Fnet, fAngleDeg };
}

function sledForces(state) {
  const m = clampMass(state.mass);
  const g = clampG(state.g);
  const x = Number(state.x) || 0;
  const v = Number(state.v) || 0;
  const mu = x >= 0 ? clampMu(state.mu) : 0;
  const Fs = x < 0 ? -clampK(state.k) * x : 0;
  const fkMax = mu * m * g;
  if (Math.abs(v) < V_STOP) {
    if (Math.abs(Fs) <= fkMax) return { Fs, Fk: -Fs, moving: false };
    return { Fs, Fk: -fkMax * Math.sign(Fs || 1), moving: true };
  }
  return { Fs, Fk: -fkMax * Math.sign(v), moving: true };
}

function stepSled(state, dt) {
  const m = clampMass(state.mass);
  const forces = sledForces(state);
  if (!forces.moving && Math.abs(state.v) < V_STOP) {
    state.v = 0;
    state.stopped = true;
    return;
  }
  state.stopped = false;
  const a = (forces.Fs + forces.Fk) / m;
  const v0 = state.v;
  state.v += a * dt;
  if (v0 * state.v < 0 && Math.abs(forces.Fk) >= Math.abs(forces.Fs) && state.x >= 0) {
    state.v = 0;
    state.stopped = true;
  }
  const dx = state.v * dt;
  state.x += dx;
  if (state.x > SLED_MAX_X) {
    state.x = SLED_MAX_X;
    state.v = 0;
    state.stopped = true;
  }
  if (state.x < X0_MIN - 0.05) {
    state.x = X0_MIN - 0.05;
    state.v = 0;
  }
  state.Eth += Math.abs(forces.Fk) * Math.abs(dx);
  state.path += Math.abs(dx);
  if (state.x >= 0) state.runway += Math.abs(dx);
}

function step(state, dt) {
  if (state.model === "pendulum") stepPendulum(state, dt);
  else if (state.model === "sled") stepSled(state, dt);
  else stepCoaster(state, dt);
  state.time += dt;
  const extra = energiesOf(state);
  pushHistory(state, extra);
}

export function stepTo(state, time) {
  const target = clamp(Number(time) || 0, 0, state.duration);
  if (target + 1e-12 < state.time) {
    const fresh = createState(state);
    Object.assign(state, fresh);
  }
  while (state.time + 1e-12 < target) {
    step(state, Math.min(DT, target - state.time));
  }
  state.running = state.time > 0 && state.time < state.duration - 1e-12 && !state.stopped;
  state.done = state.time >= state.duration - 1e-12 || state.stopped;
  return state;
}

export function snapshot(state) {
  const extra = energiesOf(state);
  const geom =
    state.model === "coaster"
      ? coasterGeom(state.x, state.curvature)
      : state.model === "pendulum"
        ? {
            x: clampLength(state.length) * Math.sin(state.theta),
            h: extra.h,
            angle: state.theta,
            sinTheta: Math.sin(state.theta),
            cosTheta: Math.cos(state.theta),
          }
        : { x: state.x, h: 0, angle: 0, sinTheta: 0, cosTheta: 1 };
  const drift = extra.Etotal - state.E0;
  return {
    model: state.model,
    preset: state.preset,
    mass: clampMass(state.mass),
    g: clampG(state.g),
    href: 0,
    hStart: clampHeight(state.hStart),
    curvature: clampCurvature(state.curvature),
    mu: clampMu(state.mu),
    length: clampLength(state.length),
    theta0: clampThetaDeg(state.theta0),
    theta: state.theta,
    thetaDeg: ((state.theta || 0) * 180) / Math.PI,
    omega: state.omega,
    damping: clampDamping(state.damping),
    k: clampK(state.k),
    x0: clampX0(state.x0),
    x: state.x,
    v: extra.speed,
    alongV: state.v,
    h: extra.h,
    path: state.path,
    runway: state.runway || 0,
    KE: extra.KE,
    Ug: extra.Ug,
    Us: extra.Us,
    Eth: extra.Eth,
    Emech: extra.Emech,
    Etotal: extra.Etotal,
    E0: state.E0,
    drift,
    conserved: Math.abs(drift) <= Math.max(ENERGY_EPSILON, 0.02 * Math.max(Math.abs(state.E0), 1)),
    mechLost: extra.Eth > ENERGY_EPSILON,
    geom,
    time: state.time,
    duration: state.duration,
    stopped: Boolean(state.stopped),
    planetId: state.planetId || "earth",
    showVectors: state.showVectors !== false,
    showPie: Boolean(state.showPie),
    ...netForceOf(state),
  };
}

export function historySeries(state) {
  return Array.isArray(state.history) ? state.history : [];
}

export function teacherReport(state) {
  const snap = snapshot(state);
  return (
    `${snap.model} · KE=${formatUnsigned(snap.KE, "J")} Ug=${formatSigned(snap.Ug, "J")} Us=${formatUnsigned(snap.Us, "J")} ` +
    `Eth=${formatUnsigned(snap.Eth, "J")} E=${formatUnsigned(snap.Etotal, "J")} ΔE=${formatSigned(snap.drift, "J")}`
  );
}

export function cameraObjectCount() {
  return 1;
}

function pick(rng, lo, hi, step = 1) {
  return Math.round((lo + rng() * (hi - lo)) / step) * step;
}

export function generateChallenge(rng = Math.random) {
  const roll = rng();
  if (roll < 0.25) {
    const mass = pick(rng, 1, 4, 0.5);
    const h = pick(rng, 4, 8, 1);
    const g = G_DEFAULT;
    const v = Math.sqrt(2 * g * h);
    return {
      type: "coaster-bottom",
      prompt: `A ${mass} kg cart starts from rest at ${h.toFixed(0)} m on a frictionless track. Find the speed at the bottom.`,
      givens: [
        { label: "m", value: formatUnsigned(mass, "kg") },
        { label: "h", value: formatUnsigned(h, "m") },
        { label: "μk", value: "0" },
        { label: "g", value: formatUnsigned(g, "m/s²") },
      ],
      params: {
        model: "coaster",
        preset: "smooth-crest",
        mass,
        hStart: h,
        mu: 0,
        g,
        curvature: 0.08,
      },
      targets: { speed: v },
      unknownLabel: "v at the bottom",
      goalLabel: formatUnsigned(v, "m/s"),
      solutionHint: `Ug at the top becomes KE at the bottom: mgh = ½mv², so v = √(2gh) = ${v.toFixed(2)} m/s.`,
    };
  }
  if (roll < 0.5) {
    const mass = 2;
    const L = pick(rng, 1.5, 3, 0.5);
    const deg = pick(rng, 30, 60, 5);
    const theta = (deg * Math.PI) / 180;
    const h = L * (1 - Math.cos(theta));
    const v = Math.sqrt(2 * G_DEFAULT * h);
    return {
      type: "pendulum-bottom",
      prompt: `A ${mass} kg bob on a ${L.toFixed(1)} m cable is released from rest at ${deg}° from the nadir. Find the speed at the bottom. Damping is zero.`,
      givens: [
        { label: "m", value: formatUnsigned(mass, "kg") },
        { label: "L", value: formatUnsigned(L, "m") },
        { label: "θ", value: `${deg}°` },
        { label: "b", value: "0" },
      ],
      params: {
        model: "pendulum",
        preset: "undamped-swing",
        mass,
        length: L,
        theta0: deg,
        damping: 0,
        g: G_DEFAULT,
      },
      targets: { speed: v },
      unknownLabel: "v at the nadir",
      goalLabel: formatUnsigned(v, "m/s"),
      solutionHint: `h = L(1 − cosθ) = ${h.toFixed(2)} m. mgh = ½mv², so v = √(2gh) = ${v.toFixed(2)} m/s.`,
    };
  }
  if (roll < 0.75) {
    const mass = 1.5;
    const k = pick(rng, 80, 200, 20);
    const x0 = -pick(rng, 0.2, 0.4, 0.05);
    const Us = elasticPE(k, x0);
    const v = Math.sqrt((2 * Us) / mass);
    return {
      type: "sled-launch",
      prompt: `A ${mass} kg sled is launched from a spring (k = ${k} N/m) compressed ${Math.abs(x0).toFixed(2)} m on ice (μk = 0). Find the launch speed after the spring reaches x = 0.`,
      givens: [
        { label: "m", value: formatUnsigned(mass, "kg") },
        { label: "k", value: formatUnsigned(k, "N/m") },
        { label: "x", value: formatSigned(x0, "m") },
        { label: "μk", value: "0" },
      ],
      params: {
        model: "sled",
        preset: "ice-launch",
        mass,
        k,
        x0,
        mu: 0,
        g: G_DEFAULT,
      },
      targets: { speed: v, Us },
      unknownLabel: "v after launch",
      goalLabel: formatUnsigned(v, "m/s"),
      solutionHint: `Us = ½kx² = ${Us.toFixed(2)} J becomes KE, so v = √(2Us/m) = ${v.toFixed(2)} m/s.`,
    };
  }
  const mass = 2;
  const k = 100;
  const x0 = -0.3;
  const Us = elasticPE(k, x0);
  const mu = 0.2;
  const d = Us / (mu * mass * G_DEFAULT);
  return {
    type: "sled-stop",
    prompt: `A ${mass} kg sled leaves a spring storing ${formatUnsigned(Us, "J")} and slides on μk = ${mu}. How far does it travel before stopping?`,
    givens: [
      { label: "m", value: formatUnsigned(mass, "kg") },
      { label: "Us", value: formatUnsigned(Us, "J") },
      { label: "μk", value: String(mu) },
      { label: "g", value: formatUnsigned(G_DEFAULT, "m/s²") },
    ],
    params: {
      model: "sled",
      preset: "arrestor",
      mass,
      k,
      x0,
      mu,
      g: G_DEFAULT,
    },
    targets: { path: d, Eth: Us },
    unknownLabel: "stopping distance",
    goalLabel: formatUnsigned(d, "m"),
    solutionHint: `All of Us becomes Eth = μk mg d, so d = Us/(μk mg) = ${d.toFixed(2)} m.`,
  };
}

function near(a, b, scale) {
  return Math.abs((Number(a) || 0) - (Number(b) || 0)) <= Math.max(ENERGY_EPSILON, 0.05 * Math.max(Math.abs(scale || b || 1), 1));
}

export function evaluateChallenge(measured, spec) {
  if (!spec) return { ok: false };
  if (spec.type === "coaster-bottom" || spec.type === "pendulum-bottom" || spec.type === "sled-launch") {
    return { ok: near(measured.v, spec.targets.speed, spec.targets.speed), v: measured.v };
  }
  if (spec.type === "sled-stop") {
    const pathOk = near(measured.runway ?? measured.path, spec.targets.path, spec.targets.path);
    const ethOk = near(measured.Eth, spec.targets.Eth, spec.targets.Eth);
    return { ok: pathOk || ethOk, path: measured.runway ?? measured.path, Eth: measured.Eth };
  }
  return { ok: Boolean(measured.conserved) };
}
