import assert from "node:assert/strict";
import fs from "node:fs";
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

test("default visual mode is scenario school hallway", () => {
  const prefs = loadVisualPrefs(memoryStore());
  assert.equal(prefs.mode, "scenario");
  assert.equal(prefs.scenario, "hallway");
  assert.equal(prefs.muted, false);
});

test("ready scenarios are hallway, robot, and train", () => {
  const ids = PERSONIFIED_SCENARIOS.map((item) => item.id);
  assert.deepEqual(ids, ["hallway", "robot", "train"]);
  assert.equal(PERSONIFIED_SCENARIOS.every((item) => item.ready), true);
});

test("1.1 visual prefs use a dedicated storage key", () => {
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:1-1");
  const store = memoryStore();
  saveVisualPrefs({ mode: "classic", scenario: "train", muted: true, volume: 0.2 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "train");
  assert.equal(prefs.muted, true);
  assert.match(store.getItem(VISUAL_MODE_KEY), /train/);
});

test("scenario selection persists when switching visual modes", () => {
  const store = memoryStore();
  saveVisualPrefs({ mode: "scenario", scenario: "robot", muted: false, volume: 0.5 }, store);
  saveVisualPrefs({ mode: "classic", scenario: "robot", muted: false, volume: 0.5 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "robot");
});

test("visual-mode markup lists Scenario, Classic, Story, and the three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, />Classic</);
  assert.match(html, /data-visual-mode="story"/);
  assert.match(html, /School Hallway/);
  assert.match(html, /Delivery Robot/);
  assert.match(html, /Train Navigation/);
  assert.equal(html.includes(" (soon)"), false);
});

test("story visual is a persisted canvas mode labeled Facility corridor", () => {
  const store = memoryStore();
  saveVisualPrefs({ mode: "story", scenario: "hallway", muted: false, volume: 0.5 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "story");
  const html = visualModeMarkup(prefs);
  assert.match(html, /Facility corridor/);
  assert.equal(html.includes("visual-story-label\" hidden"), false);
});

test("1.1 page hosts the visual-mode bar, story panel, and scenario stylesheet", () => {
  const pages = fs.readFileSync(new URL("../platform/pages.js", import.meta.url), "utf8");
  const index = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.match(pages, /id="visual-mode-host"/);
  assert.match(pages, /labTablist\(\{ story: true \}\)/);
  assert.match(pages, /id="panel-story"/);
  assert.match(index, /\/css\/scenarios\.css/);
});
