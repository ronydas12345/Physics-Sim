/**
 * Galilean relative motion for Simulation 1.4.
 * One RelativeMotionState drives Airport Walkway, River Ferry, and Docking Bay.
 * World velocities live in a ground / inertial frame. Observer frames only
 * subtract v_O — they never rewrite the event. Optional docking capture is a
 * perfectly inelastic stick: both craft and station then share v_CM, which
 * itself is unchanged.
 */

import { clamp, formatSigned, formatUnsigned } from "./kinematics1d.js";

export { clamp, formatSigned, formatUnsigned };

export const DT = 0.01;
export const DIAGRAM_DT = 0.5;
export const DURATION_MIN = 2;
export const DURATION_MAX = 60;
export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 2, 4];
export const SAMPLE_INTERVALS = [0.25, 0.5, 1];

export const SCENARIO_IDS = Object.freeze(["airport", "ferry", "docking"]);

export const FRAMES_BY_SCENARIO = Object.freeze({
  airport: [
    { id: "ground", label: "Ground Frame" },
    { id: "walkway", label: "Walkway Frame" },
    { id: "passenger", label: "Passenger Frame" },
  ],
  ferry: [
    { id: "shore", label: "Shore Frame" },
    { id: "water", label: "Water / Current Frame" },
    { id: "ferry", label: "Ferry Frame" },
  ],
  docking: [
    { id: "station", label: "Station Frame" },
    { id: "craft", label: "Supply Craft Frame" },
    { id: "inertial", label: "Inertial Grid Frame" },
  ],
});

export const BELT = Object.freeze({ x0: -12, x1: 24 });
export const RIVER_WIDTH = 60;
export const RIVER_Y_MIN = -30;
export const RIVER_Y_MAX = 30;
export const STATION_X = 40;
export const DOCK_OFFSET = 6;
export const SAFE_CAPTURE = 1;
export const CAPTURE_Y = 1.2;
export const MASS_MIN = 0.1;
export const MASS_MAX = 1e5;
export const DEFAULT_MC = 4;
export const DEFAULT_MS = 12;
export const STAFF_V = 1.2;

export const AIRPORT_PRESETS = Object.freeze([
  { id: "with-walkway", label: "Walk with the belt", vPW: 1.5, vWG: 2, xP0: -8, xS0: -4, vOG: STAFF_V },
  { id: "against-walkway", label: "Walk against the belt", vPW: -1.5, vWG: 2, xP0: 8, xS0: 4, vOG: STAFF_V },
  { id: "stand-on-belt", label: "Stand on the belt", vPW: 0, vWG: 2, xP0: -6, xS0: -2, vOG: STAFF_V },
  { id: "still-concourse", label: "Still concourse", vPW: 1.4, vWG: 0, xP0: -10, xS0: -6, vOG: 0 },
]);

export const FERRY_PRESETS = Object.freeze([
  { id: "straight-east", label: "Head east", vBW: 4, headingDeg: 0, vWS: 2, xF0: 0, yF0: 0 },
  { id: "crab-zero", label: "Crab, zero drift", vBW: 4, headingDeg: 30, vWS: 2, xF0: 0, yF0: 0 },
  { id: "slow-current", label: "Slow current", vBW: 5, headingDeg: 0, vWS: 0.8, xF0: 0, yF0: 0 },
  { id: "fast-river", label: "Fast river", vBW: 3.5, headingDeg: 18, vWS: 3, xF0: 0, yF0: -4 },
]);

export const DOCKING_PRESETS = Object.freeze([
  { id: "safe-capture", label: "Safe capture", vCGx: 2.8, vCGy: 0, vSGx: 2, vSGy: 0, xC0: 0, yC0: 0, xStation0: STATION_X, yS0: 0, mC: DEFAULT_MC, mS: DEFAULT_MS, allowCollision: false, duration: 50 },
  { id: "high-closing", label: "High closing speed", vCGx: 4.2, vCGy: 0, vSGx: 2, vSGy: 0, xC0: 0, yC0: 0, xStation0: STATION_X, yS0: 0, mC: DEFAULT_MC, mS: DEFAULT_MS, allowCollision: false, duration: 28 },
  { id: "offset-approach", label: "Offset approach", vCGx: 2.7, vCGy: 0.15, vSGx: 2, vSGy: 0, xC0: -2, yC0: -4, xStation0: STATION_X, yS0: 0, mC: DEFAULT_MC, mS: DEFAULT_MS, allowCollision: false, duration: 50 },
  { id: "co-orbit", label: "Co-orbit hold", vCGx: 2, vCGy: 0, vSGx: 2, vSGy: 0, xC0: 8, yC0: 0, xStation0: STATION_X, yS0: 0, mC: DEFAULT_MC, mS: DEFAULT_MS, allowCollision: false, duration: 24 },
  { id: "inelastic-capture", label: "Inelastic capture", vCGx: 2.8, vCGy: 0, vSGx: 2, vSGy: 0, xC0: 0, yC0: 0, xStation0: STATION_X, yS0: 0, mC: DEFAULT_MC, mS: DEFAULT_MS, allowCollision: true, duration: 50 },
]);

export function defaultFrame(scenario) {
  if (scenario === "ferry") return "shore";
  if (scenario === "docking") return "station";
  return "ground";
}

export function framesFor(scenario) {
  return FRAMES_BY_SCENARIO[scenario] || FRAMES_BY_SCENARIO.airport;
}

export function normalizeScenario(id) {
  return SCENARIO_IDS.includes(id) ? id : "airport";
}

export function normalizeFrame(scenario, frame) {
  const list = framesFor(scenario);
  return list.some((item) => item.id === frame) ? frame : defaultFrame(scenario);
}

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function boatVelocityWater(vBW, headingDeg) {
  const th = degToRad(headingDeg);
  return {
    vx: vBW * Math.cos(th),
    vy: -vBW * Math.sin(th),
  };
}

export function crabAngleDeg(vWS, vBW) {
  if (!(vBW > 0) || Math.abs(vWS) > vBW) return null;
  return (Math.asin(vWS / vBW) * 180) / Math.PI;
}

function clean(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.abs(n) < 1e-12 ? 0 : n;
}

export function clampMass(m, fallback = DEFAULT_MC) {
  const n = Number(m);
  return clamp(Number.isFinite(n) ? n : fallback, MASS_MIN, MASS_MAX);
}

export function dockingMasses(state) {
  return {
    mC: clampMass(state.mC, DEFAULT_MC),
    mS: clampMass(state.mS, DEFAULT_MS),
  };
}

export function stationOrigin(state) {
  const x = Number(state.xStation0);
  const y = Number(state.yS0);
  return {
    x: Number.isFinite(x) ? x : STATION_X,
    y: Number.isFinite(y) ? y : 0,
  };
}

export function cmVelocity(state) {
  const { mC, mS } = dockingMasses(state);
  const M = mC + mS;
  return {
    vx: (mC * state.vCGx + mS * state.vSGx) / M,
    vy: (mC * state.vCGy + mS * state.vSGy) / M,
  };
}

function freeDockingAt(state, t) {
  const s0 = stationOrigin(state);
  return {
    xC: state.xC0 + state.vCGx * t,
    yC: state.yC0 + state.vCGy * t,
    xS: s0.x + state.vSGx * t,
    yS: s0.y + state.vSGy * t,
  };
}

export function captureEvent(state) {
  if (!state.allowCollision) return null;
  const t = timeToDock(state);
  if (t == null) return null;
  const pos = freeDockingAt(state, t);
  if (Math.abs(pos.yS - pos.yC) > CAPTURE_Y + 1e-9) return null;
  const cm = cmVelocity(state);
  return {
    t,
    xC: pos.xC,
    yC: pos.yC,
    xS: pos.xS,
    yS: pos.yS,
    vCMx: cm.vx,
    vCMy: cm.vy,
  };
}

export function observerVelocity(state) {
  const scenario = state.scenario;
  const frame = state.frame;
  if (scenario === "airport") {
    const vPG = state.vPW + state.vWG;
    if (frame === "walkway") return { vx: clean(state.vWG), vy: 0 };
    if (frame === "passenger") return { vx: clean(vPG), vy: 0 };
    return { vx: 0, vy: 0 };
  }
  if (scenario === "ferry") {
    const bw = boatVelocityWater(state.vBW, state.headingDeg);
    const vBSx = bw.vx;
    const vBSy = bw.vy + state.vWS;
    if (frame === "water") return { vx: 0, vy: clean(state.vWS) };
    if (frame === "ferry") return { vx: clean(vBSx), vy: clean(vBSy) };
    return { vx: 0, vy: 0 };
  }
  const live = worldDocking(state);
  if (frame === "station") return { vx: clean(live.vSGx), vy: clean(live.vSGy) };
  if (frame === "craft") return { vx: clean(live.vCGx), vy: clean(live.vCGy) };
  return { vx: 0, vy: 0 };
}

function dockingObserverShift(state) {
  const t = state.time;
  const frame = state.frame;
  if (frame === "inertial") return { x: 0, y: 0 };
  const preVx = frame === "craft" ? state.vCGx : state.vSGx;
  const preVy = frame === "craft" ? state.vCGy : state.vSGy;
  const meet = captureEvent(state);
  if (meet && t >= meet.t - 1e-12) {
    return {
      x: clean(-preVx * meet.t - meet.vCMx * (t - meet.t)),
      y: clean(-preVy * meet.t - meet.vCMy * (t - meet.t)),
    };
  }
  return { x: clean(-preVx * t), y: clean(-preVy * t) };
}

export function screenShift(state) {
  if (state.scenario === "docking") return dockingObserverShift(state);
  const o = observerVelocity(state);
  return { x: clean(-o.vx * state.time), y: clean(-o.vy * state.time) };
}

export function apparentVelocity(state, vx, vy = 0) {
  const o = observerVelocity(state);
  return { vx: vx - o.vx, vy: vy - o.vy };
}

export function apparentPosition(state, x0, vx, y0 = 0, vy = 0) {
  const o = observerVelocity(state);
  return {
    x: x0 + (vx - o.vx) * state.time,
    y: y0 + (vy - o.vy) * state.time,
  };
}

function worldAirport(state) {
  const vPG = state.vPW + state.vWG;
  const t = state.time;
  return {
    xP: state.xP0 + vPG * t,
    vPG,
    vPW: state.vPW,
    vWG: state.vWG,
    xS: state.xS0 + state.vOG * t,
    vOG: state.vOG,
    xBelt: state.vWG * t,
  };
}

function worldFerry(state) {
  const bw = boatVelocityWater(state.vBW, state.headingDeg);
  const vBSx = bw.vx + 0;
  const vBSy = bw.vy + state.vWS;
  const t = state.time;
  return {
    xF: state.xF0 + vBSx * t,
    yF: state.yF0 + vBSy * t,
    vBWx: bw.vx,
    vBWy: bw.vy,
    vWSx: 0,
    vWSy: state.vWS,
    vBSx,
    vBSy,
    headingDeg: state.headingDeg,
  };
}

function worldDocking(state) {
  const t = state.time;
  const { mC, mS } = dockingMasses(state);
  const M = mC + mS;
  const cm = cmVelocity(state);
  const meet = captureEvent(state);
  let xC;
  let yC;
  let xS;
  let yS;
  let vCGx;
  let vCGy;
  let vSGx;
  let vSGy;
  let docked = false;
  if (meet && t >= meet.t - 1e-12) {
    const dt = t - meet.t;
    docked = true;
    vCGx = meet.vCMx;
    vCGy = meet.vCMy;
    vSGx = meet.vCMx;
    vSGy = meet.vCMy;
    xC = meet.xC + meet.vCMx * dt;
    yC = meet.yC + meet.vCMy * dt;
    xS = meet.xS + meet.vCMx * dt;
    yS = meet.yS + meet.vCMy * dt;
  } else {
    const free = freeDockingAt(state, t);
    xC = free.xC;
    yC = free.yC;
    xS = free.xS;
    yS = free.yS;
    vCGx = state.vCGx;
    vCGy = state.vCGy;
    vSGx = state.vSGx;
    vSGy = state.vSGy;
  }
  return {
    xC,
    yC,
    xS,
    yS,
    vCGx,
    vCGy,
    vSGx,
    vSGy,
    vCSx: vCGx - vSGx,
    vCSy: vCGy - vSGy,
    gapX: xS - DOCK_OFFSET - xC,
    gapY: yS - yC,
    xCM: (mC * xC + mS * xS) / M,
    yCM: (mC * yC + mS * yS) / M,
    vCMx: cm.vx,
    vCMy: cm.vy,
    mC,
    mS,
    docked,
    captureLight: docked,
  };
}

export function worldKinematics(state) {
  if (state.scenario === "ferry") return worldFerry(state);
  if (state.scenario === "docking") return worldDocking(state);
  return worldAirport(state);
}

export function crossingTime(state) {
  const bw = boatVelocityWater(state.vBW, state.headingDeg);
  const vBSx = bw.vx;
  if (vBSx <= 1e-9) return null;
  return (RIVER_WIDTH - state.xF0) / vBSx;
}

export function landingY(state) {
  const t = crossingTime(state);
  if (t == null) return null;
  const bw = boatVelocityWater(state.vBW, state.headingDeg);
  return state.yF0 + (bw.vy + state.vWS) * t;
}

export function timeToDock(state) {
  const vCSx = state.vCGx - state.vSGx;
  const gap0 = stationOrigin(state).x - DOCK_OFFSET - state.xC0;
  if (Math.abs(vCSx) < 1e-9) return Math.abs(gap0) < 0.05 ? 0 : null;
  const t = gap0 / vCSx;
  return t >= -1e-9 ? t : null;
}

export function closingSpeed(state) {
  return clean(state.vCGx - state.vSGx);
}

export function captureSafe(state) {
  const v = closingSpeed(state);
  return v > 0 && v <= SAFE_CAPTURE + 1e-9;
}

export function graphKeys(state) {
  const o = observerVelocity(state);
  const shift = screenShift(state);
  if (state.scenario === "ferry") {
    const w = worldFerry(state);
    return {
      position: w.xF + shift.x,
      positionY: w.yF + shift.y,
      velocity: w.vBSx - o.vx,
      velocityY: w.vBSy - o.vy,
      extraPosition: 0 + shift.x,
      extraVelocity: 0 - o.vx,
      acceleration: 0,
    };
  }
  if (state.scenario === "docking") {
    const w = worldDocking(state);
    return {
      position: w.xC + shift.x,
      positionY: w.yC + shift.y,
      velocity: w.vCGx - o.vx,
      velocityY: w.vCGy - o.vy,
      extraPosition: w.xS + shift.x,
      extraVelocity: w.vSGx - o.vx,
      acceleration: 0,
    };
  }
  const w = worldAirport(state);
  return {
    position: w.xP + shift.x,
    positionY: 0,
    velocity: w.vPG - o.vx,
    velocityY: 0,
    extraPosition: w.xS + shift.x,
    extraVelocity: w.vOG - o.vx,
    acceleration: 0,
  };
}

function historyPoint(state) {
  const g = graphKeys(state);
  return {
    time: state.time,
    position: g.position,
    positionY: g.positionY,
    velocity: g.velocity,
    velocityY: g.velocityY,
    extraPosition: g.extraPosition,
    extraVelocity: g.extraVelocity,
    acceleration: g.acceleration,
  };
}

function pushHistory(state) {
  const point = historyPoint(state);
  const last = state.history[state.history.length - 1];
  if (last && Math.abs(last.time - point.time) < 1e-12) {
    state.history[state.history.length - 1] = point;
    return;
  }
  if (last && point.time < last.time - 1e-12) {
    state.history = state.history.filter((row) => row.time <= point.time + 1e-12);
    const tail = state.history[state.history.length - 1];
    if (tail && Math.abs(tail.time - point.time) < 1e-12) state.history[state.history.length - 1] = point;
    else state.history.push(point);
    return;
  }
  state.history.push(point);
}

function rebuildHistory(state) {
  const tNow = state.time;
  const duration = state.duration;
  state.history = [];
  const saved = tNow;
  for (let t = 0; t <= saved + 1e-12; t += DT) {
    state.time = Math.min(t, saved);
    state.history.push(historyPoint(state));
  }
  state.time = saved;
  state.duration = duration;
}

export function createState(opts = {}) {
  const scenario = normalizeScenario(opts.scenario);
  const base = {
    scenario,
    frame: normalizeFrame(scenario, opts.frame),
    time: 0,
    duration: clamp(opts.duration ?? (scenario === "docking" ? 50 : scenario === "ferry" ? 20 : 14), DURATION_MIN, DURATION_MAX),
    history: [],
    rcsUntil: opts.rcsUntil ?? 0,
    vPW: opts.vPW ?? 1.5,
    vWG: opts.vWG ?? 2,
    xP0: opts.xP0 ?? -8,
    xS0: opts.xS0 ?? -4,
    vOG: opts.vOG ?? STAFF_V,
    vBW: opts.vBW ?? 4,
    headingDeg: opts.headingDeg ?? 0,
    vWS: opts.vWS ?? 2,
    xF0: opts.xF0 ?? 0,
    yF0: opts.yF0 ?? 0,
    vCGx: opts.vCGx ?? 2.8,
    vCGy: opts.vCGy ?? 0,
    vSGx: opts.vSGx ?? 2,
    vSGy: opts.vSGy ?? 0,
    xC0: opts.xC0 ?? 0,
    yC0: opts.yC0 ?? 0,
    xStation0: opts.xStation0 ?? STATION_X,
    yS0: opts.yS0 ?? 0,
    mC: clampMass(opts.mC, DEFAULT_MC),
    mS: clampMass(opts.mS, DEFAULT_MS),
    allowCollision: Boolean(opts.allowCollision),
  };
  if (scenario === "ferry" && opts.headingDeg == null && opts.crab) {
    const ang = crabAngleDeg(base.vWS, base.vBW);
    if (ang != null) base.headingDeg = ang;
  }
  pushHistory(base);
  return base;
}

export function reset(state) {
  const next = createState(state);
  next.frame = state.frame;
  return next;
}

export function stepTo(state, t) {
  const next = clamp(t, 0, state.duration);
  state.time = next;
  pushHistory(state);
  return state;
}

export function seekTo(state, t) {
  state.time = clamp(t, 0, state.duration);
  rebuildHistory(state);
  return state;
}

export function setFrame(state, frame) {
  state.frame = normalizeFrame(state.scenario, frame);
  rebuildHistory(state);
  return state;
}

export function applyParams(state, params) {
  const next = createState({ ...state, ...params, time: 0 });
  next.frame = normalizeFrame(next.scenario, params.frame ?? state.frame);
  if (params.scenario && params.scenario !== state.scenario) {
    next.frame = normalizeFrame(next.scenario, params.frame ?? defaultFrame(next.scenario));
  }
  rebuildHistory(next);
  next.time = 0;
  next.history = [historyPoint(next)];
  return next;
}

export function snapshot(state) {
  const o = observerVelocity(state);
  const shift = screenShift(state);
  const g = graphKeys(state);
  const world = worldKinematics(state);
  const dtInvariant = state.duration;
  return {
    scenario: state.scenario,
    frame: state.frame,
    time: state.time,
    duration: state.duration,
    observer: o,
    shift,
    position: g.position,
    velocity: g.velocity,
    acceleration: 0,
    extraPosition: g.extraPosition,
    extraVelocity: g.extraVelocity,
    world,
    dtInvariant,
    vPG: state.vPW + state.vWG,
    vPW: state.vPW,
    vWG: state.vWG,
    vBW: state.vBW,
    headingDeg: state.headingDeg,
    vWS: state.vWS,
    tCross: state.scenario === "ferry" ? crossingTime(state) : null,
    yLand: state.scenario === "ferry" ? landingY(state) : null,
    vCS: state.scenario === "docking" ? closingSpeed(state) : null,
    tDock: state.scenario === "docking" ? timeToDock(state) : null,
    captureSafe: state.scenario === "docking" ? captureSafe(state) : null,
    docked: state.scenario === "docking" ? Boolean(world.docked) : false,
    xCM: state.scenario === "docking" ? world.xCM : null,
    vCM: state.scenario === "docking" ? world.vCMx : null,
  };
}

export function historyInFrame(state) {
  if (state.history.length && Math.abs(state.history[state.history.length - 1].time - state.time) > 1e-6) {
    rebuildHistory(state);
  }
  return state.history;
}

export function extraHistory(state) {
  return historyInFrame(state).map((row) => ({
    time: row.time,
    position: row.extraPosition,
    velocity: row.extraVelocity,
    acceleration: 0,
  }));
}

export function motionDiagramSamples(state, interval = DIAGRAM_DT) {
  const dt = interval > 0 ? interval : DIAGRAM_DT;
  const dots = [];
  const saved = state.time;
  for (let t = 0; t <= saved + 1e-9; t += dt) {
    state.time = Math.min(t, saved);
    const g = graphKeys(state);
    dots.push({
      time: state.time,
      position: g.position,
      positionY: g.positionY,
      extraPosition: g.extraPosition,
      velocity: g.velocity,
    });
  }
  state.time = saved;
  return dots;
}

export function dataTableRows(state, interval = DIAGRAM_DT) {
  const dt = interval > 0 ? interval : DIAGRAM_DT;
  const rows = [];
  const saved = state.time;
  const end = saved;
  for (let t = 0; t <= state.duration + 1e-9; t += dt) {
    if (t > end + 1e-9 && t > 0) break;
    state.time = Math.min(t, end);
    const g = graphKeys(state);
    rows.push({
      t: Number(t.toFixed(2)),
      x: g.position,
      y: g.positionY,
      v: g.velocity,
      a: 0,
    });
  }
  state.time = saved;
  if (!rows.length) {
    const g = graphKeys(state);
    rows.push({ t: 0, x: g.position, y: g.positionY, v: g.velocity, a: 0 });
  }
  return rows;
}

function randInt(min, max, rng) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

/** Illustrated scenes keep one test each. Classic / FBD uses the full catalog. */
export const SCENARIO_CHALLENGE_TYPE = Object.freeze({
  airport: "walkway-resultant",
  ferry: "ferry-cross",
  docking: "dock-rel",
});

export const CLASSIC_CHALLENGE_TYPES = Object.freeze([
  "walkway-resultant",
  "frame-graph",
  "ferry-cross",
  "ferry-drift",
  "ferry-crab",
  "dock-rel",
]);

function walkwayChallenge(rng) {
  const withBelt = rng() < 0.55;
  const vPW = (withBelt ? 1 : -1) * randInt(1, 3, rng);
  const vWG = randInt(1, 3, rng);
  const vPG = vPW + vWG;
  return {
    type: "walkway-resultant",
    level: 1,
    scenario: "airport",
    frame: "ground",
    prompt: withBelt
      ? "Walk with the moving sidewalk. Find the passenger’s velocity relative to the ground."
      : "Walk against the moving sidewalk. Find the passenger’s velocity relative to the ground.",
    givens: [
      { label: "v_PW", value: formatSigned(vPW, "m/s") },
      { label: "v_WG", value: formatSigned(vWG, "m/s") },
    ],
    params: { scenario: "airport", frame: "ground", vPW, vWG, xP0: withBelt ? -8 : 10, duration: 12 },
    targets: { vPG },
    unknownLabel: "v_PG = v_PW + v_WG",
    goalLabel: "resultant ground velocity",
    solutionHint: `v_PG = (${vPW}) + (${vWG}) = ${vPG} m/s`,
  };
}

function frameGraphChallenge(rng) {
  const vPW = randInt(1, 3, rng);
  const vWG = randInt(1, 3, rng);
  const askWalkway = rng() < 0.5;
  if (askWalkway) {
    return {
      type: "frame-graph",
      level: 2,
      scenario: "airport",
      frame: "walkway",
      prompt: "Switch to the Walkway Frame. The passenger’s x(t) graph is a straight line. What is its slope?",
      givens: [
        { label: "v_PW", value: formatSigned(vPW, "m/s") },
        { label: "v_WG", value: formatSigned(vWG, "m/s") },
      ],
      params: { scenario: "airport", frame: "walkway", vPW, vWG, xP0: -6, duration: 10 },
      targets: { slope: vPW },
      unknownLabel: "slope of x(t) in the walkway frame",
      goalLabel: "passenger velocity relative to the walkway",
      solutionHint: `In the walkway frame v_PG − v_WG = v_PW = ${vPW} m/s. That is the slope.`,
    };
  }
  return {
    type: "frame-graph",
    level: 2,
    scenario: "airport",
    frame: "ground",
    prompt: "In the Ground Frame, x(t) for the passenger is a straight line. What is its slope?",
    givens: [
      { label: "v_PW", value: formatSigned(vPW, "m/s") },
      { label: "v_WG", value: formatSigned(vWG, "m/s") },
    ],
    params: { scenario: "airport", frame: "ground", vPW, vWG, xP0: -8, duration: 10 },
    targets: { slope: vPW + vWG },
    unknownLabel: "slope of x(t) in the ground frame",
    goalLabel: "passenger velocity relative to the ground",
    solutionHint: `Slope = v_PW + v_WG = ${vPW + vWG} m/s.`,
  };
}

function ferryTimeChallenge(rng) {
  const vBW = randInt(4, 6, rng);
  const vWS = randInt(1, 3, rng);
  const t = RIVER_WIDTH / vBW;
  return {
    type: "ferry-cross",
    level: 3,
    scenario: "ferry",
    frame: "shore",
    prompt: "The ferry heads straight east. Find the time to reach the east bank.",
    givens: [
      { label: "W", value: formatUnsigned(RIVER_WIDTH, "m") },
      { label: "v_BW", value: formatUnsigned(vBW, "m/s") },
      { label: "v_WS", value: formatUnsigned(vWS, "m/s") },
    ],
    params: { scenario: "ferry", frame: "shore", vBW, vWS, headingDeg: 0, duration: Math.min(DURATION_MAX, t + 4) },
    targets: { time: t },
    unknownLabel: "t = W / v_BW,⊥",
    goalLabel: "crossing time",
    solutionHint: `Heading east, v_BW,⊥ = ${vBW} m/s so t = ${RIVER_WIDTH} / ${vBW} = ${t.toFixed(2)} s.`,
  };
}

function ferryDriftChallenge(rng) {
  const vBW = randInt(4, 6, rng);
  const vWS = randInt(1, 3, rng);
  const t = RIVER_WIDTH / vBW;
  const dy = vWS * t;
  return {
    type: "ferry-drift",
    level: 3,
    scenario: "ferry",
    frame: "shore",
    prompt: "Head straight east. How far downstream does the ferry land?",
    givens: [
      { label: "W", value: formatUnsigned(RIVER_WIDTH, "m") },
      { label: "v_BW", value: formatUnsigned(vBW, "m/s") },
      { label: "v_WS", value: formatUnsigned(vWS, "m/s") },
    ],
    params: { scenario: "ferry", frame: "shore", vBW, vWS, headingDeg: 0, duration: Math.min(DURATION_MAX, t + 4) },
    targets: { drift: dy },
    unknownLabel: "Δy = v_WS · t",
    goalLabel: "downstream drift",
    solutionHint: `t = ${t.toFixed(2)} s, Δy = ${vWS} · t = ${dy.toFixed(2)} m.`,
  };
}

function ferryCrabChallenge(rng) {
  const vBW = randInt(4, 6, rng);
  const vWS = randInt(1, 3, rng);
  const ang = crabAngleDeg(vWS, vBW);
  return {
    type: "ferry-crab",
    level: 3,
    scenario: "ferry",
    frame: "shore",
    prompt: "Find the upstream heading that cancels the current (zero drift).",
    givens: [
      { label: "v_BW", value: formatUnsigned(vBW, "m/s") },
      { label: "v_WS", value: formatUnsigned(vWS, "m/s") },
    ],
    params: { scenario: "ferry", frame: "shore", vBW, vWS, headingDeg: ang, crab: true, duration: 18 },
    targets: { angle: ang },
    unknownLabel: "θ = arcsin(v_WS / v_BW)",
    goalLabel: "crab angle for zero drift",
    solutionHint: `θ = arcsin(${vWS}/${vBW}) = ${ang.toFixed(1)}°.`,
  };
}

function ferryClassicChallenge(rng) {
  const kind = pick(["time", "drift", "crab"], rng);
  if (kind === "time") return ferryTimeChallenge(rng);
  if (kind === "drift") return ferryDriftChallenge(rng);
  return ferryCrabChallenge(rng);
}

function dockChallenge(rng) {
  const vSGx = randInt(1, 3, rng);
  const closing = rng() < 0.55 ? 0.8 : 1.4;
  const vCGx = Number((vSGx + closing).toFixed(2));
  const gap = STATION_X - DOCK_OFFSET;
  const tDock = gap / closing;
  return {
    type: "dock-rel",
    level: 4,
    scenario: "docking",
    frame: "station",
    prompt: "Compute the relative closing velocity of ATV-04 toward the station, then the time to the docking ring.",
    givens: [
      { label: "v_CG,x", value: formatSigned(vCGx, "m/s") },
      { label: "v_SG,x", value: formatSigned(vSGx, "m/s") },
      { label: "Δx", value: formatUnsigned(gap, "m") },
    ],
    params: {
      scenario: "docking",
      frame: "station",
      vCGx,
      vCGy: 0,
      vSGx,
      vSGy: 0,
      xC0: 0,
      yC0: 0,
      duration: Math.min(DURATION_MAX, tDock + 6),
    },
    targets: { vCS: closing, time: tDock },
    unknownLabel: "v_CS = v_CG − v_SG",
    goalLabel: "relative closing velocity and time to dock",
    solutionHint: `v_CS = ${vCGx} − ${vSGx} = ${closing} m/s. t = ${gap} / ${closing} = ${tDock.toFixed(2)} s.`,
  };
}

export function generateScenarioChallenge(scenario, rng = Math.random) {
  const id = normalizeScenario(scenario);
  if (id === "ferry") return ferryTimeChallenge(rng);
  if (id === "docking") return dockChallenge(rng);
  return walkwayChallenge(rng);
}

export function generateChallenge(level = 1, rng = Math.random, opts = {}) {
  if (opts.scenario) return generateScenarioChallenge(opts.scenario, rng);
  const tier = clamp(Math.round(level) || 1, 1, 4);
  if (tier === 1) return walkwayChallenge(rng);
  if (tier === 2) return frameGraphChallenge(rng);
  if (tier === 3) return ferryClassicChallenge(rng);
  return dockChallenge(rng);
}

export function challengeTolerance(value) {
  return Math.max(0.12, 0.04 * Math.abs(value));
}

export function evaluateChallenge(measured, spec) {
  if (!spec) return { ok: false };
  if (spec.type === "walkway-resultant") {
    const err = Math.abs(measured.vPG - spec.targets.vPG);
    return { ok: err <= challengeTolerance(spec.targets.vPG), vPG: measured.vPG, time: measured.time };
  }
  if (spec.type === "frame-graph") {
    const slope = measured.velocity;
    const err = Math.abs(slope - spec.targets.slope);
    return { ok: err <= challengeTolerance(spec.targets.slope), slope, velocity: slope, time: measured.time };
  }
  if (spec.type === "ferry-cross") {
    const t = measured.tCross;
    const err = t == null ? Infinity : Math.abs(t - spec.targets.time);
    return { ok: err <= Math.max(0.15, challengeTolerance(spec.targets.time)), time: t, drift: measured.yLand };
  }
  if (spec.type === "ferry-drift") {
    const dy = measured.yLand;
    const err = dy == null ? Infinity : Math.abs(dy - spec.targets.drift);
    return { ok: err <= Math.max(0.25, challengeTolerance(spec.targets.drift)), drift: dy, time: measured.tCross };
  }
  if (spec.type === "ferry-crab") {
    const ang = measured.headingDeg;
    const err = Math.abs(ang - spec.targets.angle);
    const yLand = measured.yLand;
    const driftOk = yLand != null && Math.abs(yLand) <= 1.2;
    return { ok: err <= 1.5 || driftOk, angle: ang, drift: yLand };
  }
  const vErr = Math.abs((measured.vCS ?? measured.velocity) - spec.targets.vCS);
  const t = measured.tDock;
  const tErr = t == null ? Infinity : Math.abs(t - spec.targets.time);
  const vOk = vErr <= challengeTolerance(spec.targets.vCS);
  const tOk = tErr <= Math.max(0.2, challengeTolerance(spec.targets.time));
  return { ok: vOk && tOk, vCS: measured.vCS, time: t };
}

export function teacherReport(state) {
  const snap = snapshot(state);
  if (state.scenario === "airport") {
    return (
      `Airport · frame ${state.frame} · t=${formatUnsigned(state.time, "s")} · ` +
      `v_PW=${formatSigned(state.vPW, "m/s")} v_WG=${formatSigned(state.vWG, "m/s")} ` +
      `v_PG=${formatSigned(snap.vPG, "m/s")} · observer v=${formatSigned(snap.observer.vx, "m/s")} · ` +
      `apparent passenger v=${formatSigned(snap.velocity, "m/s")} · shift=${formatSigned(snap.shift.x, "m")}`
    );
  }
  if (state.scenario === "ferry") {
    return (
      `Ferry · frame ${state.frame} · θ=${state.headingDeg.toFixed(1)}° · ` +
      `v_BW=${formatUnsigned(state.vBW, "m/s")} v_WS=${formatUnsigned(state.vWS, "m/s")} · ` +
      `v_BS=(${snap.world.vBSx.toFixed(2)}, ${snap.world.vBSy.toFixed(2)}) m/s · ` +
      `t_cross=${snap.tCross == null ? "—" : snap.tCross.toFixed(2) + " s"} · y_land=${snap.yLand == null ? "—" : snap.yLand.toFixed(2) + " m"}`
    );
  }
  return (
    `Docking · frame ${state.frame} · v_CG=${formatSigned(state.vCGx, "m/s")} v_SG=${formatSigned(state.vSGx, "m/s")} · ` +
    `v_CS=${formatSigned(snap.vCS, "m/s")} · v_CM=${formatSigned(snap.vCM ?? 0, "m/s")} · ` +
    `t_dock=${snap.tDock == null ? "—" : snap.tDock.toFixed(2) + " s"} · ` +
    `${snap.docked ? "CAPTURE LIGHT ON" : snap.captureSafe ? "SAFE CAPTURE" : "HIGH CLOSING SPEED"}`
  );
}

export const GRAVITY_ENABLED = false;
