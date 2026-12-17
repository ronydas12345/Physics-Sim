/**
 * Train / Transit Line scenario for Simulation 1.1.
 * Decorative only — physics stays in lib/vectors1d.js.
 * Urban → suburban → nature corridor, painted-steel suspension bridge.
 */

import { playMotionSound } from "./audio.js";
import { TRAIN_PLACES, consumeArrival, nearestPlace, walkPhase } from "./math.js";
import {
  drawHud,
  drawLabOverlays,
  drawPlaceLabel,
  paint,
  roundRect,
  worldToX,
} from "./motion.js";
import {
  HAZE,
  KIN_LAYER,
  MID_STROKE,
  NEAR_STROKE,
  bleedX,
  createParallaxCache,
  frameTime,
  hazeScenery,
  strokeHeroRim,
  withCachedLayer,
  withHeroIsolation,
  withLayer,
  worldOverscan,
} from "../scenarios/layers.js";

export const RIVER_LO = -7.2;
export const RIVER_HI = 5.8;
export const TOWER_LO = -6.6;
export const TOWER_HI = 3.2;
export const TOWER_H = 228;
export const CABLE_DIP = 88;
export const GORGE_LO = -7.6;
export const GORGE_HI = 6.2;
export const BUFFER_X = 13.2;
const LEFT_ANCHOR = -8.8;
const RIGHT_ANCHOR = 7.4;
const PLAQUE_X = -7.4;

const OUTLINE = "#475569";
const DETAIL = "#334155";
const STEEL = "#334155";
const STEEL_DARK = "#1e293b";
const STEEL_HI = "#94a3b8";
const GUSSET = "#c25934";
const HANGER = "#475569";
const PLATFORM = "#9aa3ad";
const TACTILE = "#eab308";
const BALLAST = "#8c857b";
const TIE = "#4a3728";
const RAIL = "#cbd5e1";
export const FAR_A = KIN_LAYER.SKY;
export const FAR_B = KIN_LAYER.MID;
export const NEAR = KIN_LAYER.NEAR;
const PARALLAX_AMP = 0;
const HERO_INK = "#090d16";
const CABIN = "#f8fafc";
const TEAL = "#0f766e";
const AMBER = "#f59e0b";
const GLOW = "#fef3c7";
const HEADLIGHT = "rgba(254, 240, 138, 0.38)";

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function cableParabola(leftTowerTopX, towerTopY, rightTowerTopX, dip = CABLE_DIP) {
  const midX = (leftTowerTopX + rightTowerTopX) / 2;
  const vertexY = towerTopY + dip;
  const half = rightTowerTopX - midX;
  const a = half === 0 ? 0 : (towerTopY - vertexY) / (half * half);
  return {
    midX,
    vertexY,
    a,
    yAt(x) {
      return a * (x - midX) ** 2 + vertexY;
    },
  };
}

function box(ctx, x, y, w, h, fill, stroke = OUTLINE, width = 1.25, r = 0) {
  if (r) roundRect(ctx, x, y, w, h, r);
  else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
  }
  paint(ctx, fill, stroke, width);
}

function strokePoly(ctx, pts, fill, stroke = OUTLINE, width = 1.25) {
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  paint(ctx, fill, stroke, width);
}

function inGorge(wx) {
  return wx > GORGE_LO && wx < GORGE_HI;
}

function platformTopY(trackY) {
  return trackY - 4;
}

function drawPassenger(ctx, x, feetY, t, coat, { seated = false, h = 1, bag = false, height = 22 } = {}) {
  const sway = Math.sin(t) * 0.6;
  const s = (height / 30) * (0.92 + h * 0.08);
  ctx.save();
  ctx.translate(x, feetY);
  ctx.scale(s, s);
  if (seated) {
    roundRect(ctx, -5, -16, 10, 12, 3);
    paint(ctx, coat, OUTLINE, 1);
    ctx.beginPath();
    ctx.arc(0, -20 + sway * 0.1, 4.2, 0, Math.PI * 2);
    paint(ctx, "#e4b894", OUTLINE, 1);
  } else {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, -12);
    ctx.lineTo(-4, 0);
    ctx.moveTo(3, -12);
    ctx.lineTo(4, 0);
    ctx.stroke();
    roundRect(ctx, -6, -22, 12, 12, 3);
    paint(ctx, coat, OUTLINE, 1);
    ctx.beginPath();
    ctx.arc(0, -28 + sway * 0.15, 4.4, 0, Math.PI * 2);
    paint(ctx, "#e4b894", OUTLINE, 1);
    if (bag) {
      box(ctx, 6, -16, 5, 8, "#3f3a36", OUTLINE, 1, 1);
    }
  }
  ctx.restore();
}

function pine(ctx, x, y, h, fill, ink = OUTLINE, width = 1) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + h * 0.34, y - h * 0.28);
  ctx.lineTo(x + h * 0.16, y - h * 0.28);
  ctx.lineTo(x + h * 0.38, y);
  ctx.lineTo(x - h * 0.38, y);
  ctx.lineTo(x - h * 0.16, y - h * 0.28);
  ctx.lineTo(x - h * 0.34, y - h * 0.28);
  ctx.closePath();
  ctx.fill();
  if (width > 0) ctx.stroke();
  ctx.fillStyle = "#5a3d28";
  ctx.fillRect(x - 2, y, 4, 5);
}

function oak(ctx, x, y, h, canopy, ink = OUTLINE, width = 1) {
  ctx.fillStyle = "#5a3d28";
  ctx.fillRect(x - 2.4, y - h * 0.32, 4.8, h * 0.32);
  ctx.beginPath();
  ctx.arc(x, y - h * 0.52, h * 0.3, 0, Math.PI * 2);
  paint(ctx, canopy, ink, width);
  ctx.beginPath();
  ctx.arc(x - h * 0.16, y - h * 0.4, h * 0.2, 0, Math.PI * 2);
  paint(ctx, canopy, ink, width);
  ctx.beginPath();
  ctx.arc(x + h * 0.14, y - h * 0.38, h * 0.18, 0, Math.PI * 2);
  paint(ctx, canopy, ink, width);
}

function fern(ctx, x, y) {
  ctx.strokeStyle = "#3b6e3c";
  ctx.lineWidth = 1.1;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + i * 4, y - 6, x + i * 6, y - 3);
    ctx.stroke();
  }
}

function gable(ctx, x, y, w, h, fill, ink = OUTLINE, width = 2) {
  strokePoly(ctx, [
    [x, y],
    [x + w / 2, y - h],
    [x + w, y],
  ], fill, ink, width);
}

function archedWindow(ctx, x, y, w, h, glass, mullion = DETAIL) {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, 0);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  paint(ctx, glass, mullion, 1);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x + r, y + r);
  ctx.lineTo(x + r - r * 0.7, y + r - r * 0.35);
  ctx.moveTo(x + r, y + r);
  ctx.lineTo(x + r + r * 0.7, y + r - r * 0.35);
  ctx.moveTo(x + r, y + r);
  ctx.lineTo(x + r, y);
  ctx.stroke();
  ctx.strokeStyle = mullion;
  ctx.beginPath();
  ctx.moveTo(x + r, y + r);
  ctx.lineTo(x + r, y + h);
  ctx.stroke();
}

function mullionGrid(ctx, x, y, w, h, cols, rows, color = "rgba(255,255,255,0.22)") {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.7;
  for (let c = 1; c < cols; c += 1) {
    const px = x + (w * c) / cols;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + h);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r += 1) {
    const py = y + (h * r) / rows;
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
    ctx.stroke();
  }
  ctx.restore();
}

function signBoard(ctx, x, y, w, h, fill, text, fg = "#f8fafc") {
  box(ctx, x - w / 2, y - h, w, h, fill, OUTLINE, 1.4, 2);
  ctx.fillStyle = fg;
  ctx.font = `700 ${Math.max(6, h - 5)}px Figtree, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y - h / 2);
}

function drawSky(ctx, view) {
  const { cssH, floorY } = view;
  const { x0, w } = bleedX(view);
  const sky = ctx.createLinearGradient(0, 0, 0, floorY);
  sky.addColorStop(0, "#8eafcc");
  sky.addColorStop(0.42, "#c9dae8");
  sky.addColorStop(1, "#e6dfd0");
  ctx.fillStyle = sky;
  ctx.fillRect(x0, 0, w, cssH);
}

function farTower(ctx, x, horizon, w, h) {
  ctx.fillStyle = "#9fb0bf";
  ctx.fillRect(x, horizon - h, w, h);
  const pent = 4 + hash(x) * 6;
  ctx.fillStyle = "#8aa0b2";
  ctx.fillRect(x + w * 0.28, horizon - h - pent, w * 0.44, pent);
  if (hash(x + 2) > 0.45) {
    ctx.fillRect(x + w * 0.48, horizon - h - pent - 10, 2, 10);
  }
}

function drawCrane(ctx, x, horizon) {
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = "#8b9dad";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, horizon);
  ctx.lineTo(x, horizon - 28);
  ctx.lineTo(x + 26, horizon - 28);
  ctx.moveTo(x, horizon - 20);
  ctx.lineTo(x + 18, horizon - 20);
  ctx.stroke();
  ctx.fillStyle = "#8b9dad";
  ctx.fillRect(x + 22, horizon - 26, 5, 8);
  ctx.restore();
}

function ridgeHeight(wx) {
  const n = hash(wx) * 8;
  if (wx < -4) return 22 + n * 0.4;
  if (wx < 4) {
    const u = (wx + 4) / 8;
    return 22 + u * u * 26 + n;
  }
  const u = Math.min(1, (wx - 4) / 24);
  return 48 + u * 40 + n;
}

function metroHeight(wx) {
  if (inGorge(wx)) return 10 + hash(wx) * 4;
  if (wx < -9) return 75 + hash(wx) * 30;
  if (wx < GORGE_LO) return 45 + hash(wx) * 20;
  if (wx < GORGE_HI + 1.5) return 22 + hash(wx) * 8;
  return 18 + hash(wx) * 6;
}

function drawContinuousRidge(ctx, view, horizon, { fill, dip = 0, seed = 0, step = 0.35 }) {
  const span = worldOverscan(view);
  const x0 = worldToX(span.lo, view);
  const x1 = worldToX(span.hi, view);
  ctx.beginPath();
  ctx.moveTo(x0, horizon + 16);
  ctx.lineTo(x0, horizon - ridgeHeight(span.lo) * 0.85);
  for (let wx = span.lo; wx <= span.hi; wx += step) {
    let h = ridgeHeight(wx + seed);
    if (wx > RIVER_LO - 0.8 && wx < RIVER_HI + 0.8) {
      const t = (wx - (RIVER_LO - 0.8)) / (RIVER_HI - RIVER_LO + 1.6);
      h *= 0.55 + 0.45 * Math.abs(t - 0.5) * 2;
    }
    ctx.lineTo(worldToX(wx, view), horizon - h + dip);
  }
  ctx.lineTo(x1, horizon + 16);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawLayerFar(ctx, view) {
  const horizon = view.floorY - 52;
  const span = worldOverscan(view);
  drawContinuousRidge(ctx, view, horizon, { fill: "#93a7b6", dip: 6, seed: 3.1, step: 0.5 });
  drawContinuousRidge(ctx, view, horizon, { fill: "#a8b8c4", dip: 0, seed: 0, step: 0.4 });

  for (let wx = span.lo; wx <= GORGE_LO - 0.2; wx += 0.4) {
    ctx.fillStyle = "#7ea1bd";
    ctx.fillRect(worldToX(wx, view), horizon + 10, view.scale * 0.4, 6);
  }
  drawCrane(ctx, worldToX(-11.4, view), horizon);
  drawCrane(ctx, worldToX(-9.6, view), horizon);
  drawCrane(ctx, worldToX(-9.0, view), horizon);

  for (let wx = span.lo; wx < GORGE_LO; wx += 0.55) {
    if (inGorge(wx)) continue;
    const w = 22 + hash(wx) * 16;
    const h = metroHeight(wx);
    farTower(ctx, worldToX(wx, view), horizon, w, h);
  }

  const { x0, w } = bleedX(view);
  ctx.fillStyle = HAZE;
  ctx.fillRect(x0, 0, w, horizon + 18);
}

function brickLoft(ctx, x, y, w, h) {
  box(ctx, x, y - h, w, h, "#8a9aaa", MID_STROKE, 1);
  ctx.fillStyle = "#7b8b9b";
  ctx.fillRect(x, y - h, w, 4);
  for (let i = 0; i < 3; i += 1) {
    const wx = x + 6 + i * (w / 3);
    ctx.beginPath();
    ctx.arc(wx + 4, y - h + 16, 4, Math.PI, 0);
    ctx.lineTo(wx + 8, y - h + 22);
    ctx.lineTo(wx, y - h + 22);
    ctx.closePath();
    paint(ctx, "#c5d0d8", MID_STROKE, 0.8);
  }
}

function townhouse(ctx, x, y, w, h) {
  box(ctx, x, y - h, w, h, "#c9bcae", MID_STROKE, 1);
  gable(ctx, x - 2, y - h, w + 4, 10, "#8a5a44", MID_STROKE, 1);
  box(ctx, x + w * 0.35, y - h - 6, 8, 6, "#d6cfc2", MID_STROKE, 0.8);
  box(ctx, x + 4, y - h + 8, 7, 8, "#dbeafe", MID_STROKE, 0.7);
  box(ctx, x + w - 12, y - h + 8, 7, 8, "#dbeafe", MID_STROKE, 0.7);
}

function suburbHome(ctx, x, y, w, h) {
  const siding = hash(x) > 0.5 ? "#d6cfc2" : "#c2b5a3";
  box(ctx, x, y - h, w, h, siding, MID_STROKE, 1);
  gable(ctx, x - 1, y - h, w + 2, 8, "#6b5344", MID_STROKE, 1);
  box(ctx, x + 4, y - h + 6, 6, 7, "#f8fafc", MID_STROKE, 0.7);
  box(ctx, x + w - 10, y - h + 6, 6, 7, "#f8fafc", MID_STROKE, 0.7);
}

function drawLayerMid(ctx, view) {
  const y = view.floorY - 18;
  const span = worldOverscan(view);

  for (let wx = span.lo; wx < -9; wx += 0.9) {
    brickLoft(ctx, worldToX(wx, view), y, 26 + hash(wx) * 10, metroHeight(wx) * 0.72);
  }
  for (let wx = -9; wx < GORGE_LO; wx += 0.85) {
    if (inGorge(wx)) continue;
    brickLoft(ctx, worldToX(wx, view), y, 28 + hash(wx + 1) * 10, metroHeight(wx));
  }
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = 1;
  const fence0 = worldToX(GORGE_HI + 0.15, view);
  const fence1 = worldToX(Math.min(span.hi, GORGE_HI + 3.8), view);
  ctx.beginPath();
  ctx.moveTo(fence0, y + 10);
  ctx.lineTo(fence1, y + 10);
  ctx.stroke();
  for (let x = fence0; x < fence1; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x, y + 12);
    ctx.stroke();
  }

  for (let wx = GORGE_HI; wx < GORGE_HI + 3.4; wx += 1.05) {
    suburbHome(ctx, worldToX(wx, view), y + 6, 20 + hash(wx) * 8, metroHeight(wx));
    oak(ctx, worldToX(wx + 0.35, view), y + 8, 20 + hash(wx) * 8, "#5c7d54", MID_STROKE, 1);
  }

  ctx.fillStyle = "#5a7a52";
  ctx.beginPath();
  ctx.moveTo(worldToX(GORGE_HI, view), y + 16);
  for (let wx = GORGE_HI + 0.2; wx <= span.hi; wx += 0.4) {
    ctx.lineTo(worldToX(wx, view), y - (16 + hash(wx) * 14));
  }
  ctx.lineTo(worldToX(span.hi, view), y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#4a6844";
  ctx.beginPath();
  ctx.moveTo(worldToX(GORGE_HI + 0.3, view), y + 18);
  for (let wx = GORGE_HI + 0.5; wx <= span.hi; wx += 0.5) {
    ctx.lineTo(worldToX(wx, view), y - (10 + hash(wx + 3) * 12));
  }
  ctx.lineTo(worldToX(span.hi, view), y + 18);
  ctx.closePath();
  ctx.fill();

  for (let wx = GORGE_HI; wx <= span.hi; wx += 0.5) {
    const px = worldToX(wx, view);
    const h = 22 + hash(wx) * 20;
    if (hash(wx + 7) > 0.5) pine(ctx, px, y + 4, h, hash(wx) > 0.5 ? "#3d6a42" : "#4e7343", MID_STROKE, 1);
    else oak(ctx, px, y + 4, h * 0.85, "#5c7d54", MID_STROKE, 1);
  }
}

function drawLayerNear(ctx, view) {
  const y = view.floorY - 8;
  const span = worldOverscan(view);
  for (let wx = span.lo; wx < GORGE_LO; wx += 1.05) {
    if (inGorge(wx)) continue;
    oak(ctx, worldToX(wx, view), y, 16 + hash(wx) * 8, "#4a6d4a", NEAR_STROKE, 1.25);
  }
  oak(ctx, worldToX(GORGE_HI + 0.45, view), y, 18, "#5c7d54", NEAR_STROKE, 1.25);
  oak(ctx, worldToX(GORGE_HI + 1.35, view), y, 16, "#4f7942", NEAR_STROKE, 1.25);
  oak(ctx, worldToX(GORGE_HI + 2.4, view), y, 20, "#5c7d54", NEAR_STROKE, 1.25);
  oak(ctx, worldToX(GORGE_HI + 3.3, view), y, 17, "#355e4b", NEAR_STROKE, 1.25);
  for (let wx = 10.2; wx <= span.hi; wx += 0.7) {
    pine(ctx, worldToX(wx, view), y + 4, 26 + hash(wx) * 10, "#274e32", NEAR_STROKE, 1.25);
  }
}

function drawEmbankment(ctx, view, trackY) {
  const { cssH } = view;
  const { x0, x1, w } = bleedX(view);
  const dirt = ctx.createLinearGradient(0, trackY + 7, 0, cssH);
  dirt.addColorStop(0, "#c4b49a");
  dirt.addColorStop(0.45, "#a89274");
  dirt.addColorStop(1, "#8a7358");
  ctx.fillStyle = dirt;
  ctx.fillRect(x0, trackY + 7, w, cssH - trackY - 7);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i += 1) {
    const y = trackY + 10 + i * 9;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
}

function drawGorge(ctx, view, trackY, time) {
  const x0 = worldToX(RIVER_LO, view);
  const x1 = worldToX(RIVER_HI, view);
  const depth = Math.min(82, Math.max(52, (view.cssH - trackY) * 0.68));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, trackY);
  ctx.lineTo(x1, trackY);
  ctx.lineTo(x1 + 18, trackY + depth);
  ctx.lineTo(x0 - 18, trackY + depth);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = "#3f4c5c";
  ctx.fillRect(x0 - 22, trackY, x1 - x0 + 44, depth + 6);
  const cliff = ctx.createLinearGradient(0, trackY, 0, trackY + depth);
  cliff.addColorStop(0, "#64748b");
  cliff.addColorStop(0.35, "#475569");
  cliff.addColorStop(1, "#334155");
  ctx.fillStyle = cliff;
  ctx.fillRect(x0 - 18, trackY, 22, depth);
  ctx.fillRect(x1 - 4, trackY, 22, depth);
  const water = ctx.createLinearGradient(0, trackY + 14, 0, trackY + depth);
  water.addColorStop(0, "#3b82a8");
  water.addColorStop(0.45, "#2d6a8c");
  water.addColorStop(1, "#1e4a66");
  ctx.fillStyle = water;
  ctx.fillRect(x0 - 16, trackY + 18, x1 - x0 + 32, depth);
  const scroll = ((time / 1000) * 22) % 64;
  const spanPx = Math.max(80, x1 - x0);
  ctx.strokeStyle = "rgba(255,255,255,0.42)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i += 1) {
    const yy = trackY + 24 + (i % 4) * 8;
    const sx = x0 + ((scroll + i * 22) % spanPx);
    ctx.beginPath();
    ctx.moveTo(sx, yy);
    ctx.quadraticCurveTo(sx + 36, yy + 3, sx + 72, yy);
    ctx.stroke();
  }
  box(ctx, (x0 + x1) / 2 - 22, trackY + depth - 22, 14, 9, "#64748b", DETAIL, 1, 2);
  box(ctx, (x0 + x1) / 2 + 16, trackY + depth - 18, 12, 8, "#475569", DETAIL, 1, 2);
  box(ctx, (x0 + x1) / 2 - 70, trackY + depth - 16, 11, 7, "#64748b", DETAIL, 1, 2);
  ctx.restore();

  function bank(x, dir) {
    ctx.fillStyle = "#4d7c47";
    ctx.beginPath();
    ctx.moveTo(x, trackY);
    ctx.lineTo(x + dir * 42, trackY + depth);
    ctx.lineTo(x + dir * 8, trackY + depth);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 7; i += 1) {
      const bx = x + dir * (8 + i * 5);
      const by = trackY + 8 + i * 7;
      box(ctx, bx, by, 10 - i * 0.6, 6, i % 2 ? "#6b8f5e" : "#64748b", "#475569", 1, 2);
    }
    fern(ctx, x + dir * 10, trackY + 2);
    oak(ctx, x - dir * 18, trackY + 2, 22, "#4d7c47", NEAR_STROKE, 1.25);
    pine(ctx, x - dir * 34, trackY + 4, 28, "#274e32", NEAR_STROKE, 1.25);
  }
  bank(x0, -1);
  bank(x1, 1);
}

function drawAbutment(ctx, x, trackY) {
  strokePoly(ctx, [
    [x - 16, trackY + 28],
    [x - 10, trackY - 2],
    [x + 10, trackY - 2],
    [x + 16, trackY + 28],
  ], "#94a3b8", "#64748b", 1.5);
  ctx.fillStyle = "#64748b";
  ctx.fillRect(x - 12, trackY + 14, 24, 6);
  box(ctx, x - 8, trackY - 6, 16, 6, STEEL, OUTLINE, 1.2);
}

function drawAnchor(ctx, x, trackY) {
  box(ctx, x - 11, trackY + 6, 22, 14, "#94a3b8", "#64748b", 1.3, 1);
  box(ctx, x - 7, trackY + 2, 14, 6, STEEL_DARK, OUTLINE, 1.1);
}

function drawAFrameTower(ctx, x, trackY) {
  const topY = trackY - TOWER_H;
  const deckY = trackY - 10;
  const baseY = trackY + 16;
  const midY = topY + (deckY - topY) * 0.46;
  const lowY = topY + (deckY - topY) * 0.72;
  function leg(side) {
    const x0 = x + side * 13;
    const x1 = x + side * 5.5;
    strokePoly(ctx, [
      [x0 - 3.4, baseY],
      [x0 + 3.4, baseY],
      [x1 + 2.4, topY],
      [x1 - 2.4, topY],
    ], STEEL, OUTLINE, 1.5);
  }
  leg(-1);
  leg(1);
  box(ctx, x - 14, deckY, 28, 5, STEEL, OUTLINE, 1.3);
  box(ctx, x - 12, lowY, 24, 4, STEEL, OUTLINE, 1.2);
  box(ctx, x - 11, midY, 22, 4, STEEL, OUTLINE, 1.2);
  box(ctx, x - 9, topY, 18, 5, STEEL, OUTLINE, 1.3);
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 8, topY + 5);
  ctx.lineTo(x + 11, midY);
  ctx.moveTo(x + 8, topY + 5);
  ctx.lineTo(x - 11, midY);
  ctx.moveTo(x - 11, midY + 4);
  ctx.lineTo(x + 12, lowY);
  ctx.moveTo(x + 11, midY + 4);
  ctx.lineTo(x - 12, lowY);
  ctx.moveTo(x - 12, lowY + 4);
  ctx.lineTo(x + 13, deckY);
  ctx.moveTo(x + 12, lowY + 4);
  ctx.lineTo(x - 13, deckY);
  ctx.stroke();
  ctx.fillStyle = GUSSET;
  ctx.beginPath();
  ctx.moveTo(x - 7, midY);
  ctx.lineTo(x, midY + 8);
  ctx.lineTo(x + 7, midY);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 6, deckY);
  ctx.lineTo(x, deckY + 7);
  ctx.lineTo(x + 6, deckY);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 4.5, topY, 4.2, Math.PI, 0);
  ctx.arc(x + 4.5, topY, 4.2, Math.PI, 0);
  ctx.fillStyle = STEEL_DARK;
  ctx.fill();
  ctx.strokeStyle = STEEL_HI;
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

function strokeParabola(ctx, x0, x1, para, width, color) {
  ctx.beginPath();
  const n = Math.max(18, Math.round(Math.abs(x1 - x0) / 2));
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = para.yAt(x);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

function drawBridge(ctx, view, trackY) {
  const leftTowerTopX = worldToX(TOWER_LO, view);
  const rightTowerTopX = worldToX(TOWER_HI, view);
  const towerTopY = trackY - TOWER_H;
  const para = cableParabola(leftTowerTopX, towerTopY, rightTowerTopX);
  const x0 = worldToX(RIVER_LO, view);
  const x1 = worldToX(RIVER_HI, view);
  const deckTop = trackY - 7;
  const leftAnchor = worldToX(LEFT_ANCHOR, view);
  const rightAnchor = worldToX(RIGHT_ANCHOR, view);

  drawAnchor(ctx, leftAnchor, trackY);
  drawAnchor(ctx, rightAnchor, trackY);
  drawAbutment(ctx, x0, trackY);
  drawAbutment(ctx, x1, trackY);

  ctx.strokeStyle = STEEL_DARK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(leftTowerTopX, towerTopY);
  ctx.lineTo(leftAnchor, trackY + 8);
  ctx.moveTo(rightTowerTopX, towerTopY);
  ctx.lineTo(rightAnchor, trackY + 8);
  ctx.stroke();
  ctx.strokeStyle = STEEL_HI;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(leftTowerTopX, towerTopY - 1);
  ctx.lineTo(leftAnchor, trackY + 7);
  ctx.moveTo(rightTowerTopX, towerTopY - 1);
  ctx.lineTo(rightAnchor, trackY + 7);
  ctx.stroke();

  strokeParabola(ctx, leftTowerTopX, rightTowerTopX, para, 3.6, STEEL_DARK);
  ctx.save();
  ctx.translate(0, -1.6);
  strokeParabola(ctx, leftTowerTopX, rightTowerTopX, para, 1.4, STEEL_HI);
  ctx.restore();

  ctx.strokeStyle = HANGER;
  ctx.lineWidth = 1.15;
  const hangerStep = 11;
  for (let sx = leftTowerTopX + hangerStep; sx < rightTowerTopX - 6; sx += hangerStep) {
    const yCable = para.yAt(sx);
    ctx.beginPath();
    ctx.moveTo(sx, yCable);
    ctx.lineTo(sx, deckTop);
    ctx.stroke();
  }

  const wind = {
    yAt(x) {
      const mid = para.midX;
      const a = 28 / ((rightTowerTopX - mid) ** 2 || 1);
      return trackY + 14 + a * (x - mid) ** 2;
    },
  };
  ctx.globalAlpha = 0.75;
  strokeParabola(ctx, leftTowerTopX, rightTowerTopX, wind, 1.2, "#64748b");
  ctx.save();
  ctx.translate(0, 6);
  strokeParabola(ctx, leftTowerTopX, rightTowerTopX, wind, 1.2, "#64748b");
  ctx.restore();
  ctx.globalAlpha = 1;

  box(ctx, x0, trackY - 11, x1 - x0, 11, STEEL_DARK, OUTLINE, 1.3);
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 1.2;
  const bay = 14;
  for (let x = x0; x < x1; x += bay) {
    ctx.beginPath();
    ctx.moveTo(x, trackY - 11);
    ctx.lineTo(x + bay, trackY);
    ctx.moveTo(x + bay, trackY - 11);
    ctx.lineTo(x, trackY);
    ctx.stroke();
  }
  ctx.strokeStyle = STEEL_HI;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, trackY - 11);
  ctx.lineTo(x1, trackY - 11);
  ctx.moveTo(x0, trackY);
  ctx.lineTo(x1, trackY);
  ctx.stroke();

  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0, trackY - 18);
  ctx.lineTo(x1, trackY - 18);
  ctx.stroke();
  for (let x = x0; x <= x1; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, trackY - 11);
    ctx.lineTo(x, trackY - 18);
    ctx.stroke();
  }

  drawAFrameTower(ctx, leftTowerTopX, trackY);
  drawAFrameTower(ctx, rightTowerTopX, trackY);
}

function drawTrailheadPlaque(ctx, view, trackY) {
  const x = worldToX(PLAQUE_X, view);
  ctx.fillStyle = "#6b5344";
  ctx.fillRect(x - 1.2, trackY - 20, 2.4, 16);
  box(ctx, x - 18, trackY - 34, 36, 16, "#e7e0d4", "#475569", 1, 2);
  ctx.fillStyle = "#334155";
  ctx.font = "700 7px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("BRIDGE VISTA", x, trackY - 26);
}

function drawPlatformAndTrack(ctx, view, trackY) {
  const { x0, x1 } = bleedX(view);
  const platY = platformTopY(trackY);
  const g0 = worldToX(RIVER_LO, view);
  const g1 = worldToX(RIVER_HI, view);
  ctx.fillStyle = PLATFORM;
  ctx.fillRect(x0, platY, g0 - x0, 8);
  ctx.fillRect(g1, platY, x1 - g1, 8);
  ctx.fillStyle = TACTILE;
  ctx.fillRect(x0, platY + 6, g0 - x0, 2);
  ctx.fillRect(g1, platY + 6, x1 - g1, 2);

  ctx.fillStyle = BALLAST;
  ctx.fillRect(x0, trackY, g0 - x0, 7);
  ctx.fillRect(g1, trackY, x1 - g1, 7);

  ctx.strokeStyle = TIE;
  ctx.lineWidth = 3;
  const step = Math.max(12, view.scale * 0.55);
  for (let x = x0; x < x1; x += step) {
    if (x > g0 && x < g1) continue;
    ctx.beginPath();
    ctx.moveTo(x, trackY - 1);
    ctx.lineTo(x + 9, trackY + 7);
    ctx.stroke();
  }
}

function drawRailsAndCatenary(ctx, view, trackY) {
  const { x0, x1 } = bleedX(view);
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x0, trackY - 2);
  ctx.lineTo(x1, trackY - 2);
  ctx.moveTo(x0, trackY + 3);
  ctx.lineTo(x1, trackY + 3);
  ctx.stroke();
  ctx.strokeStyle = RAIL;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, trackY - 3);
  ctx.lineTo(x1, trackY - 3);
  ctx.moveTo(x0, trackY + 2);
  ctx.lineTo(x1, trackY + 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(30, 41, 59, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, trackY - 46);
  ctx.lineTo(x1, trackY - 46);
  ctx.stroke();
}

function drawHarbor(ctx, x, platY) {
  const w = 66;
  const h = 44;
  box(ctx, x - w / 2, platY - h, w, h, "#8c4332", NEAR_STROKE, 1.25);
  ctx.fillStyle = "#7a3829";
  ctx.fillRect(x - w / 2, platY - 8, w, 4);
  ctx.fillStyle = DETAIL;
  ctx.fillRect(x - w / 2, platY - h, w, 5);
  strokePoly(ctx, [
    [x - w / 2 - 4, platY - h + 2],
    [x - 8, platY - h - 10],
    [x + 8, platY - h - 10],
    [x + w / 2 + 4, platY - h + 2],
  ], DETAIL, OUTLINE, 1.6);
  box(ctx, x - 7, platY - h - 24, 14, 14, "#5b6573", OUTLINE, 1.4);
  ctx.beginPath();
  ctx.arc(x, platY - h - 17, 4.2, 0, Math.PI * 2);
  paint(ctx, "#f1e7c6", OUTLINE, 1);
  ctx.fillStyle = DETAIL;
  ctx.fillRect(x - 0.6, platY - h - 19, 1.2, 3.5);
  ctx.fillRect(x - 2.2, platY - h - 17.2, 2.4, 1);
  archedWindow(ctx, x - 26, platY - 32, 12, 20, "#bae6fd", "#f8fafc");
  archedWindow(ctx, x - 6, platY - 32, 12, 20, "#bae6fd", "#f8fafc");
  archedWindow(ctx, x + 14, platY - 32, 12, 20, "#bae6fd", "#f8fafc");
  box(ctx, x - 7, platY - 22, 14, 18, "#5b3a2a", OUTLINE, 1.2);
  ctx.fillStyle = "#bae6fd";
  ctx.fillRect(x - 4, platY - 18, 3, 10);
  ctx.fillRect(x + 1, platY - 18, 3, 10);
  ctx.fillStyle = STEEL_DARK;
  ctx.fillRect(x - 36, platY - 27, 72, 5);
  ctx.strokeStyle = STEEL_DARK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 28, platY - 22);
  ctx.lineTo(x - 22, platY - 27);
  ctx.moveTo(x + 28, platY - 22);
  ctx.lineTo(x + 22, platY - 27);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 40, platY - 6, 3, 0, Math.PI * 2);
  paint(ctx, STEEL, OUTLINE, 1);
  box(ctx, x + 28, platY - 8, 14, 5, "#6b4a32", OUTLINE, 1, 1);
}

function drawCampus(ctx, x, platY) {
  const w = 62;
  const h = 40;
  box(ctx, x - w / 2, platY - 16, w, 16, "#d8d0c1", NEAR_STROKE, 1.25);
  box(ctx, x - w / 2, platY - h, w, h - 16, "#9a4636", NEAR_STROKE, 1.25);
  gable(ctx, x - w / 2 - 2, platY - h, w + 4, 16, "#b84a32");
  ctx.strokeStyle = "#d8d0c1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 2, platY - h);
  ctx.lineTo(x, platY - h - 16);
  ctx.lineTo(x + w / 2 + 2, platY - h);
  ctx.stroke();
  gable(ctx, x - 8, platY - h, 16, 10, "#b84a32");
  for (let i = 0; i < 4; i += 1) {
    box(ctx, x - 26 + i * 14, platY - 34, 8, 14, "#dbeafe", "#d8d0c1", 1);
    ctx.fillStyle = "#d8d0c1";
    ctx.fillRect(x - 27 + i * 14, platY - 21, 10, 2);
    ctx.fillRect(x - 27 + i * 14, platY - 35, 10, 2);
  }
  ctx.beginPath();
  ctx.arc(x, platY - 8, 8, Math.PI, 0);
  ctx.lineTo(x + 8, platY);
  ctx.lineTo(x - 8, platY);
  ctx.closePath();
  paint(ctx, "#cfc6b6", OUTLINE, 1.2);
  ctx.fillStyle = DETAIL;
  ctx.fillRect(x - 28, platY - 20, 56, 4);
  box(ctx, x - 34, platY - 26, 10, 18, "#334155", OUTLINE, 1, 1);
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x + 24, platY - 8, 16, 6);
  ctx.beginPath();
  ctx.ellipse(x + 28, platY - 8, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 36, platY - 8, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = STEEL_DARK;
  ctx.fill();
}

function drawCentral(ctx, x, platY) {
  const w = 84;
  const h = 52;
  box(ctx, x - w / 2, platY - h, w, h, "#e5dfd3", NEAR_STROKE, 1.25);
  box(ctx, x - w / 2, platY - h, 8, h, "#d6cfc0", OUTLINE, 1.4);
  box(ctx, x + w / 2 - 8, platY - h, 8, h, "#d6cfc0", OUTLINE, 1.4);
  strokePoly(ctx, [
    [x - 22, platY - h],
    [x, platY - h - 12],
    [x + 22, platY - h],
  ], "#e5dfd3", OUTLINE, 1.6);
  archedWindow(ctx, x - 28, platY - 46, 14, 28, "#cbe4f5", "#3f2f1e");
  archedWindow(ctx, x - 7, platY - 46, 14, 28, "#cbe4f5", "#3f2f1e");
  archedWindow(ctx, x + 14, platY - 46, 14, 28, "#cbe4f5", "#3f2f1e");
  box(ctx, x - 8, platY - 18, 16, 16, "#6b4f2e", OUTLINE, 1.2, 1);
  ctx.fillStyle = "#cbe4f5";
  ctx.fillRect(x - 6, platY - 14, 5, 10);
  ctx.fillRect(x + 1, platY - 14, 5, 10);
  ctx.fillStyle = STEEL_HI;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x - 46, platY - 26, 92, 5);
  ctx.globalAlpha = 1;
  ctx.fillStyle = STEEL;
  ctx.fillRect(x - 40, platY - 26, 4, 22);
  ctx.fillRect(x + 36, platY - 26, 4, 22);
  ctx.fillRect(x - 2, platY - 26, 4, 22);
  ctx.beginPath();
  ctx.arc(x, platY - 22, 6, 0, Math.PI * 2);
  paint(ctx, "#f1e7c6", OUTLINE, 1);
  ctx.fillStyle = DETAIL;
  ctx.fillRect(x - 0.6, platY - 22, 1.2, 4);
  signBoard(ctx, x + 28, platY - 30, 22, 10, STEEL_DARK, "DEP");
}

function drawRiverPark(ctx, x, platY) {
  const w = 58;
  const h = 32;
  for (const side of [-1, 1]) {
    box(ctx, x + side * 20 - 5, platY - 10, 10, 10, "#64748b", OUTLINE, 1.2);
    ctx.fillStyle = STEEL_DARK;
    ctx.fillRect(x + side * 20 - 2, platY - h + 4, 4, h - 14);
    ctx.fillRect(x + side * 8 - 2, platY - h + 4, 4, h - 14);
  }
  strokePoly(ctx, [
    [x - w / 2 - 4, platY - h + 10],
    [x - 6, platY - h - 2],
    [x + w / 2 + 6, platY - h + 6],
    [x + w / 2 + 2, platY - h + 12],
    [x - w / 2, platY - h + 16],
  ], "#3b5249", OUTLINE, 1.6);
  ctx.strokeStyle = "#2d4038";
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - 24 + i * 10, platY - h + 12);
    ctx.lineTo(x - 20 + i * 10, platY - h + 4);
    ctx.stroke();
  }
  box(ctx, x - 10, platY - 22, 20, 14, "#64748b", OUTLINE, 1.2, 1);
  box(ctx, x + 18, platY - 8, 16, 5, "#6b4a32", OUTLINE, 1, 1);
}

function drawNorthStation(ctx, x, platY) {
  const w = 54;
  const h = 30;
  ctx.fillStyle = "rgba(219, 234, 254, 0.65)";
  ctx.strokeStyle = NEAR_STROKE;
  ctx.lineWidth = 1.25;
  ctx.fillRect(x - w / 2, platY - h + 6, w, h - 8);
  ctx.strokeRect(x - w / 2, platY - h + 6, w, h - 8);
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = "#9a6b4c";
    ctx.fillRect(x - w / 2 + 4 + i * 12, platY - h + 8, 3, h - 12);
  }
  strokePoly(ctx, [
    [x - w / 2 - 6, platY - h + 10],
    [x + w / 2 + 4, platY - h - 2],
    [x + w / 2 + 8, platY - h + 6],
    [x - w / 2 - 2, platY - h + 16],
  ], "#475569", OUTLINE, 1.6);
  box(ctx, x + 18, platY - 18, 10, 18, "#64748b", OUTLINE, 1, 1);
  ctx.fillStyle = "#2563eb";
  ctx.fillRect(x + 19, platY - 16, 8, 4);
  box(ctx, x - 24, platY - 8, 16, 6, "#4d7c4a", OUTLINE, 1, 1);
}

function drawRidge(ctx, x, platY) {
  const w = 56;
  const h = 36;
  box(ctx, x - w / 2, platY - h, w, h, "#78716c", NEAR_STROKE, 1.25);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 ? "#6b6460" : "#8a837c";
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x - w / 2 + 2 + i * 9, platY - h + 4, 7, h - 8);
  }
  ctx.globalAlpha = 1;
  gable(ctx, x - w / 2 - 2, platY - h, w + 4, 14, "#2d4c3e");
  box(ctx, x - w / 2 + 4, platY - h - 6, 8, 20, "#78716c", OUTLINE, 1.2);
  ctx.fillStyle = "#6b5344";
  ctx.fillRect(x - w / 2 - 6, platY - h - 2, w + 12, 3);
  ctx.strokeStyle = "#5a4336";
  ctx.beginPath();
  ctx.moveTo(x - w / 2, platY - h);
  ctx.lineTo(x - w / 2 - 6, platY - 18);
  ctx.moveTo(x + w / 2, platY - h);
  ctx.lineTo(x + w / 2 + 6, platY - 18);
  ctx.stroke();
  box(ctx, x - 16, platY - 24, 12, 10, "rgba(253, 230, 138, 0.75)", OUTLINE, 1);
  mullionGrid(ctx, x - 16, platY - 24, 12, 10, 3, 2, DETAIL);
  box(ctx, x + 4, platY - 24, 12, 10, "rgba(253, 230, 138, 0.75)", OUTLINE, 1);
  box(ctx, x + 10, platY - 16, 8, 14, "#5b3a2a", OUTLINE, 1);
  box(ctx, x - 26, platY - 8, 10, 6, "#6b4a32", OUTLINE, 1, 1);
}

function drawNorthTerminal(ctx, x, platY, view, trackY) {
  const w = 78;
  const h = 48;
  box(ctx, x - w / 2, platY - 14, 8, 14, "#78716c", OUTLINE, 1.4);
  box(ctx, x + w / 2 - 8, platY - 14, 8, 14, "#78716c", OUTLINE, 1.4);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, platY - 14);
  ctx.arc(x, platY - 14, w / 2, Math.PI, 0);
  ctx.closePath();
  paint(ctx, "rgba(203, 213, 225, 0.72)", STEEL_DARK, 2);
  ctx.strokeStyle = STEEL_DARK;
  ctx.lineWidth = 1.6;
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x, platY - 14);
    ctx.lineTo(x + i * 11, platY - 14 - Math.sqrt(Math.max(0, (w / 2) ** 2 - (i * 11) ** 2)));
    ctx.stroke();
  }
  ctx.fillStyle = "#fde68a";
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 12, platY - 22, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const bx = worldToX(BUFFER_X, view);
  box(ctx, bx - 5, trackY - 10, 10, 10, "#eab308", OUTLINE, 1.4, 1);
  ctx.fillStyle = "#111827";
  ctx.fillRect(bx - 5, trackY - 6, 10, 3);
}

function drawSouthKiosk(ctx, x, platY) {
  box(ctx, x - 20, platY - 24, 40, 24, "#d8dde4", OUTLINE, 1.6, 2);
  gable(ctx, x - 22, platY - 24, 44, 10, "#2f4a63");
}

function drawStation(ctx, x, platY, place, view, trackY) {
  const id = place.id;
  if (id === "harbor") drawHarbor(ctx, x, platY);
  else if (id === "campus") drawCampus(ctx, x, platY);
  else if (id === "central") drawCentral(ctx, x, platY);
  else if (id === "park") drawRiverPark(ctx, x, platY);
  else if (id === "north") drawNorthStation(ctx, x, platY);
  else if (id === "ridge") drawRidge(ctx, x, platY);
  else if (id === "terminal") drawNorthTerminal(ctx, x, platY, view, trackY);
  else if (id === "south") drawSouthKiosk(ctx, x, platY);
  hazeScenery(ctx, x - 56, platY - 92, 112, 92);
}

function drawStationPeople(ctx, x, platY, place, t) {
  if (place.id === "harbor") {
    drawPassenger(ctx, x - 38, platY, t, "#1d4e89", { h: 1, bag: true });
    return;
  }
  if (place.id === "campus") {
    drawPassenger(ctx, x + 36, platY, t, "#9a4636", { h: 0.95 });
    return;
  }
  if (place.id === "central") {
    drawPassenger(ctx, x - 48, platY, t, "#1f3a5f", { h: 1, bag: true });
    return;
  }
  if (place.id === "park") {
    drawPassenger(ctx, x + 34, platY, t, "#355e4b", { h: 0.9 });
    return;
  }
  if (place.id === "north") {
    drawPassenger(ctx, x - 36, platY, t, "#3d5a80", { h: 1 });
  }
}

function drawWheel(ctx, x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  paint(ctx, "#cbd5e1", HERO_INK, 1.2);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  paint(ctx, "#1e293b", HERO_INK, 0.8);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-r + 1, 0);
  ctx.lineTo(r - 1, 0);
  ctx.moveTo(0, -r + 1);
  ctx.lineTo(0, r - 1);
  ctx.stroke();
  ctx.restore();
}

function drawBogie(ctx, cx, y, spin) {
  roundRect(ctx, cx - 16, y - 5, 32, 7, 2);
  paint(ctx, "#1e293b", HERO_INK, 1.1);
  drawWheel(ctx, cx - 9, y + 1, 6.2, spin);
  drawWheel(ctx, cx + 9, y + 1, 6.2, spin);
}

function drawCommuterTrain(ctx, x, trackY, motion, { doorsOpen, reverse }) {
  const gait = walkPhase(motion);
  const bounce = (motion.moving || motion.dragging ? Math.abs(gait) : 0) * 0.6;
  const spin = motion.gait * (reverse ? -1.2 : 1.2);
  const dir = reverse ? 1 : -1;
  ctx.save();
  ctx.fillStyle = "rgba(9, 13, 22, 0.45)";
  ctx.beginPath();
  ctx.ellipse(x, trackY + 5, 52, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, trackY - bounce);
  ctx.scale(dir * 1.12, 1.12);

  const beam = ctx.createLinearGradient(-58, -22, -128, -22);
  beam.addColorStop(0, HEADLIGHT);
  beam.addColorStop(1, "rgba(254, 240, 138, 0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-58, -26);
  ctx.lineTo(-128, -16);
  ctx.lineTo(-128, -6);
  ctx.lineTo(-58, -12);
  ctx.closePath();
  ctx.fill();

  roundRect(ctx, -22, -7, 18, 6, 1);
  paint(ctx, "#334155", HERO_INK, 1);
  roundRect(ctx, 18, -7, 16, 6, 1);
  paint(ctx, "#334155", HERO_INK, 1);
  drawBogie(ctx, -32, -1, spin);
  drawBogie(ctx, 28, -1, spin);

  ctx.beginPath();
  ctx.moveTo(-58, -8);
  ctx.lineTo(-58, -28);
  ctx.quadraticCurveTo(-56, -46, -28, -48);
  ctx.lineTo(56, -48);
  ctx.lineTo(58, -8);
  ctx.closePath();
  paint(ctx, TEAL, HERO_INK, 2.5);
  ctx.beginPath();
  ctx.moveTo(-30, -48);
  ctx.lineTo(54, -48);
  strokeHeroRim(ctx);

  ctx.beginPath();
  ctx.moveTo(-58, -8);
  ctx.lineTo(-50, -42);
  ctx.quadraticCurveTo(-40, -48, -24, -48);
  ctx.lineTo(-18, -8);
  ctx.closePath();
  paint(ctx, CABIN, HERO_INK, 1.6);

  ctx.fillStyle = AMBER;
  ctx.fillRect(-20, -22, 76, 4);
  ctx.fillStyle = CABIN;
  ctx.fillRect(-20, -48, 76, 8);

  roundRect(ctx, -48, -38, 16, 12, 3);
  paint(ctx, GLOW, HERO_INK, 1);
  ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
  ctx.beginPath();
  ctx.arc(-42, -32, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(-54, -24, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e11d48";
  ctx.beginPath();
  ctx.arc(54, -18, 2.4, 0, Math.PI * 2);
  ctx.fill();

  const win = (wx) => {
    roundRect(ctx, wx, -38, 13, 12, 2);
    paint(ctx, doorsOpen && wx < 10 ? "#134e4a" : GLOW, HERO_INK, 1);
    ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
    ctx.beginPath();
    ctx.arc(wx + 4.5, -31, 2, 0, Math.PI * 2);
    ctx.fill();
  };
  win(-18);
  win(2);
  win(22);
  win(40);

  const wireLocal = -46 / 1.12;
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(6, -48);
  ctx.lineTo(0, -40);
  ctx.lineTo(12, wireLocal);
  ctx.lineTo(24, -40);
  ctx.lineTo(18, -48);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, wireLocal);
  ctx.lineTo(12, -48);
  ctx.stroke();

  if (!doorsOpen) {
    drawPassenger(ctx, -8, -16, motion.gait, "#6b4c7a", { seated: true, height: 18 });
    drawPassenger(ctx, 12, -16, motion.gait + 1, "#355e4b", { seated: true, height: 18 });
  }
  ctx.restore();
}

export function createTrainScene() {
  let doors = 0;
  const cache = createParallaxCache();
  return {
    id: "train",
    reset() {
      doors = 0;
    },
    notifyMove({ reversing }) {
      playMotionSound("beep");
      if (reversing) playMotionSound("reverse");
    },
    draw(ctx, view, frame) {
      const { state, motion, showVectors } = frame;
      const trackY = view.floorY;
      const platY = platformTopY(trackY);
      const entityX = worldToX(motion.displayX, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const time = frameTime(frame);
      const layerOpts = { entityX, centerX, time, amp: PARALLAX_AMP };
      const cacheKey = [
        Math.round(view.cssW || 0),
        Math.round(view.floorY || 0),
        Math.round((view.originX || 0) / 4),
        (view.scale || 1).toFixed(2),
      ].join("|");

      drawSky(ctx, view);
      withCachedLayer(ctx, view, cache, "far", { ...layerOpts, factor: FAR_A, blur: 1.2, opacity: 0.55, key: cacheKey }, (bctx) => {
        drawLayerFar(bctx, view);
      });
      withCachedLayer(ctx, view, cache, "mid", { ...layerOpts, factor: FAR_B, blur: 1.2, saturate: 0.72, key: cacheKey }, (bctx) => {
        drawLayerMid(bctx, view);
      });
      withLayer(ctx, view, { ...layerOpts, factor: NEAR }, () => drawLayerNear(ctx, view));

      drawEmbankment(ctx, view, trackY);
      drawGorge(ctx, view, trackY, time);
      drawPlatformAndTrack(ctx, view, trackY);
      drawBridge(ctx, view, trackY);
      drawTrailheadPlaque(ctx, view, trackY);
      drawRailsAndCatenary(ctx, view, trackY);

      drawLabOverlays(ctx, view, state, showVectors);

      for (const place of TRAIN_PLACES) {
        const px = worldToX(place.x, view);
        drawStation(ctx, px, platY, place, view, trackY);
        drawStationPeople(ctx, px, platY, place, motion.gait);
        if (place.id === "bridge") continue;
        drawPlaceLabel(ctx, view, state, place, platY, { above: 56, compact: true });
      }

      const here = nearestPlace(TRAIN_PLACES, motion.displayX, 0.45);
      const reverse = motion.facing < 0;
      if (consumeArrival(motion)) {
        playMotionSound("arrive");
        if (here) {
          doors = 1;
          playMotionSound("hiss");
          playMotionSound("announce");
        }
      }
      if (motion.moving || motion.dragging) doors = 0;
      else if (doors > 0) doors = Math.max(0, doors - 0.012);

      withHeroIsolation(ctx, () => {
        drawCommuterTrain(ctx, worldToX(motion.displayX, view), trackY, motion, {
          doorsOpen: doors > 0.15,
          reverse,
        });
      });

      const station = here && !motion.moving && !motion.dragging ? here.label : "—";
      drawHud(ctx, view, state, [
        `Station  ${station}`,
        `Direction  ${state.positiveRight ? (reverse ? "Negative" : "Positive") : reverse ? "Positive" : "Negative"}`,
        motion.moving ? "Underway" : here ? "At platform" : "On the line",
      ]);
    },
  };
}
