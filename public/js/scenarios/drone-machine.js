/**
 * Drone delivery timing. Decorative only — physics stays in lib/projectile.js.
 */

import { targetWorldX, challengeOutcome } from "./math.js";

export const FLOOR_Y = 0;
export const ARRIVE_S = 2.15;
export const PREP_S = 0.92;
export const FLYAWAY_S = 1.2;
export const HOVER_ABOVE_PAD_PX = 118;

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeOutCubic(t) {
  const k = 1 - Math.max(0, Math.min(1, t));
  return 1 - k * k * k;
}

export function easeInOutCubic(t) {
  const k = Math.max(0, Math.min(1, t));
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
}

function once(flags, key, fn) {
  if (flags[key]) return;
  flags[key] = true;
  fn();
}

export function padXFrom(frame) {
  const pending = frame.pending;
  const spec = frame.challenge?.active ? frame.challenge.spec : null;
  return targetWorldX({
    v0: pending.v0,
    angleDeg: pending.angleDeg,
    g: pending.g,
    challengeActive: Boolean(spec),
    secrets: spec?.secrets ?? null,
    vertical: Number(pending.angleDeg) === 90,
  });
}

export function recipientMood(scene) {
  if (scene.outcome === "hit") return "glad";
  if (scene.outcome === "miss") return "sad";
  if (scene.phase === "flight" || scene.phase === "prep") return "look";
  return "wait";
}

export function holdingPackage(scene) {
  return scene.phase !== "bounce" && scene.phase !== "settle";
}

/** World-space drone anchor: ride the package in flight, then hover over the pad. */
export function droneWorldAnchor(state, sim) {
  const held = holdingPackage(state);
  if (!held) {
    return {
      x: Number.isFinite(state.liftX) ? state.liftX : sim.x,
      y: FLOOR_Y,
      held: false,
      fly: 0,
    };
  }
  if (state.phase === "flight" || (sim.isRunning && !sim.landed)) {
    return {
      x: sim.x,
      y: Math.max(FLOOR_Y, sim.y),
      held: true,
      fly: 0,
    };
  }
  return { x: 0, y: FLOOR_Y, held: true, fly: 0 };
}

/** Screen-space drone body. Package hangs from this while held; after drop it climbs, then hovers. */
export function droneScreenLayout({
  held,
  riding,
  hoverX,
  hoverY,
  packageScreen,
  dropScreen,
  droneScale,
  ascend = 1,
}) {
  if (riding && packageScreen) {
    return {
      x: packageScreen.x,
      y: packageScreen.y - droneScale * 0.55,
    };
  }
  if (!held && dropScreen) {
    const fromY = dropScreen.y - droneScale * 0.55;
    const toY = dropScreen.y - HOVER_ABOVE_PAD_PX;
    const climb = Math.max(0, Math.min(1, ascend));
    return {
      x: dropScreen.x,
      y: lerp(fromY, toY, climb),
    };
  }
  return { x: hoverX, y: hoverY };
}

export function createDroneMachine({ playSound } = {}) {
  const state = {
    phase: "idle",
    t: 0,
    paused: false,
    padSlide: 1,
    droneX: 1,
    depart: 0,
    liftX: 0,
    claw: 0,
    spin: 0,
    bounce: null,
    collect: 0,
    outcome: null,
    flags: {},
    onRelease: null,
    clock: 0,
  };

  function sound(frame, court, lab) {
    playSound?.(frame, court, lab);
  }

  function hush() {
    sound({ scene: { id: "custom" } }, "hum-stop", "hum-stop");
  }

  function resetVisual() {
    state.phase = "idle";
    state.t = 0;
    state.paused = false;
    state.padSlide = 1;
    state.droneX = 1;
    state.depart = 0;
    state.liftX = 0;
    state.claw = 0;
    state.spin = 0;
    state.bounce = null;
    state.collect = 0;
    state.outcome = null;
    state.flags = {};
    state.onRelease = null;
    state.clock = 0;
    hush();
  }

  function cueLaunch({ vertical, challengeActive, onRelease } = {}) {
    state.t = 0;
    state.paused = false;
    state.depart = 0;
    state.liftX = 0;
    state.claw = 0;
    state.spin = 0;
    state.bounce = null;
    state.collect = 0;
    state.outcome = null;
    state.flags = {};
    state.onRelease = onRelease;
    state.clock = 0;
    if (vertical) {
      state.phase = "prep";
      state.padSlide = 0;
      state.droneX = 1;
    } else if (challengeActive) {
      state.phase = "arrive";
      state.padSlide = 0;
      state.droneX = 0;
    } else {
      state.phase = "prep";
      state.padSlide = 1;
      state.droneX = 1;
    }
  }

  function releaseNow() {
    const fn = state.onRelease;
    state.onRelease = null;
    state.phase = "flight";
    state.t = 0;
    state.claw = 0;
    if (typeof fn === "function") fn();
  }

  function skipToPhysics() {
    if (state.phase === "arrive" || state.phase === "prep") {
      state.padSlide = 1;
      state.droneX = 1;
      state.claw = 0;
      releaseNow();
    }
  }

  function beginBounce(frame, kind) {
    const sim = frame.sim;
    const pad = padXFrom(frame);
    state.phase = "bounce";
    state.t = 0;
    state.outcome = kind;
    const x0 = kind === "hit" && Number.isFinite(pad) ? pad : sim.x;
    state.claw = 1;
    state.depart = 0;
    state.liftX = x0;
    state.bounce = {
      x: x0,
      y: kind === "vertical" ? 0.32 : kind === "hit" ? 0.22 : 0.38,
      vx: kind === "vertical" ? 0.4 : kind === "hit" ? 0 : Math.max(0.25, sim.vx * 0.04),
      vy: kind === "vertical" ? 1.4 : kind === "hit" ? 0.42 : 1.05,
      n: 0,
    };
    if (kind === "hit") once(state.flags, "ding", () => sound(frame, "ding", "lab-ding"));
    if (kind === "miss") once(state.flags, "fail", () => sound(frame, "fail", "lab-fail"));
    if (kind === "vertical") once(state.flags, "fail", () => sound(frame, "fail", "lab-fail"));
  }

  function notifyLanded(frame) {
    if (state.phase === "bounce" || state.phase === "settle") return;
    const vertical = Number(frame.pending.angleDeg) === 90 || Number(frame.sim.angleDeg) === 90;
    if (vertical) {
      beginBounce(frame, "vertical");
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
    if (state.paused && (state.phase === "arrive" || state.phase === "prep")) return;

    if (state.phase === "arrive") {
      state.t += dt;
      state.droneX = easeOutCubic(Math.min(1, state.t / 1.35));
      state.padSlide = easeOutCubic(Math.min(1, Math.max(0, (state.t - 0.28) / 1.45)));
      once(state.flags, "hum", () => sound(frame, "hum", "lab-hum"));
      once(state.flags, "arrive", () => sound(frame, "blip", "lab-blip"));
      if (state.t >= ARRIVE_S) {
        state.phase = "prep";
        state.t = 0;
        state.droneX = 1;
        state.padSlide = 1;
      }
      return;
    }

    if (state.phase === "prep") {
      state.t += dt;
      state.claw = 0;
      once(state.flags, "hum", () => sound(frame, "hum", "lab-hum"));
      once(state.flags, "charge", () => sound(frame, "drone-charge", "lab-drone-charge"));
      once(state.flags, "blip", () => sound(frame, "blip", "lab-blip"));
      if (state.t >= PREP_S) {
        once(state.flags, "release", () => sound(frame, "release", "lab-release"));
        releaseNow();
      }
      return;
    }

    if (state.phase === "flight") {
      state.t += dt;
      state.depart = 0;
      if (frame.sim.isRunning && frame.sim.t > 0.05) {
        once(state.flags, "whoosh", () => sound(frame, "whoosh", "whoosh"));
      }
      if (frame.sim.landed) notifyLanded(frame);
      return;
    }

    if (state.phase === "bounce") {
      state.t += dt;
      state.depart = easeOutCubic(Math.min(1, state.t / FLYAWAY_S));
      if (state.depart > 0.82) once(state.flags, "humoff", () => sound(frame, "hum-stop", "hum-stop"));
      const b = state.bounce;
      if (!b) return;
      b.vy -= frame.pending.g * dt;
      b.y += b.vy * dt;
      b.x += b.vx * dt;
      if (state.outcome === "hit") {
        b.x = state.liftX;
        b.vx = 0;
      }
      state.spin += b.vx * dt * 0.45;
      if (state.outcome === "hit") state.collect = Math.min(1, state.t / 0.85);
      if (b.y <= FLOOR_Y) {
        b.y = FLOOR_Y;
        b.vy *= -0.42;
        b.vx *= 0.78;
        b.n += 1;
        once(state.flags, `bounce${b.n}`, () => sound(frame, "cardboard", "lab-cardboard"));
        if (b.n >= 3 || Math.abs(b.vy) < 1.2) state.phase = "settle";
      }
      return;
    }

    if (state.phase === "settle") {
      state.t += dt;
      state.depart = easeOutCubic(Math.min(1, state.t / FLYAWAY_S));
      if (state.outcome === "hit") state.collect = Math.min(1, state.collect + dt / 0.4);
      once(state.flags, "humoff", () => sound(frame, "hum-stop", "hum-stop"));
    }
  }

  return {
    state,
    reset: resetVisual,
    cueLaunch,
    skipToPhysics,
    togglePause() {
      if (state.phase === "arrive" || state.phase === "prep") state.paused = !state.paused;
      return state.paused;
    },
    isPaused: () => state.paused,
    isCinematic: () => state.phase === "arrive" || state.phase === "prep",
    tick,
    notifyLanded,
    phase: () => state.phase,
  };
}
