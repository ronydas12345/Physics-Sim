import assert from "node:assert/strict";
import test from "node:test";
import {
  addCatalogEntry,
  applyLabCompletion,
  applyLearningPatch,
  applyPatch,
  chapterProgress,
  conditionOk,
  emptyVars,
  ingestLabMeasurements,
  interpolateText,
  labWaitKey,
  learningComment,
} from "./conditions.js";

test("variable conditions compare equality and numeric bounds", () => {
  const vars = { inspectedReport: true, launches: 2, interpretation: "range" };
  assert.equal(conditionOk(null, vars), true);
  assert.equal(conditionOk({ inspectedReport: true }, vars), true);
  assert.equal(conditionOk({ inspectedReport: false }, vars), false);
  assert.equal(conditionOk({ launches: { gte: 2 } }, vars), true);
  assert.equal(conditionOk({ launches: { gt: 2 } }, vars), false);
  assert.equal(conditionOk({ interpretation: { neq: "missing" } }, vars), true);
});

test("patches set and increment narrative variables", () => {
  const start = emptyVars({ variables: { launches: 0, inspectedReport: false } });
  const next = applyPatch(start, { set: { inspectedReport: true }, add: { launches: 1 } });
  assert.equal(next.inspectedReport, true);
  assert.equal(next.launches, 1);
  assert.equal(start.launches, 0);
});

test("learning patches map guided-lab mistakes onto story variables", () => {
  const story = {
    variables: { missedComponents: false, neededSupport: false, askedHint: false, labErrors: 0, labHints: 0 },
    learning: {
      hint: { set: { askedHint: true }, add: { labHints: 1 } },
      stages: {
        "hv-check": {
          CONCEPT_MISUNDERSTANDING: { set: { missedComponents: true }, add: { labErrors: 1 } },
        },
      },
    },
  };
  const vars = emptyVars(story);
  const missed = applyLearningPatch(vars, story, {
    from: "hv-check",
    condition: "CONCEPT_MISUNDERSTANDING",
    guidanceLevel: "supported",
  });
  assert.equal(missed.missedComponents, true);
  assert.equal(missed.neededSupport, true);
  assert.equal(missed.labErrors, 1);
  const hinted = applyLearningPatch(vars, story, { source: "hint", stageId: "launch" });
  assert.equal(hinted.askedHint, true);
  assert.equal(hinted.labHints, 1);
  assert.equal(hinted.neededSupport, false);
  const firstTry = applyLearningPatch(vars, story, {
    from: "hv-check",
    condition: "CORRECT_FIRST_ATTEMPT",
    guidanceLevel: "standard",
  });
  assert.equal(firstTry.missedComponents, false);
  assert.equal(learningComment({ on: { learning: { hint: { text: "hint" }, "hv-check": { text: "vx" } } } }, "tutorial-hint").text, "hint");
  assert.equal(
    learningComment({ on: { learning: { "hv-check": { text: "vx" } } } }, "tutorial-branch", { from: "hv-check" }).text,
    "vx",
  );
});

test("emptyVars clones notebook arrays so chapters do not share evidence", () => {
  const story = { variables: { notebook: [], evidence: [] } };
  const a = emptyVars(story);
  a.notebook.push({ id: "vx" });
  assert.equal(story.variables.notebook.length, 0);
  assert.equal(emptyVars(story).notebook.length, 0);
});

test("interpolateText fills measured values and leaves missing keys as dashes", () => {
  assert.equal(interpolateText("Range {lastRange} m at {lastAngle}°", { lastRange: 35.2, lastAngle: 30 }), "Range 35.2 m at 30°");
  assert.equal(interpolateText("{rangesMatch}", { rangesMatch: true }), "yes");
  assert.equal(interpolateText("{lastRange}", {}), "—");
  assert.equal(interpolateText("{lastRange|int}", { lastRange: 35.8 }), "36");
});

test("lab measurements write last* keys and complementary-range match", () => {
  let vars = ingestLabMeasurements({}, { angleDeg: 30, v0: 20, g: 9.8, range: 35.3, time: 2.0, maxHeight: 5.1 });
  vars = ingestLabMeasurements(vars, { angleDeg: 60, range: 35.4 });
  assert.equal(vars.lastAngle, 60);
  assert.equal(vars.range30, 35.3);
  assert.equal(vars.range60, 35.4);
  assert.equal(vars.rangesMatch, true);
});

test("catalog entries keep unique ids and interpolate at write time", () => {
  const vars = addCatalogEntry({ lastRange: 12.5, notebook: [] }, "notebook", {
    id: "vx-constant",
    title: "Components",
    text: "Last landing {lastRange} m.",
  });
  assert.equal(vars.notebook[0].text, "Last landing 12.5 m.");
  const again = addCatalogEntry(vars, "notebook", { id: "vx-constant", text: "other" });
  assert.equal(again.notebook.length, 1);
});

test("lab completion patches and wait keys stay unique per chapter", () => {
  const story = {
    labs: {
      "lab:ch1-vectors": {
        tutorialId: "1-5-ch1-vectors",
        set: { labCh1: true },
        note: { id: "n1", text: "filed {lastRange}" },
      },
      "lab:ch2-hv": { tutorialId: "1-5-ch2-hv", set: { labCh2: true } },
    },
    chapters: [
      { id: "ch1", index: 0, title: "Incident", waitFor: "lab:ch1-vectors" },
      { id: "ch2", index: 1, title: "Reconstruction", waitFor: "lab:ch2-hv" },
    ],
    scenes: { "ch1-lab": { chapter: "ch1" }, "ch2-brief": { chapter: "ch2" } },
  };
  const next = applyLabCompletion({ lastRange: 20, notebook: [] }, story, "lab:ch1-vectors");
  assert.equal(next.labCh1, true);
  assert.match(next.notebook[0].text, /20/);
  assert.equal(labWaitKey(story, { tutorialId: "1-5-ch2-hv" }), "lab:ch2-hv");
  assert.equal(labWaitKey(story, { tutorialId: "1-5-range-intro" }, "lab:ch1-vectors"), "1-5-range-intro");
  assert.equal(labWaitKey({ id: "arrival" }, { tutorialId: "1-5-range-intro" }), "lab-complete");
  const progress = chapterProgress(story, "ch1-lab", next, new Set(["lab:ch1-vectors"]));
  assert.equal(progress[0].complete, true);
  assert.equal(progress[0].current, true);
  assert.equal(progress[1].unlocked, true);
  assert.equal(progress[1].complete, false);
});

test("tutorial-scoped learning patches do not collide across chapter labs", () => {
  const story = {
    variables: { missedComponents: false, missedHv: false, labErrors: 0 },
    learning: {
      tutorials: {
        "1-5-ch1-vectors": {
          "concept-check": { CONCEPT_MISUNDERSTANDING: { set: { missedComponents: true }, add: { labErrors: 1 } } },
        },
        "1-5-ch2-hv": {
          "concept-check": { CONCEPT_MISUNDERSTANDING: { set: { missedHv: true }, add: { labErrors: 1 } } },
        },
      },
    },
  };
  const ch2 = applyLearningPatch(emptyVars(story), story, {
    tutorialId: "1-5-ch2-hv",
    from: "concept-check",
    condition: "CONCEPT_MISUNDERSTANDING",
  });
  assert.equal(ch2.missedHv, true);
  assert.equal(ch2.missedComponents, false);
});
