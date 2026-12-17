import assert from "node:assert/strict";
import test from "node:test";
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

test("default visual mode is scenario Track Meet", () => {
  const prefs = loadVisualPrefs(memoryStore());
  assert.equal(prefs.mode, "scenario");
  assert.equal(prefs.scenario, "track");
  assert.equal(prefs.muted, false);
});

test("ready scenarios are track, lab, and traffic", () => {
  const ids = PERSONIFIED_SCENARIOS.map((item) => item.id);
  assert.deepEqual(ids, ["track", "lab", "traffic"]);
  assert.equal(PERSONIFIED_SCENARIOS.every((item) => item.ready), true);
});

test("1.3 visual prefs use a dedicated storage key", () => {
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:1-3");
  const store = memoryStore();
  saveVisualPrefs({ mode: "classic", scenario: "lab", muted: true, volume: 0.2 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "lab");
  assert.equal(prefs.muted, true);
});

test("visual-mode markup lists Scenario, Classic / FBD, Story, and three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, /Classic \/ FBD/);
  assert.match(html, /data-visual-mode="story"/);
  assert.match(html, /Track Meet/);
  assert.match(html, /Robotics Lab/);
  assert.match(html, /Traffic Monitoring/);
});
