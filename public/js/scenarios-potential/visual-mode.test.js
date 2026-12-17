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

test("default visual mode is scenario Cave", () => {
  const prefs = loadVisualPrefs(memoryStore());
  assert.equal(prefs.mode, "scenario");
  assert.equal(prefs.scenario, "cave");
});

test("ready scenarios are Cave, Slingshot, and Dam", () => {
  const ids = PERSONIFIED_SCENARIOS.map((item) => item.id);
  assert.deepEqual(ids, ["cave", "slingshot", "dam"]);
  assert.equal(PERSONIFIED_SCENARIOS.every((item) => item.ready), true);
});

test("3.3 visual prefs use a dedicated storage key", () => {
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:3-3");
  const store = memoryStore();
  saveVisualPrefs({ mode: "classic", scenario: "dam", muted: true, volume: 0.2 }, store);
  const prefs = loadVisualPrefs(store);
  assert.equal(prefs.mode, "classic");
  assert.equal(prefs.scenario, "dam");
});

test("visual-mode markup lists Scenario, Classic / FBD, Story, and three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, /Classic \/ FBD/);
  assert.match(html, /data-visual-mode="story"/);
  assert.match(html, />Cave</);
  assert.match(html, />Slingshot</);
  assert.match(html, />Dam</);
});

test("3.3 lab page hosts visual mode and scenario extras", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const pages = readFileSync(join(here, "../platform/pages.js"), "utf8");
  const start = pages.indexOf("export function sim33Page");
  const src = pages.slice(start);
  assert.match(src, /id="visual-mode-host"/);
  assert.match(src, /id="scenario-extras"/);
  assert.match(src, /id="axis-canvas"/);
});
