/**
 * Simulation 1.4 scene audio. Kenney Sci-Fi (CC0) plus synthesized layers.
 * Airport walkway, ferry, and docking. Mute / volume live in visual prefs.
 */

import { createSceneSynth } from "../scenarios/scene-synth.js";

const synth = createSceneSynth({
  defaultVolume: 0.55,
  samples: {
    engine: "/sfx/spaceEngineLow_000.ogg",
    metal: "/sfx/impactMetal_000.ogg",
    door: "/sfx/doorOpen_000.ogg",
    thruster: "/sfx/thrusterFire_000.ogg",
  },
});

let ambienceKind = "";
let ambienceStop = null;
let loopStop = null;
let loopKind = "";
let lastStepAt = 0;
let lastBeepAt = 0;
let lastHornAt = 0;
let wasDocked = false;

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
  setRelativeSceneAmbience(kind);
}

export function setRelativeSceneMuted(next) {
  synth.setMuted(next);
  if (next) {
    stopAmbience({ forget: false });
    stopLoop();
  } else {
    restartAmbience();
  }
}

export function setRelativeSceneVolume(next) {
  synth.setVolume(next);
}

export function unlockRelativeSceneAudio() {
  synth.unlock();
  restartAmbience();
}

export function hushRelativeSceneAudio() {
  stopAmbience();
  stopLoop();
  wasDocked = false;
}

export function relativeAudioState() {
  return synth.prefs();
}

export function setRelativeSceneAmbience(kind) {
  if (kind === ambienceKind && (kind === "" || ambienceStop)) return;
  stopAmbience();
  ambienceKind = kind || "";
  if (!kind) return;
  const ac = synth.live();
  if (!ac) return;
  if (kind === "airport") ambienceStop = synth.startNoiseLoop(ac, { peak: 0.012, hp: 180, lp: 780 });
  else if (kind === "ferry") ambienceStop = synth.startNoiseLoop(ac, { peak: 0.016, hp: 60, lp: 420 });
  else ambienceStop = synth.startNoiseLoop(ac, { peak: 0.01, hp: 90, lp: 360 });
}

export function playRelativeSceneSound(name) {
  const ac = synth.live();
  if (!ac) return;
  const now = ac.currentTime;
  if (name === "chime") {
    synth.tone(ac, { freq: 660, dur: 0.12, type: "sine", peak: 0.035, when: now });
    synth.tone(ac, { freq: 880, dur: 0.16, type: "sine", peak: 0.028, when: now + 0.08 });
  } else if (name === "step") {
    if (now - lastStepAt < 0.2) return;
    lastStepAt = now;
    synth.noise(ac, { dur: 0.07, peak: 0.04, when: now, hp: 180, lp: 900 });
  } else if (name === "horn") {
    if (now - lastHornAt < 1.2) return;
    lastHornAt = now;
    synth.tone(ac, { freq: 196, dur: 0.55, type: "sawtooth", peak: 0.045, when: now, slide: 160 });
    synth.tone(ac, { freq: 247, dur: 0.4, type: "triangle", peak: 0.03, when: now + 0.05 });
  } else if (name === "splash") {
    synth.noise(ac, { dur: 0.22, peak: 0.055, when: now, hp: 200, lp: 1600 });
  } else if (name === "beep") {
    if (now - lastBeepAt < 0.45) return;
    lastBeepAt = now;
    synth.tone(ac, { freq: 980, dur: 0.07, type: "square", peak: 0.028, when: now });
  } else if (name === "dock") {
    synth.playSample(ac, "metal", { when: now, peak: 0.14, rate: 0.85 });
    synth.noise(ac, { dur: 0.16, peak: 0.05, when: now, hp: 120, lp: 900 });
  } else if (name === "hatch") {
    synth.playSample(ac, "door", { when: now, peak: 0.12, rate: 0.9 });
  } else if (name === "grade-ok") {
    synth.tone(ac, { freq: 523, dur: 0.14, type: "sine", peak: 0.04, when: now });
    synth.tone(ac, { freq: 784, dur: 0.2, type: "sine", peak: 0.035, when: now + 0.1 });
  } else if (name === "grade-miss") {
    synth.tone(ac, { freq: 220, dur: 0.28, type: "triangle", peak: 0.04, when: now, slide: 140 });
  }
}

export function syncRelativeSceneLoop(kind, { playing = false, snap } = {}) {
  const ac = synth.live();
  if (!ac || !playing) {
    stopLoop();
    return;
  }
  if (loopKind && loopKind !== kind) stopLoop();
  const world = snap?.world || {};
  const speed =
    kind === "ferry"
      ? Math.hypot(world.vBSx || 0, world.vBSy || 0)
      : kind === "docking"
        ? Math.abs(snap?.vCS ?? world.vCSx ?? 0)
        : Math.abs(snap?.velocity ?? world.vPG ?? 0);
  if (!loopStop) {
    loopKind = kind;
    loopStop = synth.startOscLoop(ac, {
      type: kind === "ferry" ? "sine" : kind === "docking" ? "sawtooth" : "triangle",
      freq: 70,
      lp: kind === "ferry" ? 420 : 720,
      sample: kind === "docking" ? "thruster" : kind === "airport" ? "engine" : undefined,
      samplePeak: kind === "docking" ? 0.06 : 0.05,
      sampleRate: kind === "docking" ? 0.85 : 0.7,
    });
  }
  const osc = loopStop.osc;
  const g = loopStop.gain;
  if (osc && g) {
    const now = ac.currentTime;
    const pitch = kind === "ferry" ? 48 + speed * 6 : kind === "docking" ? 70 + speed * 18 : 90 + speed * 7;
    osc.frequency.setTargetAtTime(pitch, now, 0.08);
    const peak = speed < 0.12 ? 0.008 : Math.min(0.06, 0.014 + speed * 0.004);
    g.gain.setTargetAtTime(peak * synth.volume, now, 0.08);
  }
  if (kind === "airport" && speed > 0.8) playRelativeSceneSound("step");
  if (kind === "docking") {
    if (Math.abs(world.gapX ?? 9) < 2.4 && speed > 0.05) playRelativeSceneSound("beep");
    if (snap?.docked && !wasDocked) playRelativeSceneSound("dock");
    wasDocked = Boolean(snap?.docked);
  } else {
    wasDocked = false;
  }
}
