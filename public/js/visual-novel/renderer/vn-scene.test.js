import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { OVERSCAN_PX } from "../../scenarios/layers.js";
import {
  CAMERA_BEZIER,
  CAMERA_MAX,
  CAMERA_MIN,
  CAMERA_MS,
  CHARACTER_HEIGHT,
  MOON_RADIUS,
  ORIGIN_CAMERA_X,
  SPEAKER_STATIONS,
  STORY_LAYER,
  STORY_OVERSCAN,
  clampCameraX,
  createStoryCamera,
  cubicBezierEase,
  layoutStoryScene,
  retargetCamera,
  speakerWorldX,
  stepCamera,
  storyLayerShift,
} from "./vn-scene.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(join(HERE, "vn-scene.js"), "utf8");
const CSS = readFileSync(join(HERE, "../../../css/vn.css"), "utf8");
const BG = readFileSync(join(HERE, "backgrounds.js"), "utf8");
const SCREEN = readFileSync(join(HERE, "vn-screen.js"), "utf8");

test("story parallax planes are 0.15 / 0.38 / 0.75 / 1.00 with ±650px overscan", () => {
  assert.equal(STORY_LAYER.SKY, 0.15);
  assert.equal(STORY_LAYER.MID, 0.38);
  assert.equal(STORY_LAYER.NEAR, 0.75);
  assert.equal(STORY_LAYER.FORE, 1);
  assert.equal(STORY_OVERSCAN, 650);
  assert.equal(OVERSCAN_PX, 650);
});

test("speaker stations and camera clamp match the Incident facility", () => {
  assert.equal(SPEAKER_STATIONS.mara, 40);
  assert.equal(SPEAKER_STATIONS.elias, 240);
  assert.equal(SPEAKER_STATIONS.ops, 420);
  assert.equal(speakerWorldX("mara"), 40);
  assert.equal(speakerWorldX(null), SPEAKER_STATIONS.narrator);
  assert.equal(clampCameraX(-900), CAMERA_MIN);
  assert.equal(clampCameraX(900), CAMERA_MAX);
  assert.equal(CAMERA_MIN, -450);
  assert.equal(CAMERA_MAX, 450);
});

test("layer shift is strictly deltaCameraX and does not use wall-clock time", () => {
  assert.equal(storyLayerShift(ORIGIN_CAMERA_X, STORY_LAYER.SKY), 0);
  assert.equal(storyLayerShift(100, STORY_LAYER.SKY), -15);
  assert.equal(storyLayerShift(100, STORY_LAYER.MID), -38);
  assert.equal(storyLayerShift(100, STORY_LAYER.NEAR), -75);
  assert.equal(storyLayerShift(100, STORY_LAYER.FORE), -100);
  assert.doesNotMatch(SRC, /storyLayerShift\([^)]*Date\.now/);
  assert.doesNotMatch(SRC, /driftX\(/);
});

test("camera eases with cubic-bezier(0.22, 1, 0.36, 1) over 550ms", () => {
  assert.deepEqual([...CAMERA_BEZIER], [0.22, 1, 0.36, 1]);
  assert.equal(CAMERA_MS, 550);
  assert.equal(cubicBezierEase(0), 0);
  assert.equal(cubicBezierEase(1), 1);
  assert.ok(cubicBezierEase(0.4) > 0.4);
  const cam = createStoryCamera();
  retargetCamera(cam, "elias", 0);
  assert.equal(cam.to, 240);
  stepCamera(cam, 0);
  assert.ok(Math.abs(cam.x - ORIGIN_CAMERA_X) < 1e-6);
  stepCamera(cam, 275);
  assert.ok(cam.x > ORIGIN_CAMERA_X);
  assert.ok(cam.x < 240);
  stepCamera(cam, 550);
  assert.equal(cam.x, 240);
  retargetCamera(cam, "mara", 800, { snap: true });
  assert.equal(cam.x, 40);
});

test("moon is a true circle of radius 20, never an oval ellipse", () => {
  assert.equal(MOON_RADIUS, 20);
  assert.match(SRC, /function drawCircularMoon/);
  assert.match(SRC, /ctx\.arc\(cx, cy, r, 0, Math\.PI \* 2\)/);
  assert.match(SRC, /#f3ead8/);
  const moonFn = SRC.slice(SRC.indexOf("function drawCircularMoon"), SRC.indexOf("function drawFarRidge"));
  assert.doesNotMatch(moonFn, /ctx\.ellipse/);
  assert.doesNotMatch(CSS, /radial-gradient\(28% 22%/);
});

test("Incident layout fills dusk sky, bunker, rails, and soil above the dialogue", () => {
  const layout = layoutStoryScene(1000, 500);
  assert.equal(layout.originX, 500);
  assert.equal(layout.moonX, 780);
  assert.equal(layout.moonY, 80);
  assert.equal(layout.moonR, 20);
  assert.equal(layout.groundTopY, 370);
  assert.equal(layout.soilY, 425);
  assert.equal(layout.horizonY, 280);
  assert.equal(CHARACTER_HEIGHT, 32);
  assert.match(SRC, /earth-bermed|drawBunker|blast/i);
  assert.match(SRC, /#eab308/);
  assert.match(SRC, /#0f172a/);
  assert.match(SRC, /2\.2/);
  assert.match(SRC, /#5c4938/);
  assert.match(SRC, /#423326/);
  assert.match(SRC, /function drawFence/);
  assert.match(SRC, /function drawBlastBay/);
  assert.match(SRC, /function drawBunker/);
  assert.match(SRC, /function drawTrack/);
  assert.match(SRC, /BAY0_WORLD/);
  assert.match(SRC, /#1e334d/);
  assert.match(SRC, /#9db7cc/);
});

test("canvas markup replaces CSS placeholder blocks and keeps the talking sprite visible", () => {
  assert.match(BG, /data-vn-scene-canvas/);
  assert.match(BG, /data-canvas="on"/);
  assert.match(CSS, /is-canvas-scene/);
  assert.match(CSS, /vn-scene-canvas/);
  assert.match(CSS, /\.vn-screen\.is-canvas-scene \.vn-actor\.is-speaking/);
  assert.match(CSS, /\.vn-screen\.is-canvas-scene \.vn-stage \.vn-sprite/);
  assert.doesNotMatch(CSS, /\.vn-screen\.is-canvas-scene \.vn-stage \{\s*display:\s*none/);
  assert.match(SCREEN, /mountStoryScene/);
  assert.match(SCREEN, /syncStoryScene/);
  assert.match(SCREEN, /is-canvas-scene/);
  assert.doesNotMatch(SRC, /ctx\.filter/);
});
