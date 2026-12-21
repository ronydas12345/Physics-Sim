import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  PERSONIFIED_SCENARIOS,
  VISUAL_MODE_KEY,
  loadVisualPrefs,
  saveVisualPrefs,
  visualModeMarkup,
} from "./visual-mode.js";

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

test("default visual mode is scenario Booster Separation", () => {
  const prefs = loadVisualPrefs(memoryStore());
  assert.equal(prefs.mode, "scenario");
  assert.equal(prefs.scenario, "booster");
});

test("ready reskins are Booster Separation, Skatepark Grind, and Crew Regatta", () => {
  const ids = PERSONIFIED_SCENARIOS.map((item) => item.id);
  assert.deepEqual(ids, ["booster", "skatepark", "regatta"]);
  assert.equal(PERSONIFIED_SCENARIOS.every((item) => item.ready), true);
});

test("2.1 visual prefs use a dedicated storage key", () => {
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:2-1");
  const store = memoryStore();
  saveVisualPrefs({ mode: "classic", scenario: "skatepark", muted: true, volume: 0.2 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "skatepark");
  assert.equal(prefs.muted, true);
});

test("retired 2.1 scene ids fall back to Booster Separation", () => {
  const store = memoryStore();
  saveVisualPrefs({ mode: "scenario", scenario: "rail", muted: false, volume: 0.5 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.scenario, "booster");
});

test("story mode is not a 2.1 visual option", () => {
  const store = memoryStore();
  saveVisualPrefs({ mode: "story", scenario: "booster", muted: false, volume: 0.5 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "scenario");
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, />Classic</);
  assert.equal(html.includes("data-visual-mode=\"story\""), false);
  assert.match(html, /Booster Separation/);
  assert.match(html, /Skatepark Grind/);
  assert.match(html, /Crew Regatta/);
});

test("2.1 page hosts the visual-mode bar and scenario stylesheet", () => {
  const pages = fs.readFileSync(new URL("../platform/pages.js", import.meta.url), "utf8");
  const index = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const start = pages.indexOf("export function sim21Page");
  const end = pages.indexOf("export function sim22Page");
  const src = pages.slice(start, end);
  assert.match(src, /id="visual-mode-host"/);
  assert.match(index, /\/css\/scenarios\.css/);
});
