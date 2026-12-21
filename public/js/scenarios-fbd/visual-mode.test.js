import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PERSONIFIED_SCENARIOS, VISUAL_MODE_KEY, visualModeMarkup } from "./visual-mode.js";

const here = dirname(fileURLToPath(import.meta.url));

test("ready 2.2 scenarios are VEX Clawbot, Maglev Train, and Gym Mats", () => {
  assert.deepEqual(PERSONIFIED_SCENARIOS.map((item) => item.id), ["clawbot", "maglev", "gym"]);
  assert.equal(PERSONIFIED_SCENARIOS[0].label, "VEX Clawbot");
  assert.equal(PERSONIFIED_SCENARIOS[1].label, "Maglev Train");
  assert.equal(PERSONIFIED_SCENARIOS[2].label, "Gym Mats");
  assert.equal(VISUAL_MODE_KEY, "ap1-visual-mode:2-2");
});

test("visual-mode markup lists Scenario, Classic, and three scenarios", () => {
  const html = visualModeMarkup();
  assert.match(html, /data-visual-mode="scenario"/);
  assert.match(html, />VEX Clawbot</);
  assert.match(html, />Maglev Train</);
  assert.match(html, />Gym Mats</);
});

test("2.2 lab page hosts visual mode, camera, and FBD", () => {
  const pages = readFileSync(join(here, "../platform/pages.js"), "utf8");
  const start = pages.indexOf("export function sim22Page");
  const src = pages.slice(start);
  assert.match(src, /id="visual-mode-host"/);
  assert.match(src, /id="fbd-canvas"/);
  assert.match(src, /cameraModeControls\(1\)/);
});
