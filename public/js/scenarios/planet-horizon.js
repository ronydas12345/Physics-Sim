/**
 * Layer 0 off-Earth horizons: planet terrain + aerospace silhouettes.
 * Earth city skylines, suburban roofs, and trees stay in the calling scene.
 * Paint this inside withCachedLayer when the far plane is cached.
 */

import { OVERSCAN_PX, bleedX } from "./layers.js";
import { drawEarthFromMoon } from "./lunar-earth.js";

const GAS_GIANT_IDS = new Set(["jupiter", "saturn", "uranus", "neptune"]);

export const HORIZON_ALPHA = 0.46;
export const VENUS_CLOUD_ALPHA = 0.55;
export const PARENT_PLANET_ALPHA = 0.45;
export const AERO_INK = "#181c22";
export const AERO_WHITE = "#e2e5e9";
export const AERO_GUNMETAL = "#4b5563";
export const AERO_KAPTON = "#d97706";
export const AERO_ORANGE = "#d96b27";

export function horizonFamily(planetId) {
  if (!planetId || planetId === "earth" || planetId === "custom") return "earth";
  if (planetId === "moon" || planetId === "mercury") return "airless";
  if (planetId === "mars") return "mars";
  if (planetId === "venus") return "venus";
  if (GAS_GIANT_IDS.has(planetId)) return "ice";
  return "rocky";
}

function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function aeroStroke(ctx) {
  ctx.strokeStyle = AERO_INK;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

function fillNoStroke(ctx, fill) {
  ctx.fillStyle = fill;
  ctx.fill();
}

function craterRimHeight(t, seed) {
  const jagged = Math.abs(Math.sin(t * Math.PI * 16.4 + seed)) * 26;
  const rim = Math.pow(Math.abs(Math.sin(t * Math.PI * 5.6 + seed * 0.4)), 0.32) * 62;
  const bowl = Math.sin(t * Math.PI * 8.2 + seed) > 0.42 ? -20 : 0;
  return 18 + rim + jagged + bowl;
}

function mesaHeight(t, seed) {
  const cell = Math.floor(t * 9 + seed);
  const local = t * 9 + seed - cell;
  const plateau = 26 + hash01(cell) * 38;
  if (local < 0.12 || local > 0.88) return 10 + hash01(cell + 3) * 8;
  return plateau;
}

function volcanoHeight(t) {
  const u = Math.max(0, 1 - Math.abs(t - 0.62) / 0.38);
  return 18 + Math.pow(u, 1.35) * 86;
}

function venusRidgeHeight(t, seed) {
  return 22 + Math.sin(t * Math.PI * 2.4 + seed) * 18 + Math.sin(t * Math.PI * 6.1 + seed) * 10 + t * 8;
}

function iceRidgeHeight(t, seed) {
  const spike = Math.pow(Math.abs(Math.sin(t * Math.PI * 9.4 + seed)), 1.8) * 54;
  return 16 + spike + Math.abs(Math.sin(t * Math.PI * 3.3)) * 10;
}

function fillTerrain(ctx, x0, x1, horizonY, heightFn, fill) {
  ctx.beginPath();
  ctx.moveTo(x0, horizonY + 12);
  ctx.lineTo(x0, horizonY - heightFn(0));
  const span = Math.max(1, x1 - x0);
  for (let x = x0; x <= x1; x += 6) {
    const t = (x - x0) / span;
    ctx.lineTo(x, horizonY - heightFn(t));
  }
  ctx.lineTo(x1, horizonY + 12);
  ctx.closePath();
  fillNoStroke(ctx, fill);
}

function drawSolarFarm(ctx, x, y) {
  for (let i = 0; i < 7; i += 1) {
    const px = x + i * 14;
    ctx.fillStyle = AERO_GUNMETAL;
    ctx.fillRect(px + 4, y - 16, 2, 16);
    ctx.beginPath();
    ctx.moveTo(px, y - 14);
    ctx.lineTo(px + 12, y - 26);
    ctx.lineTo(px + 12, y - 18);
    ctx.lineTo(px, y - 6);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? AERO_WHITE : AERO_KAPTON;
    ctx.fill();
    aeroStroke(ctx);
  }
}

function drawDish(ctx, x, y) {
  ctx.beginPath();
  ctx.ellipse(x, y - 26, 22, 9, -0.38, 0, Math.PI * 2);
  ctx.fillStyle = AERO_WHITE;
  ctx.fill();
  aeroStroke(ctx);
  ctx.strokeStyle = AERO_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 6, y - 22);
  ctx.lineTo(x + 14, y - 28);
  ctx.stroke();
  ctx.fillStyle = AERO_ORANGE;
  ctx.fillRect(x - 4, y - 6, 8, 6);
}

function drawLander(ctx, x, y) {
  ctx.strokeStyle = AERO_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 16, y);
  ctx.lineTo(x - 8, y - 22);
  ctx.moveTo(x + 16, y);
  ctx.lineTo(x + 8, y - 22);
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 22);
  ctx.stroke();
  ctx.fillStyle = AERO_WHITE;
  ctx.fillRect(x - 11, y - 38, 22, 18);
  ctx.strokeRect(x - 11, y - 38, 22, 18);
  ctx.fillStyle = AERO_KAPTON;
  ctx.fillRect(x - 10, y - 30, 20, 6);
  ctx.fillStyle = AERO_ORANGE;
  ctx.fillRect(x - 7, y - 44, 14, 7);
  ctx.strokeRect(x - 7, y - 44, 14, 7);
}

function drawHab(ctx, x, y, w = 28) {
  ctx.beginPath();
  ctx.rect(x, y - 12, w, 12);
  ctx.fillStyle = AERO_WHITE;
  ctx.fill();
  aeroStroke(ctx);
  ctx.fillStyle = AERO_ORANGE;
  ctx.fillRect(x + 4, y - 10, 5, 8);
  ctx.fillStyle = AERO_GUNMETAL;
  ctx.fillRect(x + w - 8, y - 16, 3, 6);
}

function drawMast(ctx, x, y) {
  ctx.fillStyle = AERO_GUNMETAL;
  ctx.fillRect(x - 1, y - 36, 2, 36);
  ctx.strokeStyle = AERO_INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 1, y - 36, 2, 36);
  ctx.beginPath();
  ctx.ellipse(x, y - 40, 7, 3.5, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = AERO_WHITE;
  ctx.fill();
  aeroStroke(ctx);
}

function drawParentPlanet(ctx, view, horizonY, planetId) {
  const cx = view.cssW * 0.72;
  const cy = horizonY - 36;
  const r = 48;
  ctx.save();
  ctx.globalAlpha = PARENT_PLANET_ALPHA;
  if (planetId === "saturn" || planetId === "uranus") {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, r * 1.55, r * 0.38, -0.18, 0, Math.PI * 2);
    ctx.strokeStyle = planetId === "saturn" ? "#e7d6a8" : "#9ed4d4";
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = planetId === "neptune" ? "#3d5a8a" : planetId === "uranus" ? "#6eb8b8" : planetId === "saturn" ? "#d4c4a0" : "#c08a4a";
  ctx.fill();
  if (planetId === "jupiter" || planetId === "saturn") {
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = PARENT_PLANET_ALPHA * 0.7;
    ctx.fillStyle = "#a87038";
    ctx.fillRect(cx - r, cy - 10, r * 2, 8);
    ctx.fillStyle = "#e8c48a";
    ctx.fillRect(cx - r, cy + 8, r * 2, 6);
    ctx.restore();
  }
  ctx.restore();
}

function drawVenusClouds(ctx, x0, x1, horizonY) {
  ctx.save();
  ctx.globalAlpha = VENUS_CLOUD_ALPHA;
  ctx.fillStyle = "#d97706";
  for (let i = 0; i < 5; i += 1) {
    const x = x0 + 40 + i * 120;
    const y = horizonY - 48 - (i % 3) * 14;
    ctx.beginPath();
    ctx.ellipse(x, y, 70, 12, 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#92400e";
  ctx.globalAlpha = VENUS_CLOUD_ALPHA * 0.7;
  ctx.beginPath();
  ctx.ellipse((x0 + x1) / 2, horizonY - 28, (x1 - x0) * 0.42, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function ridgeY(family, t, horizonY) {
  if (family === "airless") return horizonY - craterRimHeight(t, 1.4) * 0.72;
  if (family === "mars") return horizonY - mesaHeight(t, 1.1) * 0.78;
  if (family === "ice") return horizonY - iceRidgeHeight(t, 1.8) * 0.7;
  return horizonY - venusRidgeHeight(t, 1.6) * 0.7;
}

function drawAerospace(ctx, family, cssW, horizonY, { lander = true } = {}) {
  const yAt = (u) => ridgeY(family, u, horizonY);
  if (family === "airless") {
    drawSolarFarm(ctx, cssW * 0.1, yAt(0.12));
    drawDish(ctx, cssW * 0.48, yAt(0.48));
    if (lander) drawLander(ctx, cssW * 0.78, yAt(0.78));
    return;
  }
  if (family === "mars") {
    drawLander(ctx, cssW * 0.18, yAt(0.18));
    drawMast(ctx, cssW * 0.42, yAt(0.42));
    drawHab(ctx, cssW * 0.58, yAt(0.58), 32);
    drawHab(ctx, cssW * 0.72, yAt(0.72), 24);
    return;
  }
  if (family === "venus" || family === "rocky") {
    drawDish(ctx, cssW * 0.22, yAt(0.22));
    drawHab(ctx, cssW * 0.62, yAt(0.62), 30);
    return;
  }
  if (family === "ice") {
    drawDish(ctx, cssW * 0.16, yAt(0.16));
    drawHab(ctx, cssW * 0.36, yAt(0.36), 34);
    drawLander(ctx, cssW * 0.84, yAt(0.84));
  }
}

/**
 * Distant off-Earth Layer 0. No-op on Earth so the scene can keep its city skyline.
 * `skyBody` draws lunar Earth (moon) or a parent giant (ice). Callers that
 * already paint those bodies should pass false.
 */
export function drawPlanetHorizon(ctx, view, {
  planetId,
  horizonY,
  alpha = HORIZON_ALPHA,
  skyBody,
  lander = true,
  extraPx = OVERSCAN_PX,
} = {}) {
  const family = horizonFamily(planetId);
  if (family === "earth") return;
  const y = Number.isFinite(horizonY) ? horizonY : (view.originY ?? view.floorY ?? 220);
  const { x0, x1 } = bleedX(view, extraPx);
  const showSky = skyBody !== false;

  ctx.save();
  if (showSky && family === "ice") drawParentPlanet(ctx, view, y, planetId);

  ctx.globalAlpha = alpha;
  if (family === "airless") {
    fillTerrain(ctx, x0, x1, y, (t) => craterRimHeight(t, 0.2), "#5b6472");
    fillTerrain(ctx, x0, x1, y, (t) => craterRimHeight(t, 1.4) * 0.72, "#6b7280");
  } else if (family === "mars") {
    fillTerrain(ctx, x0, x1, y, (t) => Math.max(mesaHeight(t, 0.3), volcanoHeight(t) * 0.55), "#8f4225");
    fillTerrain(ctx, x0, x1, y, (t) => mesaHeight(t, 1.1) * 0.78, "#a34828");
  } else if (family === "venus" || family === "rocky") {
    fillTerrain(ctx, x0, x1, y, (t) => venusRidgeHeight(t, 0.4), "#7c4a21");
    fillTerrain(ctx, x0, x1, y, (t) => venusRidgeHeight(t, 1.6) * 0.7, "#92400e");
  } else if (family === "ice") {
    fillTerrain(ctx, x0, x1, y, (t) => iceRidgeHeight(t, 0.2), "#64748b");
    fillTerrain(ctx, x0, x1, y, (t) => iceRidgeHeight(t, 1.8) * 0.7, "#7dd3fc");
  }
  drawAerospace(ctx, family, view.cssW, y, { lander });
  ctx.restore();

  if (family === "venus") drawVenusClouds(ctx, x0, x1, y);
  if (showSky && planetId === "moon") drawEarthFromMoon(ctx, view);
}
