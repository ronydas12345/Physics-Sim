/**
 * Visual contract for Simulation 3.4 reskins.
 * Energy numbers stay in lib/conservation.js.
 */

export const ENERGY_LAYER = Object.freeze({
  SKY: 0.15,
  MID: 0.38,
  TRACK: 0,
  FORE: 0,
});

export const BAND = Object.freeze({
  HUD: [0, 0.16],
  BACKDROP: [0.16, 0.48],
  SYSTEM: [0.48, 0.72],
  RULER: [0.72, 0.86],
  APRON: [0.86, 1],
});

export const TELEMETRY = Object.freeze({ x: 16, y: 14, w: 229, maxY: 185 });
export const TELEMETRY_RIGHT = TELEMETRY.x + TELEMETRY.w;
export const TELEMETRY_MAX_Y = TELEMETRY.maxY;
export const HUD_SAFE_X = 255;
export const HUD_SAFE_Y = 195;

export const MASS_SCALE_MIN = 0.85;
export const MASS_SCALE_MAX = 1.3;
export const MASS_REF = 2;

export const HERO_INK = "#0f172a";
export const HERO_STROKE = 2.2;
export const SPECULAR = "rgba(255, 255, 255, 0.92)";
export const CONTACT_SHADOW = "rgba(15, 23, 42, 0.36)";
export const MID_STROKE = "#475569";
export const MID_STROKE_W = 1.25;
export const MID_SATURATE = 0.8;

export const ENERGY_COLOR = Object.freeze({
  KE: "#f59e0b",
  Ug: "#2563eb",
  Us: "#7c3aed",
  Eth: "#b45309",
  total: "#0f172a",
});

export function massScale(mass, ref = MASS_REF) {
  const raw = Math.sqrt(Math.max(Number(mass) || 0.1, 0.1) / ref);
  return Math.min(MASS_SCALE_MAX, Math.max(MASS_SCALE_MIN, raw));
}

export function inTelemetryBox(x, y) {
  return x >= TELEMETRY.x && x <= TELEMETRY_RIGHT && y >= TELEMETRY.y && y <= TELEMETRY.maxY;
}

/**
 * Bind Layer 0/1 to the live g / planet chip. Mercury vs Mars share ~3.7 m/s²,
 * so an explicit non-Earth chip wins; Earth/custom band by g.
 */
export function energyHorizonOf(snap = {}) {
  const id = snap.planetId || "earth";
  const gVal = Number.isFinite(Number(snap.g)) ? Number(snap.g) : 9.8;
  if (id === "moon" || id === "mercury") return { planetId: id, family: "airless", g: gVal };
  if (id === "mars") return { planetId: "mars", family: "mars", g: gVal };
  if (id === "venus") return { planetId: "venus", family: "venus", g: gVal };
  if (id === "jupiter" || id === "saturn" || id === "uranus" || id === "neptune") {
    return { planetId: id, family: "ice", g: gVal };
  }
  if (gVal < 2.4) return { planetId: "moon", family: "airless", g: gVal };
  if (gVal < 6) return { planetId: "mars", family: "mars", g: gVal };
  if (gVal > 12) return { planetId: "custom", family: "chamber", g: gVal };
  return { planetId: "earth", family: "earth", g: gVal };
}
