import assert from "node:assert/strict";
import test from "node:test";
import { createState, snapshot, weightedMean } from "../../../lib/systems1d.js";
import {
  BAND,
  CM_LAYER,
  CM_RADIUS,
  MASS_SCALE_MAX,
  MASS_SCALE_MIN,
  RULER,
  SKINS,
  STANCHIONS,
  TELEMETRY,
  TELEMETRY_RIGHT,
  cmMarkerFromSnap,
  massScale,
  sceneLayout,
} from "./worlds.js";

test("2.1 layer factors are 0.15 / 0.38 / world-locked track", () => {
  assert.equal(CM_LAYER.SKY, 0.15);
  assert.equal(CM_LAYER.MID, 0.38);
  assert.equal(CM_LAYER.TRACK, 0);
  assert.equal(CM_LAYER.FORE, 0);
});

test("vertical bands tile 0% to 100% without a sky gap", () => {
  assert.deepEqual(BAND.HUD, [0, 0.14]);
  assert.deepEqual(BAND.BACKDROP, [0.14, 0.48]);
  assert.deepEqual(BAND.SYSTEM, [0.48, 0.72]);
  assert.deepEqual(BAND.RULER, [0.72, 0.84]);
  assert.deepEqual(BAND.APRON, [0.84, 1]);
  const lay = sceneLayout({ cssH: 1000 });
  assert.equal(lay.hudBottom, 140);
  assert.equal(lay.backdropBottom, 480);
  assert.equal(lay.systemBottom, 720);
  assert.equal(lay.rulerBottom, 840);
  assert.equal(lay.apronTop, 840);
  assert.equal(lay.apronBottom, 1000);
  assert.equal(lay.trackTop, 660);
  assert.equal(lay.trackBottom, 710);
});

test("ruler is −20 to +20 with majors every 5", () => {
  assert.equal(RULER.min, -20);
  assert.equal(RULER.max, 20);
  assert.equal(RULER.major, 5);
  assert.equal(RULER.minor, 1);
  assert.deepEqual([...STANCHIONS], [-20, -10, 0, 10, 20]);
});

test("mass scale clamps to 0.85x–1.30x and CM radius stays 12", () => {
  assert.equal(massScale(MASS_SCALE_MIN ** 2 * 2), MASS_SCALE_MIN);
  assert.ok(massScale(0.1) >= MASS_SCALE_MIN);
  assert.ok(massScale(20) <= MASS_SCALE_MAX);
  assert.equal(massScale(2), 1);
  assert.equal(CM_RADIUS, 12);
  const snap = snapshot(
    createState({
      objects: [
        { id: "A", mass: 1, x: 0, v: 0 },
        { id: "B", mass: 20, x: 10, v: 0 },
      ],
    }),
  );
  assert.equal(cmMarkerFromSnap(snap).r, 12);
});

test("CM marker reads snapshot x_CM / v_CM, never the A–B midpoint", () => {
  const state = createState({
    objects: [
      { id: "A", mass: 1, x: 0, v: 4 },
      { id: "B", mass: 3, x: 10, v: 0 },
    ],
  });
  const snap = snapshot(state);
  const live = [snap.A, snap.B];
  const marker = cmMarkerFromSnap(snap);
  assert.equal(marker.x, snap.xCM);
  assert.equal(marker.v, snap.vCM);
  assert.equal(marker.x, weightedMean(live, "x"));
  assert.equal(marker.v, weightedMean(live, "v"));
  assert.notEqual(marker.x, (snap.A.x + snap.B.x) / 2);
  assert.notEqual(marker.v, (snap.A.v + snap.B.v) / 2);
});

test("telemetry keep-out is 16..245 × 14..185", () => {
  assert.equal(TELEMETRY.x, 16);
  assert.equal(TELEMETRY.y, 14);
  assert.equal(TELEMETRY_RIGHT, 245);
  assert.equal(TELEMETRY.maxY, 185);
});

test("2.1 skins are booster, skatepark, and regatta with fixed CM diamonds", () => {
  assert.deepEqual(Object.keys(SKINS), ["booster", "skatepark", "regatta"]);
  assert.equal(SKINS.booster.system.kind, "caps");
  assert.equal(SKINS.skatepark.system.kind, "dash");
  assert.equal(SKINS.skatepark.system.tag.kind, "pill");
  assert.equal(SKINS.skatepark.system.tag.color, "#5eead4");
  assert.equal(SKINS.regatta.system.kind, "solid");
  assert.equal(SKINS.regatta.system.tag.color, "#dbeafe");
  assert.equal(SKINS.regatta.cmStrokeW, 2);
  for (const skin of Object.values(SKINS)) {
    assert.equal(skin.dropTick, true);
  }
  assert.equal(SKINS.booster.cm, "#c4b5fd");
  assert.equal(SKINS.skatepark.cm, "#fef3c7");
  assert.equal(SKINS.regatta.cm, "#0f172a");
  assert.equal(SKINS.regatta.cmStroke, "#fde047");
});
