/**
 * Scenario sounds. Kenney Sci-Fi Sounds (CC0, kenney.nl) plus synthesized layers.
 * First playback waits for a user gesture. Mute and volume live in prefs.
 */

const SAMPLE_URLS = {
  doorOpen: "/sfx/doorOpen_000.ogg",
  doorOpen2: "/sfx/doorOpen_001.ogg",
  metal: "/sfx/impactMetal_000.ogg",
  metal2: "/sfx/impactMetal_003.ogg",
  boom: "/sfx/explosionCrunch_004.ogg",
  boomLow: "/sfx/lowFrequency_explosion_000.ogg",
  thruster: "/sfx/thrusterFire_000.ogg",
  engine: "/sfx/spaceEngineLarge_000.ogg",
  engineLow: "/sfx/spaceEngineLow_000.ogg",
  rotor: "/sfx/engineCircular_000.ogg",
  field: "/sfx/forceField_000.ogg",
};

let ctx = null;
let unlocked = false;
let muted = false;
let volume = 0.55;
let duckUntil = 0;
let crowdGen = 0;
const crowdStops = [];
const loops = { hum: null, thruster: null, charge: null };
const sampleBuf = new Map();
const sampleRaw = new Map();
let prefetchStarted = false;
let master = null;

function audio() {
  if (!ctx) {
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

function dest(ac) {
  if (!master || master.context !== ac) {
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 8;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(ac.destination);
    master = comp;
  }
  return master;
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

prefetchSamples();

export function setScenarioMuted(next) {
  muted = Boolean(next);
  if (muted) {
    duckUntil = 0;
    stopCrowdCheer();
    stopAllLoops();
  }
}

export function setScenarioVolume(next) {
  volume = Math.max(0, Math.min(1, Number(next) || 0));
}

export function scenarioAudioPrefs() {
  return { muted, volume, unlocked };
}

export function unlockScenarioAudio() {
  const ac = audio();
  if (!ac) return;
  unlocked = true;
  prefetchSamples();
  decodeSamples(ac);
  if (ac.state === "suspended") ac.resume();
}

export function hushScenarioAudio() {
  stopCrowdCheer();
  stopAllLoops();
  const ac = audio();
  if (!ac) return;
  duckUntil = ac.currentTime + 0.05;
}

function retainStop(fn) {
  crowdStops.push(fn);
}

export function stopCrowdCheer() {
  crowdGen += 1;
  const ac = ctx;
  const now = ac?.currentTime ?? 0;
  while (crowdStops.length) {
    const stop = crowdStops.pop();
    try {
      stop(now);
    } catch {
      /* already stopped */
    }
  }
}

function stopLoop(name) {
  const ac = ctx;
  const now = ac?.currentTime ?? 0;
  const stop = loops[name];
  loops[name] = null;
  if (!stop) return;
  try {
    stop(now);
  } catch {
    /* already stopped */
  }
}

function stopAllLoops() {
  stopLoop("hum");
  stopLoop("thruster");
  stopLoop("charge");
}

export function stopDroneHum() {
  stopLoop("hum");
}

export function stopThruster() {
  stopLoop("thruster");
  stopLoop("charge");
}

function fadeStop(g, nodes, t, tail = 0.1) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + tail);
  nodes.forEach((node) => {
    try {
      node.stop(t + tail + 0.04);
    } catch {
      /* already stopped */
    }
  });
}

function playSample(ac, key, { when, peak = 0.4, rate = 1, loop = false, offset = 0, fadeIn = 0.01 } = {}) {
  const buf = sampleBuf.get(key);
  if (!buf) return null;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = loop;
  src.playbackRate.value = rate;
  const g = ac.createGain();
  const p = Math.max(0.0002, peak * volume);
  if (fadeIn > 0.004) {
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(p, when + fadeIn);
  } else {
    g.gain.setValueAtTime(p, when);
  }
  src.connect(g);
  g.connect(dest(ac));
  src.start(when, offset);
  if (!loop) src.stop(when + buf.duration / Math.max(0.05, rate) + 0.02);
  return { src, g };
}

function noiseBuffer(ac, dur, color = "white") {
  const frames = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < frames; i += 1) {
    const white = Math.random() * 2 - 1;
    if (color === "brown") {
      last = (last + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, last * 3.6));
    } else {
      data[i] = white;
    }
  }
  return buffer;
}

function envGain(ac, start, dur, peak, when) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + start);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  return g;
}

function tone(ac, { freq, dur = 0.18, type = "sine", peak = 0.08, when }) {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  const g = envGain(ac, 0.012, dur, peak * volume, when);
  osc.connect(g);
  g.connect(dest(ac));
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function noise(ac, { dur = 0.2, peak = 0.05, when, hp = 400, lp = 1800, color = "white" }) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, dur, color);
  const high = ac.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = hp;
  const low = ac.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = lp;
  const g = envGain(ac, 0.01, dur, peak * volume, when);
  src.connect(high);
  high.connect(low);
  low.connect(g);
  g.connect(dest(ac));
  src.start(when);
  src.stop(when + dur + 0.02);
}

function sweep(ac, { f0, f1, dur, type = "sawtooth", peak = 0.06, when }) {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, when);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), when + dur);
  const g = envGain(ac, 0.02, dur, peak * volume, when);
  osc.connect(g);
  g.connect(dest(ac));
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function startDroneHum(ac, lab) {
  stopLoop("hum");
  const now = ac.currentTime;
  const quiet = lab ? 0.82 : 1;
  const osc = ac.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.value = lab ? 108 : 86;
  const osc2 = ac.createOscillator();
  osc2.type = "triangle";
  osc2.frequency.value = lab ? 164 : 132;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, 0.4);
  src.loop = true;
  const high = ac.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = lab ? 220 : 160;
  const low = ac.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = lab ? 1100 : 900;
  const g = ac.createGain();
  const peak = (lab ? 0.07 : 0.1) * volume * quiet;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.16);
  osc.connect(g);
  osc2.connect(g);
  src.connect(high);
  high.connect(low);
  low.connect(g);
  g.connect(dest(ac));
  osc.start(now);
  osc2.start(now);
  src.start(now);
  const sample = playSample(ac, "rotor", { when: now, peak: 0.28 * quiet, loop: true, fadeIn: 0.18, rate: lab ? 1.08 : 0.96 });
  const nodes = [osc, osc2, src];
  if (sample) nodes.push(sample.src);
  loops.hum = (t) => fadeStop(g, nodes, t, 0.14);
}

function startChargeLoop(ac, { lab, drone = false } = {}) {
  stopLoop("charge");
  const now = ac.currentTime;
  const quiet = lab ? 0.85 : 1;
  const osc = ac.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(drone ? 140 : 96, now);
  osc.frequency.exponentialRampToValueAtTime(drone ? 520 : 430, now + 0.95);
  const osc2 = ac.createOscillator();
  osc2.type = "square";
  osc2.frequency.setValueAtTime(drone ? 70 : 48, now);
  osc2.frequency.exponentialRampToValueAtTime(drone ? 180 : 120, now + 0.95);
  const rumble = ac.createBufferSource();
  rumble.buffer = noiseBuffer(ac, 0.55, "brown");
  rumble.loop = true;
  const low = ac.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = drone ? 1400 : 700;
  const g = ac.createGain();
  const peak = (drone ? 0.09 : 0.14) * volume * quiet;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.12);
  g.gain.linearRampToValueAtTime(peak * 1.25, now + 0.9);
  osc.connect(g);
  osc2.connect(g);
  rumble.connect(low);
  low.connect(g);
  g.connect(dest(ac));
  osc.start(now);
  osc2.start(now);
  rumble.start(now);
  const engine = playSample(ac, drone ? "rotor" : "engine", {
    when: now,
    peak: (drone ? 0.22 : 0.3) * quiet,
    loop: true,
    fadeIn: 0.1,
    rate: drone ? 1.15 : 0.92,
  });
  playSample(ac, "field", { when: now, peak: 0.34 * quiet, rate: drone ? 1.2 : 0.85 });
  const nodes = [osc, osc2, rumble];
  if (engine) nodes.push(engine.src);
  loops.charge = (t) => fadeStop(g, nodes, t, 0.08);
}

function startThrusterLoop(ac, lab) {
  stopLoop("charge");
  stopLoop("thruster");
  const now = ac.currentTime;
  const quiet = lab ? 0.88 : 1;
  const osc = ac.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.value = lab ? 52 : 44;
  const osc2 = ac.createOscillator();
  osc2.type = "triangle";
  osc2.frequency.value = lab ? 88 : 72;
  const rumble = ac.createBufferSource();
  rumble.buffer = noiseBuffer(ac, 0.5, "brown");
  rumble.loop = true;
  const hiss = ac.createBufferSource();
  hiss.buffer = noiseBuffer(ac, 0.35);
  hiss.loop = true;
  const low = ac.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = lab ? 640 : 820;
  const high = ac.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 90;
  const g = ac.createGain();
  const peak = (lab ? 0.13 : 0.18) * volume * quiet;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.07);
  osc.connect(g);
  osc2.connect(g);
  rumble.connect(low);
  low.connect(g);
  hiss.connect(high);
  high.connect(g);
  g.connect(dest(ac));
  osc.start(now);
  osc2.start(now);
  rumble.start(now);
  hiss.start(now);
  const fire = playSample(ac, "thruster", { when: now, peak: 0.42 * quiet, loop: true, fadeIn: 0.06, rate: lab ? 1.05 : 0.94 });
  const engine = playSample(ac, "engineLow", { when: now, peak: 0.22 * quiet, loop: true, fadeIn: 0.08, rate: 0.9 });
  const nodes = [osc, osc2, rumble, hiss];
  if (fire) nodes.push(fire.src);
  if (engine) nodes.push(engine.src);
  loops.thruster = (t) => fadeStop(g, nodes, t, 0.12);
}

function playHatch(ac, quiet, now) {
  tone(ac, { freq: 210, dur: 0.07, type: "square", peak: 0.1 * quiet, when: now });
  noise(ac, { dur: 0.1, peak: 0.09 * quiet, when: now, hp: 700, lp: 4200 });
  noise(ac, { dur: 0.62, peak: 0.11 * quiet, when: now + 0.04, hp: 180, lp: 1500, color: "brown" });
  sweep(ac, { f0: 96, f1: 46, dur: 0.58, type: "sawtooth", peak: 0.09 * quiet, when: now });
  tone(ac, { freq: 148, dur: 0.1, type: "triangle", peak: 0.11 * quiet, when: now + 0.16 });
  noise(ac, { dur: 0.12, peak: 0.1 * quiet, when: now + 0.16, hp: 280, lp: 2400 });
  tone(ac, { freq: 118, dur: 0.12, type: "square", peak: 0.09 * quiet, when: now + 0.34 });
  noise(ac, { dur: 0.14, peak: 0.09 * quiet, when: now + 0.34, hp: 220, lp: 1800 });
  tone(ac, { freq: 86, dur: 0.16, type: "triangle", peak: 0.12 * quiet, when: now + 0.52 });
  noise(ac, { dur: 0.12, peak: 0.08 * quiet, when: now + 0.52, hp: 160, lp: 900, color: "brown" });
  playSample(ac, "doorOpen", { when: now, peak: 0.62 * quiet, rate: 0.9 });
  playSample(ac, "metal", { when: now + 0.14, peak: 0.48 * quiet, rate: 0.92 });
  playSample(ac, "metal2", { when: now + 0.4, peak: 0.44 * quiet, rate: 0.82 });
}

function playTurret(ac, quiet, now) {
  noise(ac, { dur: 0.95, peak: 0.14 * quiet, when: now, hp: 30, lp: 480, color: "brown" });
  sweep(ac, { f0: 74, f1: 36, dur: 0.78, type: "sawtooth", peak: 0.11 * quiet, when: now });
  tone(ac, { freq: 52, dur: 0.28, type: "square", peak: 0.1 * quiet, when: now });
  noise(ac, { dur: 0.45, peak: 0.09 * quiet, when: now + 0.12, hp: 500, lp: 2600 });
  tone(ac, { freq: 108, dur: 0.12, type: "triangle", peak: 0.12 * quiet, when: now + 0.18 });
  noise(ac, { dur: 0.14, peak: 0.1 * quiet, when: now + 0.18, hp: 240, lp: 1600 });
  tone(ac, { freq: 92, dur: 0.14, type: "triangle", peak: 0.13 * quiet, when: now + 0.58 });
  tone(ac, { freq: 70, dur: 0.2, type: "sine", peak: 0.11 * quiet, when: now + 0.78 });
  noise(ac, { dur: 0.16, peak: 0.1 * quiet, when: now + 0.78, hp: 120, lp: 800, color: "brown" });
  playSample(ac, "doorOpen2", { when: now, peak: 0.58 * quiet, rate: 0.68 });
  playSample(ac, "engineLow", { when: now, peak: 0.34 * quiet, fadeIn: 0.06, rate: 0.86 });
  playSample(ac, "metal", { when: now + 0.08, peak: 0.42 * quiet });
  playSample(ac, "metal2", { when: now + 0.68, peak: 0.5 * quiet, rate: 0.78 });
}

function playBlast(ac, quiet, now) {
  noise(ac, { dur: 0.42, peak: 0.22 * quiet, when: now, hp: 70, lp: 1100, color: "brown" });
  tone(ac, { freq: 58, dur: 0.36, type: "sine", peak: 0.18 * quiet, when: now });
  tone(ac, { freq: 96, dur: 0.22, type: "triangle", peak: 0.1 * quiet, when: now });
  noise(ac, { dur: 0.24, peak: 0.14 * quiet, when: now + 0.03, hp: 900, lp: 4200 });
  playSample(ac, "thruster", { when: now, peak: 0.48 * quiet, rate: 1.05 });
}

function playBoom(ac, quiet, now) {
  noise(ac, { dur: 1.15, peak: 0.42 * quiet, when: now, hp: 24, lp: 620, color: "brown" });
  noise(ac, { dur: 0.16, peak: 0.28 * quiet, when: now, hp: 1800, lp: 8000 });
  tone(ac, { freq: 42, dur: 0.95, type: "sine", peak: 0.32 * quiet, when: now });
  tone(ac, { freq: 68, dur: 0.55, type: "triangle", peak: 0.18 * quiet, when: now });
  tone(ac, { freq: 160, dur: 0.18, type: "square", peak: 0.08 * quiet, when: now + 0.04 });
  noise(ac, { dur: 0.35, peak: 0.16 * quiet, when: now + 0.12, hp: 200, lp: 1400 });
  tone(ac, { freq: 110, dur: 0.14, type: "triangle", peak: 0.1 * quiet, when: now + 0.22 });
  noise(ac, { dur: 0.22, peak: 0.12 * quiet, when: now + 0.38, hp: 300, lp: 1800 });
  tone(ac, { freq: 78, dur: 0.2, type: "sine", peak: 0.1 * quiet, when: now + 0.5 });
  playSample(ac, "boom", { when: now, peak: 0.85 * quiet, rate: 0.92 });
  playSample(ac, "boomLow", { when: now, peak: 0.78 * quiet, rate: 0.88 });
  playSample(ac, "metal2", { when: now + 0.08, peak: 0.4 * quiet, rate: 0.7 });
}

function crowdNoiseBuffer(ac, seconds = 1.4) {
  const frames = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let prev = 0;
  for (let i = 0; i < frames; i += 1) {
    const white = Math.random() * 2 - 1;
    prev = prev * 0.82 + white * 0.18;
    data[i] = prev;
  }
  return buffer;
}

function startCrowdBed(ac, { peak, duration, hp, lp, when }) {
  const src = ac.createBufferSource();
  src.buffer = crowdNoiseBuffer(ac);
  src.loop = true;
  const high = ac.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = hp;
  const low = ac.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = lp;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + 0.09);
  g.gain.setValueAtTime(Math.max(0.0002, peak), when + Math.max(0.2, duration - 0.5));
  g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  src.connect(high);
  high.connect(low);
  low.connect(g);
  g.connect(dest(ac));
  src.start(when);
  src.stop(when + duration + 0.04);
  retainStop((now) => {
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    src.stop(now + 0.08);
  });
}

function playCrowdCheer(ac, { lab = false, duration = 3 } = {}) {
  stopCrowdCheer();
  const gen = crowdGen;
  const now = ac.currentTime;
  const quiet = lab ? 0.42 : 1;
  startCrowdBed(ac, {
    peak: 0.16 * volume * quiet,
    duration,
    hp: lab ? 500 : 280,
    lp: lab ? 2200 : 2800,
    when: now,
  });
  const bursts = lab ? 5 : 12;
  for (let i = 0; i < bursts; i += 1) {
    const at = now + 0.05 + i * (duration / bursts) * 0.72;
    if (gen !== crowdGen) return;
    noise(ac, {
      dur: lab ? 0.12 : 0.22,
      peak: (lab ? 0.035 : 0.055) * quiet,
      when: at,
      hp: 600 + (i % 4) * 180,
      lp: 2400 + (i % 3) * 400,
    });
    if (!lab && i % 3 === 0) {
      tone(ac, { freq: 320 + (i % 5) * 40, dur: 0.11, type: "triangle", peak: 0.03, when: at });
    }
  }
}

function playCrowdMiss(ac, { lab = false, duration = 1.6 } = {}) {
  stopCrowdCheer();
  const now = ac.currentTime;
  const quiet = lab ? 0.45 : 1;
  startCrowdBed(ac, {
    peak: 0.07 * volume * quiet,
    duration,
    hp: 180,
    lp: 1400,
    when: now,
  });
  tone(ac, { freq: 210, dur: 0.35, type: "sine", peak: 0.04 * quiet, when: now });
  tone(ac, { freq: 150, dur: 0.45, type: "triangle", peak: 0.035 * quiet, when: now + 0.08 });
}

function canPlay() {
  if (muted || !unlocked || volume <= 0) return false;
  const ac = audio();
  return Boolean(ac);
}

const DUCK_OK = new Set([
  "swish",
  "cheer",
  "lab-cheer",
  "boom",
  "lab-boom",
  "blast",
  "lab-blast",
  "ding",
  "lab-ding",
  "hatch",
  "lab-hatch",
  "turret",
  "lab-turret",
  "charge",
  "lab-charge",
  "thruster",
  "lab-thruster",
  "tracks",
  "lab-tracks",
  "whoosh",
]);

export function playScenarioSound(name) {
  const bag = globalThis.__scenarioSfx;
  if (Array.isArray(bag)) bag.push(name);
  const ac = audio();
  if (!ac) return;
  const raw = String(name || "").replace(/^lab-/, "");
  if (raw === "hum-stop") {
    stopDroneHum();
    return;
  }
  if (raw === "thruster-stop") {
    stopThruster();
    return;
  }
  if (raw === "charge-stop") {
    stopLoop("charge");
    return;
  }
  if (ac.state === "suspended" && unlocked) ac.resume();
  decodeSamples(ac);
  if (!canPlay()) return;
  const now = ac.currentTime;
  if (now < duckUntil && !DUCK_OK.has(name)) return;
  const lab = String(name).startsWith("lab-");
  const quiet = lab ? 0.78 : 1;

  if (name === "shoe" || name === "lab-shoe") {
    noise(ac, { dur: 0.08, peak: 0.03 * quiet, when: now, hp: 200, lp: 900 });
  } else if (name === "handle") {
    tone(ac, { freq: 180, dur: 0.07, type: "triangle", peak: 0.04, when: now });
  } else if (name === "shoot") {
    tone(ac, { freq: 240, dur: 0.1, type: "square", peak: 0.05, when: now });
    noise(ac, { dur: 0.12, peak: 0.04, when: now, hp: 600, lp: 2200 });
  } else if (name === "whoosh") {
    noise(ac, { dur: 0.55, peak: 0.12 * quiet, when: now, hp: 400, lp: 2800 });
    sweep(ac, { f0: 420, f1: 160, dur: 0.4, type: "sawtooth", peak: 0.06 * quiet, when: now });
  } else if (name === "swish") {
    noise(ac, { dur: 0.22, peak: 0.07, when: now, hp: 1200, lp: 5000 });
    tone(ac, { freq: 880, dur: 0.16, type: "sine", peak: 0.04, when: now });
  } else if (name === "bounce" || name === "lab-bounce") {
    tone(ac, { freq: 140, dur: 0.09, type: "triangle", peak: 0.06 * quiet, when: now });
  } else if (name === "cheer" || name === "lab-cheer") {
    playCrowdCheer(ac, { lab, duration: 3 });
  } else if (name === "miss" || name === "lab-miss") {
    playCrowdMiss(ac, { lab, duration: lab ? 1.2 : 1.8 });
  } else if (name === "crew") {
    noise(ac, { dur: 0.18, peak: 0.04, when: now, hp: 120, lp: 700 });
  } else if (name === "bonk") {
    tone(ac, { freq: 90, dur: 0.16, type: "triangle", peak: 0.08, when: now });
    tone(ac, { freq: 700, dur: 0.08, type: "square", peak: 0.03, when: now });
  } else if (name === "tracks" || name === "lab-tracks") {
    noise(ac, { dur: 1.35, peak: 0.12 * quiet, when: now, hp: 40, lp: 480, color: "brown" });
    tone(ac, { freq: 62, dur: 0.9, type: "triangle", peak: 0.07 * quiet, when: now });
    playSample(ac, "engineLow", { when: now, peak: 0.28 * quiet, rate: 0.78 });
  } else if (name === "hatch" || name === "lab-hatch") {
    playHatch(ac, quiet, now);
  } else if (name === "turret" || name === "lab-turret") {
    playTurret(ac, quiet, now);
  } else if (name === "charge" || name === "lab-charge") {
    sweep(ac, { f0: 120, f1: 560, dur: 0.55, type: "sawtooth", peak: 0.1 * quiet, when: now });
    startChargeLoop(ac, { lab, drone: false });
  } else if (name === "drone-charge" || name === "lab-drone-charge") {
    sweep(ac, { f0: 160, f1: 640, dur: 0.5, type: "sawtooth", peak: 0.09 * quiet, when: now });
    startChargeLoop(ac, { lab, drone: true });
  } else if (name === "blast" || name === "lab-blast") {
    playBlast(ac, quiet, now);
    startThrusterLoop(ac, lab);
  } else if (name === "thruster" || name === "lab-thruster") {
    startThrusterLoop(ac, lab);
  } else if (name === "boom" || name === "lab-boom") {
    stopThruster();
    playBoom(ac, quiet, now);
  } else if (name === "thud" || name === "lab-thud") {
    stopThruster();
    noise(ac, { dur: 0.32, peak: 0.12 * quiet, when: now, hp: 50, lp: 500, color: "brown" });
    tone(ac, { freq: 96, dur: 0.22, type: "triangle", peak: 0.09 * quiet, when: now });
  } else if (name === "zap" || name === "lab-zap") {
    sweep(ac, { f0: 980, f1: 180, dur: 0.34, type: "square", peak: 0.09 * quiet, when: now });
    noise(ac, { dur: 0.22, peak: 0.08 * quiet, when: now, hp: 900, lp: 4200 });
  } else if (name === "smoke" || name === "lab-smoke") {
    noise(ac, { dur: 0.45, peak: 0.08 * quiet, when: now, hp: 160, lp: 1100 });
    tone(ac, { freq: 95, dur: 0.22, type: "sine", peak: 0.05 * quiet, when: now });
  } else if (name === "hum" || name === "lab-hum") {
    startDroneHum(ac, lab);
  } else if (name === "blip" || name === "lab-blip") {
    tone(ac, { freq: lab ? 620 : 740, dur: 0.08, type: "sine", peak: 0.045 * quiet, when: now });
    tone(ac, { freq: lab ? 880 : 980, dur: 0.07, type: "triangle", peak: 0.036 * quiet, when: now + 0.05 });
  } else if (name === "release" || name === "lab-release") {
    tone(ac, { freq: 210, dur: 0.08, type: "square", peak: 0.06 * quiet, when: now });
    noise(ac, { dur: 0.16, peak: 0.08 * quiet, when: now, hp: 350, lp: 2200 });
    stopLoop("charge");
  } else if (name === "cardboard" || name === "lab-cardboard") {
    noise(ac, { dur: 0.14, peak: 0.06 * quiet, when: now, hp: 140, lp: 800 });
    tone(ac, { freq: 160, dur: 0.09, type: "triangle", peak: 0.05 * quiet, when: now });
  } else if (name === "ding" || name === "lab-ding") {
    tone(ac, { freq: lab ? 660 : 784, dur: 0.16, type: "sine", peak: 0.055 * quiet, when: now });
    tone(ac, { freq: lab ? 880 : 988, dur: 0.2, type: "sine", peak: 0.045 * quiet, when: now + 0.1 });
  } else if (name === "fail" || name === "lab-fail") {
    tone(ac, { freq: 240, dur: 0.22, type: "triangle", peak: 0.05 * quiet, when: now });
    tone(ac, { freq: 160, dur: 0.28, type: "sine", peak: 0.04 * quiet, when: now + 0.12 });
  }
}
