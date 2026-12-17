import assert from "node:assert/strict";
import test from "node:test";
import { challengeQuestionKey, createArenaScoreboard } from "./challenge-scoreboard.js";

test("correct answers increment HOME once", () => {
  const board = createArenaScoreboard();
  board.beginQuestion("a");
  const first = board.grade(true);
  assert.equal(first.applied, true);
  assert.equal(first.home, 1);
  assert.equal(first.away, 0);
  const retry = board.grade(true);
  assert.equal(retry.applied, false);
  assert.equal(board.home, 1);
  assert.equal(board.away, 0);
});

test("incorrect answers increment AWAY once", () => {
  const board = createArenaScoreboard();
  board.beginQuestion("b");
  board.grade(false);
  board.grade(false);
  assert.equal(board.home, 0);
  assert.equal(board.away, 1);
});

test("a new question can score again", () => {
  const board = createArenaScoreboard();
  board.beginQuestion("1");
  board.grade(true);
  board.beginQuestion("2");
  board.grade(false);
  assert.equal(board.home, 1);
  assert.equal(board.away, 1);
});

test("reset clears both sides", () => {
  const board = createArenaScoreboard();
  board.beginQuestion("1");
  board.grade(true);
  board.reset();
  assert.equal(board.home, 0);
  assert.equal(board.away, 0);
  assert.equal(board.graded, false);
});

test("challengeQuestionKey prefers spec.id", () => {
  assert.equal(challengeQuestionKey({ id: "q-3", type: "stop-time" }), "q-3");
  assert.equal(challengeQuestionKey({ type: "stop-time", goalLabel: "time" }), "stop-time:time");
});
