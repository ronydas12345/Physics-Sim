import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createState } from "../../../lib/kinematics1d.js";
import { digitalClockText } from "./draw.js";
import {
  DRAGSTER_H,
  DRAGSTER_W,
  DRAG_VIEW_PAD,
  FAR_PARALLAX,
  FINISH_M,
  HILL_OVERSCAN,
  LIGHT_POSITIONS_M,
  LIGHT_START_M,
  LIGHT_STEP_M,
  MID_PARALLAX,
  createVehicleScene,
  raceClockText,
} from "./vehicle.js";

const src = fs.readFileSync(new URL("./vehicle.js", import.meta.url), "utf8");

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
  pad: { l: 28, r: 95, t: 12, b: 28 },
  scale: 18,
  originX: 360,
  floorY: 270,
  min: -20,
  max: 20,
};

test("vehicle scene id is vehicle and reset is safe", () => {
  const scene = createVehicleScene();
  assert.equal(scene.id, "vehicle");
  scene.reset();
  scene.tick(0.016, createState());
});

test("shared digitalClockText stays wall-clock; bay timer uses simulation time", () => {
  const now = new Date(2026, 11, 11, 21, 15, 7);
  assert.equal(digitalClockText(now), "21:15:07");
  assert.equal(raceClockText(0), "00:00.0");
  assert.equal(raceClockText(0.73), "00:00.7");
  assert.equal(raceClockText(10), "00:10.0");
  const { ctx, texts } = mockCtx();
  const state = createState({ initialVelocity: 4, acceleration: 0 });
  state.time = 2.4;
  createVehicleScene().draw(ctx, view, { state, showVectors: true, planetId: "earth", now });
  assert.ok(texts.includes("00:02.4"));
  assert.equal(false, texts.includes("21:15:07"));
  assert.ok(texts.some((t) => t.includes("VEHICLE") || t.includes("TELEMETRY") || t.includes("v ")));
});

test("vehicle moon facility still draws detailed structures and a flag", () => {
  const { ctx, texts } = mockCtx();
  createVehicleScene().draw(ctx, view, {
    state: createState(),
    showVectors: true,
    planetId: "moon",
    now: new Date(2026, 11, 11, 8, 0, 0),
  });
  assert.ok(texts.some((t) => /Moon|test facility|BAY/i.test(t)));
});

test("racer test strip uses runoff pad, staging garage, and finish gantry", () => {
  const { ctx, texts } = mockCtx();
  createVehicleScene().draw(ctx, view, {
    state: createState({ initialPosition: 0, initialVelocity: 0, acceleration: 2, duration: 10 }),
    showVectors: true,
    planetId: "earth",
    now: new Date(2026, 11, 11, 21, 15, 7),
  });
  assert.ok(texts.some((t) => t.includes("BAY B")));
  assert.ok(texts.some((t) => t.includes("STAGING")));
  assert.ok(texts.some((t) => t.includes("x₀ = 0 m") || t.includes("x0 = 0 m") || t.includes("x₀")));
  assert.ok(texts.some((t) => t.includes("Proving ground")));
  assert.ok(texts.some((t) => t.includes("KINEMATICS") || t.includes("1/4")));
  assert.ok(texts.some((t) => t.includes("STAGE: READY")));
  assert.ok(texts.some((t) => t.includes("Δx")));
  assert.ok(texts.some((t) => t.includes("v ") || t === "v = 0"));
  assert.ok(texts.some((t) => t.includes("a ") || t === "a = 0"));
  assert.equal(false, texts.some((t) => t.includes("LAUNCH OK")));
});

test("finish gantry and velocity labels remain drawn at x = 100 m", () => {
  const far = { ...view, min: -2, max: 102, originX: 40, scale: (720 - 28 - 95) / 104 };
  const { ctx, texts } = mockCtx();
  const state = createState({ initialPosition: 0, initialVelocity: 0, acceleration: 2, duration: 10 });
  state.time = 10;
  state.position = 100;
  state.velocity = 20;
  createVehicleScene().draw(ctx, far, {
    state,
    showVectors: true,
    planetId: "earth",
    now: new Date(2026, 11, 11, 21, 15, 7),
  });
  assert.ok(texts.some((t) => t.includes("FINISH")));
  assert.ok(texts.some((t) => t.includes("100 m")));
  assert.ok(texts.some((t) => t.includes("STAGE: READY")));
  assert.ok(texts.some((t) => /v /.test(t)));
  assert.ok(texts.includes("00:10.0"));
});

test("drag-strip constants match the NHRA layout", () => {
  assert.equal(DRAG_VIEW_PAD.r, 95);
  assert.equal(DRAG_VIEW_PAD.l, 28);
  assert.equal(HILL_OVERSCAN, 650);
  assert.equal(DRAGSTER_W, 92);
  assert.equal(DRAGSTER_H, 21);
  assert.equal(FAR_PARALLAX, 0.08);
  assert.equal(MID_PARALLAX, 0.22);
  assert.equal(LIGHT_START_M, 8);
  assert.equal(LIGHT_STEP_M, 9);
  assert.deepEqual([...LIGHT_POSITIONS_M], [8, 17]);
  assert.equal(FINISH_M, 100);
});

test("vehicle source builds a stretched dragster with un-mirrored 01 and sculpted hills", () => {
  assert.match(src, /cssW \+ HILL_OVERSCAN/);
  assert.match(src, /#8aa2b8/);
  assert.match(src, /#658262/);
  assert.match(src, /BAY B — STAGING/);
  assert.match(src, /#ff6b00/);
  assert.match(src, /withHeroIsolation/);
  assert.match(src, /hazeScenery/);
  assert.match(src, /ChristmasTree|christmas/i);
  assert.match(src, /FINISH \/ 100 m/);
  assert.match(src, /#f1f5f9|241, 245, 249/);
  assert.match(src, /x₀ = 0 m/);
  assert.match(src, /STAGE: READY/);
  assert.match(src, /dragster|Dragster/);
  assert.match(src, /apronY/);
  assert.match(src, /trackTopY - 2/);
  assert.match(src, /fillText\(BIB/);
  assert.match(src, /ctx\.restore\(\);[\s\S]*fillText\(BIB/);
  assert.match(src, /35 \* DEG|35 \* Math\.PI/);
  assert.match(src, /rgba\(15, 23, 42, 0\.28\)/);
  assert.equal(false, /LAUNCH OK/.test(src));
  assert.equal(false, /AP-12/.test(src));
  assert.equal(false, /fillText\("BAY A"/.test(src));
  assert.equal(false, /for \(let x = 0; x <= view\.cssW; x \+= 24\)/.test(src));
  assert.equal(false, /fillBleed/.test(src));
});
