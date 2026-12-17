/**
 * Hoop / target placement and challenge success for personified scenarios.
 * Uses the projectile closed-form results; never a second physics engine.
 */

import { analytical, goalTolerance, measuredGoal } from "../../../lib/projectile.js";

export function launchRange(v0, angleDeg, g) {
  return analytical(v0, angleDeg, g).range;
}

/**
 * Where the hoop belongs in world meters.
 * Normal mode: the current launch's range, so the shot is always makeable.
 * Challenge mode: the secret launch's range, so a wrong guess misses.
 */
export function hoopWorldX({
  v0,
  angleDeg,
  g,
  challengeActive = false,
  secrets = null,
  vertical = false,
} = {}) {
  if (vertical || Number(angleDeg) === 90) return null;
  if (challengeActive && secrets) {
    return launchRange(secrets.v0, secrets.angleDeg, secrets.g);
  }
  return launchRange(v0, angleDeg, g);
}

/** Same closed-form range used for hoop, tank, or any landing marker. */
export const targetWorldX = hoopWorldX;

export function challengeIsClose(spec, measured) {
  if (!spec || !Number.isFinite(measured)) return false;
  return Math.abs(measured - spec.goalValue) <= goalTolerance(spec.goalKey, spec.goalValue);
}

export function challengeOutcome(sim, spec) {
  if (!spec || !sim?.landed) return null;
  const measured = measuredGoal(sim, spec.goalKey);
  return {
    measured,
    close: challengeIsClose(spec, measured),
  };
}
