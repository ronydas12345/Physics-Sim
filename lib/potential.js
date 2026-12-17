/**
 * Potential energy for Simulation 3.3.
 * Quasi-static configurations: Ug = mg(h − href), Us = ½kx² from equilibrium.
 * Potential energy is a scalar. Play scans the energy landscape; it does not drop the object.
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
export const HEIGHT_MIN = 0;
export const HEIGHT_MAX = 30;
export const G_MIN = 1;
export const G_MAX = 25;
export const CAVE_HEIGHTS = Object.freeze([0, 4, 8, 12]);
export const CAVE_MASS = Object.freeze({ min: 5, max: 100 });
export const DAM_MASS = Object.freeze({ min: 1000, max: 50000 });
export const DAM_HEIGHT_MAX = 30;
export const SLING_X_MIN = -0.5;
export const SLING_X_MAX = 0.5;
export const SLING_K_MIN = 50;
export const G_WORLDS = Object.freeze([
  { id: "moon", g: 1.6, label: "Moon" },
  { id: "mars", g: 3.7, label: "Mars" },
  { id: "earth", g: 9.8, label: "Earth" },
  { id: "jupiter", g: 24.8, label: "Jupiter" },
]);
export const HREF_MIN = 0;
export const HREF_MAX = 30;
export const K_MIN = 10;
export const K_MAX = 500;
export const X_MIN = -1;
export const X_MAX = 1;
export const INCLINE_MIN = 10;
export const INCLINE_MAX = 50;
export const INCLINE_DEFAULT = 30;
export const ENERGY_EPSILON = 0.08;
export const FORCE_EPSILON = 0.001;
export const SCAN_DURATION = 4;

export const MASS_TRIALS = Object.freeze([0.5, 1, 2, 4, 8, 16]);
export const HEIGHT_TRIALS = Object.freeze([0, 2, 5, 10, 15, 20]);
export const X_TRIALS = Object.freeze([-1, -0.5, -0.25, 0, 0.25, 0.5, 1]);
export const K_TRIALS = Object.freeze([10, 50, 100, 200, 400]);

export const ENVIRONMENTS = [
  { id: "gravity", label: "Gravitational" },
  { id: "elastic", label: "Elastic" },
  { id: "compare", label: "Compare systems" },
];

export const GRAVITY_CONFIGS = [
  { id: "platform", label: "Raised platform" },
  { id: "incline", label: "Incline" },
];

export const EXPERIMENTS = [
  {
    id: "mass-ug",
    label: "1 · Mass vs Ug",
    environment: "gravity",
    gravityConfig: "platform",
    mass: 2,
    height: 5,
    g: G_DEFAULT,
    href: 0,
    k: 100,
    x: 0.4,
    springMass: 2,
    inclineDeg: INCLINE_DEFAULT,
  },
  {
    id: "height-ug",
    label: "2 · Height vs Ug",
    environment: "gravity",
    gravityConfig: "platform",
    mass: 2,
    height: 5,
    g: G_DEFAULT,
    href: 0,
    k: 100,
    x: 0.4,
    springMass: 2,
    inclineDeg: INCLINE_DEFAULT,
  },
  {
    id: "spring-x",
    label: "3 · Spring displacement",
    environment: "elastic",
    gravityConfig: "platform",
    mass: 2,
    height: 5,
    g: G_DEFAULT,
    href: 0,
    k: 100,
    x: 0.4,
    springMass: 2,
    inclineDeg: INCLINE_DEFAULT,
  },
  {
    id: "spring-k",
    label: "4 · Spring constant",
    environment: "elastic",
    gravityConfig: "platform",
    mass: 2,
    height: 5,
    g: G_DEFAULT,
    href: 0,
    k: 100,
    x: 0.4,
    springMass: 2,
    inclineDeg: INCLINE_DEFAULT,
  },
  {
    id: "compare",
    label: "5 · Compare systems",
    environment: "compare",
    gravityConfig: "platform",
    mass: 2,
    height: 5,
    g: G_DEFAULT,
    href: 0,
    k: 200,
    x: 0.7,
    springMass: 2,
    inclineDeg: INCLINE_DEFAULT,
  },
];

export function experimentById(id) {
  return EXPERIMENTS.find((item) => item.id === id) || EXPERIMENTS[0];
}

export function environmentById(id) {
  return ENVIRONMENTS.find((item) => item.id === id)?.id || "gravity";
}

export function gravityConfigById(id) {
  return GRAVITY_CONFIGS.find((item) => item.id === id)?.id || "platform";
}

export function clampMass(value, min = MASS_MIN, max = MASS_MAX) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 2;
  return clamp(n, min, max);
}

export function clampHeight(value, min = HEIGHT_MIN, max = HEIGHT_MAX) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return clamp(n, min, max);
}

export function clampG(value, min = G_MIN, max = G_MAX) {
  const n = Number(value);
  if (!Number.isFinite(n)) return G_DEFAULT;
  return clamp(n, min, max);
}

export function clampHref(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return clamp(n, HREF_MIN, HREF_MAX);
}

export function clampK(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 100;
  return clamp(n, K_MIN, K_MAX);
}

export function clampX(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return clamp(n, X_MIN, X_MAX);
}

export function clampIncline(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return INCLINE_DEFAULT;
  return clamp(n, INCLINE_MIN, INCLINE_MAX);
}

export function gravitationalPE(mass, g, height, href = 0) {
  const m = Number(mass);
  const gg = Number(g);
  const h = Number(height);
  const h0 = Number(href);
  if (![m, gg, h, h0].every(Number.isFinite)) return 0;
  return m * gg * (h - h0);
}

export function elasticPE(k, x) {
  const d = clampX(x);
  return 0.5 * clampK(k) * d * d;
}

export function springForce(k, x) {
  return -clampK(k) * clampX(x);
}

export function weight(mass, g) {
  return clampMass(mass) * clampG(g);
}

export function heightForEnergy(U, mass, g, href = 0) {
  const mg = clampMass(mass) * clampG(g);
  if (mg < 1e-12) return clampHref(href);
  return clampHeight(clampHref(href) + Number(U) / mg);
}

export function displacementForEnergy(U, k, sign = 1) {
  const spring = clampK(k);
  const energy = Math.max(0, Number(U) || 0);
  if (spring < 1e-12) return 0;
  const mag = Math.sqrt((2 * energy) / spring);
  return clampX((sign >= 0 ? 1 : -1) * mag);
}

export function kForEnergy(U, x) {
  const d = clampX(x);
  const energy = Math.max(0, Number(U) || 0);
  if (Math.abs(d) < 1e-12) return K_MIN;
  return clampK((2 * energy) / (d * d));
}

export function energiesMatch(a, b, eps = ENERGY_EPSILON) {
  const ua = Number(a) || 0;
  const ub = Number(b) || 0;
  return Math.abs(ua - ub) <= Math.max(eps, 0.02 * Math.max(Math.abs(ua), Math.abs(ub), 1));
}

export function sampleGravityCurve({ mass, g, href, hMin = HEIGHT_MIN, hMax = HEIGHT_MAX, steps = 40 } = {}) {
  const pts = [];
  const n = Math.max(2, steps);
  for (let i = 0; i <= n; i += 1) {
    const h = hMin + ((hMax - hMin) * i) / n;
    pts.push({ x: h, h, U: gravitationalPE(mass, g, h, href), y: gravitationalPE(mass, g, h, href) });
  }
  return pts;
}

export function sampleElasticCurve({ k, xMin = X_MIN, xMax = X_MAX, steps = 48 } = {}) {
  const pts = [];
  const n = Math.max(2, steps);
  for (let i = 0; i <= n; i += 1) {
    const x = xMin + ((xMax - xMin) * i) / n;
    const U = elasticPE(k, x);
    pts.push({ x, U, y: U });
  }
  return pts;
}

export function ugSlope(mass, g) {
  return clampMass(mass) * clampG(g);
}

function defaultsFrom(params = {}) {
  const experiment = experimentById(params.experiment || params.scenario);
  return {
    environment: environmentById(params.environment ?? experiment.environment),
    gravityConfig: gravityConfigById(params.gravityConfig ?? experiment.gravityConfig),
    mass: clampMass(params.mass ?? experiment.mass),
    height: clampHeight(params.height ?? experiment.height),
    g: clampG(params.g ?? experiment.g),
    href: clampHref(params.href ?? experiment.href),
    k: clampK(params.k ?? experiment.k),
    x: clampX(params.x ?? experiment.x),
    springMass: clampMass(params.springMass ?? experiment.springMass ?? params.mass ?? experiment.mass),
    inclineDeg: clampIncline(params.inclineDeg ?? experiment.inclineDeg),
    experiment: experiment.id,
    showVectors: params.showVectors !== false,
    showNet: Boolean(params.showNet),
    duration: clamp(Number(params.duration) || SCAN_DURATION, DURATION_MIN, DURATION_MAX),
  };
}

export function createState(params = {}) {
  const base = defaultsFrom(params);
  return {
    ...base,
    time: 0,
    running: false,
    done: false,
    displayHeight: base.height,
    displayX: base.x,
  };
}

export function reset(state) {
  return createState(state);
}

export function setEnvironment(state, id) {
  state.environment = environmentById(id);
  if (state.environment !== "compare") state.experiment = state.environment === "gravity" ? "mass-ug" : "spring-x";
  else state.experiment = "compare";
  return state;
}

export function setGravityConfig(state, id) {
  state.gravityConfig = gravityConfigById(id);
  return state;
}

export function setMass(state, value, bounds) {
  state.mass = clampMass(value, bounds?.min ?? MASS_MIN, bounds?.max ?? MASS_MAX);
  return state;
}

export function setSpringMass(state, value) {
  state.springMass = clampMass(value);
  return state;
}

export function setHeight(state, value, bounds) {
  state.height = clampHeight(value, bounds?.min ?? HEIGHT_MIN, bounds?.max ?? HEIGHT_MAX);
  if (!state.running) state.displayHeight = state.height;
  return state;
}

export function setG(state, value, bounds) {
  state.g = clampG(value, bounds?.min ?? G_MIN, bounds?.max ?? G_MAX);
  return state;
}

export function setHref(state, value) {
  state.href = clampHref(value);
  return state;
}

export function setK(state, value) {
  state.k = clampK(value);
  return state;
}

export function setX(state, value) {
  state.x = clampX(value);
  if (!state.running) state.displayX = state.x;
  return state;
}

export function setIncline(state, value) {
  state.inclineDeg = clampIncline(value);
  return state;
}

export function applyExperiment(state, id) {
  const next = createState({
    ...experimentById(id),
    experiment: id,
    showVectors: state?.showVectors !== false,
    showNet: Boolean(state?.showNet),
    duration: state?.duration ?? SCAN_DURATION,
  });
  Object.assign(state, next);
  return state;
}

function scanProgress(state) {
  const duration = Math.max(state.duration || SCAN_DURATION, 1e-6);
  return clamp(state.time / duration, 0, 1);
}

function pingpong(u) {
  const t = u * 2;
  return t <= 1 ? t : 2 - t;
}

export function displayHeightAt(state, u = scanProgress(state)) {
  if (!state.running && !state.done) return state.height;
  const peak = Math.max(state.height, 0.5);
  return clampHeight(peak * pingpong(u));
}

export function displayXAt(state, u = scanProgress(state)) {
  if (!state.running && !state.done) return state.x;
  const span = Math.max(Math.abs(state.x), 0.25);
  return clampX(-span + 2 * span * u);
}

export function stepTo(state, time) {
  const duration = Math.max(state.duration || SCAN_DURATION, 1e-6);
  state.time = clamp(Number(time) || 0, 0, duration);
  state.running = state.time > 0 && state.time < duration;
  state.done = state.time >= duration - 1e-12;
  const u = scanProgress(state);
  if (state.environment === "gravity" || state.environment === "compare") {
    state.displayHeight = displayHeightAt(state, u);
  } else {
    state.displayHeight = state.height;
  }
  if (state.environment === "elastic" || state.environment === "compare") {
    state.displayX = displayXAt(state, u);
  } else {
    state.displayX = state.x;
  }
  if (state.done) {
    state.displayHeight = state.height;
    state.displayX = state.x;
    state.running = false;
  }
  return state;
}

export function evaluateForces(state, { height, x } = {}) {
  const h = height ?? state.displayHeight ?? state.height;
  const disp = x ?? state.displayX ?? state.x;
  const theta = (clampIncline(state.inclineDeg) * Math.PI) / 180;
  const Fg = weight(state.mass, state.g);
  const FgSpring = weight(state.springMass, state.g);
  const Fs = springForce(state.k, disp);
  if (state.gravityConfig === "incline") {
    return {
      Fg,
      N: Fg * Math.cos(theta),
      hold: Fg * Math.sin(theta),
      Fs,
      FgSpring,
      NSpring: FgSpring,
      holdSpring: -Fs,
      inclineDeg: state.inclineDeg,
    };
  }
  return {
    Fg,
    N: Fg,
    hold: 0,
    Fs,
    FgSpring,
    NSpring: FgSpring,
    holdSpring: -Fs,
    inclineDeg: state.inclineDeg,
  };
}

export function liveState(state) {
  const h = state.running || state.done ? state.displayHeight : state.height;
  const x = state.running || state.done ? state.displayX : state.x;
  const Ug = gravitationalPE(state.mass, state.g, h, state.href);
  const Us = elasticPE(state.k, x);
  const forces = evaluateForces(state, { height: h, x });
  const activeU = state.environment === "elastic" ? Us : state.environment === "compare" ? Ug : Ug;
  return {
    environment: state.environment,
    gravityConfig: state.gravityConfig,
    mass: state.mass,
    height: state.height,
    displayHeight: h,
    g: state.g,
    href: state.href,
    k: state.k,
    x: state.x,
    displayX: x,
    springMass: state.springMass,
    inclineDeg: state.inclineDeg,
    Ug,
    Us,
    U: activeU,
    UgRest: gravitationalPE(state.mass, state.g, state.height, state.href),
    UsRest: elasticPE(state.k, state.x),
    equal: energiesMatch(gravitationalPE(state.mass, state.g, state.height, state.href), elasticPE(state.k, state.x)),
    deltaU: gravitationalPE(state.mass, state.g, state.height, state.href) - elasticPE(state.k, state.x),
    slope: ugSlope(state.mass, state.g),
    ...forces,
    time: state.time,
    duration: state.duration,
    running: state.running,
    done: state.done,
    scanning: state.running,
  };
}

export function snapshot(state) {
  const live = liveState(state);
  return {
    ...live,
    Ug: gravitationalPE(state.mass, state.g, state.height, state.href),
    Us: elasticPE(state.k, state.x),
    displayHeight: state.height,
    displayX: state.x,
    height: state.height,
    x: state.x,
  };
}

export function cameraObjectCount() {
  return 1;
}

export function teacherReport(state) {
  const snap = snapshot(state);
  const match = snap.equal ? "Ug = Us" : `Ug − Us = ${formatSigned(snap.deltaU, "J")}`;
  return (
    `${snap.environment} · Ug = ${formatSigned(snap.Ug, "J")} = ${snap.mass.toFixed(2)}×${snap.g.toFixed(1)}×(${snap.height.toFixed(2)}−${snap.href.toFixed(2)})` +
    ` · Us = ${formatUnsigned(snap.Us, "J")} = ½(${snap.k.toFixed(0)})(${snap.x.toFixed(2)})² · ${match}`
  );
}

export function challengeTolerance(value) {
  return Math.max(ENERGY_EPSILON, 0.04 * Math.abs(value || 1));
}

function pick(rng, lo, hi, step = 1) {
  const n = Math.round((lo + rng() * (hi - lo)) / step) * step;
  return n;
}

export function generateChallenge(rng = Math.random) {
  const roll = rng();
  if (roll < 0.2) {
    const mass = pick(rng, 1, 8, 1);
    const g = rng() < 0.5 ? G_DEFAULT : 10;
    const href = pick(rng, 0, 4, 1);
    const height = pick(rng, href + 2, 16, 1);
    const Ug = gravitationalPE(mass, g, height, href);
    return {
      type: "find-height",
      prompt: `Find the height that stores ${formatUnsigned(Ug, "J")} of gravitational potential energy.`,
      givens: [
        { label: "m", value: formatUnsigned(mass, "kg") },
        { label: "g", value: formatUnsigned(g, "m/s²") },
        { label: "h = 0 at", value: formatUnsigned(href, "m") },
        { label: "Ug", value: formatUnsigned(Ug, "J") },
      ],
      params: {
        environment: "gravity",
        gravityConfig: "platform",
        mass,
        g,
        href,
        height: href,
        experiment: "height-ug",
      },
      targets: { height, Ug },
      unknownLabel: "h",
      goalLabel: formatUnsigned(height, "m"),
      solutionHint: `Ug = mg(h − href), so h = href + Ug/(mg) = ${href} + ${Ug.toFixed(1)}/(${mass}×${g}) = ${height.toFixed(2)} m.`,
    };
  }
  if (roll < 0.4) {
    const k = pick(rng, 50, 400, 50);
    const mag = pick(rng, 0.2, 1, 0.1);
    const Us = elasticPE(k, mag);
    return {
      type: "find-x",
      prompt: `Find a displacement that stores ${formatUnsigned(Us, "J")} in the spring. Either sign is valid.`,
      givens: [
        { label: "k", value: formatUnsigned(k, "N/m") },
        { label: "Us", value: formatUnsigned(Us, "J") },
      ],
      params: {
        environment: "elastic",
        k,
        x: 0,
        experiment: "spring-x",
      },
      targets: { xMag: mag, Us },
      unknownLabel: "|x|",
      goalLabel: `±${mag.toFixed(2)} m`,
      solutionHint: `Us = ½kx², so |x| = √(2Us/k) = √(${(2 * Us).toFixed(1)}/${k}) = ${mag.toFixed(2)} m. Compression and extension store the same energy.`,
    };
  }
  if (roll < 0.6) {
    const x = pick(rng, 0.2, 1, 0.1);
    const k = pick(rng, 50, 400, 50);
    const Us = elasticPE(k, x);
    return {
      type: "find-k",
      prompt: `A spring displaced by ${x.toFixed(2)} m stores ${formatUnsigned(Us, "J")}. Find k.`,
      givens: [
        { label: "x", value: formatSigned(x, "m") },
        { label: "Us", value: formatUnsigned(Us, "J") },
      ],
      params: {
        environment: "elastic",
        x,
        k: 10,
        experiment: "spring-k",
      },
      targets: { k, Us },
      unknownLabel: "k",
      goalLabel: formatUnsigned(k, "N/m"),
      solutionHint: `k = 2Us/x² = ${Us.toFixed(1)}×2 / ${(x * x).toFixed(3)} = ${k.toFixed(0)} N/m.`,
    };
  }
  if (roll < 0.8) {
    let massA = 2;
    let heightA = 8;
    let massB = 4;
    let heightB = 4;
    let Ug = gravitationalPE(massA, G_DEFAULT, heightA, 0);
    for (let tries = 0; tries < 24; tries += 1) {
      massA = pick(rng, 1, 8, 1);
      heightA = pick(rng, 4, 12, 1);
      massB = pick(rng, 2, 16, 1);
      if (massB === massA) continue;
      Ug = gravitationalPE(massA, G_DEFAULT, heightA, 0);
      heightB = Ug / (massB * G_DEFAULT);
      if (heightB >= HEIGHT_MIN + 0.5 && heightB <= HEIGHT_MAX) break;
    }
    heightB = heightForEnergy(Ug, massB, G_DEFAULT, 0);
    return {
      type: "match-ug",
      prompt: `Object A is ${massA} kg at ${heightA} m. Set a ${massB} kg object so both store the same Ug.`,
      givens: [
        { label: "m_A", value: formatUnsigned(massA, "kg") },
        { label: "h_A", value: formatUnsigned(heightA, "m") },
        { label: "m_B", value: formatUnsigned(massB, "kg") },
        { label: "g", value: formatUnsigned(G_DEFAULT, "m/s²") },
      ],
      params: {
        environment: "gravity",
        gravityConfig: "platform",
        mass: massB,
        height: 0,
        g: G_DEFAULT,
        href: 0,
        experiment: "height-ug",
      },
      targets: { height: heightB, Ug, mass: massB },
      unknownLabel: "h_B",
      goalLabel: formatUnsigned(heightB, "m"),
      solutionHint: `m_A g h_A = m_B g h_B, so h_B = (${massA}/${massB}) × ${heightA} = ${heightB.toFixed(2)} m. Mass and height can trade off.`,
    };
  }
  const mode = rng() < 0.5 ? "height" : "x";
  if (mode === "height") {
    const mass = 2;
    const height = pick(rng, 2, 8, 1);
    const Ug0 = gravitationalPE(mass, G_DEFAULT, height, 0);
    return {
      type: "doubling",
      prompt: `m = 2 kg, h = ${height} m, g = 9.8 m/s². Double the height. What is the new Ug?`,
      givens: [
        { label: "m", value: "2.00 kg" },
        { label: "hᵢ", value: formatUnsigned(height, "m") },
        { label: "Ugᵢ", value: formatUnsigned(Ug0, "J") },
      ],
      params: {
        environment: "gravity",
        mass,
        height,
        g: G_DEFAULT,
        href: 0,
        experiment: "height-ug",
      },
      targets: { height: 2 * height, Ug: 2 * Ug0, factor: 2, kind: "height" },
      unknownLabel: "Ug after doubling h",
      goalLabel: formatUnsigned(2 * Ug0, "J"),
      solutionHint: `Ug is linear in h when href = 0, so doubling height doubles Ug to ${formatUnsigned(2 * Ug0, "J")}.`,
    };
  }
  const k = 100;
  const x = pick(rng, 0.2, 0.5, 0.1);
  const Us0 = elasticPE(k, x);
  return {
    type: "doubling",
    prompt: `k = 100 N/m, x = ${x.toFixed(2)} m. Double the displacement. What is the new Us?`,
    givens: [
      { label: "k", value: "100 N/m" },
      { label: "xᵢ", value: formatSigned(x, "m") },
      { label: "Usᵢ", value: formatUnsigned(Us0, "J") },
    ],
    params: {
      environment: "elastic",
      k,
      x,
      experiment: "spring-x",
    },
    targets: { xMag: 2 * Math.abs(x), Us: 4 * Us0, factor: 4, kind: "x" },
    unknownLabel: "Us after doubling x",
    goalLabel: formatUnsigned(4 * Us0, "J"),
    solutionHint: `Us = ½kx² is quadratic. Doubling x multiplies energy by 4, so Us = ${formatUnsigned(4 * Us0, "J")}.`,
  };
}

export function evaluateChallenge(measured, spec) {
  if (!spec) return { ok: false };
  if (spec.type === "find-height" || spec.type === "match-ug") {
    const hOk = Math.abs((measured.height ?? 0) - spec.targets.height) <= challengeTolerance(spec.targets.height);
    const uOk = Math.abs((measured.Ug ?? 0) - spec.targets.Ug) <= challengeTolerance(spec.targets.Ug);
    return { ok: hOk || uOk, height: measured.height, Ug: measured.Ug };
  }
  if (spec.type === "find-x") {
    const mag = Math.abs(measured.x ?? 0);
    const xOk = Math.abs(mag - spec.targets.xMag) <= challengeTolerance(spec.targets.xMag);
    const uOk = Math.abs((measured.Us ?? 0) - spec.targets.Us) <= challengeTolerance(spec.targets.Us);
    return { ok: xOk || uOk, x: measured.x, Us: measured.Us };
  }
  if (spec.type === "find-k") {
    const kOk = Math.abs((measured.k ?? 0) - spec.targets.k) <= challengeTolerance(spec.targets.k);
    const uOk = Math.abs((measured.Us ?? 0) - spec.targets.Us) <= challengeTolerance(spec.targets.Us);
    return { ok: kOk && uOk, k: measured.k, Us: measured.Us };
  }
  if (spec.type === "doubling") {
    if (spec.targets.kind === "height") {
      const hOk = Math.abs((measured.height ?? 0) - spec.targets.height) <= challengeTolerance(spec.targets.height);
      const uOk = Math.abs((measured.Ug ?? 0) - spec.targets.Ug) <= challengeTolerance(spec.targets.Ug);
      return { ok: hOk && uOk, Ug: measured.Ug };
    }
    const mag = Math.abs(measured.x ?? 0);
    const xOk = Math.abs(mag - spec.targets.xMag) <= challengeTolerance(spec.targets.xMag);
    const uOk = Math.abs((measured.Us ?? 0) - spec.targets.Us) <= challengeTolerance(spec.targets.Us);
    return { ok: xOk && uOk, Us: measured.Us };
  }
  return { ok: energiesMatch(measured.Ug, measured.Us) };
}
