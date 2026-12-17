/**
 * Shared HOME / AWAY challenge scoring for illustrated arenas (1.2 hockey, 1.5 basketball).
 * Correct → HOME +1. Incorrect → AWAY +1. Each graded question counts once.
 */

export function createArenaScoreboard() {
  let home = 0;
  let away = 0;
  let questionKey = null;
  let graded = false;
  let lastApplied = null;
  return {
    get home() {
      return home;
    },
    get away() {
      return away;
    },
    get graded() {
      return graded;
    },
    snapshot() {
      return { home, away, graded, lastApplied };
    },
    reset() {
      home = 0;
      away = 0;
      questionKey = null;
      graded = false;
      lastApplied = null;
    },
    beginQuestion(key) {
      questionKey = key == null ? null : String(key);
      graded = false;
      lastApplied = null;
    },
    grade(ok) {
      if (graded) {
        return { home, away, applied: false, ok: Boolean(lastApplied?.ok) };
      }
      graded = true;
      const hit = Boolean(ok);
      if (hit) home += 1;
      else away += 1;
      lastApplied = { ok: hit, key: questionKey };
      return { home, away, applied: true, ok: hit };
    },
  };
}

export function challengeQuestionKey(spec, fallback = "") {
  if (!spec) return fallback || "none";
  if (spec.id) return String(spec.id);
  return `${spec.type || "q"}:${spec.goalLabel || spec.unknownLabel || fallback}`;
}
