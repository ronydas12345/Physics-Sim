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

test("default visual mode is scenario Airport Walkway", () => {
  const prefs = loadVisualPrefs(memoryStore());
  assert.equal(prefs.mode, "scenario");
  assert.equal(prefs.scenario, "airport");
});

test("ready scenarios are airport, ferry, and docking", () => {
  const ids = PERSONIFIED_SCENARIOS.map((item) => item.id);
  assert.deepEqual(ids, ["airport", "ferry", "docking"]);
  assert.equal(PERSONIFIED_SCENARIOS.every((item) => item.ready), true);
});

test("1.4 visual prefs use a dedicated storage key", () => {
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:1-4");
  const store = memoryStore();
  saveVisualPrefs({ mode: "classic", scenario: "ferry", muted: true, volume: 0.2 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "ferry");
});

test("visual-mode markup lists Scenario, Classic / FBD, Story, and three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, /Classic \/ FBD/);
  assert.match(html, /data-visual-mode="story"/);
  assert.match(html, /Airport Walkway/);
  assert.match(html, /River Ferry/);
  assert.match(html, /Docking Bay/);
});

test("1.4 lab page hosts visual mode, observer frames, and no planet chips", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const pages = readFileSync(join(here, "../platform/pages.js"), "utf8");
  const start = pages.indexOf("export function sim14Page");
  const end = pages.indexOf("export function sim21Page");
  const src = pages.slice(start, end);
  assert.match(src, /id="visual-mode-host"/);
  assert.match(src, /Observer Reference Frame/);
  assert.match(src, /labTablist\(\{ story: true \}\)/);
  assert.doesNotMatch(src, /planet-chips/);
  assert.doesNotMatch(src, /planetPresetControls/);
  assert.match(src, /graph-at/);
  assert.match(src, /data-level="4"/);
  assert.match(src, /id="challenge-tiers"/);
  assert.match(src, />Experiments</);
  assert.match(src, /1 · Galilean addition/);
  assert.match(src, /2 · Apparent velocity/);
  assert.match(src, /3 · Velocity triangle/);
  assert.match(src, /4 · Relative closing/);
  assert.doesNotMatch(src, /Challenge tests/);
  assert.doesNotMatch(src, />1 Walkway</);
  assert.doesNotMatch(src, /data-level="3">3 River/);
  assert.match(src, /id="vsgx-input"/);
  assert.match(src, /id="vsgy-input"/);
  assert.match(src, /id="toggle-collision"/);
  assert.match(src, /id="xstation-input"/);
  assert.match(src, /id="xs0-input"/);
  assert.match(src, /id="xf0-input"/);
  assert.match(src, /Allow collision/);
});

test("1.4 classic keeps every scenario test and does not switch visual mode", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(here, "../simulations/relative-motion.js"), "utf8");
  const apply = src.slice(src.indexOf("apply(spec)"), src.indexOf("describeCard"));
  assert.match(src, /generateChallenge\(challengeLevel, Math.random, \{ scenario: sceneId\(\) \}\)/);
  assert.match(src, /generateChallenge\(challengeLevel\)/);
  assert.match(src, /guidedLabContext/);
  assert.match(src, /allowCollision/);
  assert.match(src, /renderClassicScene/);
  assert.doesNotMatch(apply, /visualPrefs\.mode/);
  assert.match(src, /challenge-tiers[\s\S]*illustrated\(\)/);
});
