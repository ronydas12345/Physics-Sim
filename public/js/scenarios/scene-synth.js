/**
 * Shared Web Audio helpers for illustrated labs.
 * First playback waits for a user gesture. Mute / volume live in prefs.
 */

export function createSceneSynth({ defaultVolume = 0.5, samples = {} } = {}) {
  let ctx = null;
  let unlocked = false;
  let muted = false;
  let volume = defaultVolume;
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

  function prefetch() {
    if (prefetchStarted || typeof fetch !== "function") return;
    prefetchStarted = true;
    Object.entries(samples).forEach(([key, url]) => {
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (buf) sampleRaw.set(key, buf);
        })
        .catch(() => {});
    });
  }

  function decode(ac) {
    if (!ac) return;
    sampleRaw.forEach((raw, key) => {
      sampleRaw.delete(key);
      ac.decodeAudioData(raw.slice(0))
        .then((buf) => sampleBuf.set(key, buf))
        .catch(() => {});
    });
  }

  function live() {
    const ac = audio();
    if (!ac || muted || !unlocked) return null;
    if (ac.state === "suspended") ac.resume();
    decode(ac);
    return ac;
  }

  function setMuted(next) {
    muted = Boolean(next);
  }

  function setVolume(next) {
    volume = Math.max(0, Math.min(1, Number(next) || 0));
  }

  function unlock() {
    const ac = audio();
    if (!ac) return;
    unlocked = true;
    prefetch();
    decode(ac);
    if (ac.state === "suspended") ac.resume();
  }

  function tone(ac, { freq, dur, type = "sine", peak = 0.04, when, slide } = {}) {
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

  function noise(ac, { dur, peak, when, hp = 400, lp = 1800 } = {}) {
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

  function playSample(ac, key, { when, peak = 0.16, rate = 1, loop = false } = {}) {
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
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * volume), now + 0.35);
    src.connect(high);
    high.connect(low);
    low.connect(g);
    g.connect(ac.destination);
    src.start(now);
    return (t) => {
      try {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        src.stop(t + 0.22);
      } catch {
        src.stop();
      }
    };
  }

  function startOscLoop(ac, { type = "sawtooth", freq = 70, peak = 0.02, lp = 700, sample, samplePeak = 0.06, sampleRate = 0.85 } = {}) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lp;
    const g = ac.createGain();
    g.gain.value = 0.0001;
    osc.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    osc.start();
    const sampleNode = sample
      ? playSample(ac, sample, { when: ac.currentTime, peak: samplePeak, rate: sampleRate, loop: true })
      : null;
    const stop = () => {
      try {
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.08);
        osc.stop(ac.currentTime + 0.12);
        sampleNode?.src.stop();
      } catch {
        try {
          osc.stop();
        } catch {
          /* already stopped */
        }
        try {
          sampleNode?.src.stop();
        } catch {
          /* already stopped */
        }
      }
    };
    stop.osc = osc;
    stop.gain = g;
    stop.filter = filter;
    void peak;
    return stop;
  }

  return {
    audio,
    live,
    setMuted,
    setVolume,
    unlock,
    prefetch,
    tone,
    noise,
    playSample,
    startNoiseLoop,
    startOscLoop,
    prefs() {
      return { muted, volume, unlocked };
    },
    get volume() {
      return volume;
    },
    get muted() {
      return muted;
    },
    get unlocked() {
      return unlocked;
    },
  };
}
