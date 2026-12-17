import assert from "node:assert/strict";
import test from "node:test";
import { createLabBus } from "../../../shared/lab-events.js";
import { getLearningTutorial, getLearningTutorialById } from "../../../learning/registry.js";
import { createLinearTutorial } from "../../../learning/engine/linear-engine.js";
import { createNarrativeSession, walkStory } from "../../engine/narrative-engine.js";
import { quietVectorLabs } from "../../../learning/tutorials/quiet-vector-labs.js";
import { quietVectorStory } from "./quiet-vector.js";

const WAIT = [
  "lab:ch1-vectors",
  "lab:ch2-hv",
  "lab:ch3-complement",
  "lab:ch4-graphs",
  "lab:ch5-reconstruct",
];

function skipToWait(session) {
  session.skipAll();
  return session.view();
}

test("Quiet Vector is five sequential chapters with unique lab waits", () => {
  assert.equal(quietVectorStory.id, "quiet-vector");
  assert.equal(quietVectorStory.chapters.length, 5);
  assert.deepEqual(
    quietVectorStory.chapters.map((ch) => ch.waitFor),
    WAIT,
  );
  assert.deepEqual(Object.keys(quietVectorStory.labs), WAIT);
  const waits = Object.values(quietVectorStory.scenes)
    .flatMap((scene) => [scene.waitFor, ...(scene.lines || []).map((line) => line.waitFor)])
    .filter(Boolean);
  assert.deepEqual([...new Set(waits)].sort(), [...WAIT].sort());
  for (const key of WAIT) {
    assert.equal(quietVectorStory.labs[key].tutorialId.startsWith("1-5-ch"), true);
  }
});

test("each chapter lab is registered without replacing the free-explore 1-5 path", () => {
  assert.equal(getLearningTutorial("1-5").id, "1-5-range-intro");
  for (const def of quietVectorLabs) {
    assert.equal(getLearningTutorialById(def.id)?.id, def.id);
    assert.equal(def.simulationId, "1-5");
  }
});

test("30°/60° conditions are explicit in the complementary-angle lab and story", () => {
  const lab = getLearningTutorialById("1-5-ch3-complement");
  const prompt = JSON.stringify(lab.stages["concept-check"].question);
  assert.match(prompt, /Same launch speed, same launch and landing height, negligible air resistance/);
  const text = JSON.stringify(quietVectorStory.scenes["ch3-brief"].lines);
  assert.match(text, /Equal launch speeds/);
  assert.match(text, /Equal launch and landing heights/);
  assert.match(text, /Negligible air resistance/);
});

test("a session without a lab bus still walks all five chapters", () => {
  const frames = walkStory(quietVectorStory);
  assert.equal(frames.at(-1).complete, true);
  const chapters = [...new Set(frames.map((frame) => frame.chapter).filter(Boolean))];
  assert.deepEqual(chapters, ["ch1", "ch2", "ch3", "ch4", "ch5"]);
});

test("skip all with a bus stops at each unique wait and resumes after that lab", () => {
  const bus = createLabBus();
  const session = createNarrativeSession(quietVectorStory, { bus });
  for (const key of WAIT) {
    const blocked = skipToWait(session);
    assert.equal(blocked.complete, false, key);
    assert.equal(blocked.waitingForLab, true, key);
    assert.equal(blocked.waitFor, key, key);
    session.notify(key);
    session.advance();
  }
  session.skipAll();
  assert.equal(session.view().complete, true);
  assert.equal(session.view().variables.labCh1, true);
  assert.equal(session.view().variables.labCh5, true);
  assert.ok(session.view().notebook.length >= 5);
  assert.ok(session.view().evidence.length >= 5);
});

test("lab results interpolate into the return scene and persist across restore", () => {
  const bus = createLabBus();
  const session = createNarrativeSession(quietVectorStory, { bus });
  skipToWait(session);
  session.notify("land", { angleDeg: 30, v0: 20, g: 9.8, range: 35.3, time: 2.04, maxHeight: 5.1 });
  session.notify("lab:ch1-vectors");
  session.advance();
  session.skipAll();
  assert.equal(session.view().waitFor, "lab:ch2-hv");
  const line = session.view().history.find((entry) => entry.sceneId === "ch1-return");
  assert.match(line.text, /35\.3/);
  assert.match(line.text, /30/);
  const loaded = createNarrativeSession(quietVectorStory, { bus });
  assert.ok(loaded.restore(session.snapshot()));
  assert.equal(loaded.view().waitFor, "lab:ch2-hv");
  assert.equal(loaded.view().waitingForLab, true);
  assert.equal(loaded.view().variables.lastRange, 35.3);
  assert.equal(loaded.view().variables.labCh1, true);
  assert.ok(loaded.view().notebook.some((note) => note.id === "vx-constant"));
});

test("finishing chapter 1 does not skip later waits, and revisits do not advance", () => {
  const bus = createLabBus();
  const session = createNarrativeSession(quietVectorStory, { bus });
  skipToWait(session);
  session.notify("lab:ch1-vectors");
  session.advance();
  skipToWait(session);
  assert.equal(session.view().waitFor, "lab:ch2-hv");
  const scene = session.view().sceneId;
  const lineIndex = session.view().lineIndex;
  session.notify("lab:ch1-vectors");
  assert.equal(session.view().sceneId, scene);
  assert.equal(session.view().lineIndex, lineIndex);
  assert.equal(session.view().waitingForLab, true);
  assert.equal(session.view().waitFor, "lab:ch2-hv");
});

test("result-aware dialogue changes when a concept check was missed", () => {
  const bus = createLabBus();
  const session = createNarrativeSession(quietVectorStory, { bus });
  skipToWait(session);
  session.notify("tutorial-branch", {
    tutorialId: "1-5-ch1-vectors",
    from: "concept-check",
    condition: "CONCEPT_MISUNDERSTANDING",
    guidanceLevel: "supported",
  });
  session.notify("land", { angleDeg: 30, range: 18 });
  session.notify("lab:ch1-vectors");
  session.advance();
  const line = session.view().history.find((entry) => entry.sceneId === "ch1-return");
  assert.match(line.text, /vx and vy/);
  assert.equal(session.view().variables.missedComponents, true);
});

test("final chapter quotes prior labs once they are complete", () => {
  const bus = createLabBus();
  const session = createNarrativeSession(quietVectorStory, { bus });
  for (const key of WAIT) {
    skipToWait(session);
    session.notify("land", { angleDeg: key.includes("ch3") ? 60 : 45, range: 40, v0: 20, g: 9.8, time: 2, maxHeight: 8 });
    session.notify(key);
    session.advance();
  }
  session.skipAll();
  assert.equal(session.view().complete, true);
  const texts = session.view().history.map((entry) => entry.text).join("\n");
  assert.match(texts, /vx stayed constant/);
  assert.match(texts, /hang time is vertical/i);
  assert.match(texts, /30° and 60°/);
  assert.match(texts, /missing graphs/i);
});

test("the chapter-1 guided path still requires a launch", () => {
  const lab = createLinearTutorial(getLearningTutorialById("1-5-ch1-vectors"));
  while (lab.view().stageId !== "action") lab.advance();
  assert.equal(lab.view().needsAction, true);
  lab.observe("launch");
  assert.equal(lab.view().stageId, "observe");
});
