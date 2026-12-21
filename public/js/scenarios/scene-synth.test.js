import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createSceneSynth } from "./scene-synth.js";
import {
  hushRelativeSceneAudio,
  playRelativeSceneSound,
  setRelativeSceneAmbience,
  setRelativeSceneMuted,
  setRelativeSceneVolume,
  syncRelativeSceneLoop,
  unlockRelativeSceneAudio,
} from "../scenarios-relative/audio.js";
import {
  hushCmSceneAudio,
  playCmSceneSound,
  setCmSceneAmbience,
  setCmSceneMuted,
  syncCmSceneLoop,
  unlockCmSceneAudio,
} from "../scenarios-cm/audio.js";
import {
  hushPotentialSceneAudio,
  playPotentialSceneSound,
  setPotentialSceneAmbience,
  syncPotentialSceneAudio,
  unlockPotentialSceneAudio,
} from "../scenarios-potential/audio.js";
import {
  hushEnergySceneAudio,
  playEnergySceneSound,
  setEnergySceneAmbience,
  syncEnergySceneLoop,
  unlockEnergySceneAudio,
} from "../scenarios-energy/audio.js";

const here = dirname(fileURLToPath(import.meta.url));

function read(rel) {
  return readFileSync(join(here, rel), "utf8");
}

test("scene synth stays silent without Web Audio and tracks mute/volume", () => {
  const synth = createSceneSynth({ defaultVolume: 0.4 });
  assert.equal(synth.unlocked, false);
  assert.equal(synth.muted, false);
  assert.equal(synth.volume, 0.4);
  synth.setVolume(1.4);
  assert.equal(synth.volume, 1);
  synth.setMuted(true);
  assert.equal(synth.muted, true);
  synth.unlock();
  assert.equal(synth.live(), null);
});

test("1.4 / 2.1 / 3.3 / 3.4 scene sounds do not throw without Web Audio", () => {
  unlockRelativeSceneAudio();
  unlockCmSceneAudio();
  unlockPotentialSceneAudio();
  unlockEnergySceneAudio();
  assert.doesNotThrow(() => {
    setRelativeSceneMuted(false);
    setRelativeSceneVolume(0.4);
    setRelativeSceneAmbience("airport");
    playRelativeSceneSound("horn");
    playRelativeSceneSound("dock");
    playRelativeSceneSound("beep");
    playRelativeSceneSound("step");
    playRelativeSceneSound("grade-ok");
    syncRelativeSceneLoop("ferry", { playing: true, snap: { world: { vBSx: 3, vBSy: 1 } } });
    hushRelativeSceneAudio();

    setCmSceneMuted(false);
    setCmSceneAmbience("booster");
    playCmSceneSound("hiss");
    playCmSceneSound("clack");
    playCmSceneSound("oar");
    syncCmSceneLoop("skatepark", { playing: true, snap: { A: { v: 2 }, B: { v: -1 }, vCM: 0.5 } });
    hushCmSceneAudio();

    setPotentialSceneAmbience("cave");
    playPotentialSceneSound("stone");
    playPotentialSceneSound("twang");
    playPotentialSceneSound("sluice");
    syncPotentialSceneAudio("slingshot", { playing: true, live: { height: 4, x: -0.2 } });
    hushPotentialSceneAudio();

    setEnergySceneAmbience("coaster");
    playEnergySceneSound("whoosh");
    playEnergySceneSound("twang");
    playEnergySceneSound("thud");
    syncEnergySceneLoop("sled", { playing: true, snap: { alongV: 3, x: 0.4, mu: 0.2 } });
    hushEnergySceneAudio();
  });
});

test("labs that lacked scene audio now unlock, loop, mute, and hush", () => {
  const relative = read("../simulations/relative-motion.js");
  assert.match(relative, /setRelativeSceneAmbience/);
  assert.match(relative, /syncRelativeSceneLoop/);
  assert.match(relative, /unlockRelativeSceneAudio\(\)/);
  assert.match(relative, /hushRelativeSceneAudio\(\)/);
  assert.match(relative, /playRelativeSceneSound\("horn"\)/);
  assert.match(relative, /pointerdown[\s\S]*unlockRelativeSceneAudio/);

  const cm = read("../simulations/systems-cm.js");
  assert.match(cm, /setCmSceneAmbience/);
  assert.match(cm, /syncCmSceneLoop/);
  assert.match(cm, /unlockCmSceneAudio\(\)/);
  assert.match(cm, /hushCmSceneAudio\(\)/);
  assert.match(cm, /setCmSceneMuted\(visualPrefs\.muted\)/);
  assert.match(cm, /pointerdown[\s\S]*unlockCmSceneAudio/);

  const potential = read("../simulations/potential-energy.js");
  assert.match(potential, /setPotentialSceneAmbience/);
  assert.match(potential, /syncPotentialSceneAudio/);
  assert.match(potential, /playPotentialSceneSound\("twang"\)/);
  assert.match(potential, /hushPotentialSceneAudio\(\)/);
  assert.match(potential, /pointerdown[\s\S]*unlockPotentialSceneAudio/);

  const energy = read("../simulations/conservation-energy.js");
  assert.match(energy, /setEnergySceneAmbience/);
  assert.match(energy, /syncEnergySceneLoop/);
  assert.match(energy, /unlockEnergySceneAudio\(\)/);
  assert.match(energy, /hushEnergySceneAudio\(\)/);
  assert.match(energy, /pointerdown[\s\S]*unlockEnergySceneAudio/);
});

test("earlier labs still keep their scene audio modules", () => {
  assert.match(read("../simulations/vectors-1d.js"), /unlockMotionAudio/);
  assert.match(read("../simulations/motion-1d.js"), /syncMotionSceneLoop/);
  assert.match(read("../simulations/representing-motion.js"), /syncRepresentSceneLoop/);
  assert.match(read("../app.js"), /unlockScenarioAudio/);
});
