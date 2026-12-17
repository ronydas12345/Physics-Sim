/**
 * Narrative variable tests and patches. Story data owns the keys; the engine only evaluates them.
 */

import { labActionKey } from "../../shared/lab-events.js";

function cloneValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => (item && typeof item === "object" ? { ...item } : item));
  }
  return value;
}

export function emptyVars(story) {
  const raw = story?.variables || {};
  const next = {};
  for (const [key, value] of Object.entries(raw)) {
    next[key] = cloneValue(value);
  }
  return next;
}

const TOKEN = /\{([a-zA-Z0-9_]+)(?:\|([^}]+))?\}/g;

export function formatVarValue(value, fmt) {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "yes" : "no";
  const n = typeof value === "number" ? value : Number(value);
  if (Number.isFinite(n) && fmt) {
    if (fmt === "int") return String(Math.round(n));
    const digits = Number(fmt);
    if (Number.isFinite(digits)) return n.toFixed(digits);
  }
  if (Number.isFinite(n) && typeof value === "number") {
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }
  return String(value);
}

export function interpolateText(template, vars = {}) {
  if (template == null) return "";
  return String(template).replace(TOKEN, (_, key, fmt) => formatVarValue(vars[key], fmt));
}

export function ingestLabMeasurements(vars = {}, detail = {}) {
  if (!detail || typeof detail !== "object") return vars;
  const next = { ...vars };
  const angle = Number(detail.angleDeg);
  const v0 = Number(detail.v0);
  const g = Number(detail.g);
  const range = Number(detail.range);
  const time = Number(detail.time);
  const height = Number(detail.maxHeight);
  if (Number.isFinite(angle)) next.lastAngle = angle;
  if (Number.isFinite(v0)) next.lastSpeed = v0;
  if (Number.isFinite(g)) next.lastG = g;
  if (Number.isFinite(range)) next.lastRange = range;
  if (Number.isFinite(time)) next.lastTime = time;
  if (Number.isFinite(height)) next.lastHeight = height;
  if (Number.isFinite(angle) && Number.isFinite(range)) {
    if (Math.abs(angle - 30) <= 2) next.range30 = range;
    if (Math.abs(angle - 60) <= 2) next.range60 = range;
  }
  if (Number.isFinite(Number(next.range30)) && Number.isFinite(Number(next.range60))) {
    next.rangesMatch = Math.abs(Number(next.range30) - Number(next.range60)) <= 0.5;
  }
  return next;
}

export function addCatalogEntry(vars = {}, kind, entry) {
  if (!entry || typeof entry !== "object") return vars;
  const listKey = kind === "evidence" ? "evidence" : "notebook";
  const list = Array.isArray(vars[listKey]) ? vars[listKey].slice() : [];
  const id = entry.id || `${listKey}-${list.length + 1}`;
  if (list.some((item) => item?.id === id)) return vars;
  list.push({
    id,
    chapter: entry.chapter || null,
    title: interpolateText(entry.title || "", vars),
    text: interpolateText(entry.text || "", vars),
  });
  return { ...vars, [listKey]: list };
}

export function applyLabCompletion(vars, story, waitKey) {
  const spec = story?.labs?.[waitKey];
  if (!spec) return vars;
  let next = vars;
  if (spec.set || spec.add) next = applyPatch(next, spec);
  if (spec.note) next = addCatalogEntry(next, "notebook", spec.note);
  if (spec.evidence) next = addCatalogEntry(next, "evidence", spec.evidence);
  return next;
}

export function labWaitKey(story, detail = {}, currentWait = "") {
  if (detail?.waitFor) return labActionKey(detail.waitFor);
  const tutorialId = detail?.tutorialId;
  if (tutorialId && story?.labs) {
    for (const [key, spec] of Object.entries(story.labs)) {
      if (spec?.tutorialId === tutorialId) return key;
    }
    return labActionKey(tutorialId);
  }
  if (currentWait) return labActionKey(currentWait);
  return "lab-complete";
}

export function chapterProgress(story, sceneId, vars = {}, labDone = new Set()) {
  const chapters = story?.chapters || [];
  if (!chapters.length) return [];
  const current = story.scenes?.[sceneId]?.chapter || null;
  const currentIndex = chapters.findIndex((ch) => ch.id === current);
  return chapters.map((ch, index) => {
    const key = ch.waitFor ? labActionKey(ch.waitFor) : "";
    const complete = Boolean(vars[`labCh${index + 1}`]) || (key && labDone.has(key));
    const prev = chapters[index - 1];
    const prevKey = prev?.waitFor ? labActionKey(prev.waitFor) : "";
    const prevComplete =
      !prev || Boolean(vars[`labCh${index}`]) || (prevKey && labDone.has(prevKey));
    return {
      id: ch.id,
      index: ch.index ?? index,
      title: ch.title,
      start: ch.start,
      waitFor: ch.waitFor || null,
      current: ch.id === current,
      complete,
      unlocked: index === 0 || (currentIndex >= 0 && index <= currentIndex) || prevComplete,
    };
  });
}

export function conditionOk(when, vars = {}) {
  if (!when || typeof when !== "object") return true;
  return Object.entries(when).every(([key, expect]) => matches(vars[key], expect));
}

function matches(actual, expect) {
  if (expect && typeof expect === "object" && !Array.isArray(expect)) {
    if (Object.prototype.hasOwnProperty.call(expect, "eq")) return actual === expect.eq;
    if (Object.prototype.hasOwnProperty.call(expect, "neq")) return actual !== expect.neq;
    if (Object.prototype.hasOwnProperty.call(expect, "gte")) return Number(actual) >= Number(expect.gte);
    if (Object.prototype.hasOwnProperty.call(expect, "lte")) return Number(actual) <= Number(expect.lte);
    if (Object.prototype.hasOwnProperty.call(expect, "gt")) return Number(actual) > Number(expect.gt);
    if (Object.prototype.hasOwnProperty.call(expect, "lt")) return Number(actual) < Number(expect.lt);
    if (expect.truthy) return Boolean(actual);
    if (expect.falsy) return !actual;
  }
  return actual === expect;
}

export function applyPatch(vars = {}, patch = {}) {
  const next = { ...vars };
  if (patch.set && typeof patch.set === "object") {
    Object.assign(next, patch.set);
  }
  if (patch.add && typeof patch.add === "object") {
    for (const [key, amount] of Object.entries(patch.add)) {
      next[key] = Number(next[key] || 0) + Number(amount);
    }
  }
  return next;
}

export function applyLearningPatch(vars = {}, story, detail = {}) {
  const table = story?.learning || {};
  let next = { ...vars };
  if (detail.source === "hint") {
    next = applyPatch(next, table.hint || { set: { askedHint: true }, add: { labHints: 1 } });
  }
  const from = detail.from || detail.stageId || "";
  const condition = detail.condition || "";
  const tutorialId = detail.tutorialId || "";
  const scoped = tutorialId ? table.tutorials?.[tutorialId]?.[from]?.[condition] : null;
  if (scoped) next = applyPatch(next, scoped);
  const stagePatch = table.stages?.[from]?.[condition];
  if (stagePatch) next = applyPatch(next, stagePatch);
  if (detail.guidanceLevel === "supported") {
    next = applyPatch(next, { set: { neededSupport: true } });
  }
  return next;
}

export function learningComment(scene, action, detail = {}) {
  const table = scene?.on?.learning;
  if (!table) return null;
  if (action === "tutorial-hint") return table.hint || null;
  const from = detail.from || detail.stageId || "";
  return table[from] || null;
}
