import assert from "node:assert/strict";
import test from "node:test";
import { TRANSLATE_TASKS, gradeTranslate, sampleEquation } from "./translate.js";

test("translate catalog covers six representation tasks", () => {
  assert.equal(TRANSLATE_TASKS.length, 6);
  const ids = TRANSLATE_TASKS.map((task) => task.id);
  assert.ok(ids.includes("graph-to-diagram"));
  assert.ok(ids.includes("diagram-to-graph"));
  assert.ok(ids.includes("narrative-to-graph"));
  assert.ok(ids.includes("graph-to-narrative"));
  assert.ok(ids.includes("equation-to-graph"));
  assert.ok(ids.includes("builder"));
});

test("grades spreading-dot → increasing v(t)", () => {
  const task = TRANSLATE_TASKS.find((item) => item.id === "diagram-to-graph");
  assert.equal(gradeTranslate(task, "up").ok, true);
  assert.equal(gradeTranslate(task, "const").ok, false);
});

test("graph builder accepts slowing-while-right by slope sign, not pixels", () => {
  const task = TRANSLATE_TASKS.find((item) => item.id === "builder");
  assert.equal(gradeTranslate(task, { startY: 6, slope: -2 }).ok, true);
  assert.equal(gradeTranslate(task, { startY: 6, slope: 2 }).ok, false);
});

test("equation sample matches x = v0 t for constant velocity", () => {
  const snap = sampleEquation(0, 4, 0, 3);
  assert.equal(snap.position, 12);
  assert.equal(snap.velocity, 4);
});
