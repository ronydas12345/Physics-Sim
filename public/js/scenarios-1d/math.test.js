import assert from "node:assert/strict";
import test from "node:test";
import { createState, setDisplayedPosition, setPositiveRight } from "../../../lib/vectors1d.js";
import {
  CORRIDOR_PLACES,
  HALLWAY_PLACES,
  ROBOT_PLACES,
  TRAIN_PLACES,
  createMotion,
  flavorChallengePrompt,
  nearestPlace,
  pathLength,
  pathLegs,
  pathSegments,
  previousPosition,
  snapMotion,
  tickMotion,
  travelTo,
} from "./math.js";

function move(state, ...positions) {
  for (const x of positions) setDisplayedPosition(state, x);
  return state;
}

test("path length follows history, not |final − initial|", () => {
  const state = move(createState(), 5, 2);
  assert.equal(pathLength(state.history), 8);
  assert.deepEqual(
    pathSegments(state.history).map((seg) => seg.length),
    [5, 3],
  );
});

test("path legs color by direction and drop a lane on each reverse", () => {
  const out = pathLegs(move(createState(), 5, 2).history);
  assert.equal(out[0].rightward, true);
  assert.equal(out[0].lane, 0);
  assert.equal(out[1].rightward, false);
  assert.equal(out[1].lane, 1);
  const onward = pathLegs(move(createState(), 4, 7).history);
  assert.equal(onward[0].lane, 0);
  assert.equal(onward[1].lane, 0);
  assert.equal(onward.every((leg) => leg.rightward), true);
});

test("round trip keeps distance while displacement is a physics concern", () => {
  const state = move(createState(), 5, 0);
  assert.equal(pathLength(state.history), 10);
  assert.equal(previousPosition(state), 5);
});

test("school hallway is the default place list and includes Room 104", () => {
  assert.equal(HALLWAY_PLACES[0].label, "Stairwell");
  assert.equal(HALLWAY_PLACES.find((p) => p.id === "lockers").x, 0);
  assert.equal(HALLWAY_PLACES.find((p) => p.id === "room-104").x, 8);
  assert.ok(HALLWAY_PLACES.some((p) => p.id === "gym"));
  assert.ok(HALLWAY_PLACES.some((p) => p.id === "trophy"));
  assert.ok(HALLWAY_PLACES.some((p) => p.id === "cafeteria"));
  assert.ok(HALLWAY_PLACES.some((p) => p.id === "library"));
  assert.ok(HALLWAY_PLACES.every((p) => p.x >= -12 && p.x <= 12));
});

test("robot and train places sit on the same one-dimensional axis", () => {
  assert.equal(ROBOT_PLACES.find((p) => p.id === "station-b").x, 6);
  assert.equal(ROBOT_PLACES.find((p) => p.id === "charge").x, -8);
  assert.ok(ROBOT_PLACES.some((p) => p.id === "receiving"));
  assert.ok(ROBOT_PLACES.some((p) => p.id === "shipping"));
  assert.equal(TRAIN_PLACES.find((p) => p.id === "central").x, 0);
  assert.equal(TRAIN_PLACES.find((p) => p.id === "north").x, 6);
  assert.ok(TRAIN_PLACES.some((p) => p.id === "harbor"));
  assert.ok(TRAIN_PLACES.some((p) => p.id === "ridge"));
});

test("nearest place is null when the object is between stations", () => {
  assert.equal(nearestPlace(TRAIN_PLACES, 3, 0.5), null);
  assert.equal(nearestPlace(TRAIN_PLACES, 0, 0.5).id, "central");
});

test("visual interpolation reaches the destination without extra history", () => {
  const state = createState();
  const motion = createMotion(0);
  setDisplayedPosition(state, 5);
  assert.equal(state.history.length, 2);
  travelTo(motion, state.currentPosition, 0);
  tickMotion(motion, 300, 0.016);
  assert.ok(motion.displayX > 0 && motion.displayX < 5);
  tickMotion(motion, 2000, 0.5);
  assert.equal(motion.displayX, 5);
  assert.equal(state.history.length, 2);
  assert.equal(state.distanceTraveled, 5);
});

test("changing the positive direction does not add path length", () => {
  const state = move(createState(), 5);
  const before = pathLength(state.history);
  setPositiveRight(state, false);
  assert.equal(pathLength(state.history), before);
  assert.equal(state.currentPosition, 5);
});

test("snap does not leave a travel in progress", () => {
  const motion = createMotion(2);
  travelTo(motion, 8, 0);
  snapMotion(motion, 8);
  assert.equal(motion.moving, false);
  assert.equal(motion.displayX, 8);
});

test("challenge flavor stays tied to the shared prompt types", () => {
  const spec = { type: "round-trip", prompt: "base" };
  assert.match(flavorChallengePrompt(spec, "hallway"), /lockers/i);
  assert.match(flavorChallengePrompt(spec, "robot"), /hub/i);
  assert.match(flavorChallengePrompt({ type: "position-distance", prompt: "base" }, "train"), /train/i);
  assert.match(flavorChallengePrompt(spec, "corridor"), /origin mark/i);
});

test("facility corridor places sit on the same one-dimensional axis", () => {
  assert.equal(CORRIDOR_PLACES.find((p) => p.id === "origin").x, 0);
  assert.equal(CORRIDOR_PLACES.find((p) => p.id === "bay").x, -10);
  assert.equal(CORRIDOR_PLACES.find((p) => p.id === "control").x, 11);
});
