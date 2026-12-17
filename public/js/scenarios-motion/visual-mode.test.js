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

test("default visual mode is scenario vehicle testing", () => {
  const prefs = loadVisualPrefs(memoryStore());
  assert.equal(prefs.mode, "scenario");
  assert.equal(prefs.scenario, "vehicle");
  assert.equal(prefs.muted, false);
});

test("ready scenarios are vehicle, hockey, and coaster", () => {
  const ids = PERSONIFIED_SCENARIOS.map((item) => item.id);
  assert.deepEqual(ids, ["vehicle", "hockey", "coaster"]);
  assert.equal(PERSONIFIED_SCENARIOS.every((item) => item.ready), true);
});

test("1.2 visual prefs use a dedicated storage key", () => {
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:1-2");
  const store = memoryStore();
  saveVisualPrefs({ mode: "classic", scenario: "hockey", muted: true, volume: 0.2 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "hockey");
  assert.equal(prefs.muted, true);
});

test("visual-mode markup lists Scenario, Classic / FBD, Story, and three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, /Classic \/ FBD/);
  assert.match(html, /data-visual-mode="story"/);
  assert.match(html, /Racer Test/);
  assert.match(html, /Hockey Rink/);
  assert.match(html, /Roller Coaster Testing/);
});

test("1.2 page hosts the visual-mode bar, story panel, and scenario stylesheet", () => {
  const pages = fs.readFileSync(new URL("../platform/pages.js", import.meta.url), "utf8");
  const index = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const start = pages.indexOf("export function sim12Page");
  const next = pages.indexOf("export function", start + 1);
  const src = pages.slice(start, next === -1 ? undefined : next);
  assert.match(src, /id="visual-mode-host"/);
  assert.match(src, /labTablist\(\{ story: true \}\)/);
  assert.match(src, /id="panel-story"/);
  assert.match(index, /\/css\/scenarios\.css/);
});
