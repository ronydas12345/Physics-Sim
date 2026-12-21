import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PERSONIFIED_SCENARIOS, VISUAL_MODE_KEY, visualModeMarkup } from "./visual-mode.js";

const here = dirname(fileURLToPath(import.meta.url));

test("ready 2.3 scenarios are Coupler, Lander, and Dock-Fender", () => {
  assert.deepEqual(PERSONIFIED_SCENARIOS.map((item) => item.id), ["coupler", "lander", "dock"]);
  assert.equal(PERSONIFIED_SCENARIOS[0].label, "Coupler Tow-Bar Test");
  assert.equal(PERSONIFIED_SCENARIOS[1].label, "Orbital Mass & Lander Pair");
  assert.equal(PERSONIFIED_SCENARIOS[2].label, "Dock-Fender Impact Rig");
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:2-3");
});

test("visual-mode markup lists Scenario, Classic, and three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, />Coupler Tow-Bar Test</);
  assert.match(html, />Orbital Mass & Lander Pair</);
  assert.match(html, />Dock-Fender Impact Rig</);
});

test("2.3 lab page hosts visual mode, 1.5 camera, and dual FBDs", () => {
  const pages = readFileSync(join(here, "../platform/pages.js"), "utf8");
  const start = pages.indexOf("export function sim23Page");
  const src = pages.slice(start, pages.indexOf("export function", start + 1));
  assert.match(src, /id="visual-mode-host"/);
  assert.match(src, /id="fbd-a"/);
  assert.match(src, /id="fbd-b"/);
  assert.match(src, /id="g-input"/);
  assert.match(src, /cameraModeControls\(1\)/);
  assert.doesNotMatch(src, /cameraModeControls\(2\)/);
});
