import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createState } from "../../../lib/kinematics1d.js";
import {
  FAR_PARALLAX,
  MID_PARALLAX,
  NEAR_PARALLAX,
  TRAIN_W,
  createCoasterScene,
} from "./coaster.js";

const src = fs.readFileSync(new URL("./coaster.js", import.meta.url), "utf8");

function mockCtx() {
  const texts = [];
  return {
    texts,
    ctx: new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === "fillText") return (text) => texts.push(String(text));
          if (typeof prop === "string" && prop.startsWith("create")) {
            return () => ({ addColorStop() {} });
          }
          if (prop === "setLineDash" || prop === "measureText") return () => ({ width: 8 });
          return () => {};
        },
        set() {
          return true;
        },
      },
    ),
  };
}

const view = {
  cssW: 720,
  cssH: 360,
  dpr: 1,
  pad: { l: 24, r: 24, t: 12, b: 28 },
  scale: 18,
  originX: 360,
  floorY: 270,
  min: -20,
  max: 20,
};

test("coaster scene id is coaster and draws telemetry from physics state", () => {
  const scene = createCoasterScene();
  assert.equal(scene.id, "coaster");
  const state = createState({ initialVelocity: 6, acceleration: -1, duration: 8 });
  scene.tick(0.05, state);
  const { ctx, texts } = mockCtx();
  scene.draw(ctx, view, { state, showVectors: true, planetId: "earth" });
  assert.ok(texts.some((t) => /COASTER|TELEMETRY/.test(t)));
  assert.ok(texts.some((t) => t.includes("LAUNCH STATION") || t.includes("STATION")));
  assert.ok(texts.some((t) => t.includes("Linear Test Track")));
  assert.ok(texts.some((t) => t.includes("EATS & DRINKS")));
  assert.ok(texts.some((t) => t.includes("ON-RIDE PHOTOS")));
  assert.ok(texts.some((t) => t.includes("LAUNCH: ARMED")));
  assert.ok(texts.some((t) => t.includes("x₀ = 0 m")));
  assert.ok(texts.some((t) => t.includes("Δx")));
  assert.equal(false, texts.some((t) => t === "EATS"));
  assert.equal(false, texts.some((t) => t.includes("TICKETS")));
});

test("non-Earth coaster still names the world", () => {
  const { ctx, texts } = mockCtx();
  createCoasterScene().draw(ctx, view, {
    state: createState(),
    showVectors: false,
    planetId: "mars",
  });
  assert.ok(texts.some((t) => /Mars/.test(t)));
});

test("coaster layout constants match the launch-park overhaul", () => {
  assert.equal(FAR_PARALLAX, 0.08);
  assert.equal(MID_PARALLAX, 0.22);
  assert.equal(NEAR_PARALLAX, 0.45);
  assert.equal(TRAIN_W, 104);
});

test("coaster source uses overscan hills, LSM fins, and an un-boxed train", () => {
  assert.match(src, /OVERSCAN_PX/);
  assert.match(src, /#769470/);
  assert.match(src, /#5c7d56/);
  assert.match(src, /LAUNCH STATION/);
  assert.match(src, /#06b6d4/);
  assert.match(src, /#ff6b00/);
  assert.match(src, /#090d16/);
  assert.match(src, /groundSurfaceY \+ 14/);
  assert.match(src, /trainTopY - 32/);
  assert.match(src, /withHeroIsolation/);
  assert.match(src, /Linear Test Track/);
  assert.match(src, /EATS & DRINKS/);
  assert.match(src, /ON-RIDE PHOTOS/);
  assert.match(src, /magnetic|brake fins|#d97706/);
  assert.match(src, /38bdf8/);
  assert.equal(false, /fillRect\(0, horizon/.test(src));
  assert.equal(false, /fillText\("EATS"/.test(src));
  assert.equal(false, /fillText\("STATION"/.test(src));
});
