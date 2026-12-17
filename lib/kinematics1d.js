/**
 * Constant-acceleration 1D kinematics for Simulation 1.2.
 * Closed-form x(t), v(t), a(t); distance is path length, not |Δx|.
 */

export const DT = 0.01;
export const AXIS_MIN = -20;
export const AXIS_MAX = 20;
export const DURATION_MIN = 1;
export const DURATION_MAX = 20;
export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 2, 4];
export const DIAGRAM_DT = 0.5;
export const SAMPLE_INTERVALS = [0.25, 0.5, 1, 2];

export const PRESETS = [
  { id: "const-v", label: "Constant velocity", initialPosition: 0, initialVelocity: 4, acceleration: 0 },
  { id: "speed-up", label: "Speeding up", initialPosition: 0, initialVelocity: 0, acceleration: 2 },
  { id: "slow-down", label: "Slowing down", initialPosition: 0, initialVelocity: 10, acceleration: -2 },
  { id: "negative", label: "Negative motion", initialPosition: 10, initialVelocity: -4, acceleration: 0 },
];

export const REPRESENT_PRESETS = [
  { id: "still", label: "Stationary", initialPosition: 5, initialVelocity: 0, acceleration: 0 },
  { id: "const-v", label: "Constant +v", initialPosition: 0, initialVelocity: 4, acceleration: 0 },
  { id: "const-neg", label: "Constant −v", initialPosition: 10, initialVelocity: -4, acceleration: 0 },
  { id: "speed-up", label: "Speeding up", initialPosition: 0, initialVelocity: 0, acceleration: 2 },
  { id: "slow-down", label: "Slowing down", initialPosition: 0, initialVelocity: 8, acceleration: -2 },
  { id: "reverse", label: "Direction change", initialPosition: 0, initialVelocity: 6, acceleration: -2 },
  { id: "neg-speed", label: "Speeding up left", initialPosition: 0, initialVelocity: -2, acceleration: -2 },
  { id: "neg-slow", label: "Slowing down left", initialPosition: 0, initialVelocity: -8, acceleration: 2 },
  {
    id: "piecewise",
    label: "Piecewise a(t)",
    initialPosition: 0,
    initialVelocity: 0,
    acceleration: 3,
    cuts: [
      { t: 3, a: 0 },
      { t: 6, a: -2 },
    ],
  },
];

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function positionAt({ initialPosition, initialVelocity, acceleration }, t) {
  return initialPosition + initialVelocity * t + 0.5 * acceleration * t * t;
}

export function velocityAt({ initialVelocity, acceleration }, t) {
  return initialVelocity + acceleration * t;
}

/**
 * Time when velocity first reaches zero, if that happens while accelerating
 * opposite the initial velocity. Null if the object never reverses.
 */
export function reversalTime({ initialVelocity, acceleration }) {
  if (acceleration === 0 || initialVelocity === 0) return null;
  if (initialVelocity * acceleration > 0) return null;
  const t = -initialVelocity / acceleration;
  return t > 1e-12 ? t : null;
}

export function distanceAt(params, t) {
  const time = Math.max(0, t);
  const tRev = reversalTime(params);
  if (tRev == null || tRev >= time) {
    return Math.abs(positionAt(params, time) - params.initialPosition);
  }
  const x0 = params.initialPosition;
  const xRev = positionAt(params, tRev);
  const xT = positionAt(params, time);
  return Math.abs(xRev - x0) + Math.abs(xT - xRev);
}

export function accumulatePath(positions) {
  let distance = 0;
  for (let i = 1; i < positions.length; i += 1) {
    distance += Math.abs(positions[i] - positions[i - 1]);
  }
  const position = positions.length ? positions[positions.length - 1] : 0;
  const start = positions.length ? positions[0] : 0;
  return {
    position,
    displacement: position - start,
    distance,
  };
}

export function evaluateAt(params, t) {
  const time = Math.max(0, t);
  const position = positionAt(params, time);
  const velocity = velocityAt(params, time);
  const acceleration = params.acceleration;
  const displacement = position - params.initialPosition;
  const distance = distanceAt(params, time);
  return {
    time,
    position,
    velocity,
    acceleration,
    displacement,
    distance,
    averageVelocity: time > 1e-12 ? displacement / time : null,
    averageAcceleration: time > 1e-12 ? (velocity - params.initialVelocity) / time : null,
  };
}

function firstSegment(x0, v0, a) {
  return { t0: 0, x0, v0, a };
}

export function kinematicsFromSegment(seg, t) {
  const dt = Math.max(0, t - seg.t0);
  return {
    position: seg.x0 + seg.v0 * dt + 0.5 * seg.a * dt * dt,
    velocity: seg.v0 + seg.a * dt,
    acceleration: seg.a,
  };
}

export function segmentAt(state, t) {
  const segs = state.segments?.length
    ? state.segments
    : [firstSegment(state.initialPosition, state.initialVelocity, state.acceleration)];
  let chosen = segs[0];
  for (let i = 0; i < segs.length; i += 1) {
    if (segs[i].t0 <= t + 1e-12) chosen = segs[i];
  }
  return chosen;
}

export function kinematicsAt(state, t) {
  return kinematicsFromSegment(segmentAt(state, t), t);
}

export function signedForDisplay(value, positiveRight = true) {
  return positiveRight ? value : -value;
}

export function createState({
  initialPosition = 0,
  initialVelocity = 4,
  acceleration = 0,
  duration = 10,
  collide = false,
  positiveRight = true,
  cuts = [],
} = {}) {
  const walls = Boolean(collide);
  const x0 = walls ? clamp(Number(initialPosition), AXIS_MIN, AXIS_MAX) : Number(initialPosition);
  const v0 = Number(initialVelocity);
  const a = Number(acceleration);
  const T = clamp(Number(duration) || 10, DURATION_MIN, DURATION_MAX);
  return {
    initialPosition: x0,
    initialVelocity: v0,
    acceleration: a,
    duration: T,
    collide: walls,
    positiveRight: positiveRight !== false,
    time: 0,
    position: x0,
    velocity: v0,
    distance: 0,
    reversed: false,
    bounces: 0,
    reversalAt: reversalTime({ initialVelocity: v0, acceleration: a }),
    segments: [firstSegment(x0, v0, a)],
    history: [{ time: 0, position: x0, velocity: v0, acceleration: a }],
    cuts: normalizeCuts(cuts),
  };
}

function normalizeCuts(cuts) {
  return (cuts || [])
    .filter((cut) => Number.isFinite(cut?.t) && Number.isFinite(cut?.a) && cut.t > 1e-12)
    .map((cut) => ({ t: Number(cut.t), a: Number(cut.a) }))
    .sort((a, b) => a.t - b.t);
}

export function scheduleCuts(state, cuts) {
  state.cuts = normalizeCuts(cuts);
  return state;
}

export function snapshot(state) {
  const displacement = state.position - state.initialPosition;
  const time = state.time;
  return {
    time,
    position: state.position,
    velocity: state.velocity,
    acceleration: state.acceleration,
    displacement,
    distance: state.distance,
    averageVelocity: time > 1e-12 ? displacement / time : null,
    averageAcceleration: time > 1e-12 ? (state.velocity - state.initialVelocity) / time : null,
  };
}

export function reset(state) {
  return createState({
    initialPosition: state.initialPosition,
    initialVelocity: state.initialVelocity,
    acceleration: state.segments?.[0]?.a ?? state.acceleration,
    duration: state.duration,
    collide: state.collide,
    positiveRight: state.positiveRight,
    cuts: state.cuts,
  });
}

/**
 * Change acceleration from this instant forward. Past history is left intact.
 */
export function setLiveAcceleration(state, nextA) {
  const a = Number(nextA);
  if (!Number.isFinite(a)) return state;
  if (Math.abs(a - state.acceleration) < 1e-12) return state;
  if (state.time < 1e-12) {
    state.acceleration = a;
    state.segments = [firstSegment(state.initialPosition, state.initialVelocity, a)];
    state.reversalAt = reversalTime({ initialVelocity: state.initialVelocity, acceleration: a });
    if (state.history[0]) state.history[0].acceleration = a;
    return state;
  }
  state.segments.push({
    t0: state.time,
    x0: state.position,
    v0: state.velocity,
    a,
  });
  state.acceleration = a;
  const tRel = reversalTime({ initialVelocity: state.velocity, acceleration: a });
  state.reversalAt = tRel == null ? null : state.time + tRel;
  return state;
}

export function setPositiveRight(state, positiveRight) {
  state.positiveRight = Boolean(positiveRight);
  return state;
}

function recordSample(state) {
  const last = state.history[state.history.length - 1];
  if (last && Math.abs(state.time - last.time) < DT * 0.5) {
    last.time = state.time;
    last.position = state.position;
    last.velocity = state.velocity;
    last.acceleration = state.acceleration;
    return;
  }
  state.history.push({
    time: state.time,
    position: state.position,
    velocity: state.velocity,
    acceleration: state.acceleration,
  });
}

function bounceWalls(x, v) {
  let pos = x;
  let vel = v;
  let hits = 0;
  for (let i = 0; i < 8; i += 1) {
    if (pos > AXIS_MAX) {
      pos = AXIS_MAX - (pos - AXIS_MAX);
      vel = -vel;
      hits += 1;
    } else if (pos < AXIS_MIN) {
      pos = AXIS_MIN - (pos - AXIS_MIN);
      vel = -vel;
      hits += 1;
    } else break;
  }
  return { position: clamp(pos, AXIS_MIN, AXIS_MAX), velocity: vel, hits };
}

/**
 * Advance in DT-sized slices so distance follows the actual path
 * (including reversals and optional wall bounces) independent of frame rate.
 */
export function stepTo(state, targetTime, options = {}) {
  const collide = options.collide ?? state.collide;
  const goal = clamp(targetTime, 0, state.duration);
  if (goal + 1e-12 < state.time) return state;
  while (state.time + 1e-12 < goal) {
    const prevX = state.position;
    const prevV = state.velocity;
    let dt = Math.min(DT, goal - state.time);
    const cut = (state.cuts || []).find((item) => item.t > state.time + 1e-12 && item.t <= state.time + dt + 1e-12);
    if (cut) dt = Math.max(0, cut.t - state.time);
    state.time += dt;
    if (collide) {
      const nextX = state.position + state.velocity * dt + 0.5 * state.acceleration * dt * dt;
      const nextV = state.velocity + state.acceleration * dt;
      const bounced = bounceWalls(nextX, nextV);
      state.position = bounced.position;
      state.velocity = bounced.velocity;
      state.bounces += bounced.hits;
      if (bounced.hits) state.reversed = true;
    } else {
      const live = kinematicsAt(state, state.time);
      state.position = live.position;
      state.velocity = live.velocity;
      state.acceleration = live.acceleration;
    }
    state.distance += Math.abs(state.position - prevX);
    if (prevV !== 0 && state.velocity * prevV < 0) state.reversed = true;
    if (Math.abs(state.velocity) < 1e-9 && Math.abs(prevV) > 1e-9) state.reversed = true;
    recordSample(state);
    if (cut) setLiveAcceleration(state, cut.a);
  }
  return state;
}

export function seekTo(state, targetTime) {
  const goal = clamp(targetTime, 0, state.duration);
  if (goal + 1e-12 >= state.time) return stepTo(state, goal);
  const seed = {
    initialPosition: state.initialPosition,
    initialVelocity: state.initialVelocity,
    acceleration: state.segments?.[0]?.a ?? state.acceleration,
    duration: state.duration,
    collide: state.collide,
    positiveRight: state.positiveRight,
    cuts: state.cuts,
  };
  const cuts = (state.segments || []).map((seg) => ({ ...seg })).filter((seg) => seg.t0 <= goal + 1e-12);
  const fresh = createState(seed);
  for (let i = 0; i < cuts.length; i += 1) {
    if (i > 0) setLiveAcceleration(fresh, cuts[i].a);
    const end = i + 1 < cuts.length ? Math.min(goal, cuts[i + 1].t0) : goal;
    if (end > fresh.time + 1e-12) stepTo(fresh, end);
  }
  if (fresh.time + 1e-12 < goal) stepTo(fresh, goal);
  Object.assign(state, fresh);
  return state;
}

export function pathLengthBetween(state, tA, tB) {
  const lo = Math.min(tA, tB);
  const hi = Math.max(tA, tB);
  const samples = [];
  for (const row of state.history || []) {
    if (row.time >= lo - 1e-12 && row.time <= hi + 1e-12) samples.push(row);
  }
  if (!samples.length || samples[0].time > lo + 1e-9) samples.unshift(sampleHistory(state, lo));
  const last = samples[samples.length - 1];
  if (!last || last.time < hi - 1e-9) samples.push(sampleHistory(state, hi));
  let distance = 0;
  for (let i = 1; i < samples.length; i += 1) {
    distance += Math.abs(samples[i].position - samples[i - 1].position);
  }
  return distance;
}

export function intervalSnapshot(state, tA, tB) {
  const lo = clamp(Math.min(tA, tB), 0, state.duration);
  const hi = clamp(Math.max(tA, tB), 0, state.duration);
  const start = sampleHistory(state, lo);
  const end = sampleHistory(state, hi);
  const dt = end.time - start.time;
  const displacement = end.position - start.position;
  const dv = end.velocity - start.velocity;
  return {
    tI: start.time,
    tF: end.time,
    xI: start.position,
    xF: end.position,
    vI: start.velocity,
    vF: end.velocity,
    aI: start.acceleration,
    aF: end.acceleration,
    displacement,
    distance: pathLengthBetween(state, lo, hi),
    averageVelocity: dt > 1e-12 ? displacement / dt : null,
    averageAcceleration: dt > 1e-12 ? dv / dt : null,
  };
}

export function sampleHistory(state, t) {
  const history = state.history;
  if (!history.length) {
    return { time: t, position: state.position, velocity: state.velocity, acceleration: state.acceleration };
  }
  if (t <= history[0].time) return history[0];
  const last = history[history.length - 1];
  if (t >= last.time) return last;
  for (let i = 1; i < history.length; i += 1) {
    if (history[i].time >= t) {
      const a = history[i - 1];
      const b = history[i];
      const u = (t - a.time) / Math.max(b.time - a.time, 1e-12);
      return {
        time: t,
        position: a.position + (b.position - a.position) * u,
        velocity: a.velocity + (b.velocity - a.velocity) * u,
        acceleration: a.acceleration,
      };
    }
  }
  return last;
}

export function motionDiagramSamples(state, interval = DIAGRAM_DT) {
  const dt = interval > 0 ? interval : DIAGRAM_DT;
  const dots = [];
  for (let t = 0; t <= state.time + 1e-9; t += dt) {
    dots.push(sampleHistory(state, t));
  }
  return dots;
}

export function diagramLanes(dots) {
  let outbound = true;
  let prevLane = 0;
  return (dots || []).map((dot, i) => {
    if (dot.velocity < -0.05) outbound = false;
    else if (dot.velocity > 0.05) outbound = true;
    const lane = outbound ? 0 : 1;
    const turning = i > 0 && (Math.abs(dot.velocity) < 0.12 || lane !== prevLane);
    prevLane = lane;
    return { ...dot, lane, turning };
  });
}

export function dataTableRows(state, interval = DIAGRAM_DT) {
  const dt = SAMPLE_INTERVALS.find((s) => Math.abs(s - interval) < 1e-9) || DIAGRAM_DT;
  const end = Math.max(0, state.time);
  const rows = [];
  for (let t = 0; t <= end + 1e-9; t += dt) {
    const sample = sampleHistory(state, Math.min(t, end));
    rows.push({
      t: sample.time,
      x: sample.position,
      v: sample.velocity,
      a: sample.acceleration,
    });
  }
  return rows;
}

export function signedAreas(state, t1, t2) {
  const win = intervalSnapshot(state, t1, t2);
  return {
    displacement: win.displacement,
    distance: win.distance,
    deltaV: win.vF - win.vI,
    dt: win.tF - win.tI,
    averageVelocity: win.averageVelocity,
    averageAcceleration: win.averageAcceleration,
  };
}

export function diagramSpacings(dots) {
  const gaps = [];
  for (let i = 1; i < dots.length; i += 1) {
    gaps.push(Math.abs(dots[i].position - dots[i - 1].position));
  }
  return gaps;
}

export function formatSigned(value, unit, digits = 2) {
  if (value == null || !Number.isFinite(Number(value))) return `—${unit ? ` ${unit}` : ""}`.trim();
  const factor = 10 ** digits;
  const rounded = Math.round(Number(value) * factor) / factor;
  const abs = Math.abs(rounded);
  const body = abs.toFixed(digits);
  const suffix = unit ? ` ${unit}` : "";
  if (rounded > 0) return `+${body}${suffix}`;
  if (rounded < 0) return `−${body}${suffix}`;
  return `${(0).toFixed(digits)}${suffix}`;
}

export function formatUnsigned(value, unit, digits = 2) {
  if (value == null || !Number.isFinite(Number(value))) return `—${unit ? ` ${unit}` : ""}`.trim();
  return `${Math.abs(Number(value)).toFixed(digits)}${unit ? ` ${unit}` : ""}`;
}

function randInt(min, max, rng) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function generateRepresentChallenge(rng = Math.random, level = 1) {
  const tier = clamp(Math.round(Number(level) || 1), 1, 4);
  if (tier === 1) {
    const kinds = [
      {
        type: "motion-kind",
        kind: "constant",
        params: { initialPosition: 0, initialVelocity: 5, acceleration: 0, duration: 6 },
        prompt: "Level 1 — Recognition. Run the motion. Is speed constant, increasing, or decreasing?",
        goalLabel: "constant speed",
        unknownLabel: "whether |v| stays the same",
        solutionHint: "a = 0 keeps v constant. Equal motion-diagram spacing and a horizontal v(t) line both say the same thing.",
      },
      {
        type: "motion-kind",
        kind: "speeding",
        params: { initialPosition: 0, initialVelocity: 0, acceleration: 2, duration: 6 },
        prompt: "Level 1 — Recognition. Run from rest. Does the object speed up, slow down, or keep constant speed?",
        goalLabel: "speeding up from rest",
        unknownLabel: "whether |v| is increasing",
        solutionHint: "v and a share a sign (here both positive). Dots spread out. x(t) curves up.",
      },
      {
        type: "motion-kind",
        kind: "slowing",
        params: { initialPosition: 0, initialVelocity: 8, acceleration: -2, duration: 5 },
        prompt: "Level 1 — Recognition. The object starts with positive velocity. Is it speeding up or slowing down?",
        goalLabel: "slowing down while still moving right",
        unknownLabel: "whether |v| is decreasing",
        solutionHint: "Opposite signs of v and a mean slowing down. Negative a is not the same as already moving left.",
      },
    ];
    const pick = kinds[randInt(0, kinds.length - 1, rng)];
    return {
      ...pick,
      level: 1,
      hideTools: true,
      givens: [
        { label: "x₀", value: formatSigned(pick.params.initialPosition, "m") },
        { label: "v₀", value: formatSigned(pick.params.initialVelocity, "m/s") },
        { label: "a", value: formatSigned(pick.params.acceleration, "m/s²") },
      ],
      targets: { time: Math.min(3, pick.params.duration), kind: pick.kind },
    };
  }

  if (tier === 2) {
    const v0 = randInt(3, 8, rng);
    const a = rng() < 0.5 ? randInt(1, 3, rng) : -randInt(1, 3, rng);
    const t = randInt(3, 6, rng);
    const params = { initialPosition: 0, initialVelocity: v0, acceleration: a, duration: t };
    const predicted = evaluateAt(params, t);
    if (rng() < 0.5) {
      return {
        type: "slope-xt",
        level: 2,
        hideTools: true,
        prompt: "Level 2 — Interpretation. Run to the given time. The slope of x vs. t at that instant is the live velocity.",
        givens: [
          { label: "x₀", value: formatSigned(0, "m") },
          { label: "v₀", value: formatSigned(v0, "m/s") },
          { label: "a", value: formatSigned(a, "m/s²") },
          { label: "t", value: formatUnsigned(t, "s") },
        ],
        params,
        targets: { time: t, velocity: predicted.velocity },
        unknownLabel: "instantaneous velocity dx/dt",
        goalLabel: "slope of x vs. t at the given time",
        solutionHint: `v = v₀ + at = ${v0} + (${a})(${t}) = ${predicted.velocity.toFixed(2)} m/s. That is the tangent slope on x(t).`,
      };
    }
    return {
      type: "area-vt",
      level: 2,
      hideTools: true,
      prompt: "Level 2 — Interpretation. Signed area under v vs. t from 0 to t is displacement Δx, not total distance.",
      givens: [
        { label: "x₀", value: formatSigned(0, "m") },
        { label: "v₀", value: formatSigned(v0, "m/s") },
        { label: "a", value: formatSigned(a, "m/s²") },
        { label: "t", value: formatUnsigned(t, "s") },
      ],
      params,
      targets: { time: t, displacement: predicted.displacement, distance: predicted.distance },
      unknownLabel: "signed area under v(t)",
      goalLabel: "displacement Δx from the v–t area",
      solutionHint: `Δx = ${predicted.displacement.toFixed(2)} m. Distance D = ${predicted.distance.toFixed(2)} m if the path reversed.`,
    };
  }

  if (tier === 3) {
    const v0 = randInt(5, 9, rng);
    const a = -randInt(1, 3, rng);
    const tStop = -v0 / a;
    const T = clamp(Math.ceil(tStop + 2), DURATION_MIN, DURATION_MAX);
    const params = { initialPosition: 0, initialVelocity: v0, acceleration: a, duration: T };
    const predicted = evaluateAt(params, T);
    if (rng() < 0.5) {
      return {
        type: "stop-time",
        level: 3,
        hideTools: true,
        prompt: "Level 3 — Translation. Find the turning point: when v first reaches zero, the motion-diagram dots U-turn.",
        givens: [
          { label: "v₀", value: formatSigned(v0, "m/s") },
          { label: "a", value: formatSigned(a, "m/s²") },
        ],
        params,
        targets: { time: tStop, velocity: 0 },
        unknownLabel: "the stop time from v = v₀ + at",
        goalLabel: "time of the turning point",
        solutionHint: `t = −v₀/a = ${tStop.toFixed(2)} s. Return-path dots sit 10 px below the outbound row so they do not stack.`,
      };
    }
    return {
      type: "area-at",
      level: 3,
      hideTools: true,
      prompt: "Level 3 — Translation. Signed area under a vs. t equals the change in velocity Δv = v − v₀.",
      givens: [
        { label: "v₀", value: formatSigned(v0, "m/s") },
        { label: "a", value: formatSigned(a, "m/s²") },
        { label: "t", value: formatUnsigned(T, "s") },
      ],
      params,
      targets: { time: T, deltaV: predicted.velocity - v0, velocity: predicted.velocity },
      unknownLabel: "Δv from the a(t) area",
      goalLabel: "change in velocity",
      solutionHint: `Δv = a t = (${a})(${T}) = ${(predicted.velocity - v0).toFixed(2)} m/s, so v = ${predicted.velocity.toFixed(2)} m/s.`,
    };
  }

  const dual = rng() < 0.5;
  if (dual) {
    const t = 6;
    const params = { initialPosition: 0, initialVelocity: 2, acceleration: 1, duration: t };
    const paramsB = { initialPosition: 0, initialVelocity: 6, acceleration: 0, duration: t };
    const aEnd = evaluateAt(params, t);
    const bEnd = evaluateAt(paramsB, t);
    return {
      type: "compare-ahead",
      level: 4,
      hideTools: true,
      compare: true,
      prompt: "Level 4 — Multi-object. Object A accelerates from 2 m/s. Object B holds 6 m/s. After 6 s, which is farther to the right?",
      givens: [
        { label: "A", value: "x₀=0, v₀=+2 m/s, a=+1 m/s²" },
        { label: "B", value: "x₀=0, v₀=+6 m/s, a=0" },
        { label: "t", value: formatUnsigned(t, "s") },
      ],
      params,
      paramsB,
      targets: { time: t, position: aEnd.position, positionB: bEnd.position, leader: aEnd.position > bEnd.position ? "A" : "B" },
      unknownLabel: "which object is ahead",
      goalLabel: `who is farther right at t = ${t} s`,
      solutionHint: `A: x = 2t + ½t² = ${aEnd.position.toFixed(1)} m. B: x = 6t = ${bEnd.position.toFixed(1)} m. ${aEnd.position > bEnd.position ? "A" : "B"} is ahead.`,
    };
  }

  const params = {
    initialPosition: 0,
    initialVelocity: 0,
    acceleration: 3,
    duration: 8,
    cuts: [
      { t: 3, a: 0 },
      { t: 6, a: -2 },
    ],
  };
  return {
    type: "piecewise-a",
    level: 4,
    hideTools: true,
    prompt: "Level 4 — Piecewise a(t). Accelerate at +3 m/s² until t = 3 s, coast, then a = −2 m/s² after t = 6 s. Check v at t = 8 s.",
    givens: [
      { label: "0–3 s", value: "a = +3 m/s²" },
      { label: "3–6 s", value: "a = 0" },
      { label: "6–8 s", value: "a = −2 m/s²" },
    ],
    params,
    targets: { time: 8, velocity: 5 },
    unknownLabel: "v after the piecewise run",
    goalLabel: "velocity at t = 8 s",
    solutionHint: "Δv = area under a(t): 3×3 + 0×3 + (−2)×2 = 5 m/s.",
  };
}

export function generateChallenge(rng = Math.random) {
  const roll = rng();
  if (roll < 0.34) {
    const v0 = randInt(4, 10, rng);
    const a = -randInt(1, 3, rng);
    const tStop = -v0 / a;
    const params = {
      initialPosition: 0,
      initialVelocity: v0,
      acceleration: a,
      duration: clamp(tStop, DURATION_MIN, DURATION_MAX),
    };
    return {
      type: "stop-time",
      prompt: "This object is slowing down. Let it run, then check when velocity first reaches zero.",
      givens: [
        { label: "x₀", value: formatSigned(0, "m") },
        { label: "v₀", value: formatSigned(v0, "m/s") },
        { label: "a", value: formatSigned(a, "m/s²") },
      ],
      params,
      targets: { time: tStop, velocity: 0 },
      unknownLabel: "the stop time from v = v₀ + at",
      goalLabel: "time when v = 0",
      solutionHint: `t = −v₀/a = ${tStop.toFixed(2)} s. Negative acceleration is not the same as moving left.`,
    };
  }

  const x0 = randInt(-6, 6, rng);
  const v0 = (rng() < 0.5 ? -1 : 1) * randInt(2, 8, rng);
  const a = randInt(-3, 3, rng);
  const t = randInt(2, 6, rng);
  const params = { initialPosition: x0, initialVelocity: v0, acceleration: a, duration: t };
  const predicted = evaluateAt(params, t);

  if (roll < 0.67) {
    return {
      type: "position-at-t",
      prompt: "Run to the given time and check the object's position.",
      givens: [
        { label: "x₀", value: formatSigned(x0, "m") },
        { label: "v₀", value: formatSigned(v0, "m/s") },
        { label: "a", value: formatSigned(a, "m/s²") },
        { label: "t", value: formatUnsigned(t, "s") },
      ],
      params,
      targets: { time: t, position: predicted.position },
      unknownLabel: "x(t) = x₀ + v₀t + ½at²",
      goalLabel: "position at the given time",
      solutionHint: `x = ${x0} + (${v0})(${t}) + ½(${a})(${t})² = ${predicted.position.toFixed(2)} m`,
    };
  }

  const kind = rng();
  if (kind < 0.34) {
    return {
      type: "velocity-at-t",
      prompt: "Run to the given time and check the instantaneous velocity.",
      givens: [
        { label: "v₀", value: formatSigned(v0, "m/s") },
        { label: "a", value: formatSigned(a, "m/s²") },
        { label: "t", value: formatUnsigned(t, "s") },
      ],
      params,
      targets: { time: t, velocity: predicted.velocity },
      unknownLabel: "v(t) = v₀ + at",
      goalLabel: "velocity at the given time",
      solutionHint: `v = ${v0} + (${a})(${t}) = ${predicted.velocity.toFixed(2)} m/s`,
    };
  }
  if (kind < 0.56) {
    return {
      type: "displacement-at-t",
      prompt: "Run to the given time and check the displacement from the start.",
      givens: [
        { label: "x₀", value: formatSigned(x0, "m") },
        { label: "v₀", value: formatSigned(v0, "m/s") },
        { label: "a", value: formatSigned(a, "m/s²") },
        { label: "t", value: formatUnsigned(t, "s") },
      ],
      params,
      targets: { time: t, displacement: predicted.displacement },
      unknownLabel: "Δx = x_f − x_i",
      goalLabel: "displacement at the given time",
      solutionHint: `Δx = ${predicted.displacement.toFixed(2)} m. Distance traveled is ${predicted.distance.toFixed(2)} m if the path reversed.`,
    };
  }
  if (kind < 0.78) {
    return {
      type: "average-velocity",
      prompt: "Run the full interval, then check average velocity Δx / Δt.",
      givens: [
        { label: "x₀", value: formatSigned(x0, "m") },
        { label: "v₀", value: formatSigned(v0, "m/s") },
        { label: "a", value: formatSigned(a, "m/s²") },
        { label: "Δt", value: formatUnsigned(t, "s") },
      ],
      params,
      targets: { time: t, averageVelocity: predicted.averageVelocity },
      unknownLabel: "v_avg = Δx / Δt",
      goalLabel: "average velocity over the run",
      solutionHint: `v_avg = ${predicted.averageVelocity.toFixed(2)} m/s. Instantaneous v at the end is ${predicted.velocity.toFixed(2)} m/s.`,
    };
  }
  const speeding = v0 * a > 0 || (v0 === 0 && a !== 0);
  const slowing = v0 * a < 0;
  return {
    type: "speeding-or-slowing",
    prompt: slowing
      ? "This object should slow down at first. Run a short interval and check whether speed is decreasing."
      : "This object should speed up. Run a short interval and check whether speed is increasing.",
    givens: [
      { label: "v₀", value: formatSigned(v0, "m/s") },
      { label: "a", value: formatSigned(a, "m/s²") },
    ],
    params: { ...params, duration: clamp(t, 2, 8) },
    targets: { speeding, slowing, time: Math.min(t, 2) },
    unknownLabel: "whether |v| is increasing",
    goalLabel: speeding ? "speeding up" : slowing ? "slowing down" : "unchanging speed",
    solutionHint: slowing
      ? "Opposite signs of v and a mean slowing down — even if the object is still moving in the positive direction."
      : "Same signs of v and a mean speeding up. Zero velocity with nonzero a is still accelerating.",
  };
}

export function challengeTolerance(value) {
  return Math.max(0.15, 0.04 * Math.abs(value));
}

export function evaluateChallenge(measured, spec) {
  const timeErr = Math.abs(measured.time - spec.targets.time);
  const timeOk = timeErr <= Math.max(0.12, challengeTolerance(spec.targets.time));
  if (spec.type === "stop-time") {
    const velOk = Math.abs(measured.velocity) <= 0.25;
    return {
      ok: timeOk && velOk,
      timeOk,
      velOk,
      time: measured.time,
      velocity: measured.velocity,
      position: measured.position,
    };
  }
  if (spec.type === "position-at-t") {
    const posErr = Math.abs(measured.position - spec.targets.position);
    const posOk = posErr <= challengeTolerance(spec.targets.position);
    return {
      ok: timeOk && posOk,
      timeOk,
      posOk,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
    };
  }
  if (spec.type === "displacement-at-t") {
    const dx = measured.displacement ?? measured.position - (spec.params?.initialPosition ?? 0);
    const dxOk = Math.abs(dx - spec.targets.displacement) <= challengeTolerance(spec.targets.displacement);
    return {
      ok: timeOk && dxOk,
      timeOk,
      dxOk,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
      displacement: dx,
    };
  }
  if (spec.type === "average-velocity") {
    const avg = measured.averageVelocity;
    const avgOk =
      avg != null && Math.abs(avg - spec.targets.averageVelocity) <= challengeTolerance(spec.targets.averageVelocity);
    return {
      ok: timeOk && avgOk,
      timeOk,
      avgOk,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
      averageVelocity: avg,
    };
  }
  if (spec.type === "motion-kind") {
    const product = measured.velocity * measured.acceleration;
    const speeding = product > 1e-6 || (Math.abs(measured.velocity) < 1e-6 && Math.abs(measured.acceleration) > 1e-6);
    const slowing = product < -1e-6;
    const constant = !speeding && !slowing;
    const kind = spec.targets.kind;
    const match = kind === "speeding" ? speeding : kind === "slowing" ? slowing : constant;
    return {
      ok: match,
      speeding,
      slowing,
      constant,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
    };
  }
  if (spec.type === "slope-xt") {
    const velErr = Math.abs(measured.velocity - spec.targets.velocity);
    const velOk = velErr <= challengeTolerance(spec.targets.velocity);
    return {
      ok: timeOk && velOk,
      timeOk,
      velOk,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
    };
  }
  if (spec.type === "area-vt") {
    const dx = measured.displacement ?? measured.position - (spec.params?.initialPosition ?? 0);
    const dxOk = Math.abs(dx - spec.targets.displacement) <= challengeTolerance(spec.targets.displacement);
    return {
      ok: timeOk && dxOk,
      timeOk,
      dxOk,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
      displacement: dx,
    };
  }
  if (spec.type === "area-at") {
    const dv = (measured.velocity ?? 0) - (spec.params?.initialVelocity ?? 0);
    const dvOk = Math.abs(dv - spec.targets.deltaV) <= challengeTolerance(spec.targets.deltaV);
    return {
      ok: timeOk && dvOk,
      timeOk,
      dvOk,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
      deltaV: dv,
    };
  }
  if (spec.type === "compare-ahead") {
    const leader = measured.position >= (measured.positionB ?? 0) ? "A" : "B";
    const posOk = Math.abs(measured.position - spec.targets.position) <= challengeTolerance(spec.targets.position);
    return {
      ok: timeOk && posOk && leader === spec.targets.leader,
      timeOk,
      posOk,
      leader,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
    };
  }
  if (spec.type === "piecewise-a") {
    const velOk = Math.abs(measured.velocity - spec.targets.velocity) <= challengeTolerance(spec.targets.velocity);
    return {
      ok: timeOk && velOk,
      timeOk,
      velOk,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
    };
  }
  if (spec.type === "speeding-or-slowing") {
    const product = measured.velocity * measured.acceleration;
    const speeding = product > 1e-6 || (Math.abs(measured.velocity) < 1e-6 && Math.abs(measured.acceleration) > 1e-6);
    const slowing = product < -1e-6;
    const match = spec.targets.speeding ? speeding : spec.targets.slowing ? slowing : !speeding && !slowing;
    return {
      ok: match,
      speeding,
      slowing,
      time: measured.time,
      position: measured.position,
      velocity: measured.velocity,
    };
  }
  const velErr = Math.abs(measured.velocity - spec.targets.velocity);
  const velOk = velErr <= challengeTolerance(spec.targets.velocity);
  return {
    ok: timeOk && velOk,
    timeOk,
    velOk,
    time: measured.time,
    position: measured.position,
    velocity: measured.velocity,
  };
}

export function teacherReport(state) {
  const snap = snapshot(state);
  const t = state.time;
  const tRev = state.reversalAt;
  const avgV = snap.averageVelocity;
  const avgA = snap.averageAcceleration;
  const identity =
    Math.abs(snap.distance - Math.abs(snap.displacement)) < 1e-6
      ? "D = |Δx| (no reversal yet)"
      : "D > |Δx| (the path reversed)";
  const reverseText =
    tRev == null
      ? "no v = 0 crossing"
      : t + 1e-9 >= tRev
        ? `reversed at t=${tRev.toFixed(2)} s`
        : `will reverse at t=${tRev.toFixed(2)} s`;
  const bounceText = state.collide
    ? `walls at ${AXIS_MIN} m and ${AXIS_MAX} m · elastic bounce v → −v · hits=${state.bounces} · `
    : "";
  const piecewise = (state.segments?.length || 0) > 1;
  const closed =
    state.bounces > 0 || piecewise
      ? `live x=${formatSigned(state.position, "m")} · live v=${formatSigned(state.velocity, "m/s")}${
          piecewise ? " (piecewise a — history is not rewritten)" : " (closed form does not apply after a bounce)"
        }`
      : `x = x₀ + v₀t + ½at² = ${formatSigned(positionAt(state, t), "m")} · v = v₀ + at = ${formatSigned(velocityAt(state, t), "m/s")}`;
  return (
    `${bounceText}${closed} · ` +
    `slope(x-t)=v=${formatSigned(state.velocity, "m/s")} · slope(v-t)=a=${formatSigned(state.acceleration, "m/s²")} · area(v-t)=Δx=${formatSigned(snap.displacement, "m")} · ` +
    `v_avg = ${avgV == null ? "—" : formatSigned(avgV, "m/s")} · ` +
    `a_avg = ${avgA == null ? "—" : formatSigned(avgA, "m/s²")} · ` +
    `${identity} · ${reverseText}`
  );
}
