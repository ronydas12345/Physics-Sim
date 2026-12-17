import assert from "node:assert/strict";
import test from "node:test";
import { createCorridorScene } from "./corridor.js";
import { CORRIDOR_PLACES, createMotion } from "./math.js";
import { createState, setDisplayedPosition } from "../../../lib/vectors1d.js";

test("corridor scene id is corridor and reset is safe", () => {
  const scene = createCorridorScene();
  assert.equal(scene.id, "corridor");
  scene.reset();
  scene.notifyMove({ from: 0, to: 2 });
});

test("corridor locations cover the testing bay and control door", () => {
  const ids = CORRIDOR_PLACES.map((p) => p.id);
  assert.ok(ids.includes("bay"));
  assert.ok(ids.includes("origin"));
  assert.ok(ids.includes("control"));
});

test("corridor draw labels the facility places", () => {
  const state = createState();
  setDisplayedPosition(state, 4);
  const motion = createMotion(4);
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
  createCorridorScene().draw(ctx, view, {
    state,
    motion,
    showVectors: true,
    challenge: { active: false },
  });
  assert.ok(calls.some((t) => t.includes("BAY")));
  assert.ok(calls.some((t) => t.includes("CTRL") || t.includes("Control")));
});
