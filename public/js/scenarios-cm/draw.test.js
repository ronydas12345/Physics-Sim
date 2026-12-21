import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createState, liveObjects, motionDiagramSamples, snapshot, stepTo } from "../../../lib/systems1d.js";
import { OVERSCAN_PX } from "../scenarios/layers.js";
import { CM_LAYER, cmMarkerFromSnap, createCmView, layerOpts, worldToX } from "./draw.js";

function read(name) {
  return fs.readFileSync(new URL(name, import.meta.url), "utf8");
}

test("Layer 0 and 1 cache with ±650 px overscan; Layer 2/3 stay live", () => {
  assert.equal(OVERSCAN_PX, 650);
  const draw = read("./draw.js");
  assert.match(draw, /withCachedLayer/);
  assert.match(draw, /extraPx: OVERSCAN_PX/);
  assert.match(draw, /"sky"/);
  assert.match(draw, /"mid"/);
  assert.match(draw, /saturate: MID_SATURATE/);
  const booster = read("./booster.js");
  const skatepark = read("./skatepark.js");
  const regatta = read("./regatta.js");
  for (const src of [booster, regatta]) {
    assert.match(src, /paintCachedBackdrop/);
    assert.match(src, /drawTrack/);
    assert.match(src, /drawActors/);
    assert.doesNotMatch(src, /withCachedLayer\([\s\S]*drawTrack/);
    assert.doesNotMatch(src, /blur:\s*[1-9]/);
  }
  assert.match(skatepark, /paintLoopingBackdrop/);
  assert.match(skatepark, /drawTrack/);
  assert.match(skatepark, /drawActors/);
  assert.doesNotMatch(skatepark, /paintCachedBackdrop/);
  assert.doesNotMatch(skatepark, /withCachedLayer\([\s\S]*drawTrack/);
  assert.doesNotMatch(skatepark, /blur:\s*[1-9]/);
});

test("actors pin ◆ CM to snapshot.xCM, not a visual lerp", () => {
  const src = read("./draw.js");
  assert.match(src, /cmMarkerFromSnap\(snap\)/);
  assert.match(src, /worldToX\(marker\.x, view\)/);
  assert.doesNotMatch(src, /\(snap\.A\.x\s*\+\s*snap\.B\.x\)\s*\/\s*2/);
  const state = createState({
    objects: [
      { id: "A", mass: 1, x: -8, v: 2 },
      { id: "B", mass: 4, x: 8, v: -1 },
    ],
  });
  stepTo(state, 1.5);
  const snap = snapshot(state);
  const marker = cmMarkerFromSnap(snap);
  const view = { originX: 200, scale: 10 };
  assert.equal(worldToX(marker.x, view), worldToX(snap.xCM, view));
  assert.notEqual(worldToX(marker.x, view), worldToX((snap.A.x + snap.B.x) / 2, view));
});

test("parallax entity is the live CM pixel, Layer 2 factor is 0", () => {
  const state = createState();
  const snap = snapshot(state);
  const view = { originX: 120, scale: 8 };
  const opts = layerOpts(view, snap);
  assert.equal(opts.entityX, worldToX(snap.xCM, view));
  assert.equal(opts.centerX, worldToX(0, view));
  assert.equal(opts.extraPx, 650);
  assert.equal(CM_LAYER.TRACK, 0);
});

test("Skatepark CM trail samples come from the motion-diagram history", () => {
  const skatepark = read("./skatepark.js");
  assert.match(skatepark, /drawActors/);
  assert.match(read("./draw.js"), /sample\.xCM/);
  assert.match(read("./draw.js"), /skin\.trail/);
  const state = createState({
    objects: [
      { id: "A", mass: 2, x: -6, v: 3 },
      { id: "B", mass: 2, x: 6, v: -1 },
    ],
  });
  stepTo(state, 2);
  const dots = motionDiagramSamples(state, 0.5);
  assert.ok(dots.length >= 4);
  for (const dot of dots) {
    const M = dot.objects.reduce((sum, obj) => sum + obj.mass, 0);
    const xCM = dot.objects.reduce((sum, obj) => sum + obj.mass * obj.x, 0) / M;
    assert.ok(Math.abs(dot.xCM - xCM) < 1e-9);
  }
});

test("createCmView keeps A, B, and x_CM in the same camera as classic", () => {
  const canvas = { width: 0, height: 0, clientWidth: 960, clientHeight: 440 };
  const state = createState();
  const live = liveObjects(state);
  const snap = snapshot(state);
  const view = createCmView(canvas, live, snap.xCM, { mode: "origin", minSpan: 40 });
  assert.ok(view.layout);
  assert.equal(view.cssW, 960);
  assert.ok(worldToX(snap.A.x, view) > 0);
  assert.ok(worldToX(snap.xCM, view) > 0);
});

test("Booster far plane is docking-style space with Mars at top right", async () => {
  const src = read("./booster.js");
  assert.match(src, /#060913/);
  assert.match(src, /function drawStarfield/);
  assert.match(src, /function drawDetailedOrbitalMars/);
  assert.match(src, /polar ice cap/i);
  assert.match(src, /ctx\.clip\(\)/);
  assert.match(src, /ctx\.scale\(face/);
  assert.match(src, /MARS_CX_INSET/);
  assert.match(src, /STAGE 1/);
  assert.match(src, /visualOnly:\s*true/);
  assert.match(src, /PARTICLE_CAP = 140/);
  assert.match(src, /STAGE_A = Object\.freeze\(\{ w: 96, h: 36 \}\)/);
  assert.match(src, /STAGE_B = Object\.freeze\(\{ w: 88, h: 34 \}\)/);
  assert.doesNotMatch(src, /drawGantry/);
  assert.doesNotMatch(src, /drawDistantStation|drawSolarBlanket/);
  assert.match(src, /r \+ 18/);
  assert.match(src, /Valles Marineris/);
  assert.match(src, /Olympus Mons/);
  assert.doesNotMatch(src, /skyscraper|suburban|oak|conifer/i);
  assert.doesNotMatch(src, /snap\.(A|B|xCM|vCM|aCM|p)\s*=/);
  const { MARS_R, MARS_CX_INSET, MARS_CY, STAGE_A, STAGE_B, PARTICLE_CAP } = await import("./booster.js");
  const W = 960;
  const distCorner = Math.hypot(W - (W - MARS_CX_INSET), 0 - MARS_CY);
  assert.ok(distCorner < MARS_R);
  assert.equal(STAGE_A.w, 96);
  assert.equal(STAGE_B.w, 88);
  assert.equal(PARTICLE_CAP, 140);
});

test("Skatepark far plane uses power lines, not Earth skyscrapers", () => {
  const src = read("./skatepark.js");
  assert.match(src, /#f59e0b/);
  assert.match(src, /globalAlpha = 0\.28/);
  assert.match(src, /drawFloodlight/);
  assert.match(src, /#94a3b8/);
  assert.match(src, /#cbd5e1/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
  assert.doesNotMatch(src, /const rib = 26/);
});

test("Skatepark Layer 0/1 are looping 0.18x / 0.45x OffscreenCanvas tiles", async () => {
  const src = read("./skatepark.js");
  assert.match(src, /SKATE_FAR = 0\.18/);
  assert.match(src, /SKATE_MID = 0\.45/);
  assert.match(src, /TILE_W_FAR = 1200/);
  assert.match(src, /TILE_W_MID = 960/);
  assert.match(src, /ensureLoopTile/);
  assert.match(src, /blitLoopingTiles/);
  assert.match(src, /wrapTileOffset/);
  assert.match(src, /backdropTop/);
  assert.match(src, /backdropBottom/);
  assert.match(src, /drawStairSet/);
  assert.match(src, /drawQuarterPipe/);
  assert.match(src, /drawFunbox/);
  assert.match(src, /drawBowlSpine/);
  assert.match(src, /bezierCurveTo|quadraticCurveTo/);
  assert.match(src, /clipBackdrop/);
  assert.doesNotMatch(src, /CM_LAYER\.SKY/);
  const { SKATE_FAR, SKATE_MID, TILE_W_FAR, TILE_W_MID } = await import("./skatepark.js");
  assert.equal(SKATE_FAR, 0.18);
  assert.equal(SKATE_MID, 0.45);
  assert.equal(TILE_W_FAR, 1200);
  assert.equal(TILE_W_MID, 960);
  assert.equal(CM_LAYER.SKY, 0.15);
  assert.equal(CM_LAYER.MID, 0.38);
});

test("Skatepark plaza fills black bands and keeps the ruler readable", () => {
  const src = read("./skatepark.js");
  assert.match(src, /#475569/);
  assert.match(src, /#3f4b5c/);
  assert.match(src, /#2b3442/);
  assert.match(src, /rgba\(15, 23, 42, 0\.72\)/);
  assert.match(src, /#f1f5f9/);
  assert.match(src, /700 10\.5px IBM Plex Mono/);
  assert.match(src, /drawCopingBracket/);
  assert.match(src, /drawSkater/);
  assert.match(src, /drawDeckPack/);
  const draw = read("./draw.js");
  assert.match(draw, /minShaft = 20/);
  assert.match(draw, /tag\?\.kind === "pill"/);
});

test("Regatta far plane is a tree-lined shoreline with lane buoys", () => {
  const src = read("./regatta.js");
  assert.match(src, /drawShoreTree/);
  assert.match(src, /globalAlpha = 0\.32/);
  assert.match(src, /globalAlpha = 0\.3/);
  assert.match(src, /drawBoathouse/);
  assert.match(src, /drawRegattaTent/);
  assert.match(src, /drawBuoy/);
  assert.match(src, /drawTimingTower/);
  assert.match(src, /drawFinishGantry/);
  assert.match(src, /STANCHIONS/);
  assert.match(src, /#f97316/);
  assert.match(src, /#2b6cb0/);
  assert.match(src, /#0d5c63/);
  assert.match(src, /#2c3645/);
  assert.match(src, /TOWERS/);
  assert.doesNotMatch(src, /skyscraper|suburban/i);
});

test("Regatta water is a clipped sinusoidal wave field driven by sim time", () => {
  const src = read("./regatta.js");
  assert.match(src, /WAVE_COUNT = 12/);
  assert.match(src, /WAVE_OMEGA/);
  assert.match(src, /waveClock/);
  assert.match(src, /jitterAmp/);
  assert.match(src, /phaseOffset/);
  assert.match(src, /b\.amp \* Math\.sin\(b\.k \* x - WAVE_OMEGA \* t \+ b\.phaseOffset\)/);
  assert.match(src, /b\.jitterAmp \* Math\.sin\(b\.k2 \* x \+ b\.omega2 \* t \+ b\.seed\)/);
  assert.match(src, /function waveY/);
  assert.match(src, /Path2D/);
  assert.match(src, /ctx\.clip\(\)/);
  assert.match(src, /0\.74/);
  assert.match(src, /#38bdf8|56, 189, 248/);
  assert.match(src, /oarStroke/);
  assert.match(src, /snap\.A\.v/);
  assert.match(src, /CM_LAYER\.MID/);
});

test("hero contours and mass clamps are shared", () => {
  const src = read("./draw.js");
  const worlds = read("./worlds.js");
  assert.match(src, /HERO_STROKE/);
  assert.match(worlds, /HERO_STROKE = 2\.2/);
  assert.match(src, /CONTACT_SHADOW/);
  assert.match(src, /scaledSize/);
  assert.match(src, /drawUnmirroredLabels/);
});

test("2.1 mount paints scenarios from snapshot x_CM", () => {
  const src = fs.readFileSync(new URL("../simulations/systems-cm.js", import.meta.url), "utf8");
  assert.match(src, /createCmView\(canvas, live, snapNow\.xCM/);
  assert.match(src, /snap: snapNow/);
  assert.match(src, /motionDiagramSamples\(state, DIAGRAM_DT\)/);
  assert.match(src, /createBoosterScene/);
  assert.match(src, /createSkateparkScene/);
  assert.match(src, /createRegattaScene/);
});
