/**
 * Locked visual contract for Simulation 2.1 reskins.
 * Physics stays in lib/systems1d.js — these numbers only place scenery.
 */

export const CM_LAYER = Object.freeze({
  SKY: 0.15,
  MID: 0.38,
  TRACK: 0,
  FORE: 0,
});

export const BAND = Object.freeze({
  HUD: [0, 0.14],
  BACKDROP: [0.14, 0.48],
  SYSTEM: [0.48, 0.72],
  RULER: [0.72, 0.84],
  APRON: [0.84, 1],
  TRACK: [0.66, 0.71],
  BALLAST: [0.66, 0.73],
});

export const RULER = Object.freeze({
  min: -20,
  max: 20,
  major: 5,
  minor: 1,
});

export const STANCHIONS = Object.freeze([-20, -10, 0, 10, 20]);

export const MASS_SCALE_MIN = 0.85;
export const MASS_SCALE_MAX = 1.3;
export const MASS_REF = 2;
export const CM_RADIUS = 12;
export const BASE_PUCK_R = 16;
export const BASE_BOGIE_W = 46;
export const BASE_BOGIE_H = 18;
export const BASE_NODE_R = 15;
export const GRID_PX = 32;

export const TELEMETRY = Object.freeze({ x: 16, y: 14, w: 229, maxY: 185 });
export const TELEMETRY_RIGHT = TELEMETRY.x + TELEMETRY.w;
export const HUD_SAFE_X = 255;
export const HUD_SAFE_Y = 195;

export const HERO_INK = "#0f172a";
export const HERO_STROKE = 2.2;
export const SPECULAR = "rgba(255, 255, 255, 0.92)";
export const CONTACT_SHADOW = "rgba(15, 23, 42, 0.36)";
export const MID_STROKE = "#475569";
export const MID_STROKE_W = 1.25;
export const MID_SATURATE = 0.8;

export const SKINS = Object.freeze({
  booster: Object.freeze({
    id: "booster",
    a: "#38bdf8",
    aAlt: "#e2e5e9",
    b: "#fb923c",
    bAlt: "#f8fafc",
    cm: "#c4b5fd",
    cmStroke: "#0f172a",
    cmStrokeW: HERO_STROKE,
    cmHint: "#c4b5fd",
    dropTick: true,
    trail: null,
    dark: true,
    labelFromContact: 44,
    velArrowLift: 42,
    system: Object.freeze({
      kind: "caps",
      stroke: "#2dd4bf",
      cap: "#818cf8",
      fill: "rgba(45, 212, 191, 0.05)",
    }),
  }),
  skatepark: Object.freeze({
    id: "skatepark",
    a: "#0f766e",
    b: "#ea580c",
    cm: "#fef3c7",
    cmStroke: "#9a3412",
    cmStrokeW: HERO_STROKE,
    cmHint: "#9a3412",
    dropTick: true,
    trail: "rgba(154, 52, 18, 0.45)",
    dark: false,
    labelFromContact: 56,
    velArrowLift: 52,
    system: Object.freeze({
      kind: "dash",
      stroke: "#0d9488",
      fill: "rgba(13, 148, 136, 0.06)",
      tag: Object.freeze({
        kind: "pill",
        fill: "rgba(15, 23, 42, 0.90)",
        stroke: "#2dd4bf",
        color: "#5eead4",
      }),
    }),
  }),
  regatta: Object.freeze({
    id: "regatta",
    a: "#1d4ed8",
    b: "#d97706",
    cm: "#0f172a",
    cmStroke: "#fde047",
    cmStrokeW: 2,
    cmHint: "#fde047",
    cmInk: false,
    dropTick: true,
    trail: "rgba(253, 224, 71, 0.5)",
    dark: false,
    labelFromContact: 64,
    velArrowLift: 38,
    system: Object.freeze({
      kind: "solid",
      stroke: "#1d4ed8",
      fill: "rgba(29, 78, 216, 0.06)",
      tag: Object.freeze({
        kind: "pill",
        fill: "rgba(15, 23, 42, 0.90)",
        stroke: "#60a5fa",
        color: "#dbeafe",
      }),
    }),
  }),
});

export function sceneLayout(view) {
  const h = Math.max(1, view?.cssH || 0);
  const y = (t) => h * t;
  return {
    hudTop: y(BAND.HUD[0]),
    hudBottom: y(BAND.HUD[1]),
    backdropTop: y(BAND.BACKDROP[0]),
    backdropBottom: y(BAND.BACKDROP[1]),
    systemTop: y(BAND.SYSTEM[0]),
    systemBottom: y(BAND.SYSTEM[1]),
    rulerTop: y(BAND.RULER[0]),
    rulerBottom: y(BAND.RULER[1]),
    rulerY: y((BAND.RULER[0] + BAND.RULER[1]) / 2),
    apronTop: y(BAND.APRON[0]),
    apronBottom: y(BAND.APRON[1]),
    trackTop: y(BAND.TRACK[0]),
    trackBottom: y(BAND.TRACK[1]),
    ballastBottom: y(BAND.BALLAST[1]),
    contactY: y(BAND.TRACK[0]),
    railMid: y((BAND.TRACK[0] + BAND.TRACK[1]) / 2),
  };
}

export function massScale(mass, ref = MASS_REF) {
  const raw = Math.sqrt(Math.max(Number(mass) || 0.1, 0.1) / ref);
  return Math.min(MASS_SCALE_MAX, Math.max(MASS_SCALE_MIN, raw));
}

export function scaledSize(base, mass) {
  return base * massScale(mass);
}

/**
 * ◆ CM is a marker, not a body. Size is fixed and never follows mass.
 * Position and velocity come only from snapshot() — never a midpoint or lerp.
 */
export function cmMarkerFromSnap(snap) {
  return {
    x: snap.xCM,
    v: snap.vCM,
    a: snap.aCM,
    p: snap.p,
    r: CM_RADIUS,
  };
}

export function inTelemetryBox(x, y) {
  return x >= TELEMETRY.x && x <= TELEMETRY_RIGHT && y >= TELEMETRY.y && y <= TELEMETRY.maxY;
}
