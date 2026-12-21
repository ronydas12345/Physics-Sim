import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadVisualPrefs, PERSONIFIED_SCENARIOS, saveVisualPrefs, visualModeMarkup, VISUAL_MODE_KEY } from "./visual-mode.js";

function memoryStore(seed = {}) {
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
  };
}

test("default visual mode is scenario Coaster Crest", () => {
  const prefs = loadVisualPrefs(memoryStore());
  assert.equal(prefs.mode, "scenario");
  assert.equal(prefs.scenario, "coaster");
});

test("ready scenarios are Coaster Crest, Spacesuit Swing, and Orbital Carrier Catapult", () => {
  const ids = PERSONIFIED_SCENARIOS.map((item) => item.id);
  assert.deepEqual(ids, ["coaster", "pendulum", "sled"]);
  assert.equal(PERSONIFIED_SCENARIOS[1].label, "Spacesuit Swing");
  assert.equal(PERSONIFIED_SCENARIOS[2].label, "Orbital Carrier Catapult");
  assert.equal(PERSONIFIED_SCENARIOS.every((item) => item.ready), true);
});

test("3.4 visual prefs use a dedicated storage key", () => {
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:3-4");
  const store = memoryStore();
  saveVisualPrefs({ mode: "classic", scenario: "sled", muted: true, volume: 0.2 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "sled");
});

test("visual-mode markup lists Scenario, Classic, and three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, /data-visual-mode="classic"/);
  assert.match(html, />Coaster Crest</);
  assert.match(html, />Spacesuit Swing</);
  assert.match(html, />Orbital Carrier Catapult</);
});

test("3.4 lab page hosts visual mode and energy inspector", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const pages = readFileSync(join(here, "../platform/pages.js"), "utf8");
  const start = pages.indexOf("export function sim34Page");
  const src = pages.slice(start);
  assert.match(src, /id="visual-mode-host"/);
  assert.match(src, /id="axis-canvas"/);
  assert.match(src, /id="energy-meter"/);
  assert.match(src, /id="arena-score"/);
  assert.match(src, /data-model="coaster"/);
  assert.match(src, /data-model="pendulum"/);
  assert.match(src, /data-model="sled"/);
  assert.match(src, /Spacesuit Swing/);
  assert.match(src, /Orbital Carrier Catapult/);
  assert.match(src, /id="camera-host"/);
  assert.match(src, /cameraModeControls\(1\)/);
});
