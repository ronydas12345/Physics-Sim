import assert from "node:assert/strict";
import test from "node:test";
import { walkStory } from "../../engine/narrative-engine.js";
import { scalars1dBriefingStory } from "./briefing.js";

test("1.1 briefing uses the established facility cast and backgrounds", () => {
  assert.equal(scalars1dBriefingStory.characters.mara.name, "Mara");
  assert.equal(scalars1dBriefingStory.characters.elias.name, "Elias");
  const frames = walkStory(scalars1dBriefingStory);
  const bgs = new Set(frames.map((frame) => frame.background));
  assert.ok(bgs.has("facility-interior"));
  assert.ok(bgs.has("testing-area"));
  assert.ok(bgs.has("simulation-focus"));
  assert.ok(frames.some((frame) => frame.speaker === "Mara"));
  assert.ok(frames.some((frame) => frame.speaker === "Elias"));
  assert.equal(frames[frames.length - 1].complete, true);
});

test("1.1 briefing waits for a lab nudge, not the full projectile tutorial", () => {
  const line = scalars1dBriefingStory.scenes["simulation-focus"].lines.find((item) => item.waitFor);
  assert.equal(line.waitFor, "nudge");
});
