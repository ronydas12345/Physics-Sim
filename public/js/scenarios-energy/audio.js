/**
 * Simulation 3.4 scene audio. Coaster, pendulum, and arrestor sled.
 * Mute / volume live in visual prefs. First playback waits for a gesture.
 */

import { createSceneSynth } from "../scenarios/scene-synth.js";

const synth = createSceneSynth({
  defaultVolume: 0.45,
  samples: {
    engine: "/sfx/spaceEngineLow_000.ogg",
    metal: "/sfx/impactMetal_000.ogg",
  },
});

let ambienceKind = "";
let ambienceStop = null;
let loopStop = null;
let loopKind = "";
let lastWhooshAt = 0;
let lastClackAt = 0;
let lastScrapeAt = 0;
let lastCreakAt = 0;
let lastXSign = 0;
let lastStopped = false;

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
  setEnergySceneAmbience(kind);
}

export function setEnergySceneMuted(next) {
  synth.setMuted(next);
  if (next) {
    stopAmbience({ forget: false });
    stopLoop();
  } else {
    restartAmbience();
  }
}

export function setEnergySceneVolume(next) {
  synth.setVolume(next);
}

export function unlockEnergySceneAudio() {
  synth.unlock();
  restartAmbience();
}

export function hushEnergySceneAudio() {
  stopAmbience();
  stopLoop();
  lastXSign = 0;
  lastStopped = false;
}

export function setEnergySceneAmbience(kind) {
  if (kind === ambienceKind && (kind === "" || ambienceStop)) return;
  stopAmbience();
  ambienceKind = kind || "";
  if (!kind) return;
  const ac = synth.live();
  if (!ac) return;
  if (kind === "coaster") ambienceStop = synth.startNoiseLoop(ac, { peak: 0.012, hp: 120, lp: 700 });
  else if (kind === "pendulum") ambienceStop = synth.startNoiseLoop(ac, { peak: 0.008, hp: 160, lp: 640 });
  else ambienceStop = synth.startNoiseLoop(ac, { peak: 0.01, hp: 90, lp: 520 });
}

export function playEnergySceneSound(name) {
  const ac = synth.live();
  if (!ac) return;
  const now = ac.currentTime;
  if (name === "whoosh") {
    if (now - lastWhooshAt < 0.35) return;
    lastWhooshAt = now;
    synth.noise(ac, { dur: 0.22, peak: 0.055, when: now, hp: 200, lp: 1800 });
    synth.tone(ac, { freq: 240, dur: 0.18, type: "sine", peak: 0.03, when: now, slide: 140 });
  } else if (name === "clack") {
    if (now - lastClackAt < 0.16) return;
    lastClackAt = now;
    synth.playSample(ac, "metal", { when: now, peak: 0.09, rate: 1.4 });
    synth.noise(ac, { dur: 0.06, peak: 0.035, when: now, hp: 400, lp: 2200 });
  } else if (name === "twang") {
    synth.tone(ac, { freq: 180, dur: 0.32, type: "triangle", peak: 0.05, when: now, slide: 70 });
    synth.playSample(ac, "metal", { when: now, peak: 0.08, rate: 0.75 });
  } else if (name === "scrape") {
    if (now - lastScrapeAt < 0.12) return;
    lastScrapeAt = now;
    synth.noise(ac, { dur: 0.12, peak: 0.04, when: now, hp: 280, lp: 1600 });
  } else if (name === "thud") {
    synth.tone(ac, { freq: 70, dur: 0.2, type: "sine", peak: 0.05, when: now });
    synth.noise(ac, { dur: 0.16, peak: 0.045, when: now, hp: 80, lp: 500 });
  } else if (name === "creak") {
    if (now - lastCreakAt < 0.22) return;
    lastCreakAt = now;
    synth.tone(ac, { freq: 140, dur: 0.16, type: "triangle", peak: 0.025, when: now, slide: 210 });
  } else if (name === "grade-ok") {
    synth.tone(ac, { freq: 523, dur: 0.14, type: "sine", peak: 0.04, when: now });
    synth.tone(ac, { freq: 784, dur: 0.2, type: "sine", peak: 0.035, when: now + 0.1 });
  } else if (name === "grade-miss") {
    synth.tone(ac, { freq: 196, dur: 0.26, type: "triangle", peak: 0.035, when: now, slide: 120 });
  }
}

export function syncEnergySceneLoop(kind, { playing = false, snap } = {}) {
  const ac = synth.live();
  const speed = Math.abs(snap?.alongV ?? snap?.v ?? 0);
  const x = Number(snap?.x) || 0;
  const h = Number(snap?.h) || 0;
  if (!ac || !playing) {
    stopLoop();
    return;
  }
  if (loopKind && loopKind !== kind) stopLoop();
  if (!loopStop) {
    loopKind = kind;
    loopStop = synth.startOscLoop(ac, {
      type: kind === "pendulum" ? "sine" : kind === "sled" ? "triangle" : "sawtooth",
      freq: 64,
      lp: kind === "pendulum" ? 620 : 780,
      sample: kind === "coaster" ? "engine" : undefined,
      samplePeak: 0.05,
      sampleRate: 0.8,
    });
  }
  const osc = loopStop.osc;
  const g = loopStop.gain;
  if (osc && g) {
    const now = ac.currentTime;
    const pitch = kind === "pendulum" ? 90 + speed * 9 : kind === "sled" ? 70 + speed * 14 : 55 + speed * 8;
    osc.frequency.setTargetAtTime(pitch, now, 0.08);
    const peak = speed < 0.15 ? 0.008 : Math.min(0.06, 0.014 + speed * 0.004);
    g.gain.setTargetAtTime(peak * synth.volume, now, 0.08);
  }
  if (kind === "coaster") {
    if (speed > 8) playEnergySceneSound("whoosh");
    if (speed > 1.2) playEnergySceneSound("clack");
  }
  if (kind === "pendulum") {
    if (h < 0.12 && speed > 1.4) playEnergySceneSound("whoosh");
    if (speed > 0.4) playEnergySceneSound("creak");
  }
  if (kind === "sled") {
    const sign = x < 0 ? -1 : 1;
    if (lastXSign < 0 && sign > 0) playEnergySceneSound("twang");
    lastXSign = sign;
    if (x >= 0 && (snap?.mu || 0) > 0.02 && speed > 0.2) playEnergySceneSound("scrape");
    if (snap?.stopped && !lastStopped) playEnergySceneSound("thud");
    lastStopped = Boolean(snap?.stopped);
  } else {
    lastXSign = 0;
    lastStopped = false;
  }
}
