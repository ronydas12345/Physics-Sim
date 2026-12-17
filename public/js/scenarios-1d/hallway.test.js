import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BIN_H,
  BIN_W,
  CLOCK_HOUR,
  CLOCK_MINUTE,
  CLOCK_R,
  JUMP_MS,
  JUMP_PEAK,
  LIFE_PARALLAX,
  STAIR_TREADS,
  TARDY_MS,
  WALL_PARALLAX,
  clockHandsFromDate,
  createHallwayScene,
  jumpLiftAt,
} from "./hallway.js";
import { HALLWAY_PLACES, createMotion } from "./math.js";
import { createState, setDisplayedPosition } from "../../../lib/vectors1d.js";

const hallwaySrc = readFileSync(new URL("./hallway.js", import.meta.url), "utf8");

function mockCtx(calls) {
  return new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "fillText") return (text) => calls.push(String(text));
        if (prop === "translate") return (x, y) => calls.push(`translate:${x},${y}`);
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
  cssH: 320,
  dpr: 1,
  pad: { l: 28, r: 28, t: 16, b: 34 },
  scale: 20,
  originX: 320,
  floorY: 240,
  min: -12,
  max: 12,
};

test("hallway scene id is hallway and reset is safe", () => {
  const scene = createHallwayScene();
  assert.equal(scene.id, "hallway");
  scene.reset();
  scene.notifyMove({ from: 0, to: 2 });
});

test("hallway locations cover origin lockers and Room 104", () => {
  const xs = HALLWAY_PLACES.map((p) => p.x);
  assert.ok(xs.includes(0));
  assert.ok(xs.includes(8));
  assert.equal(Math.min(...xs) >= -12, true);
  assert.equal(Math.max(...xs) <= 12, true);
  assert.ok(HALLWAY_PLACES.length >= 10);
});

test("hallway analog clock hands follow local Date hour and minute", () => {
  const noon = clockHandsFromDate(new Date(2026, 11, 11, 12, 0, 0, 0));
  assert.ok(Math.abs(noon.hour - -Math.PI / 2) < 0.02);
  assert.ok(Math.abs(noon.minute - -Math.PI / 2) < 0.02);
  const threeThirty = clockHandsFromDate(new Date(2026, 11, 11, 15, 30, 0, 0));
  assert.ok(Math.abs(threeThirty.minute - Math.PI / 2) < 0.02);
  assert.ok(Math.abs(threeThirty.hour - Math.PI / 12) < 0.05);
  const now = new Date();
  const live = clockHandsFromDate(now);
  assert.equal(live.hours, now.getHours());
  assert.equal(live.minutes, now.getMinutes());
});

test("hallway draw uses physics history rather than the interpolator", () => {
  const state = createState();
  setDisplayedPosition(state, 5);
  setDisplayedPosition(state, 2);
  const motion = createMotion(2);
  const calls = [];
  createHallwayScene().draw(mockCtx(calls), view, {
    state,
    motion,
    showVectors: true,
    challenge: { active: false },
    now: new Date(2026, 11, 11, 10, 15, 0),
  });
  assert.ok(calls.some((t) => t.includes("8 m") || t.includes("5 m") || t.includes("3 m") || t.includes("Δx")));
  assert.ok(calls.some((t) => t.includes("Trophy") || t.includes("Gym") || t.includes("Library")));
  assert.ok(calls.includes("STEM WING"));
  assert.ok(calls.includes("STAIRS"));
  assert.ok(calls.includes("MENU"));
  assert.equal(calls.filter((t) => t === "12" || t === "3").length, 1);
});

test("hallway architecture stands the bin, builds stairs, and clips alcoves", () => {
  assert.equal(BIN_W, 12);
  assert.equal(BIN_H, 20);
  assert.equal(STAIR_TREADS, 7);
  assert.equal(CLOCK_R, 13);
  assert.equal(CLOCK_HOUR, 10);
  assert.equal(CLOCK_MINUTE, 10);
  assert.equal(WALL_PARALLAX, 0.22);
  assert.equal(LIFE_PARALLAX, 0.45);
  assert.match(hallwaySrc, /KIN_LAYER/);
  assert.match(hallwaySrc, /eachWorldTick/);
  assert.match(hallwaySrc, /worldOverscan/);
  assert.match(hallwaySrc, /#3b6998/);
  assert.match(hallwaySrc, /ctx\.clip\(/);
  assert.match(hallwaySrc, /#b8afa2/);
  assert.match(hallwaySrc, /#8c8275/);
  assert.match(hallwaySrc, /#d96b27/);
  assert.match(hallwaySrc, /#1e3a5f/);
  assert.match(hallwaySrc, /#2563eb/);
  assert.match(hallwaySrc, /#0f172a/);
  assert.equal(false, /ellipse\(x \+ 22, floorY - 8/.test(hallwaySrc));
  assert.equal(false, /fillText\("12"/.test(hallwaySrc));
  assert.equal(false, /fillText\("3"/.test(hallwaySrc));
});

test("hallway jump lift peaks mid-air then lands", () => {
  assert.equal(jumpLiftAt(0), 0);
  assert.equal(jumpLiftAt(JUMP_MS), 0);
  assert.ok(Math.abs(jumpLiftAt(JUMP_MS / 2) - JUMP_PEAK) < 0.01);
  assert.ok(jumpLiftAt(JUMP_MS / 4) > 10);
  assert.equal(TARDY_MS > JUMP_MS, true);
});

function frameAt(now) {
  const state = createState();
  const motion = createMotion(0);
  return { state, motion, showVectors: false, challenge: { active: true }, now };
}

test("hallway challenge fail rings the tardy bell and jumps the student", () => {
  assert.match(hallwaySrc, /notifyGrade/);
  assert.match(hallwaySrc, /playMotionSound\("tardy"\)/);
  assert.match(hallwaySrc, /Tardy bell!/);
  const scene = createHallwayScene();
  scene.notifyGrade(false);
  scene.draw(mockCtx([]), view, frameAt(0));
  const mid = [];
  scene.draw(mockCtx(mid), view, frameAt(JUMP_MS / 2));
  assert.ok(mid.includes("Tardy bell!"));
  assert.ok(
    mid.some((t) => {
      const m = /^translate:(-?[\d.]+),(-?[\d.]+)$/.exec(t);
      return m && Number(m[2]) < -12;
    }),
  );
  scene.reset();
  const after = [];
  scene.notifyGrade(true);
  scene.draw(mockCtx(after), view, frameAt(0));
  scene.draw(mockCtx(after), view, frameAt(JUMP_MS / 2));
  assert.equal(
    after.some((t) => t === "Tardy bell!"),
    false,
  );
});

test("all 1.1 scenarios share the hallway lab overlays", () => {
  for (const file of ["hallway.js", "robot.js", "train.js", "corridor.js"]) {
    const src = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.match(src, /drawLabOverlays\(ctx, view, state, showVectors\)/);
    assert.equal(src.includes("pillWorldX"), false);
    assert.equal(src.includes("clampTrack"), false);
  }
});
