/**
 * Simulation 1.2 scene audio. Kenney Sci-Fi (CC0) plus synthesized layers.
 * Mute / volume live in visual prefs. First playback waits for a gesture.
 */

const SAMPLE_URLS = {
  engine: "/sfx/spaceEngineLarge_000.ogg",
  engineLow: "/sfx/spaceEngineLow_000.ogg",
  rotor: "/sfx/engineCircular_000.ogg",
  metal: "/sfx/impactMetal_000.ogg",
};

let ctx = null;
let unlocked = false;
let muted = false;
let volume = 0.55;
let ambienceKind = "";
let ambienceStop = null;
let loopStop = null;
let lastReverseAt = 0;
let lastBrakeAt = 0;
let lastSkateAt = 0;
const sampleBuf = new Map();
const sampleRaw = new Map();
let prefetchStarted = false;

function audio() {
  if (!ctx) {
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

export function setMotionSceneMuted(next) {
  muted = Boolean(next);
  if (muted) {
    stopAmbience();
    stopLoop();
  } else if (ambienceKind) {
    const kind = ambienceKind;
    ambienceKind = "";
    setMotionSceneAmbience(kind);
  }
}

export function setMotionSceneVolume(next) {
  volume = Math.max(0, Math.min(1, Number(next) || 0));
}

export function unlockMotionSceneAudio() {
  const ac = audio();
  if (!ac) return;
  unlocked = true;
  if (ac.state === "suspended") ac.resume();
  prefetchSamples();
  decodeSamples(ac);
}

export function hushMotionSceneAudio() {
  stopAmbience();
  stopLoop();
}

function live() {
  const ac = audio();
  if (!ac || muted || !unlocked) return null;
  if (ac.state === "suspended") ac.resume();
  decodeSamples(ac);
  return ac;
}

function prefetchSamples() {
  if (prefetchStarted || typeof fetch !== "function") return;
  prefetchStarted = true;
  Object.entries(SAMPLE_URLS).forEach(([key, url]) => {
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (buf) sampleRaw.set(key, buf);
      })
      .catch(() => {});
  });
}

function decodeSamples(ac) {
  if (!ac) return;
  sampleRaw.forEach((raw, key) => {
    sampleRaw.delete(key);
    ac.decodeAudioData(raw.slice(0))
      .then((buf) => sampleBuf.set(key, buf))
      .catch(() => {});
  });
}

function playSample(ac, key, { when, peak = 0.2, rate = 1, loop = false } = {}) {
  const buf = sampleBuf.get(key);
  if (!buf) return null;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = loop;
  src.playbackRate.value = rate;
  const g = ac.createGain();
  g.gain.value = peak * volume;
  src.connect(g);
  g.connect(ac.destination);
  src.start(when);
  return { src, g };
}

function tone(ac, { freq, dur, type = "sine", peak = 0.04, when, slide }) {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), when + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * volume), when + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function noise(ac, { dur, peak, when, hp = 400, lp = 1800 }) {
  const frames = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const hip = ac.createBiquadFilter();
  hip.type = "highpass";
  hip.frequency.value = hp;
  const lop = ac.createBiquadFilter();
  lop.type = "lowpass";
  lop.frequency.value = lp;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * volume), when + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(hip);
  hip.connect(lop);
  lop.connect(g);
  g.connect(ac.destination);
  src.start(when);
  src.stop(when + dur + 0.02);
}

function startBed({ kind, freq, peak }) {
  const ac = live();
  if (!ac) return () => {};
  const osc = ac.createOscillator();
  osc.type = kind === "hockey" ? "triangle" : "sawtooth";
  osc.frequency.value = freq;
  const g = ac.createGain();
  g.gain.value = peak * volume;
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = kind === "hockey" ? 900 : 480;
  osc.connect(lp);
  lp.connect(g);
  g.connect(ac.destination);
  osc.start();
  return () => {
    try {
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.08);
      osc.stop(ac.currentTime + 0.12);
    } catch {
      osc.stop();
    }
  };
}

function stopAmbience() {
  ambienceStop?.();
  ambienceStop = null;
  ambienceKind = "";
}

function stopLoop() {
  loopStop?.();
  loopStop = null;
}

export function setMotionSceneAmbience(kind) {
  if (kind === ambienceKind) return;
  stopAmbience();
  if (!kind) return;
  ambienceKind = kind;
  const ac = live();
  if (!ac) return;
  if (kind === "vehicle") ambienceStop = startBed({ kind, freq: 52, peak: 0.03 });
  else if (kind === "hockey") ambienceStop = startBed({ kind, freq: 140, peak: 0.02 });
  else if (kind === "coaster") ambienceStop = startBed({ kind, freq: 70, peak: 0.025 });
  else ambienceStop = startBed({ kind: "vehicle", freq: 48, peak: 0.02 });
}

export function playMotionSceneSound(name) {
  const ac = live();
  if (!ac) return;
  const now = ac.currentTime;
  if (name === "brake") {
    if (now - lastBrakeAt < 0.18) return;
    lastBrakeAt = now;
    noise(ac, { dur: 0.22, peak: 0.06, when: now, hp: 200, lp: 1400 });
    tone(ac, { freq: 180, dur: 0.16, type: "triangle", peak: 0.04, when: now, slide: 90 });
  } else if (name === "reverse") {
    if (now - lastReverseAt < 0.55) return;
    lastReverseAt = now;
    tone(ac, { freq: 880, dur: 0.12, type: "square", peak: 0.03, when: now });
    tone(ac, { freq: 880, dur: 0.12, type: "square", peak: 0.03, when: now + 0.16 });
  } else if (name === "skate") {
    if (now - lastSkateAt < 0.12) return;
    lastSkateAt = now;
    noise(ac, { dur: 0.1, peak: 0.045, when: now, hp: 600, lp: 4200 });
  } else if (name === "spray") {
    noise(ac, { dur: 0.16, peak: 0.05, when: now, hp: 800, lp: 5000 });
  } else if (name === "cheer") {
    tone(ac, { freq: 420, dur: 0.4, type: "triangle", peak: 0.04, when: now });
    noise(ac, { dur: 0.5, peak: 0.07, when: now, hp: 300, lp: 1800 });
  } else if (name === "boo") {
    tone(ac, { freq: 160, dur: 0.5, type: "triangle", peak: 0.04, when: now, slide: 90 });
  } else if (name === "whistle") {
    tone(ac, { freq: 1800, dur: 0.18, type: "sine", peak: 0.05, when: now });
  } else if (name === "launch") {
    playSample(ac, "engine", { when: now, peak: 0.22, rate: 1.05 });
    noise(ac, { dur: 0.4, peak: 0.08, when: now, hp: 80, lp: 600 });
  } else if (name === "board") {
    playSample(ac, "metal", { when: now, peak: 0.12, rate: 1.4 });
  }
}

export function syncMotionSceneLoop(kind, { velocity = 0, acceleration = 0, playing = false } = {}) {
  const ac = live();
  const speed = Math.abs(velocity);
  if (!ac || !playing) {
    stopLoop();
    return;
  }
  if (!loopStop) {
    const osc = ac.createOscillator();
    osc.type = kind === "hockey" ? "triangle" : "sawtooth";
    const g = ac.createGain();
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 700;
    osc.connect(lp);
    lp.connect(g);
    g.connect(ac.destination);
    osc.frequency.value = 70;
    g.gain.value = 0.0001;
    osc.start();
    const sample = kind === "vehicle" ? playSample(ac, "engineLow", { when: ac.currentTime, peak: 0.08, rate: 0.85, loop: true }) : null;
    loopStop = () => {
      try {
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.08);
        osc.stop(ac.currentTime + 0.12);
        sample?.src.stop();
      } catch {
        osc.stop();
      }
    };
    loopStop.osc = osc;
    loopStop.gain = g;
  }
  const osc = loopStop.osc;
  const g = loopStop.gain;
  if (!osc || !g) return;
  const now = ac.currentTime;
  const pitch = kind === "hockey" ? 180 + speed * 12 : 55 + speed * 8;
  osc.frequency.setTargetAtTime(pitch, now, 0.08);
  const peak = speed < 0.15 ? 0.012 : Math.min(0.07, 0.018 + speed * 0.004);
  g.gain.setTargetAtTime(peak * volume, now, 0.08);
  if (kind === "vehicle" && acceleration * velocity < -0.4) playMotionSceneSound("brake");
  if (kind === "vehicle" && velocity < -0.4) playMotionSceneSound("reverse");
  if (kind === "hockey" && speed > 0.4) playMotionSceneSound("skate");
}
