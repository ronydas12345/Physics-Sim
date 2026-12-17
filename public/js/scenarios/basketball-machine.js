/**
 * Basketball scene timing. Decorative only — physics stays in lib/projectile.js.
 */

import { hoopWorldX, challengeOutcome } from "./math.js";

export const DECK = 1.55;
export const FLOOR_Y = 0;
export const CREW_S = 2.35;
export const WINDUP_S = 0.82;
export const CHEER_S = 3;

export const POSES = {
  idle: { crouch: 0.08, lean: 0.02, lift: -0.92, bend: 1.15, offLift: -3.55, offBend: 0.85, follow: 0 },
  dip: { crouch: 0.34, lean: -0.06, lift: -1.08, bend: 1.22, offLift: -3.35, offBend: 0.9, follow: 0.05 },
  gather: { crouch: 0.16, lean: 0.04, lift: -1.48, bend: 0.52, offLift: -2.18, offBend: 0.58, follow: 0.25 },
  shoot: { crouch: 0.02, lean: 0.1, lift: -1.42, bend: 0.08, offLift: -1.98, offBend: 0.22, follow: 0.55 },
  follow: { crouch: 0, lean: 0.14, lift: -1.58, bend: 0.1, offLift: -2.18, offBend: 0.18, follow: 1 },
  glad: { crouch: 0, lean: 0, lift: -2.12, bend: 0.22, offLift: -2.48, offBend: 0.24, follow: 1 },
  sad: { crouch: 0.16, lean: 0.1, lift: 0.62, bend: 0.7, offLift: -3.62, offBend: 0.65, follow: 0 },
  dazed: { crouch: 0.28, lean: 0.14, lift: 0.7, bend: 0.55, offLift: -3.48, offBend: 0.5, follow: 0 },
};

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOutCubic(t) {
  const k = Math.max(0, Math.min(1, t));
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
}

export function mixPose(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  const out = {};
  for (const key of Object.keys(a)) out[key] = lerp(a[key], b[key], k);
  return out;
}

function poseTrack(poses, t) {
  const k = Math.max(0, Math.min(1, t));
  const n = poses.length - 1;
  const x = k * n;
  const i = Math.min(n - 1, Math.floor(x));
  return mixPose(poses[i], poses[i + 1], x - i);
}

function once(flags, key, fn) {
  if (flags[key]) return;
  flags[key] = true;
  fn();
}

export function hoopXFrom(frame) {
  const pending = frame.pending;
  const spec = frame.challenge?.active ? frame.challenge.spec : null;
  return hoopWorldX({
    v0: pending.v0,
    angleDeg: pending.angleDeg,
    g: pending.g,
    challengeActive: Boolean(spec),
    secrets: spec?.secrets ?? null,
    vertical: Number(pending.angleDeg) === 90,
  });
}

export function playerPoseFor(scene) {
  if (scene.phase === "windup") {
    return poseTrack(
      [POSES.idle, POSES.dip, POSES.gather, POSES.shoot],
      easeInOutCubic(scene.t / WINDUP_S),
    );
  }
  if (scene.phase === "flight") {
    return mixPose(POSES.shoot, POSES.follow, easeInOutCubic(Math.min(1, scene.t / 0.5)));
  }
  if (scene.outcome === "hit" && (scene.phase === "bounce" || scene.phase === "settle")) {
    return mixPose(POSES.follow, POSES.glad, easeInOutCubic(Math.min(1, scene.t / 0.38)));
  }
  if (scene.outcome === "miss" && (scene.phase === "bounce" || scene.phase === "settle")) {
    return mixPose(POSES.follow, POSES.sad, easeInOutCubic(Math.min(1, scene.t / 0.32)));
  }
  if (scene.phase === "headhit" || scene.outcome === "vertical") return POSES.dazed;
  return POSES.idle;
}

export function playerMood(scene) {
  if (scene.phase === "headhit" || scene.outcome === "vertical") return "dazed";
  if (scene.outcome === "hit") return "glad";
  if (scene.outcome === "miss") return "sad";
  return "aim";
}

export function audienceMoodFor(state) {
  if (!state?.outcome || state.reactionAt == null) return "watch";
  if (state.clock - state.reactionAt >= CHEER_S) return "watch";
  if (state.outcome === "hit") return "glad";
  if (state.outcome === "miss") return "sad";
  return "watch";
}

export function createBasketballMachine({ playSound } = {}) {
  const state = {
    phase: "idle",
    t: 0,
    paused: false,
    spin: 0,
    netKick: 0,
    hoopSlide: 1,
    crewT: 0,
    bounce: null,
    outcome: null,
    reactionAt: null,
    flags: {},
    onRelease: null,
    clock: 0,
  };

  function sound(frame, court, lab) {
    playSound?.(frame, court, lab);
  }

  function resetVisual() {
    state.phase = "idle";
    state.t = 0;
    state.paused = false;
    state.spin = 0;
    state.netKick = 0;
    state.hoopSlide = 1;
    state.crewT = 0;
    state.bounce = null;
    state.outcome = null;
    state.reactionAt = null;
    state.flags = {};
    state.onRelease = null;
    state.clock = 0;
  }

  function cueLaunch({ vertical, challengeActive, onRelease } = {}) {
    state.t = 0;
    state.paused = false;
    state.spin = 0;
    state.netKick = 0;
    state.bounce = null;
    state.outcome = null;
    state.reactionAt = null;
    state.flags = {};
    state.onRelease = onRelease;
    state.clock = 0;
    if (vertical) {
      state.phase = "windup";
      state.hoopSlide = 0;
    } else if (challengeActive) {
      state.phase = "crew";
      state.hoopSlide = 0;
      state.crewT = 0;
    } else {
      state.phase = "windup";
      state.hoopSlide = 1;
    }
  }

  function releaseNow() {
    const fn = state.onRelease;
    state.onRelease = null;
    state.phase = "flight";
    state.t = 0;
    if (typeof fn === "function") fn();
  }

  function skipToPhysics() {
    if (state.phase === "crew" || state.phase === "windup") releaseNow();
  }

  function beginBounce(frame, kind) {
    const sim = frame.sim;
    const hoop = hoopXFrom(frame);
    state.phase = kind === "vertical" ? "headhit" : "bounce";
    state.t = 0;
    state.outcome = kind;
    state.reactionAt = state.clock;
    state.netKick = kind === "hit" ? 1 : 0;
    if (kind === "hit") once(state.flags, "cheer", () => sound(frame, "cheer", "lab-cheer"));
    if (kind === "miss") once(state.flags, "miss", () => sound(frame, "miss", "lab-miss"));
    const x0 = kind === "hit" && Number.isFinite(hoop) ? hoop : sim.x;
    state.bounce = {
      x: x0,
      y: kind === "vertical" ? 0.45 : 0.2,
      vx: kind === "vertical" ? 1.8 : kind === "hit" ? 0.55 : Math.max(0.35, sim.vx * 0.05),
      vy: kind === "vertical" ? 7.2 : 6.6,
      n: 0,
    };
  }

  function notifyLanded(frame) {
    if (state.phase === "bounce" || state.phase === "headhit" || state.phase === "settle") return;
    const vertical = Number(frame.pending.angleDeg) === 90 || Number(frame.sim.angleDeg) === 90;
    if (vertical) {
      beginBounce(frame, "vertical");
      once(state.flags, "bonk", () => sound(frame, "bonk", "bonk"));
      return;
    }
    if (frame.challenge?.active && frame.challenge.spec) {
      const result = challengeOutcome(frame.sim, frame.challenge.spec);
      beginBounce(frame, result?.close ? "hit" : "miss");
      return;
    }
    beginBounce(frame, "hit");
  }

  function tick(dt, frame) {
    if (state.phase === "idle" && frame.sim.isRunning && !frame.sim.landed) state.phase = "flight";
    state.clock += dt;
    state.netKick *= 0.92;
    if (state.paused && (state.phase === "crew" || state.phase === "windup")) return;

    if (state.phase === "crew") {
      state.t += dt;
      state.crewT = state.t;
      state.hoopSlide = Math.min(1, state.t / 1.65);
      once(state.flags, "crew", () => sound(frame, "crew", "crew"));
      if (state.t >= CREW_S) {
        state.phase = "windup";
        state.t = 0;
      }
      return;
    }

    if (state.phase === "windup") {
      state.t += dt;
      once(state.flags, "shoe", () => sound(frame, "shoe", "lab-shoe"));
      if (state.t >= 0.18) once(state.flags, "handle", () => sound(frame, "handle", "handle"));
      if (state.t >= WINDUP_S) {
        once(state.flags, "shoot", () => sound(frame, "shoot", "shoot"));
        releaseNow();
      }
      return;
    }

    if (state.phase === "flight") {
      state.t += dt;
      state.spin += frame.sim.vx * dt * 0.35;
      if (frame.sim.isRunning && frame.sim.t > 0.05) {
        once(state.flags, "whoosh", () => sound(frame, "whoosh", "whoosh"));
      }
      if (frame.sim.landed) notifyLanded(frame);
      return;
    }

    if (state.phase === "headhit" || state.phase === "bounce") {
      state.t += dt;
      const b = state.bounce;
      if (!b) return;
      b.vy -= frame.pending.g * dt;
      b.y += b.vy * dt;
      b.x += b.vx * dt;
      state.spin += b.vx * dt * 0.5;
      if (b.y <= FLOOR_Y) {
        b.y = FLOOR_Y;
        b.vy *= -0.82;
        b.vx *= 0.9;
        b.n += 1;
        once(state.flags, `bounce${b.n}`, () => sound(frame, "bounce", "lab-bounce"));
        if (b.n >= 6 || Math.abs(b.vy) < 0.85) {
          state.phase = "settle";
        }
      }
      if (state.outcome === "hit" && state.t < 0.2) {
        once(state.flags, "swish", () => sound(frame, "swish", "swish"));
      }
    }
  }

  return {
    state,
    reset: resetVisual,
    cueLaunch,
    skipToPhysics,
    togglePause() {
      if (state.phase === "crew" || state.phase === "windup") state.paused = !state.paused;
      return state.paused;
    },
    isPaused: () => state.paused,
    isCinematic: () => state.phase === "crew" || state.phase === "windup",
    tick,
    notifyLanded,
    phase: () => state.phase,
  };
}
