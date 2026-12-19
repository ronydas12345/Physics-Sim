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
  const rail = read("./rail.js");
  const transit = read("./transit.js");
  const telemetry = read("./telemetry.js");
  for (const src of [rail, transit, telemetry]) {
    assert.match(src, /paintCachedBackdrop/);
    assert.match(src, /drawTrack/);
    assert.match(src, /drawActors/);
    assert.doesNotMatch(src, /withCachedLayer\([\s\S]*drawTrack/);
    assert.doesNotMatch(src, /blur:\s*[1-9]/);
  }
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

test("Transit CM trail samples come from the motion-diagram history", () => {
  const transit = read("./transit.js");
  assert.match(transit, /drawActors/);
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

test("Transit far plane has depot sheds, not Earth skylines", () => {
  const src = read("./transit.js");
  assert.match(src, /drawDepotShed/);
  assert.match(src, /globalAlpha = 0\.35/);
  assert.match(src, /#64748b/);
  assert.doesNotMatch(src, /skyscraper|suburban|oak|conifer|tree/i);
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
  assert.match(src, /createRailScene/);
  assert.match(src, /createTransitScene/);
  assert.match(src, /createTelemetryScene/);
});
