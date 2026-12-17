/**
 * Original synthesized 1.1 scenario sounds. No external samples.
 * First playback waits for a user gesture. Mute and volume live in prefs.
 */

let ctx = null;
let unlocked = false;
let muted = false;
let volume = 0.55;
let ambienceKind = "";
let ambienceStop = null;
let motorStop = null;
let lastStepAt = 0;
let lastClackAt = 0;

export const TARDY_RINGS = 4;
export const TARDY_GAP = 0.42;

function audio() {
  if (!ctx) {
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

export function setMotionMuted(next) {
  muted = Boolean(next);
  if (muted) {
    stopMotionAmbience();
    stopMotor();
  } else if (ambienceKind) {
    const kind = ambienceKind;
    ambienceKind = "";
    setMotionAmbience(kind);
  }
}

export function setMotionVolume(next) {
  volume = Math.max(0, Math.min(1, Number(next) || 0));
}

export function motionAudioPrefs() {
  return { muted, volume, unlocked };
}

export function unlockMotionAudio() {
  const ac = audio();
  if (!ac) return;
  unlocked = true;
  if (ac.state === "suspended") ac.resume();
}

export function hushMotionAudio() {
  stopMotionAmbience();
  stopMotor();
}

function live() {
  const ac = audio();
  if (!ac || muted || !unlocked) return null;
  if (ac.state === "suspended") ac.resume();
  return ac;
}

function tone(ac, { freq, dur, type = "sine", peak = 0.04, when, slide }) {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), when + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * volume), when + 0.018);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function noise(ac, { dur, peak, when, hp = 400, lp = 1800 }) {
  const frames = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const high = ac.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = hp;
  const low = ac.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = lp;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * volume), when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(high);
  high.connect(low);
  low.connect(g);
  g.connect(ac.destination);
  src.start(when);
  src.stop(when + dur + 0.02);
}

function startNoiseLoop(ac, { peak, hp, lp }) {
  const frames = Math.max(1, Math.floor(ac.sampleRate * 1.1));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let prev = 0;
  for (let i = 0; i < frames; i += 1) {
    const white = Math.random() * 2 - 1;
    prev = prev * 0.86 + white * 0.14;
    data[i] = prev;
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const high = ac.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = hp;
  const low = ac.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = lp;
  const g = ac.createGain();
  const now = ac.currentTime;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * volume), now + 0.4);
  src.connect(high);
  high.connect(low);
  low.connect(g);
  g.connect(ac.destination);
  src.start(now);
  return (t) => {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    src.stop(t + 0.25);
  };
}

export function stopMotionAmbience() {
  const ac = ctx;
  const now = ac?.currentTime ?? 0;
  if (ambienceStop) {
    try {
      ambienceStop(now);
    } catch {
      /* already stopped */
    }
  }
  ambienceStop = null;
  ambienceKind = "";
}

export function setMotionAmbience(kind) {
  if (kind === ambienceKind && (kind === "" || ambienceStop)) return;
  stopMotionAmbience();
  ambienceKind = kind || "";
  if (!kind || muted) return;
  const ac = live();
  if (!ac) return;
  if (kind === "hallway") {
    ambienceStop = startNoiseLoop(ac, { peak: 0.012, hp: 220, lp: 900 });
  } else if (kind === "robot") {
    ambienceStop = startNoiseLoop(ac, { peak: 0.008, hp: 180, lp: 640 });
  } else if (kind === "train") {
    ambienceStop = startNoiseLoop(ac, { peak: 0.014, hp: 80, lp: 420 });
  } else if (kind === "corridor") {
    ambienceStop = startNoiseLoop(ac, { peak: 0.01, hp: 160, lp: 720 });
  }
}

export function stopMotor() {
  const ac = ctx;
  const now = ac?.currentTime ?? 0;
  if (!motorStop) return;
  const stop = motorStop;
  motorStop = null;
  try {
    stop(now);
  } catch {
    /* already stopped */
  }
}

export function setMotorRunning(on, { reverse = false } = {}) {
  if (!on) {
    stopMotor();
    return;
  }
  if (motorStop) return;
  const ac = live();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = reverse ? 92 : 118;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.018 * volume), now + 0.08);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(now);
  motorStop = (t) => {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.stop(t + 0.14);
  };
}

function playFootstep(ac, when) {
  noise(ac, { dur: 0.07, peak: 0.045, when, hp: 120, lp: 520 });
  tone(ac, { freq: 90, dur: 0.06, type: "sine", peak: 0.03, when });
}

function playTardyBell(ac, when) {
  for (let i = 0; i < TARDY_RINGS; i += 1) {
    const t = when + i * TARDY_GAP;
    tone(ac, { freq: 784, dur: 0.32, type: "square", peak: 0.05, when: t });
    tone(ac, { freq: 932, dur: 0.32, type: "square", peak: 0.036, when: t });
    tone(ac, { freq: 1176, dur: 0.22, type: "triangle", peak: 0.02, when: t + 0.02 });
    noise(ac, { dur: 0.16, peak: 0.02, when: t, hp: 700, lp: 2600 });
  }
}

export function playMotionSound(name) {
  const ac = live();
  if (!ac) return;
  const when = ac.currentTime;
  if (name === "footstep") {
    if (when - lastStepAt < 0.16) return;
    lastStepAt = when;
    playFootstep(ac, when);
    return;
  }
  if (name === "locker") {
    noise(ac, { dur: 0.12, peak: 0.05, when, hp: 400, lp: 2200 });
    tone(ac, { freq: 240, dur: 0.09, type: "square", peak: 0.02, when });
    return;
  }
  if (name === "door") {
    noise(ac, { dur: 0.18, peak: 0.04, when, hp: 180, lp: 900 });
    tone(ac, { freq: 160, dur: 0.2, type: "triangle", peak: 0.03, when, slide: 110 });
    return;
  }
  if (name === "bell") {
    tone(ac, { freq: 880, dur: 0.35, type: "sine", peak: 0.04, when });
    tone(ac, { freq: 1320, dur: 0.28, type: "sine", peak: 0.02, when: when + 0.02 });
    return;
  }
  if (name === "tardy") {
    playTardyBell(ac, when);
    return;
  }
  if (name === "arrive") {
    tone(ac, { freq: 520, dur: 0.12, type: "sine", peak: 0.035, when });
    tone(ac, { freq: 740, dur: 0.14, type: "sine", peak: 0.028, when: when + 0.08 });
    return;
  }
  if (name === "beep") {
    tone(ac, { freq: 880, dur: 0.07, type: "square", peak: 0.025, when });
    return;
  }
  if (name === "reverse") {
    tone(ac, { freq: 420, dur: 0.08, type: "square", peak: 0.03, when });
    tone(ac, { freq: 420, dur: 0.08, type: "square", peak: 0.022, when: when + 0.14 });
    return;
  }
  if (name === "servo") {
    tone(ac, { freq: 340, dur: 0.16, type: "sawtooth", peak: 0.018, when, slide: 520 });
    return;
  }
  if (name === "package") {
    noise(ac, { dur: 0.1, peak: 0.05, when, hp: 250, lp: 1400 });
    tone(ac, { freq: 140, dur: 0.08, type: "sine", peak: 0.03, when });
    return;
  }
  if (name === "charge") {
    tone(ac, { freq: 360, dur: 0.2, type: "sine", peak: 0.03, when, slide: 620 });
    return;
  }
  if (name === "rail") {
    if (when - lastClackAt < 0.18) return;
    lastClackAt = when;
    noise(ac, { dur: 0.05, peak: 0.04, when, hp: 300, lp: 1600 });
    tone(ac, { freq: 210, dur: 0.05, type: "triangle", peak: 0.02, when });
    return;
  }
  if (name === "hiss") {
    noise(ac, { dur: 0.22, peak: 0.03, when, hp: 800, lp: 2800 });
    return;
  }
  if (name === "announce") {
    tone(ac, { freq: 490, dur: 0.12, type: "sine", peak: 0.03, when });
    tone(ac, { freq: 620, dur: 0.16, type: "sine", peak: 0.028, when: when + 0.12 });
  }
}

export function syncGaitSounds(motion, scenarioId) {
  if (!motion?.moving && !motion?.dragging) {
    stopMotor();
    return;
  }
  const phase = Math.sin(motion.gait);
  if ((scenarioId === "hallway" || scenarioId === "corridor") && Math.abs(phase) > 0.92) {
    playMotionSound("footstep");
  }
  if (scenarioId === "train" && Math.abs(phase) > 0.9) playMotionSound("rail");
  if (scenarioId === "robot" || scenarioId === "train") {
    setMotorRunning(true, { reverse: motion.facing < 0 });
  }
}
