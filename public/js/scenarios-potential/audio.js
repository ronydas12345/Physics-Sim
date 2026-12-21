/**
 * Simulation 3.3 scene audio. Cave, slingshot, and dam.
 * Mute / volume live in visual prefs. First playback waits for a gesture.
 */

import { createSceneSynth } from "../scenarios/scene-synth.js";

const synth = createSceneSynth({
  defaultVolume: 0.4,
  samples: {
    metal: "/sfx/impactMetal_000.ogg",
    door: "/sfx/doorOpen_000.ogg",
  },
});

let ambienceKind = "";
let ambienceStop = null;
let loopStop = null;
let loopKind = "";
let lastH = null;
let lastX = null;
let lastStoneAt = 0;
let lastCreakAt = 0;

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
  setPotentialSceneAmbience(kind);
}

export function setPotentialSceneMuted(next) {
  synth.setMuted(next);
  if (next) {
    stopAmbience({ forget: false });
    stopLoop();
  } else {
    restartAmbience();
  }
}

export function setPotentialSceneVolume(next) {
  synth.setVolume(next);
}

export function unlockPotentialSceneAudio() {
  synth.unlock();
  restartAmbience();
}

export function hushPotentialSceneAudio() {
  stopAmbience();
  stopLoop();
  lastH = null;
  lastX = null;
}

export function setPotentialSceneAmbience(kind) {
  if (kind === ambienceKind && (kind === "" || ambienceStop)) return;
  stopAmbience();
  ambienceKind = kind || "";
  if (!kind) return;
  const ac = synth.live();
  if (!ac) return;
  if (kind === "cave") ambienceStop = synth.startNoiseLoop(ac, { peak: 0.01, hp: 90, lp: 500 });
  else if (kind === "dam") ambienceStop = synth.startNoiseLoop(ac, { peak: 0.018, hp: 50, lp: 380 });
  else ambienceStop = synth.startNoiseLoop(ac, { peak: 0.008, hp: 200, lp: 900 });
}

export function playPotentialSceneSound(name) {
  const ac = synth.live();
  if (!ac) return;
  const now = ac.currentTime;
  if (name === "stone") {
    if (now - lastStoneAt < 0.18) return;
    lastStoneAt = now;
    synth.noise(ac, { dur: 0.14, peak: 0.05, when: now, hp: 120, lp: 900 });
    synth.tone(ac, { freq: 90, dur: 0.12, type: "sine", peak: 0.03, when: now });
  } else if (name === "scrape") {
    synth.noise(ac, { dur: 0.16, peak: 0.035, when: now, hp: 250, lp: 1400 });
  } else if (name === "creak") {
    if (now - lastCreakAt < 0.12) return;
    lastCreakAt = now;
    synth.tone(ac, { freq: 180, dur: 0.14, type: "triangle", peak: 0.03, when: now, slide: 260 });
  } else if (name === "twang") {
    synth.tone(ac, { freq: 220, dur: 0.28, type: "triangle", peak: 0.05, when: now, slide: 90 });
    synth.playSample(ac, "metal", { when: now, peak: 0.08, rate: 1.6 });
  } else if (name === "sluice") {
    synth.noise(ac, { dur: 0.28, peak: 0.05, when: now, hp: 80, lp: 700 });
  } else if (name === "splash") {
    synth.noise(ac, { dur: 0.22, peak: 0.05, when: now, hp: 200, lp: 1700 });
  } else if (name === "grade-ok") {
    synth.tone(ac, { freq: 523, dur: 0.14, type: "sine", peak: 0.04, when: now });
    synth.tone(ac, { freq: 784, dur: 0.18, type: "sine", peak: 0.03, when: now + 0.1 });
  } else if (name === "grade-miss") {
    synth.tone(ac, { freq: 196, dur: 0.26, type: "triangle", peak: 0.035, when: now, slide: 120 });
  }
}

export function syncPotentialSceneAudio(kind, { live, playing = false } = {}) {
  const ac = synth.live();
  const h = Number(live?.height) || 0;
  const x = Number(live?.x) || 0;
  if (kind && lastH != null && Math.abs(h - lastH) > 0.08) {
    if (kind === "cave") playPotentialSceneSound(Math.abs(h - lastH) > 1.5 ? "stone" : "scrape");
    if (kind === "dam") playPotentialSceneSound("sluice");
  }
  if (kind === "slingshot" && lastX != null && Math.abs(x - lastX) > 0.015) playPotentialSceneSound("creak");
  lastH = h;
  lastX = x;

  if (!ac || !playing || !kind) {
    stopLoop();
    return;
  }
  if (loopKind && loopKind !== kind) stopLoop();
  if (!loopStop) {
    loopKind = kind;
    loopStop = synth.startOscLoop(ac, {
      type: kind === "slingshot" ? "triangle" : "sine",
      freq: 60,
      lp: kind === "dam" ? 380 : 640,
    });
  }
  const osc = loopStop.osc;
  const g = loopStop.gain;
  if (!osc || !g) return;
  const now = ac.currentTime;
  const drive = kind === "slingshot" ? Math.abs(x) * 40 : h;
  osc.frequency.setTargetAtTime(kind === "dam" ? 42 + drive * 1.4 : 70 + drive * 2.2, now, 0.1);
  g.gain.setTargetAtTime(Math.min(0.045, 0.01 + drive * 0.002) * synth.volume, now, 0.1);
}
