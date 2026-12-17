import assert from "node:assert/strict";
import test from "node:test";
import { DIR_CUE_X, RLAYER, TELEMETRY, TRACK_MARGIN } from "./draw.js";
import { TRACK_DOMAIN } from "./worlds.js";

test("1.3 HUD anti-collision constants keep the direction cue clear of telemetry", () => {
  assert.equal(TELEMETRY.x, 16);
  assert.equal(TELEMETRY.x + TELEMETRY.w, 230);
  assert.ok(DIR_CUE_X >= 242);
  assert.equal(TRACK_MARGIN, 70);
});

test("telemetry card height grows with extra rows instead of clipping the last line", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("./draw.js", import.meta.url), "utf8");
  assert.match(src, /headerHeight \+ lines\.length \* lineHeight \+ 14/);
  assert.equal(src.includes("Math.min(TELEMETRY.h"), false);
});

test("1.3 parallax factors match the four-layer spec", () => {
  assert.equal(RLAYER.SKY, 0.08);
  assert.equal(RLAYER.MID, 0.22);
  assert.equal(RLAYER.NEAR, 0.45);
  assert.equal(RLAYER.FORE, 0);
});

test("track domain covers a 50 m championship lane", () => {
  assert.equal(TRACK_DOMAIN.min, 0);
  assert.equal(TRACK_DOMAIN.max, 50);
});
