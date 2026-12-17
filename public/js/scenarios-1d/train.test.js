import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createState } from "../../../lib/vectors1d.js";
import { TRAIN_PLACES, nearestPlace, createMotion } from "./math.js";
import {
  BUFFER_X,
  CABLE_DIP,
  RIVER_HI,
  RIVER_LO,
  TOWER_HI,
  TOWER_LO,
  cableParabola,
  FAR_A,
  FAR_B,
  NEAR,
  createTrainScene,
} from "./train.js";

const trainSrc = readFileSync(new URL("./train.js", import.meta.url), "utf8");
const vectorsSrc = readFileSync(new URL("../simulations/vectors-1d.js", import.meta.url), "utf8");
const motionSimSrc = readFileSync(new URL("../simulations/motion-1d.js", import.meta.url), "utf8");

test("train scene keeps stations as coordinates, not labels for every x", () => {
  const scene = createTrainScene();
  assert.equal(scene.id, "train");
  scene.reset();
  scene.notifyMove({ reversing: false });
  assert.equal(nearestPlace(TRAIN_PLACES, 1.4, 0.5), null);
  assert.equal(nearestPlace(TRAIN_PLACES, 0, 0.5).id, "central");
  assert.equal(TRAIN_PLACES.find((p) => p.id === "north").x, 6);
  assert.ok(TRAIN_PLACES.length >= 8);
  assert.ok(TRAIN_PLACES.some((p) => p.id === "harbor"));
  assert.ok(TRAIN_PLACES.some((p) => p.id === "ridge"));
});

test("suspension cables are a symmetric parabola between tower saddles", () => {
  const para = cableParabola(0, 10, 100);
  assert.equal(para.vertexY, 10 + CABLE_DIP);
  assert.equal(para.midX, 50);
  assert.equal(para.yAt(0), 10);
  assert.equal(para.yAt(100), 10);
  assert.equal(para.yAt(50), 10 + CABLE_DIP);
  const a = (10 - para.vertexY) / 50 ** 2;
  assert.equal(para.a, a);
  assert.equal(para.yAt(25), a * (25 - 50) ** 2 + para.vertexY);
  assert.equal(RIVER_LO, -7.2);
  assert.equal(RIVER_HI, 5.8);
  assert.equal(TOWER_LO, -6.6);
  assert.equal(TOWER_HI, 3.2);
  assert.equal(BUFFER_X, 13.2);
  assert.ok(RIVER_HI - RIVER_LO >= 12.5);
  assert.ok(TOWER_HI - TOWER_LO >= 9.5);
});

test("train draw labels varied stations including harbor and ridge", () => {
  const calls = [];
  const ctx = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "fillText") return (text) => calls.push(String(text));
        if (typeof prop === "string" && prop.startsWith("create")) {
          return () => ({ addColorStop() {} });
        }
        if (prop === "setLineDash") return () => {};
        if (prop === "measureText") return () => ({ width: 8 });
        return () => {};
      },
      set() {
        return true;
      },
    },
  );
  createTrainScene().draw(
    ctx,
    {
      cssW: 640,
      cssH: 360,
      dpr: 1,
      pad: { l: 28, r: 28, t: 16, b: 34 },
      scale: 20,
      originX: 320,
      floorY: 270,
      min: -12,
      max: 12,
    },
    {
      state: createState(),
      motion: createMotion(0),
      showVectors: true,
      challenge: { active: false },
    },
  );
  assert.ok(calls.some((t) => /Harbor/.test(t)));
  assert.ok(calls.some((t) => /Ridge/.test(t)));
  assert.ok(calls.some((t) => /Central/.test(t)));
  assert.ok(calls.some((t) => /BRIDGE VISTA/.test(t)));
  assert.equal(false, calls.some((t) => t === "CAMPUS"));
  assert.equal(false, calls.some((t) => t === "RIVER PARK"));
});

test("train faces the travel direction, uses steel, and grounds the platform", () => {
  assert.match(trainSrc, /const dir = reverse \? 1 : -1/);
  assert.match(trainSrc, /drawLabOverlays/);
  assert.match(trainSrc, /#0f766e/);
  assert.match(trainSrc, /#f59e0b/);
  assert.match(trainSrc, /#090d16/);
  assert.match(trainSrc, /compact: true/);
  assert.match(trainSrc, /blur: 1\.2/);
  assert.match(trainSrc, /withCachedLayer/);
  assert.match(trainSrc, /createParallaxCache/);
  assert.equal(false, /ctx\.filter = "saturate/.test(trainSrc));
  assert.equal(FAR_A, 0.08);
  assert.equal(FAR_B, 0.22);
  assert.equal(NEAR, 0.45);
  assert.match(trainSrc, /platformTopY\(trackY\)/);
  assert.match(trainSrc, /y_cable|a \* \(x - midX\) \*\* 2 \+ vertexY/);
  assert.match(trainSrc, /#334155/);
  assert.match(trainSrc, /#c25934/);
  assert.match(trainSrc, /factor: FAR_A/);
  assert.match(trainSrc, /factor: FAR_B/);
  assert.match(trainSrc, /factor: NEAR/);
  assert.match(trainSrc, /height = 22/);
  assert.match(trainSrc, /drawTrailheadPlaque/);
  assert.equal(false, /signBoard\(ctx, x, platY - h - 28/.test(trainSrc));
  assert.equal(false, /BRIDGE_ORANGE/.test(trainSrc));
  assert.equal(false, /drawPlanetBadge/.test(trainSrc));
  assert.equal(false, /quadraticCurveTo\(mid/.test(trainSrc));
});

test("labs without gravity do not mount planet scenery chips", () => {
  assert.equal(false, /data-planet/.test(vectorsSrc));
  assert.equal(false, /planetBackgrounds/.test(vectorsSrc));
  assert.equal(false, /data-planet/.test(motionSimSrc));
  assert.equal(false, /planetBackgrounds/.test(motionSimSrc));
});
