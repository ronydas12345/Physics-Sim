import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { playScenarioSound, unlockScenarioAudio } from "./audio.js";

const sfxDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../sfx");

const samples = [
  "doorOpen_000.ogg",
  "doorOpen_001.ogg",
  "impactMetal_000.ogg",
  "impactMetal_003.ogg",
  "explosionCrunch_004.ogg",
  "lowFrequency_explosion_000.ogg",
  "thrusterFire_000.ogg",
  "spaceEngineLarge_000.ogg",
  "spaceEngineLow_000.ogg",
  "engineCircular_000.ogg",
  "forceField_000.ogg",
];

test("Kenney CC0 sci-fi samples ship with the lab", () => {
  for (const name of samples) {
    const file = path.join(sfxDir, name);
    assert.ok(fs.existsSync(file), name);
    assert.ok(fs.statSync(file).size > 1000, name);
  }
});

test("playScenarioSound does not throw without Web Audio", () => {
  unlockScenarioAudio();
  assert.doesNotThrow(() => {
    playScenarioSound("hatch");
    playScenarioSound("turret");
    playScenarioSound("charge");
    playScenarioSound("blast");
    playScenarioSound("boom");
    playScenarioSound("thruster-stop");
  });
});
