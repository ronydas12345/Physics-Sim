import assert from "node:assert/strict";
import test from "node:test";
import { walkStory } from "../../engine/narrative-engine.js";
import { motion1dBriefingStory } from "./briefing.js";

test("1.2 briefing uses the established facility cast and backgrounds", () => {
  assert.equal(motion1dBriefingStory.characters.mara.name, "Mara");
  assert.equal(motion1dBriefingStory.characters.elias.name, "Elias");
  const frames = walkStory(motion1dBriefingStory);
  const bgs = new Set(frames.map((frame) => frame.background));
  assert.ok(bgs.has("facility-interior"));
  assert.ok(bgs.has("testing-area"));
  assert.ok(bgs.has("simulation-focus"));
  assert.ok(frames.some((frame) => frame.speaker === "Mara"));
  assert.ok(frames.some((frame) => frame.speaker === "Elias"));
  assert.equal(frames[frames.length - 1].complete, true);
});

test("1.2 briefing waits for Play, not a 1.1 nudge", () => {
  const line = motion1dBriefingStory.scenes["simulation-focus"].lines.find((item) => item.waitFor);
  assert.equal(line.waitFor, "play");
});
