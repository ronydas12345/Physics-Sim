/**
 * Simulation 1.3 scene audio. Kenney Sci-Fi (CC0) plus synthesized layers.
 * Mute / volume live in visual prefs. First playback waits for a gesture.
 */

const SAMPLE_URLS = {
  engine: "/sfx/spaceEngineLow_000.ogg",
  metal: "/sfx/impactMetal_000.ogg",
  door: "/sfx/doorOpen_000.ogg",
};

let ctx = null;
let unlocked = false;
let muted = false;
let volume = 0.55;
let ambienceKind = "";
let ambienceStop = null;
let loopStop = null;
let lastStepAt = 0;
let lastGateAt = 0;
let lastPistolAt = 0;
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

export function setRepresentSceneMuted(next) {
  muted = Boolean(next);
  if (muted) {
    stopAmbience();
    stopLoop();
  } else if (ambienceKind) {
    const kind = ambienceKind;
    ambienceKind = "";
    setRepresentSceneAmbience(kind);
  }
}

export function setRepresentSceneVolume(next) {
  volume = Math.max(0, Math.min(1, Number(next) || 0));
}

export function unlockRepresentSceneAudio() {
  const ac = audio();
  if (!ac) return;
  unlocked = true;
  if (ac.state === "suspended") ac.resume();
  prefetchSamples();
  decodeSamples(ac);
}

export function hushRepresentSceneAudio() {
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

function playSample(ac, key, { when, peak = 0.2, rate = 1 } = {}) {
  const buf = sampleBuf.get(key);
  if (!buf) return null;
  const src = ac.createBufferSource();
  src.buffer = buf;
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

function startBed({ freq, peak, type = "sawtooth" }) {
  const ac = live();
  if (!ac) return () => {};
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = ac.createGain();
  g.gain.value = peak * volume;
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 520;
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

export function setRepresentSceneAmbience(kind) {
  if (kind === ambienceKind) return;
  stopAmbience();
  if (!kind) return;
  ambienceKind = kind;
  const ac = live();
  if (!ac) return;
  if (kind === "track") ambienceStop = startBed({ freq: 90, peak: 0.012, type: "triangle" });
  else if (kind === "lab") ambienceStop = startBed({ freq: 48, peak: 0.02, type: "sine" });
  else ambienceStop = startBed({ freq: 62, peak: 0.022, type: "sawtooth" });
}

export function playRepresentSceneSound(name) {
  const ac = live();
  if (!ac) return;
  const now = ac.currentTime;
  if (name === "pistol") {
    if (now - lastPistolAt < 0.4) return;
    lastPistolAt = now;
    noise(ac, { dur: 0.12, peak: 0.09, when: now, hp: 400, lp: 4200 });
    tone(ac, { freq: 980, dur: 0.08, type: "square", peak: 0.05, when: now });
  } else if (name === "step") {
    if (now - lastStepAt < 0.16) return;
    lastStepAt = now;
    noise(ac, { dur: 0.07, peak: 0.035, when: now, hp: 200, lp: 1400 });
  } else if (name === "gate") {
    if (now - lastGateAt < 0.2) return;
    lastGateAt = now;
    tone(ac, { freq: 1760, dur: 0.05, type: "sine", peak: 0.04, when: now });
  } else if (name === "servo") {
    playSample(ac, "engine", { when: now, peak: 0.08, rate: 1.3 });
  } else if (name === "radar") {
    tone(ac, { freq: 740, dur: 0.08, type: "sine", peak: 0.03, when: now, slide: 420 });
  } else if (name === "chime") {
    tone(ac, { freq: 880, dur: 0.18, type: "sine", peak: 0.04, when: now });
    tone(ac, { freq: 1320, dur: 0.22, type: "sine", peak: 0.03, when: now + 0.08 });
  } else if (name === "tape") {
    playSample(ac, "door", { when: now, peak: 0.1, rate: 1.2 });
  } else if (name === "metal") {
    playSample(ac, "metal", { when: now, peak: 0.1, rate: 1.1 });
  }
}

export function syncRepresentSceneLoop(kind, { velocity = 0, acceleration = 0, playing = false } = {}) {
  const ac = live();
  const speed = Math.abs(velocity);
  if (!ac || !playing) {
    stopLoop();
    return;
  }
  if (!loopStop) {
    const osc = ac.createOscillator();
    osc.type = kind === "lab" ? "sine" : "sawtooth";
    const g = ac.createGain();
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 680;
    osc.connect(lp);
    lp.connect(g);
    g.connect(ac.destination);
    osc.frequency.value = 70;
    g.gain.value = 0.0001;
    osc.start();
    loopStop = () => {
      try {
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.08);
        osc.stop(ac.currentTime + 0.12);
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
  const pitch = kind === "track" ? 110 + speed * 9 : kind === "lab" ? 70 + speed * 7 : 55 + speed * 8;
  osc.frequency.setTargetAtTime(pitch, now, 0.08);
  const peak = speed < 0.12 ? 0.008 : Math.min(0.055, 0.014 + speed * 0.003);
  g.gain.setTargetAtTime(peak * volume, now, 0.08);
  if (kind === "track" && speed > 1.2) playRepresentSceneSound("step");
  if (kind === "traffic" && acceleration * velocity < -0.4) playRepresentSceneSound("radar");
}
