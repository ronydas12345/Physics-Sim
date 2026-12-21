/**
 * Visual contract for Simulation 2.3 reskins.
 * Pair forces stay in lib/thirdlaw.js — scene and both FBDs read forcePair(state).
 */

export const THIRD_LAYER = Object.freeze({
  SKY: 0.15,
  MID: 0.38,
  TRACK: 0,
  FORE: 0,
});

export const TELEMETRY = Object.freeze({ x: 16, y: 14, w: 229, maxY: 185 });
export const TELEMETRY_RIGHT = TELEMETRY.x + TELEMETRY.w;
export const TELEMETRY_MAX_Y = TELEMETRY.maxY;
export const HUD_SAFE_X = 255;
export const HUD_SAFE_Y = 195;

export const HERO_INK = "#0f172a";
export const HERO_STROKE = 2.2;
export const SPECULAR = "rgba(255, 255, 255, 0.92)";
export const CONTACT_SHADOW = "rgba(15, 23, 42, 0.36)";
export const MID_STROKE = "#475569";
export const MID_STROKE_W = 1.25;
export const MID_SATURATE = 0.8;

export const COLOR_A = "#1d4ed8";
export const COLOR_B = "#d97706";
export const COLOR_EXT = "#0f766e";
export const COLOR_NET = "#6d28d9";

export function inTelemetryBox(x, y) {
  return x >= TELEMETRY.x && x <= TELEMETRY_RIGHT && y >= TELEMETRY.y && y <= TELEMETRY.maxY;
}

export function thirdHorizonOf(g = 9.8, planetId = "earth") {
  const id = planetId || "earth";
  const gVal = Number.isFinite(Number(g)) ? Number(g) : 9.8;
  if (id === "moon" || id === "mercury") return { planetId: id, family: "airless", g: gVal };
  if (id === "mars") return { planetId: "mars", family: "mars", g: gVal };
  if (id === "venus") return { planetId: "venus", family: "venus", g: gVal };
  if (id === "jupiter" || id === "saturn" || id === "uranus" || id === "neptune") {
    return { planetId: id, family: id === "jupiter" ? "jupiter" : "ice", g: gVal };
  }
  if (gVal < 2.4) return { planetId: "moon", family: "airless", g: gVal };
  if (gVal < 6) return { planetId: "mars", family: "mars", g: gVal };
  if (gVal > 18) return { planetId: "jupiter", family: "jupiter", g: gVal };
  return { planetId: "earth", family: "earth", g: gVal };
}

export function massRadius(mass, lo = 16, hi = 36) {
  return Math.max(lo, Math.min(hi, 12 + 6 * Math.sqrt(Math.max(Number(mass) || 0.1, 0.1))));
}
