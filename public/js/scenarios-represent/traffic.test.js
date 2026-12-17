import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createState } from "../../../lib/kinematics1d.js";
import { PLATES, createTrafficScene } from "./traffic.js";

const src = fs.readFileSync(new URL("./traffic.js", import.meta.url), "utf8");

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
          if (prop === "getTransform") return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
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
  cssW: 960,
  cssH: 440,
  dpr: 1,
  pad: { l: 70, r: 70, t: 12, b: 36 },
  scale: 14,
  originX: 140,
  floorY: 310,
  min: -5,
  max: 55,
};

test("traffic plates stay un-mirrored when the vehicle moves left", () => {
  const { ctx, texts } = mockCtx();
  const state = createState({ initialPosition: 20, initialVelocity: -6, acceleration: 0, duration: 8 });
  createTrafficScene().draw(ctx, view, { state, showVectors: true, vehicleKind: "sedan", now: new Date() });
  assert.ok(texts.some((t) => t.includes(PLATES.sedan)));
  assert.ok(!src.includes("scale(-1"));
});

test("radar gantry reports live speed, not HOME/AWAY", () => {
  const { ctx, texts } = mockCtx();
  createTrafficScene().draw(ctx, view, {
    state: createState({ initialVelocity: 8, duration: 8 }),
    showVectors: true,
    now: new Date(),
  });
  assert.ok(texts.some((t) => t.includes("RADAR")));
  assert.ok(texts.some((t) => t.includes("ZONE A-1")));
  assert.ok(texts.some((t) => t.includes("20 m")));
  assert.ok(texts.some((t) => t.includes("radar")));
  assert.equal(texts.filter((t) => t.includes("HOME") || t.includes("AWAY")).length, 0);
});

test("traffic corridor is a grounded roadway without a floating sky void", () => {
  assert.match(src, /cssH \* 0\.44/);
  assert.match(src, /cssH \* 0\.54/);
  assert.match(src, /cssH \* 0\.67/);
  assert.match(src, /cssH \* 0\.7/);
  assert.match(src, /cssH \* 0\.82/);
  assert.match(src, /#64748b/);
  assert.match(src, /#2b343e/);
  assert.match(src, /worldToX\(15/);
  assert.match(src, /roadTopY - 62/);
  assert.match(src, /roadTopY - 22/);
  assert.equal(src.includes("drawSky("), false);
  assert.match(src, /edgeToEdge: true/);
  assert.match(src, /KIN-13/);
});
