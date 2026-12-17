import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createState, setWorldPosition } from "../../../lib/vectors1d.js";
import { ROBOT_PLACES, createMotion } from "./math.js";
import { AISLE_H, CRANE_PARALLAX, FAR_A, FAR_B, FAR_BAY, NEAR, createRobotScene } from "./robot.js";

const robotSrc = readFileSync(new URL("./robot.js", import.meta.url), "utf8");

function mockCtx(calls) {
  return new Proxy(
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
}

const view = {
  cssW: 640,
  cssH: 360,
  dpr: 1,
  pad: { l: 28, r: 28, t: 16, b: 34 },
  scale: 20,
  originX: 320,
  floorY: 270,
  min: -12,
  max: 12,
};

test("robot scene exposes delivery stations on the shared axis", () => {
  const scene = createRobotScene();
  assert.equal(scene.id, "robot");
  scene.reset();
  scene.notifyMove({ reversing: true });
  assert.equal(ROBOT_PLACES.find((p) => p.id === "hub").x, 0);
  assert.equal(ROBOT_PLACES.find((p) => p.id === "station-b").x, 6);
  assert.ok(ROBOT_PLACES.every((p) => p.x >= -12 && p.x <= 12));
  assert.ok(ROBOT_PLACES.length >= 8);
  assert.ok(ROBOT_PLACES.some((p) => p.id === "receiving"));
  assert.ok(ROBOT_PLACES.some((p) => p.id === "parts"));
});

test("robot draw paints factory stations without duplicate prop labels", () => {
  const calls = [];
  createRobotScene().draw(mockCtx(calls), view, {
    state: createState(),
    motion: createMotion(0),
    showVectors: true,
    challenge: { active: false },
  });
  assert.ok(calls.some((t) => t.includes("Hub") || t.includes("HUB")));
  assert.ok(calls.some((t) => /Station A|Station B|Station C/.test(t)));
  assert.ok(calls.some((t) => /Receiving|Shipping|Aisle/.test(t)));
  assert.ok(calls.some((t) => t.includes("← negative")));
  assert.ok(calls.some((t) => t.includes("positive →")));
  assert.equal(calls.filter((t) => t === "Aisle 3").length, 1);
  assert.equal(calls.filter((t) => t === "Parts cage").length, 1);
  assert.equal(calls.filter((t) => t === "Line 2").length, 1);
  assert.equal(calls.filter((t) => t === "Station A").length, 1);
});

test("pickup at Aisle 3 sets HAUL status on the HUD", () => {
  const scene = createRobotScene();
  const motion = createMotion(-2);
  motion.arrived = true;
  const calls = [];
  scene.draw(mockCtx(calls), view, {
    state: createState(),
    motion,
    showVectors: true,
    challenge: { active: false },
  });
  assert.ok(calls.some((t) => t.includes("HAUL")));
});

test("distance and displacement use the shared hallway overlay", () => {
  const calls = [];
  const state = createState();
  setWorldPosition(state, 5);
  setWorldPosition(state, 1);
  createRobotScene().draw(mockCtx(calls), view, {
    state,
    motion: createMotion(1),
    showVectors: true,
    challenge: { active: false },
  });
  assert.ok(calls.some((t) => t.includes("Δx")));
  assert.ok(calls.some((t) => t === "5 m" || t === "4 m"));
  assert.equal(calls.filter((t) => t.startsWith("Distance:")).length, 0);
  assert.equal(calls.filter((t) => t.startsWith("Δx:")).length, 0);
});

test("robot factory uses zoned parallax, grounded aisle, and no planet skins", () => {
  assert.equal(FAR_A, 0.08);
  assert.equal(FAR_BAY, 0.22);
  assert.equal(CRANE_PARALLAX, 0.22);
  assert.equal(FAR_B, 0.22);
  assert.equal(NEAR, 0.45);
  assert.equal(AISLE_H, 60);
  assert.match(robotSrc, /drawLabOverlays/);
  assert.match(robotSrc, /hub: 132/);
  assert.match(robotSrc, /box\(ctx, -27, -24, 54, 16/);
  assert.match(robotSrc, /worldToX\(0\.5/);
  assert.match(robotSrc, /pill: true/);
  assert.match(robotSrc, /drawBridgeCrane/);
  assert.match(robotSrc, /drawAsrsTower/);
  assert.match(robotSrc, /drawJibCrane/);
  assert.match(robotSrc, /drawDuctRiser/);
  assert.match(robotSrc, /OVERSCAN_PX/);
  assert.match(robotSrc, /KIN_LAYER/);
  assert.match(robotSrc, /eachWorldTick/);
  assert.match(robotSrc, /worldOverscan/);
  assert.match(robotSrc, /TARGET: 120/);
  assert.equal(false, /indoorTheme/.test(robotSrc));
  assert.equal(false, /drawPlanetBadge/.test(robotSrc));
  assert.equal(false, /fillText\(label/.test(robotSrc));
});
