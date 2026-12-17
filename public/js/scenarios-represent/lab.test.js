import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createState } from "../../../lib/kinematics1d.js";
import { ROBOT_ID, createLabScene } from "./lab.js";

const src = fs.readFileSync(new URL("./lab.js", import.meta.url), "utf8");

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
  scale: 18,
  originX: 220,
  floorY: 310,
  min: -8,
  max: 36,
};

test("AMR-01 badge stays readable while reversing", () => {
  const { ctx, texts } = mockCtx();
  const state = createState({ initialPosition: 12, initialVelocity: -3, acceleration: 0, duration: 8 });
  createLabScene().draw(ctx, view, { state, showVectors: true, now: new Date() });
  assert.ok(texts.some((t) => t.includes(ROBOT_ID)));
  assert.ok(!src.includes("scale(-1"));
});

test("lab scene draws optical gates and does not render a planet badge", () => {
  const { ctx, texts } = mockCtx();
  createLabScene().draw(ctx, view, {
    state: createState({ initialVelocity: 2, duration: 8 }),
    showVectors: true,
    now: new Date(),
  });
  assert.ok(texts.some((t) => t.includes("Gate")));
  assert.ok(texts.some((t) => t.includes("0 m")));
  assert.ok(texts.some((t) => t.includes("LASER CLASS 1")));
  assert.ok(texts.some((t) => t.includes("AUTONOMOUS TEST ZONE")));
  assert.ok(texts.some((t) => t.includes("gate")));
  assert.equal(texts.filter((t) => /earth|mars|moon/i.test(t)).length, 0);
});

test("robotics lab is a grounded facility without a floating sky void", () => {
  assert.match(src, /cssH \* 0\.14/);
  assert.match(src, /cssH \* 0\.28/);
  assert.match(src, /cssH \* 0\.66/);
  assert.match(src, /cssH \* 0\.75/);
  assert.match(src, /#d6dde4/);
  assert.match(src, /#cbd5e1/);
  assert.match(src, /#2c3540/);
  assert.match(src, /#8d98a3/);
  assert.match(src, /0\.35/);
  assert.match(src, /0\.58/);
  assert.match(src, /0\.84/);
  assert.equal(src.includes("drawSky("), false);
  assert.match(src, /edgeToEdge: true/);
  assert.match(src, /inset: 24/);
});
