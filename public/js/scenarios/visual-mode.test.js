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

test("default visual mode is scenario basketball", () => {
  const prefs = loadVisualPrefs(memoryStore());
  assert.equal(prefs.mode, "scenario");
  assert.equal(prefs.scenario, "basketball");
  assert.equal(prefs.muted, false);
});

test("ready scenarios include basketball, missile, and drone", () => {
  const ids = PERSONIFIED_SCENARIOS.map((item) => item.id);
  assert.deepEqual(ids, ["basketball", "missile", "drone"]);
  assert.equal(PERSONIFIED_SCENARIOS.every((item) => item.ready), true);
});

test("drone prefs persist when the scenario is ready", () => {
  const store = memoryStore();
  saveVisualPrefs({ mode: "scenario", scenario: "drone", muted: false, volume: 0.5 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.scenario, "drone");
});

test("missile prefs persist when the scenario is ready", () => {
  const store = memoryStore();
  saveVisualPrefs({ mode: "scenario", scenario: "missile", muted: false, volume: 0.4 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.scenario, "missile");
});

test("visual prefs persist the selected scenario across mode changes", () => {
  const store = memoryStore();
  saveVisualPrefs({ mode: "classic", scenario: "basketball", muted: true, volume: 0.2 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "basketball");
  assert.equal(prefs.muted, true);
  assert.equal(prefs.volume, 0.2);
  assert.match(store.getItem(VISUAL_MODE_KEY), /basketball/);
});

test("visual-mode markup lists Scenario, Classic, Story, and the three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, /Classic \/ FBD/);
  assert.match(html, /data-visual-mode="story"/);
  assert.match(html, /Basketball/);
  assert.match(html, />Missile</);
  assert.match(html, />Drone</);
  assert.equal(html.includes("Drone (soon)"), false);
  assert.equal(html.includes(" disabled"), false);
});

test("story visual is a persisted canvas mode labeled Facility rails", () => {
  const store = memoryStore();
  saveVisualPrefs({ mode: "story", scenario: "basketball", muted: false, volume: 0.5 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "story");
  const html = visualModeMarkup(prefs);
  assert.match(html, /Facility rails/);
  assert.equal(html.includes("visual-story-label\" hidden"), false);
});

test("scene audio uses a speaker icon that mutes, not a Mute checkbox", () => {
  const html = visualModeMarkup();
  assert.match(html, /id="scenario-mute"/);
  assert.match(html, /aria-label="Mute scene audio"/);
  assert.match(html, /class="visual-audio-icon"/);
  assert.match(html, /aria-label="Scene volume"/);
  assert.equal(html.includes("type=\"checkbox\""), false);
  assert.equal(/<span>Mute<\/span>/.test(html), false);
  const muted = visualModeMarkup({ mode: "scenario", scenario: "basketball", muted: true, volume: 0.4 });
  assert.match(muted, /aria-label="Unmute scene audio"/);
  assert.match(muted, /aria-pressed="true"/);
});

test("1.5 page hosts the visual-mode bar and scenario stylesheet", () => {
  const html = fs.readFileSync(new URL("../../projectile.html", import.meta.url), "utf8");
  assert.match(html, /id="visual-mode-host"/);
  assert.match(html, /\/css\/scenarios\.css/);
});
