import assert from "node:assert/strict";
import test from "node:test";
import { walkStory } from "../../engine/narrative-engine.js";
import { representingMotionBriefingStory } from "./briefing.js";

test("1.3 briefing uses the established facility cast and backgrounds", () => {
  assert.equal(representingMotionBriefingStory.characters.mara.name, "Mara");
  assert.equal(representingMotionBriefingStory.characters.elias.name, "Elias");
  const frames = walkStory(representingMotionBriefingStory);
  const bgs = new Set(frames.map((frame) => frame.background));
  assert.ok(bgs.has("facility-interior"));
  assert.ok(bgs.has("testing-area"));
  assert.ok(bgs.has("simulation-focus"));
  assert.ok(frames.some((frame) => frame.speaker === "Mara"));
  assert.ok(frames.some((frame) => frame.speaker === "Elias"));
  assert.equal(frames[frames.length - 1].complete, true);
});

test("1.3 briefing waits for Play, not a 1.1 nudge", () => {
  const line = representingMotionBriefingStory.scenes["simulation-focus"].lines.find((item) => item.waitFor);
  assert.equal(line.waitFor, "play");
});
