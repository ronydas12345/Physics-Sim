/**
 * Simulation 2.1 scene audio. Kenney Sci-Fi (CC0) plus synthesized layers.
 * Booster, skatepark, and regatta. Mute / volume live in visual prefs.
 */

import { createSceneSynth } from "../scenarios/scene-synth.js";

const synth = createSceneSynth({
  defaultVolume: 0.55,
  samples: {
    engine: "/sfx/spaceEngineLow_000.ogg",
    metal: "/sfx/impactMetal_000.ogg",
    thruster: "/sfx/thrusterFire_000.ogg",
  },
});

let ambienceKind = "";
let ambienceStop = null;
let loopStop = null;
let loopKind = "";
let lastClackAt = 0;
let lastOarAt = 0;
let lastHissAt = 0;
let lastGrindAt = 0;
let lastSign = 0;

function stopAmbience({ forget = true } = {}) {
  const now = synth.audio()?.currentTime ?? 0;
  try {
    ambienceStop?.(now);
  } catch {
    /* already stopped */
  }
  ambienceStop = null;
  if (forget) ambienceKind = "";
}

function stopLoop() {
  try {
    loopStop?.();
  } catch {
    /* already stopped */
  }
  loopStop = null;
  loopKind = "";
}

function restartAmbience() {
  if (!ambienceKind) return;
  const kind = ambienceKind;
  ambienceKind = "";
  setCmSceneAmbience(kind);
}

export function setCmSceneMuted(next) {
  synth.setMuted(next);
  if (next) {
    stopAmbience({ forget: false });
    stopLoop();
  } else {
    restartAmbience();
  }
}

export function setCmSceneVolume(next) {
  synth.setVolume(next);
}

export function unlockCmSceneAudio() {
  synth.unlock();
  restartAmbience();
}

export function hushCmSceneAudio() {
  stopAmbience();
  stopLoop();
  lastSign = 0;
}

export function setCmSceneAmbience(kind) {
  if (kind === ambienceKind && (kind === "" || ambienceStop)) return;
  stopAmbience();
  ambienceKind = kind || "";
  if (!kind) return;
  const ac = synth.live();
  if (!ac) return;
  if (kind === "booster") ambienceStop = synth.startNoiseLoop(ac, { peak: 0.01, hp: 80, lp: 380 });
  else if (kind === "skatepark") ambienceStop = synth.startNoiseLoop(ac, { peak: 0.012, hp: 220, lp: 1100 });
  else ambienceStop = synth.startNoiseLoop(ac, { peak: 0.015, hp: 70, lp: 480 });
}

export function playCmSceneSound(name) {
  const ac = synth.live();
  if (!ac) return;
  const now = ac.currentTime;
  if (name === "hiss") {
    if (now - lastHissAt < 0.2) return;
    lastHissAt = now;
    synth.noise(ac, { dur: 0.18, peak: 0.045, when: now, hp: 700, lp: 2800 });
  } else if (name === "clack") {
    if (now - lastClackAt < 0.22) return;
    lastClackAt = now;
    synth.playSample(ac, "metal", { when: now, peak: 0.1, rate: 1.35 });
    synth.noise(ac, { dur: 0.08, peak: 0.04, when: now, hp: 400, lp: 2200 });
  } else if (name === "grind") {
    if (now - lastGrindAt < 0.1) return;
    lastGrindAt = now;
    synth.noise(ac, { dur: 0.1, peak: 0.04, when: now, hp: 500, lp: 3600 });
  } else if (name === "oar") {
    if (now - lastOarAt < 0.28) return;
    lastOarAt = now;
    synth.noise(ac, { dur: 0.12, peak: 0.05, when: now, hp: 180, lp: 1400 });
    synth.tone(ac, { freq: 110, dur: 0.1, type: "sine", peak: 0.025, when: now });
  } else if (name === "splash") {
    synth.noise(ac, { dur: 0.2, peak: 0.05, when: now, hp: 250, lp: 1800 });
  } else if (name === "grade-ok") {
    synth.tone(ac, { freq: 523, dur: 0.14, type: "sine", peak: 0.04, when: now });
    synth.tone(ac, { freq: 784, dur: 0.2, type: "sine", peak: 0.035, when: now + 0.1 });
  } else if (name === "grade-miss") {
    synth.tone(ac, { freq: 180, dur: 0.28, type: "triangle", peak: 0.04, when: now, slide: 110 });
  }
}

export function syncCmSceneLoop(kind, { playing = false, snap } = {}) {
  const ac = synth.live();
  if (!ac || !playing) {
    stopLoop();
    return;
  }
  if (loopKind && loopKind !== kind) stopLoop();
  const vA = snap?.A?.v ?? 0;
  const vB = snap?.B?.v ?? 0;
  const rel = Math.abs(vA - vB);
  const speed = Math.max(Math.abs(vA), Math.abs(vB), Math.abs(snap?.vCM ?? 0));
  if (!loopStop) {
    loopKind = kind;
    loopStop = synth.startOscLoop(ac, {
      type: kind === "regatta" ? "sine" : kind === "skatepark" ? "triangle" : "sawtooth",
      freq: 64,
      lp: kind === "regatta" ? 500 : 800,
      sample: kind === "booster" ? "thruster" : undefined,
      samplePeak: 0.05,
      sampleRate: 0.9,
    });
  }
  const osc = loopStop.osc;
  const g = loopStop.gain;
  if (osc && g) {
    const now = ac.currentTime;
    const pitch = kind === "booster" ? 55 + rel * 14 : kind === "skatepark" ? 140 + speed * 10 : 52 + speed * 7;
    osc.frequency.setTargetAtTime(pitch, now, 0.08);
    const drive = kind === "booster" ? rel : speed;
    const peak = drive < 0.12 ? 0.008 : Math.min(0.055, 0.014 + drive * 0.004);
    g.gain.setTargetAtTime(peak * synth.volume, now, 0.08);
  }
  if (kind === "booster" && rel > 0.6) playCmSceneSound("hiss");
  if (kind === "skatepark") {
    if (speed > 0.5) playCmSceneSound("grind");
    const sign = Math.sign(vA || vB || 0);
    if (lastSign && sign && sign !== lastSign) playCmSceneSound("clack");
    lastSign = sign;
  } else {
    lastSign = 0;
  }
  if (kind === "regatta" && speed > 0.4) playCmSceneSound("oar");
}
