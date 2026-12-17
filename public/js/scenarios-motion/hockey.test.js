import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createArenaScoreboard } from "../../../lib/challenge-scoreboard.js";
import { createState } from "../../../lib/kinematics1d.js";
import {
  GOAL_LEFT_M,
  GOAL_RIGHT_M,
  JERSEY_NUMBER,
  SEAT_ROWS,
  createHockeyScene,
} from "./hockey.js";

const src = fs.readFileSync(new URL("./hockey.js", import.meta.url), "utf8");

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

test("hockey scene draws HOME/AWAY scores from the shared board", () => {
  const board = createArenaScoreboard();
  board.beginQuestion("1");
  board.grade(true);
  board.beginQuestion("2");
  board.grade(false);
  const { ctx, texts } = mockCtx();
  createHockeyScene().draw(ctx, view, {
    state: createState(),
    showVectors: true,
    planetId: "earth",
    scoreboard: board.snapshot(),
    challenge: { active: true },
  });
  assert.ok(texts.some((t) => t.includes("HOME") && t.includes("1")));
  assert.ok(texts.some((t) => t.includes("AWAY") && t.includes("1")));
});

test("retrying a graded question does not change the scoreboard snapshot", () => {
  const board = createArenaScoreboard();
  board.beginQuestion("q");
  board.grade(true);
  board.grade(false);
  assert.equal(board.home, 1);
  assert.equal(board.away, 0);
});

test("hockey jersey number stays 17 when skating left", () => {
  const { ctx, texts } = mockCtx();
  const state = createState({ initialPosition: 10, initialVelocity: -4, acceleration: 0 });
  state.velocity = -4;
  state.position = 10;
  createHockeyScene().draw(ctx, view, {
    state,
    showVectors: true,
    planetId: "earth",
  });
  assert.ok(texts.includes(JERSEY_NUMBER));
  assert.equal(texts.filter((t) => t === "71").length, 0);
});

test("hockey caption and ice markers stay off the dasher ads", () => {
  const { ctx, texts } = mockCtx();
  createHockeyScene().draw(ctx, view, {
    state: createState({ initialPosition: 10, initialVelocity: 0 }),
    showVectors: true,
    planetId: "earth",
  });
  assert.ok(texts.some((t) => t.includes("Arena Ice")));
  assert.ok(texts.some((t) => t.includes("x₀") || t.includes("x0")));
  assert.ok(texts.some((t) => t.includes("NORTH END")));
  assert.ok(texts.some((t) => t.includes("Δx")));
  assert.equal(texts.filter((t) => t === "NET").length, 0);
});

test("non-Earth hockey still names the habitat rink", () => {
  const { ctx, texts } = mockCtx();
  createHockeyScene().draw(ctx, view, {
    state: createState(),
    showVectors: true,
    planetId: "moon",
  });
  assert.ok(texts.some((t) => /Moon|habitat rink/i.test(t)));
});

test("hockey arena constants match the enclosed bowl", () => {
  assert.equal(SEAT_ROWS, 5);
  assert.equal(JERSEY_NUMBER, "17");
  assert.equal(GOAL_LEFT_M, -14.5);
  assert.equal(GOAL_RIGHT_M, 16.5);
});

test("hockey source un-mirrors 17, packs the bowl, and draws 3D nets", () => {
  assert.match(src, /fillText\(JERSEY_NUMBER/);
  assert.match(src, /scale\(face, 1\)/);
  assert.match(src, /#6e5849/);
  assert.match(src, /#262f38/);
  assert.match(src, /SEAT_ROWS/);
  assert.match(src, /rgba\(219, 234, 254, 0\.22\)/);
  assert.match(src, /#dc2626/);
  assert.match(src, /emitSpray|particles/);
  assert.match(src, /Arena Ice/);
  assert.equal(false, /fillText\("NET"/.test(src));
  assert.equal(false, /fillText\("17", 0, -27\)/.test(src));
});
