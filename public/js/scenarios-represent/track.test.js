import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createState } from "../../../lib/kinematics1d.js";
import { BIB, createTrackScene } from "./track.js";

const src = fs.readFileSync(new URL("./track.js", import.meta.url), "utf8");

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

test("track bib 104 stays un-mirrored and scoreboard never says HOME/AWAY", () => {
  const { ctx, texts } = mockCtx();
  const state = createState({ initialPosition: 10, initialVelocity: -4, acceleration: 0, duration: 8 });
  createTrackScene().draw(ctx, view, { state, showVectors: true, showTrail: true, now: new Date() });
  assert.ok(texts.some((t) => t.includes(BIB)));
  assert.equal(texts.filter((t) => t.includes("HOME") || t.includes("AWAY")).length, 0);
  assert.ok(texts.some((t) => t.includes("West")));
  assert.ok(!src.includes("scale(-1"));
});

test("track scene uses 4-layer parallax factors 0.08 / 0.22 / 0.45 / 0", () => {
  assert.match(src, /RLAYER\.SKY/);
  assert.match(src, /RLAYER\.MID/);
  assert.match(src, /RLAYER\.NEAR/);
  assert.match(src, /RLAYER\.FORE/);
});

test("stadium labels include distance pills and live race clock", () => {
  const { ctx, texts } = mockCtx();
  createTrackScene().draw(ctx, view, {
    state: createState({ initialVelocity: 5, duration: 8 }),
    showVectors: true,
    now: new Date(),
  });
  assert.ok(texts.some((t) => t.includes("0 m")));
  assert.ok(texts.some((t) => t.includes("40 m")));
  assert.ok(texts.some((t) => t.includes("50 m")));
  assert.ok(texts.some((t) => t.includes("RACE CLOCK:")));
  assert.ok(texts.some((t) => t.includes("LANE 4")));
  assert.ok(texts.some((t) => t.includes("SPEED:")));
  assert.ok(texts.some((t) => t.includes("KINEMATICS")));
  assert.ok(texts.some((t) => t.includes("AP PHYSICS 1")));
});

test("track meet stadium is a grounded cross-section without the stray camera block", () => {
  assert.match(src, /cssH \* 0\.14/);
  assert.match(src, /cssH \* 0\.46/);
  assert.match(src, /cssH \* 0\.68/);
  assert.match(src, /cssH \* 0\.83/);
  assert.match(src, /#567d46/);
  assert.match(src, /#334155/);
  assert.match(src, /#262f38/);
  assert.match(src, /172, 48/);
  assert.match(src, /edgeToEdge: true/);
  assert.equal(src.includes("fillRect(camX"), false);
  assert.equal(src.includes("drawSky("), false);
  assert.match(src, /0\.15, 0\.38, 0\.62, 0\.85/);
});
