/**
 * Missile scene timing. Decorative only — physics stays in lib/projectile.js.
 */

import { targetWorldX, challengeOutcome } from "./math.js";

export const FLOOR_Y = 0;
export const CREW_S = 2.2;
export const PREP_S = 1.15;
export const IMPACT_S = 1.45;
export const RETALIATE_S = 0.85;

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Turret roof stays level. Only the barrel pitches during raise. */
export function tankRaiseLayout(raise, maxPitch = 0.72) {
  const t = Math.max(0, Math.min(1, raise));
  return { turretPitch: 0, barrelPitch: (1 - t) * maxPitch };
}

export function chargeMouthWorld(angleDeg, truckMeters = 1.2) {
  const rad = (Number(angleDeg) * Math.PI) / 180;
  const hingeX = -0.2 * truckMeters;
  const hingeY = 0.52 * truckMeters;
  const boxLen = 1.78 * truckMeters;
  return {
    x: hingeX + Math.cos(rad) * boxLen,
    y: hingeY + Math.sin(rad) * boxLen,
  };
}

export function shiftTrail(trail, from, to) {
  if (!trail?.length || !from || !to) return trail;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  for (const pt of trail) {
    pt.x += dx;
    pt.y += dy;
  }
  return trail;
}

export function easeOutCubic(t) {
  const k = 1 - Math.max(0, Math.min(1, t));
  return 1 - k * k * k;
}

function once(flags, key, fn) {
  if (flags[key]) return;
  flags[key] = true;
  fn();
}

export function tankXFrom(frame) {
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

function spawnBurst(x, y, n, speed, heavy = false) {
  const bits = [];
  const count = heavy ? Math.max(n, 28) : n;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (i % 7) * 0.11;
    const mag = speed * (0.34 + (i % 11) * 0.09);
    const roll = i % 7;
    const kind =
      roll === 0
        ? "flash"
        : roll === 1 || roll === 4
          ? "fire"
          : roll === 2
            ? "debris"
            : roll === 3
              ? "spark"
              : "smoke";
    bits.push({
      x,
      y: y + (kind === "smoke" ? 0.1 : 0),
      vx: Math.cos(a) * mag * (kind === "smoke" ? 0.32 : kind === "spark" ? 1.35 : 1),
      vy: Math.abs(Math.sin(a)) * mag * (kind === "smoke" ? 0.72 : 0.95) + mag * (kind === "smoke" ? 0.5 : 0.38),
      life: (heavy ? 1.45 : 0.8) + (kind === "smoke" ? 0.75 : kind === "spark" ? -0.35 : 0.12) + (i % 5) * 0.08,
      age: 0,
      r: kind === "smoke" ? 5 + (i % 5) : kind === "fire" ? 6 + (i % 5) : kind === "spark" ? 1.5 : 2.6 + (i % 5),
      kind,
      spin: (i % 8) * 0.4,
    });
  }
  if (heavy) {
    for (let i = 0; i < 5; i += 1) {
      bits.push({
        x: x + (i - 2) * 0.16,
        y: y + 0.18,
        vx: (i - 2) * 0.16,
        vy: 1.1 + (i % 3) * 0.18,
        life: 1.2,
        age: 0,
        r: 5 + i,
        kind: "smoke",
        spin: 0,
      });
    }
  }
  return bits;
}

export function createMissileMachine({ playSound } = {}) {
  const state = {
    phase: "idle",
    t: 0,
    paused: false,
    targetSlide: 1,
    hatch: 0,
    turretRaise: 1,
    charge: 0,
    recoil: 0,
    shake: 0,
    wheels: 0,
    tracks: 0,
    trail: [],
    trailFrom: null,
    burst: [],
    smoke: [],
    bolt: null,
    tankHit: 0,
    truckHit: 0,
    tankWreck: false,
    truckWreck: false,
    flash: 0,
    shock: 0,
    blastX: 0,
    blastY: 0,
    outcome: null,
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
    state.targetSlide = 1;
    state.hatch = 0;
    state.turretRaise = 1;
    state.charge = 0;
    state.recoil = 0;
    state.shake = 0;
    state.wheels = 0;
    state.tracks = 0;
    state.trail = [];
    state.trailFrom = null;
    state.burst = [];
    state.smoke = [];
    state.bolt = null;
    state.tankHit = 0;
    state.truckHit = 0;
    state.tankWreck = false;
    state.truckWreck = false;
    state.flash = 0;
    state.shock = 0;
    state.blastX = 0;
    state.blastY = 0;
    state.outcome = null;
    state.flags = {};
    state.onRelease = null;
    state.clock = 0;
  }

  function cueLaunch({ vertical, challengeActive, onRelease } = {}) {
    state.t = 0;
    state.paused = false;
    state.hatch = 0;
    state.turretRaise = 0;
    state.charge = 0;
    state.recoil = 0;
    state.shake = 0;
    state.trail = [];
    state.trailFrom = null;
    state.burst = [];
    state.smoke = [];
    state.bolt = null;
    state.tankHit = 0;
    state.truckHit = 0;
    state.tankWreck = false;
    state.truckWreck = false;
    state.flash = 0;
    state.shock = 0;
    state.blastX = 0;
    state.blastY = 0;
    state.outcome = null;
    state.flags = {};
    state.onRelease = onRelease;
    state.clock = 0;
    if (vertical) {
      state.phase = "prep";
      state.targetSlide = 0;
    } else if (challengeActive) {
      state.phase = "crew";
      state.targetSlide = 0;
    } else {
      state.phase = "prep";
      state.targetSlide = 1;
    }
  }

  function releaseNow() {
    if (state.trailFrom && state.trail.length) {
      shiftTrail(state.trail, state.trailFrom, { x: 0, y: FLOOR_Y });
    }
    state.trailFrom = null;
    const fn = state.onRelease;
    state.onRelease = null;
    state.phase = "flight";
    state.t = 0;
    state.hatch = 1;
    state.charge = 1;
    state.recoil = 1;
    if (typeof fn === "function") fn();
  }

  function sampleChargeTrail(frame) {
    if (state.charge < 0.05) return;
    const mouth = chargeMouthWorld(frame.pending.angleDeg);
    state.trailFrom = mouth;
    const rad = (Number(frame.pending.angleDeg) * Math.PI) / 180;
    const n = state.trail.length;
    const back = 0.12 + state.charge * 0.65;
    state.trail.push({
      x: mouth.x - Math.cos(rad) * back * (0.22 + n * 0.045),
      y: mouth.y - Math.sin(rad) * back * (0.22 + n * 0.045),
      t: state.clock,
    });
    if (state.trail.length > 18) state.trail.shift();
  }

  function skipToPhysics() {
    if (state.phase === "crew" || state.phase === "prep") {
      state.targetSlide = 1;
      state.hatch = 1;
      state.charge = 1;
      state.turretRaise = 1;
      playSound?.({ scene: { name: "range" } }, "charge-stop", "charge-stop");
      playSound?.({ scene: { name: "range" } }, "thruster", "lab-thruster");
      state.flags.thruster = true;
      releaseNow();
    }
  }

  function beginImpact(frame, kind) {
    const sim = frame.sim;
    const tank = tankXFrom(frame);
    state.phase = "impact";
    state.t = 0;
    state.outcome = kind;
    const x0 = kind === "hit" && Number.isFinite(tank) ? tank : kind === "vertical" ? 0 : sim.x;
    const y0 = kind === "vertical" ? 0.55 : 0.32;
    const heavy = kind === "hit" || kind === "vertical";
    state.burst = spawnBurst(x0, y0, heavy ? 28 : 14, heavy ? 6.2 : 3.2, heavy);
    state.flash = heavy ? 1.35 : 0.7;
    state.shock = 0.02;
    state.blastX = x0;
    state.blastY = y0;
    if (kind === "hit") {
      state.tankHit = 1;
      state.tankWreck = true;
    }
    if (kind === "vertical") {
      state.truckHit = 1;
      state.truckWreck = true;
      state.shake = 1;
    }
    if (kind === "hit" || kind === "vertical") {
      once(state.flags, "boom", () => sound(frame, "boom", "lab-boom"));
    } else {
      once(state.flags, "thud", () => sound(frame, "thud", "lab-thud"));
    }
  }

  function notifyLanded(frame) {
    if (state.phase === "impact" || state.phase === "retaliate" || state.phase === "settle") return;
    const vertical = Number(frame.pending.angleDeg) === 90 || Number(frame.sim.angleDeg) === 90;
    if (vertical) {
      beginImpact(frame, "vertical");
      return;
    }
    if (frame.challenge?.active && frame.challenge.spec) {
      const result = challengeOutcome(frame.sim, frame.challenge.spec);
      beginImpact(frame, result?.close ? "hit" : "miss");
      return;
    }
    beginImpact(frame, "hit");
  }

  function tickBits(list, dt, g) {
    for (const bit of list) {
      bit.age += dt;
      bit.vy -= g * dt * 0.18;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      if (bit.y < FLOOR_Y) {
        bit.y = FLOOR_Y;
        bit.vy *= -0.2;
        bit.vx *= 0.7;
      }
    }
    return list.filter((bit) => bit.age < bit.life);
  }

  function tick(dt, frame) {
    if (state.phase === "idle" && frame.sim.isRunning && !frame.sim.landed) state.phase = "flight";
    state.clock += dt;
    state.recoil *= 0.9;
    state.shake *= 0.88;
    state.tankHit *= 0.94;
    state.flash = Math.max(0, state.flash - dt * 0.72);
    state.shock = Math.min(2.2, state.shock + dt * 1.6);
    if (state.burst.length) state.burst = tickBits(state.burst, dt, frame.pending.g);
    if (state.smoke.length) state.smoke = tickBits(state.smoke, dt, frame.pending.g * 0.4);
    if (state.paused && (state.phase === "crew" || state.phase === "prep")) return;

    if (state.phase === "crew") {
      state.t += dt;
      state.targetSlide = easeOutCubic(Math.min(1, state.t / 1.55));
      state.turretRaise = easeOutCubic(Math.min(1, Math.max(0, (state.t - 0.6) / 1.15)));
      once(state.flags, "tracks", () => sound(frame, "tracks", "lab-tracks"));
      if (state.t >= 0.7) once(state.flags, "turret", () => sound(frame, "turret", "lab-turret"));
      if (state.t >= CREW_S) {
        state.phase = "prep";
        state.t = 0;
        state.targetSlide = 1;
      }
      return;
    }

    if (state.phase === "prep") {
      state.t += dt;
      state.hatch = easeOutCubic(Math.min(1, state.t / 0.48));
      state.charge = Math.max(0, Math.min(1, (state.t - 0.32) / 0.7));
      state.turretRaise = Math.max(state.turretRaise, easeOutCubic(Math.min(1, state.t / 0.72)));
      once(state.flags, "hatch", () => sound(frame, "hatch", "lab-hatch"));
      if (state.t >= 0.08) once(state.flags, "turret", () => sound(frame, "turret", "lab-turret"));
      if (state.t >= 0.26) once(state.flags, "charge", () => sound(frame, "charge", "lab-charge"));
      sampleChargeTrail(frame);
      if (state.t >= PREP_S) {
        once(state.flags, "blast", () => {
          sound(frame, "blast", "lab-blast");
          state.flags.thruster = true;
        });
        state.smoke.push(...spawnBurst(0.12, 0.18, 8, 1.6).map((bit) => ({ ...bit, kind: "smoke", life: 0.7 })));
        releaseNow();
      }
      return;
    }

    if (state.phase === "flight") {
      state.t += dt;
      const sim = frame.sim;
      if (sim.isRunning && sim.t > 0.02) {
        once(state.flags, "thruster", () => sound(frame, "thruster", "lab-thruster"));
        once(state.flags, "whoosh", () => sound(frame, "whoosh", "whoosh"));
        state.trail.push({ x: sim.x, y: Math.max(FLOOR_Y, sim.y), t: state.clock });
        if (state.trail.length > 18) state.trail.shift();
        if (Math.floor(state.clock * 6) !== Math.floor((state.clock - dt) * 6)) {
          state.smoke.push({
            x: sim.x,
            y: Math.max(FLOOR_Y, sim.y),
            vx: -sim.vx * 0.04,
            vy: 0.35,
            life: 0.55,
            age: 0,
            r: 4,
            kind: "exhaust",
          });
        }
      }
      if (sim.landed) notifyLanded(frame);
      return;
    }

    if (state.phase === "impact") {
      state.t += dt;
      if (state.outcome === "miss") {
        if (state.t >= IMPACT_S * 0.55) {
          state.phase = "retaliate";
          state.t = 0;
          state.bolt = { u: 0 };
          once(state.flags, "zap", () => sound(frame, "zap", "lab-zap"));
        }
        return;
      }
      if (state.t >= IMPACT_S) state.phase = "settle";
      return;
    }

    if (state.phase === "retaliate") {
      state.t += dt;
      const u = Math.min(1, state.t / RETALIATE_S);
      state.bolt = { u: easeOutCubic(u) };
      if (u >= 1) {
        state.truckHit = 1;
        state.truckWreck = true;
        state.shake = 1;
        state.burst.push(...spawnBurst(0.1, 0.4, 18, 4.6, true));
        state.flash = 1.2;
        state.shock = 0.02;
        state.blastX = 0.1;
        state.blastY = 0.4;
        once(state.flags, "truckhit", () => sound(frame, "boom", "lab-boom"));
        state.phase = "settle";
        state.bolt = null;
      }
    }
  }

  return {
    state,
    reset: resetVisual,
    cueLaunch,
    skipToPhysics,
    togglePause() {
      if (state.phase === "crew" || state.phase === "prep") state.paused = !state.paused;
      return state.paused;
    },
    isPaused: () => state.paused,
    isCinematic: () => state.phase === "crew" || state.phase === "prep",
    tick,
    notifyLanded,
    phase: () => state.phase,
  };
}
