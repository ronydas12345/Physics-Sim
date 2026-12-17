/**
 * NHRA-style drag strip / proving ground for Simulation 1.2.
 * Decorative only — kinematics stay in lib/kinematics1d.js.
 */

import { playMotionSceneSound } from "./audio.js";
import {
  INK,
  drawAxisStrip,
  drawCraters,
  drawEarthInSky,
  drawFog,
  drawMotionVectors,
  drawOriginMark,
  drawSky,
  drawStars,
  drawTelemetry,
  drawVectorLegend,
  hash01,
  paint,
  roundRect,
  speedingState,
  telemetryLines,
  worldToX,
} from "./draw.js";
import {
  KIN_LAYER,
  OVERSCAN_PX,
  SCENERY_INK,
  SCENERY_STROKE,
  frameTime,
  hazeScenery,
  strokeHeroRim,
  withHeroIsolation,
  withLayer,
} from "../scenarios/layers.js";
import { motionWorld } from "./worlds.js";
import { drawPlanetHorizon } from "../scenarios/planet-horizon.js";

export const DRAG_VIEW_PAD = Object.freeze({ l: 28, r: 95 });
export const HILL_OVERSCAN = OVERSCAN_PX;
export const DRAGSTER_W = 92;
export const DRAGSTER_H = 21;
export const FAR_PARALLAX = KIN_LAYER.SKY;
export const MID_PARALLAX = KIN_LAYER.MID;
export const APRON_PARALLAX = KIN_LAYER.NEAR;
export const HERO_SCALE = 1.12;
export const LIGHT_START_M = 8;
export const LIGHT_STEP_M = 9;
export const LIGHT_POSITIONS_M = Object.freeze([8, 17]);
export const FINISH_M = 100;
export const BIB = "01";

const OUTLINE = "#0f172a";
const RULER_INK = "rgba(241, 245, 249, 0.90)";
const RULER_STROKE = "rgba(241, 245, 249, 0.55)";
const DEG = Math.PI / 180;

function trackLayout(view) {
  const floorY = view.floorY;
  const trackTopY = floorY - 18;
  const trackBottomY = floorY + 28;
  const surfaceY = floorY;
  const apronY = trackTopY - 2;
  const rulerY = view.cssH - 22;
  return { floorY, trackTopY, trackBottomY, surfaceY, apronY, rulerY };
}

export function raceClockText(time = 0) {
  const t = Math.max(0, Number(time) || 0);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(1).padStart(4, "0")}`;
}

function hillSpan(view, dx = 0) {
  const extra = Math.abs(dx) + HILL_OVERSCAN;
  return { x0: -HILL_OVERSCAN - extra, x1: view.cssW + HILL_OVERSCAN + extra };
}

function sculptRidge(ctx, x0, x1, horizonY, minH, maxH, seed, step = 11) {
  ctx.beginPath();
  ctx.moveTo(x0, horizonY + 24);
  ctx.lineTo(x0, horizonY - minH);
  for (let x = x0 + step; x <= x1; x += step) {
    const roll = Math.sin(x * 0.0068 + seed);
    const jag = Math.sin(x * 0.018 + seed * 1.6);
    const notch = Math.sin(x * 0.041 + seed * 0.7);
    const n = hash01(x * 0.13 + seed * 4);
    const peak = hash01(x * 0.29 + seed) > 0.7 ? 0.42 : hash01(x * 0.47 + seed) > 0.86 ? 0.22 : 0;
    const u = 0.38 + 0.62 * (0.42 + 0.58 * roll * 0.9 + jag * 0.28 + notch * 0.16 + peak + (n - 0.5) * 0.22);
    const h = minH + (maxH - minH) * Math.max(0.08, Math.min(1, u));
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(x1, horizonY - minH * 0.85);
  ctx.lineTo(x1, horizonY + 24);
  ctx.closePath();
}

function drawConifer(ctx, x, groundY, h, dark) {
  const w = 6 + h * 0.16;
  ctx.fillStyle = "#3f2f22";
  ctx.fillRect(x - 1.1, groundY - 5, 2.2, 6);
  const shades = dark ? ["#365539", "#3d6140", "#466948"] : ["#466948", "#4f7552", "#5a835c"];
  for (let i = 0; i < 3; i += 1) {
    const top = groundY - h + i * h * 0.2;
    const bot = groundY - h * 0.26 + i * h * 0.16;
    const half = w * (0.5 + i * 0.22);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half, bot);
    ctx.lineTo(x - half, bot);
    ctx.closePath();
    ctx.fillStyle = shades[i];
    ctx.fill();
  }
}

function drawFarRidge(ctx, view, world, dx = 0) {
  const horizonY = trackLayout(view).trackTopY;
  if (!world.earth) {
    drawPlanetHorizon(ctx, view, {
      planetId: world.id,
      horizonY,
      skyBody: !world.moon,
    });
    return;
  }
  const { x0, x1 } = hillSpan(view, dx);
  ctx.save();
  sculptRidge(ctx, x0, x1, horizonY, 48, 94, 1.15, 13);
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = "#8aa2b8";
  ctx.fill();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = "#ffffff";
  sculptRidge(ctx, x0, x1, horizonY, 58, 98, 1.55, 18);
  ctx.fill();
  ctx.restore();
}

function drawFoothills(ctx, view, world, dx = 0) {
  const { x0, x1 } = hillSpan(view, dx);
  const horizonY = trackLayout(view).trackTopY;
  ctx.save();
  sculptRidge(ctx, x0, x1, horizonY, 24, 56, 4.05, 12);
  ctx.globalAlpha = world.earth ? 0.85 : 0.9;
  ctx.fillStyle = world.earth ? "#658262" : world.ground;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (world.trees) {
    for (let cluster = x0 + 36; cluster < x1; cluster += 62 + hash01(cluster) * 44) {
      const n = 2 + Math.floor(hash01(cluster + 4) * 4);
      for (let i = 0; i < n; i += 1) {
        const x = cluster + i * (7 + hash01(cluster + i) * 8);
        const h = 16 + hash01(x * 0.13) * 16;
        const gy = horizonY - 26 - hash01(x * 0.09) * 14;
        drawConifer(ctx, x, gy, h, hash01(x + 3) > 0.45);
      }
    }
  }
  ctx.restore();
}

function drawGrandstands(ctx, view, world) {
  const x0 = worldToX(15, view);
  const x1 = worldToX(32, view);
  if (x1 < -40 || x0 > view.cssW + 40) return;
  const y = trackLayout(view).trackTopY - 12;
  const w = Math.max(40, x1 - x0);
  ctx.save();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i += 1) {
    const px = x0 + 8 + i * (w / 4);
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px - 7, y - 32);
    ctx.lineTo(px + 11, y - 32);
    ctx.lineTo(px + 4, y);
    ctx.stroke();
  }
  for (let row = 0; row < 4; row += 1) {
    const ry = y - 7 - row * 6;
    roundRect(ctx, x0, ry, w, 5, 1);
    paint(ctx, row % 2 ? "#cbd5e1" : "#94a3b8", "#64748b", 0.8);
    ctx.globalAlpha = 0.72;
    for (let s = 5; s < w - 4; s += 8) {
      const hx = x0 + s + hash01(row * 40 + s) * 1.2;
      ctx.fillStyle = hash01(s + row) > 0.5 ? "#475569" : "#334155";
      ctx.fillRect(hx, ry - 8, 5, 8);
    }
    ctx.globalAlpha = 1;
  }
  roundRect(ctx, x0 - 6, y - 4, w + 12, 4, 1);
  paint(ctx, world.earth ? "#64748b" : world.metal, OUTLINE, 1);
  ctx.restore();
}

function drawControlTower(ctx, view, world) {
  const x = worldToX(12.5, view);
  if (x < -50 || x > view.cssW + 50) return;
  const y = trackLayout(view).trackTopY;
  ctx.save();
  roundRect(ctx, x - 16, y - 58, 32, 58, 3);
  paint(ctx, "#334155", OUTLINE, 1.5);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      roundRect(ctx, x - 12 + col * 13, y - 52 + row * 15, 10, 11, 2);
      paint(ctx, "#93c5fd", OUTLINE, 0.9);
      ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
      ctx.fillRect(x - 12 + col * 13, y - 52 + row * 15, 4, 11);
    }
  }
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - 58);
  ctx.lineTo(x, y - 70);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - 72, 3, 0, Math.PI * 2);
  paint(ctx, "#e2e8f0", OUTLINE, 1);
  ctx.strokeStyle = "#94a3b8";
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 72);
  ctx.lineTo(x + 7, y - 72);
  ctx.stroke();
  roundRect(ctx, x - 22, y - 44, 44, 12, 2);
  paint(ctx, "#0f172a", OUTLINE, 1);
  ctx.fillStyle = "#86efac";
  ctx.font = "700 7px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("STAGE: READY", x, y - 38);
  ctx.restore();
}

function drawSponsorBoard(ctx, x, y, label, fill) {
  roundRect(ctx, x, y, 52, 10, 1);
  paint(ctx, fill, OUTLINE, 0.9);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 7px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 26, y + 5);
}

function drawBarrierSegment(ctx, left, right, y) {
  if (right - left < 8) return;
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(left, y - 11, right - left, 11);
  ctx.strokeStyle = "rgba(15, 23, 42, 0.28)";
  ctx.lineWidth = 1;
  for (let x = left; x < right; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, y - 11);
    ctx.lineTo(x + 3, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(100, 116, 139, 0.45)";
  ctx.lineWidth = 1;
  for (let x = left; x < right; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, y - 24);
    ctx.lineTo(x + 6, y - 11);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 6, y - 24);
    ctx.lineTo(x, y - 11);
    ctx.stroke();
  }
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(left, y - 24);
  ctx.lineTo(right, y - 24);
  ctx.stroke();
}

function drawBarrierAndBoards(ctx, view) {
  const y = trackLayout(view).trackTopY;
  ctx.save();
  drawBarrierSegment(ctx, worldToX(-25, view), worldToX(-6, view), y);
  drawBarrierSegment(ctx, worldToX(3.5, view), worldToX(Math.max(110, view.max + 8), view), y);
  const boards = [
    [5.8, "KINEMATICS", "#1e3a5f"],
    [10.2, "Δv / Δt", "#c25934"],
    [24, "1/4 MILE", "#1e3a5f"],
  ];
  boards.forEach(([wx, label, fill]) => {
    drawSponsorBoard(ctx, worldToX(wx, view) - 26, y - 22, label, fill);
  });
  ctx.restore();
}

function drawFloodlight(ctx, px, y, world) {
  ctx.save();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(px, y - 76);
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(px - 16, y - 74);
  ctx.lineTo(px + 16, y - 74);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const lx = px - 14 + i * 9;
    ctx.save();
    ctx.translate(lx, y - 74);
    ctx.rotate(-0.35 + i * 0.12);
    roundRect(ctx, -3.5, 0, 7, 9, 1);
    paint(ctx, "#e2e8f0", OUTLINE, 0.9);
    ctx.fillStyle = world.earth ? "#fef08a" : "#e0f2fe";
    ctx.fillRect(-2.2, 2, 4.4, 5);
    ctx.restore();
  }
  if (!world.earth) {
    ctx.fillStyle = "rgba(180,220,255,0.1)";
    ctx.beginPath();
    ctx.moveTo(px - 12, y - 66);
    ctx.lineTo(px + 22, y);
    ctx.lineTo(px - 22, y);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloodlights(ctx, view, world) {
  const y = trackLayout(view).trackTopY;
  LIGHT_POSITIONS_M.forEach((wx) => {
    const px = worldToX(wx, view);
    if (px < -30 || px > view.cssW + 30) return;
    drawFloodlight(ctx, px, y, world);
  });
}

function drawStagingGarage(ctx, view, world, time) {
  const x = worldToX(-2.2, view);
  const y = trackLayout(view).trackTopY;
  const w = 82;
  const h = 62;
  ctx.save();
  roundRect(ctx, x - w * 0.42, y - h, w, h, 3);
  paint(ctx, world.earth ? "#cfc9bf" : world.habitat, SCENERY_INK, SCENERY_STROKE);
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(x - w * 0.42, y - 22, w, 22);
  ctx.fillStyle = "#475569";
  ctx.fillRect(x - w * 0.42 - 2, y - h - 8, w + 4, 10);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("BAY B — STAGING", x, y - h - 3);

  ctx.fillStyle = "rgba(254, 243, 199, 0.28)";
  ctx.fillRect(x - w * 0.42 + 6, y - 52, 32, 36);
  ctx.strokeStyle = SCENERY_INK;
  ctx.lineWidth = SCENERY_STROKE;
  ctx.strokeRect(x - w * 0.42 + 6, y - 52, 32, 36);

  const timerX = x - w * 0.42 + 12;
  const timerY = y - 50;
  roundRect(ctx, timerX, timerY, 22, 9, 1);
  paint(ctx, "#334155", SCENERY_INK, 0.8);
  ctx.fillStyle = "#86efac";
  ctx.font = "700 7px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(raceClockText(time), timerX + 11, timerY + 5);

  roundRect(ctx, x - w * 0.42 + 9, y - 28, 8, 12, 1);
  paint(ctx, "#b91c1c", SCENERY_INK, 0.9);
  roundRect(ctx, x - w * 0.42 + 20, y - 30, 10, 8, 1);
  paint(ctx, "#475569", SCENERY_INK, 0.8);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(x - w * 0.42 + 22, y - 28, 6, 4);
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.ellipse(x - w * 0.42 + 30, y - 18, 4.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - w * 0.42 + 33, y - 14, 4.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  roundRect(ctx, x + 8, y - 48, 24, 40, 1);
  paint(ctx, "#7b8794", SCENERY_INK, SCENERY_STROKE);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 48 + i * 5);
    ctx.lineTo(x + 32, y - 48 + i * 5);
    ctx.stroke();
  }
  roundRect(ctx, x + 10, y - 58, 20, 8, 1);
  paint(ctx, "#93c5d8", SCENERY_INK, 0.8);

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y - h + 10);
  ctx.lineTo(x + 48, y - h + 4);
  ctx.lineTo(x + 48, y - h + 18);
  ctx.stroke();
  ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
  ctx.fillRect(x - w * 0.2, y - h + 6, 52, 12);
  ctx.beginPath();
  ctx.moveTo(x + 30, y - h + 18);
  ctx.lineTo(x + 42, y - 8);
  ctx.stroke();

  roundRect(ctx, x + 34, y - 18, 6, 14, 1);
  paint(ctx, "#94a3b8", SCENERY_INK, 0.8);
  ctx.fillStyle = "#1e3a5f";
  ctx.fillRect(x + 35, y - 16, 4, 5);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x + 35, y - 10, 4, 4);
  ctx.strokeStyle = "#64748b";
  ctx.beginPath();
  ctx.arc(x + 44, y - 10, 5, 0.2, Math.PI * 1.6);
  ctx.stroke();
  hazeScenery(ctx, x - w * 0.42 - 2, y - h - 8, w + 52, h + 8);
  ctx.restore();
}

function drawChristmasTree(ctx, view, state) {
  const x = worldToX(0.65, view);
  const y = trackLayout(view).apronY;
  const go = state.time > 0;
  ctx.save();
  ctx.fillStyle = "rgba(15,23,42,0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 7, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x - 6, y - 4, 12, 4, 1);
  paint(ctx, "#334155", OUTLINE, 1);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 1.5, y - 38, 3, 34);
  const bulbs = [
    [y - 36, "#38bdf8", true],
    [y - 32, "#38bdf8", true],
    [y - 26, "#f59e0b", true],
    [y - 21, "#f59e0b", true],
    [y - 16, "#f59e0b", true],
    [y - 10, "#22c55e", go],
  ];
  bulbs.forEach(([by, color, on]) => {
    ctx.beginPath();
    ctx.arc(x - 5, by, 2.1, 0, Math.PI * 2);
    paint(ctx, on ? color : "#1e293b", OUTLINE, 0.7);
    ctx.beginPath();
    ctx.arc(x + 5, by, 2.1, 0, Math.PI * 2);
    paint(ctx, on ? color : "#1e293b", OUTLINE, 0.7);
  });
  ctx.restore();
}

function drawFinishGantry(ctx, view) {
  const x = worldToX(FINISH_M, view);
  if (x < -40 || x > view.cssW + 80) return;
  const y = trackLayout(view).trackTopY;
  ctx.save();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.lineTo(x - 6, y - 64);
  ctx.lineTo(x + 52, y - 64);
  ctx.lineTo(x + 52, y);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 12 - i * 10);
    ctx.lineTo(x + 8, y - 4 - i * 10);
    ctx.lineTo(x - 6, y + 4 - i * 10);
    ctx.stroke();
  }
  roundRect(ctx, x - 18, y - 58, 76, 16, 2);
  paint(ctx, "#0f172a", OUTLINE, 1.2);
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 ? "#f8fafc" : "#0f172a";
    ctx.fillRect(x - 16 + i * 7.2, y - 56, 7.2, 6);
  }
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("FINISH / 100 m", x + 20, y - 46);
  roundRect(ctx, x - 4, y - 22, 8, 6, 1);
  paint(ctx, "#1e293b", OUTLINE, 0.8);
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(x, y - 19, 1.6, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x + 40, y - 22, 8, 6, 1);
  paint(ctx, "#1e293b", OUTLINE, 0.8);
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(x + 44, y - 19, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHelmet(ctx, hx, hy, r, shell, visor) {
  ctx.beginPath();
  ctx.arc(hx, hy, r, 0, Math.PI * 2);
  paint(ctx, shell, OUTLINE, 1.2);
  ctx.beginPath();
  ctx.ellipse(hx + r * 0.15, hy + r * 0.05, r * 0.62, r * 0.42, 0, 0, Math.PI * 2);
  paint(ctx, visor, OUTLINE, 0.8);
}

function drawCrewBody(ctx, x, y, {
  crouch = false,
  idle = 0,
  suit,
  stripe,
  pants,
  helmet,
  visor,
  silver = false,
  height,
}) {
  const bob = Math.sin(idle) * 0.5;
  const h = height ?? (crouch ? 12 : 18);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = "rgba(15,23,42,0.38)";
  ctx.beginPath();
  ctx.ellipse(0, 1, 5.5, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-2.6, -h * 0.4);
  ctx.lineTo(-3.2, 0);
  ctx.moveTo(2.6, -h * 0.4);
  ctx.lineTo(3.2, 0);
  ctx.stroke();
  roundRect(ctx, -4.6, -h * 0.84, 9.2, h * 0.46, 2);
  paint(ctx, silver ? "#cbd5e1" : suit, OUTLINE, 1.5);
  if (stripe) {
    ctx.fillStyle = stripe;
    ctx.fillRect(-4.6, -h * 0.7, 9.2, 2.2);
  }
  if (silver) {
    ctx.fillStyle = "#eab308";
    ctx.fillRect(-4.6, -h * 0.68, 9.2, 1.6);
    ctx.fillRect(-4.6, -h * 0.5, 9.2, 1.6);
  }
  roundRect(ctx, -4.6, -h * 0.4, 9.2, h * 0.26, 2);
  paint(ctx, pants || (silver ? "#94a3b8" : "#0f172a"), OUTLINE, 1);
  drawHelmet(ctx, 0, -h * 0.96, 3.15, helmet, visor);
  ctx.restore();
  return { top: y + bob - h };
}

function drawTablet(ctx, x, y) {
  roundRect(ctx, x, y, 6, 8, 1);
  paint(ctx, "#0f172a", OUTLINE, 0.8);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(x + 0.8, y + 1, 4.4, 6);
  ctx.strokeStyle = "rgba(15,23,42,0.55)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x + 1.5, y + 2.8);
  ctx.lineTo(x + 4.5, y + 2.8);
  ctx.moveTo(x + 1.5, y + 4.6);
  ctx.lineTo(x + 4.5, y + 4.6);
  ctx.stroke();
}

function drawPitCrew(ctx, view, world, t) {
  const y = trackLayout(view).apronY;
  const suit = world.suits ? "#eef3f8" : "#1e3a5f";
  const stripe = world.suits ? "#38bdf8" : "#f97316";
  const helmet = world.suits ? "#d7e0e6" : "#1e293b";
  const visor = "#38bdf8";

  const chiefX = worldToX(4.5, view);
  drawCrewBody(ctx, chiefX, y, { idle: t, suit, stripe, helmet, visor, height: 18 });
  drawTablet(ctx, chiefX + 5, y - 16);

  const techX = worldToX(6.2, view);
  drawCrewBody(ctx, techX, y, { crouch: true, idle: t + 0.6, suit, stripe, helmet, visor, height: 12 });
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(techX + 9, y - 4, 5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(techX + 16, y - 3, 5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f97316";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(techX + 9, y - 4, 3.2, 0, Math.PI * 2);
  ctx.stroke();
  roundRect(ctx, techX + 3, y - 10, 7, 2.4, 1);
  paint(ctx, "#94a3b8", OUTLINE, 0.8);
  const tankX = worldToX(7.05, view);
  roundRect(ctx, tankX - 4, y - 16, 8, 16, 1);
  paint(ctx, "#2563eb", OUTLINE, 0.9);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(tankX - 3, y - 6, 6, 3);
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(techX + 10, y - 8);
  ctx.quadraticCurveTo(techX + 18, y - 14, tankX, y - 10);
  ctx.stroke();

  const fuelX = worldToX(7.8, view);
  drawCrewBody(ctx, fuelX, y, { idle: t + 1.1, suit, stripe, helmet, visor, height: 18 });
  roundRect(ctx, fuelX + 7, y - 14, 7, 14, 2);
  paint(ctx, "#dc2626", OUTLINE, 1);
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(fuelX + 7, y - 6, 7, 3);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(fuelX + 14, y - 12);
  ctx.quadraticCurveTo(fuelX + 18, y - 6, fuelX + 16, y);
  ctx.stroke();

  const chestX = worldToX(9.4, view);
  drawCrewBody(ctx, chestX, y, { idle: t + 1.7, suit, stripe, helmet, visor, height: 18 });
  roundRect(ctx, chestX + 6, y - 13, 12, 13, 1);
  paint(ctx, "#dc2626", OUTLINE, 1);
  ctx.strokeStyle = "#7f1d1d";
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(chestX + 6, y - 13 + i * 3.2);
    ctx.lineTo(chestX + 18, y - 13 + i * 3.2);
    ctx.stroke();
  }
}

function drawFireCrew(ctx, view, world, t) {
  const y = trackLayout(view).apronY;
  const x0 = worldToX(15, view);
  const x1 = worldToX(21.5, view);
  ctx.save();
  ctx.fillStyle = "rgba(220, 38, 38, 0.12)";
  ctx.fillRect(x0, y - 8, x1 - x0, 10);
  ctx.strokeStyle = "#eab308";
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x0, y - 8, x1 - x0, 10);
  ctx.setLineDash([]);
  ctx.restore();

  const truckX = worldToX(19.5, view);
  ctx.save();
  ctx.fillStyle = "rgba(15,23,42,0.32)";
  ctx.beginPath();
  ctx.ellipse(truckX, y + 1, 22, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, truckX - 22, y - 20, 18, 14, 3);
  paint(ctx, "#f8fafc", OUTLINE, 1.4);
  roundRect(ctx, truckX - 18, y - 16, 9, 6, 1);
  paint(ctx, "#7dd3fc", OUTLINE, 0.8);
  roundRect(ctx, truckX - 4, y - 18, 26, 12, 2);
  paint(ctx, "#dc2626", OUTLINE, 1.4);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(truckX + 2, y - 16, 7, 5);
  ctx.fillRect(truckX + 12, y - 16, 7, 5);
  roundRect(ctx, truckX - 8, y - 24, 16, 5, 1);
  paint(ctx, "#1e293b", OUTLINE, 0.8);
  const blink = Math.sin(t * 8) > 0;
  ctx.fillStyle = blink ? "#ef4444" : "#f59e0b";
  ctx.fillRect(truckX - 6, y - 23, 5, 3);
  ctx.fillStyle = blink ? "#f59e0b" : "#ef4444";
  ctx.fillRect(truckX + 2, y - 23, 5, 3);
  roundRect(ctx, truckX + 14, y - 12, 6, 7, 1);
  paint(ctx, "#94a3b8", OUTLINE, 0.8);
  ctx.beginPath();
  ctx.arc(truckX - 14, y - 2, 3, 0, Math.PI * 2);
  paint(ctx, OUTLINE, OUTLINE, 0.8);
  ctx.beginPath();
  ctx.arc(truckX + 16, y - 2, 3, 0, Math.PI * 2);
  paint(ctx, OUTLINE, OUTLINE, 0.8);
  ctx.restore();

  const silver = !world.suits;
  const kit = {
    idle: t,
    silver,
    suit: "#cbd5e1",
    stripe: "#eab308",
    helmet: "#f59e0b",
    visor: "#ca8a04",
    pants: "#94a3b8",
    height: 18,
  };

  const f1 = worldToX(15.2, view);
  drawCrewBody(ctx, f1, y, kit);
  roundRect(ctx, f1 + 5, y - 14, 4, 11, 1);
  paint(ctx, "#dc2626", OUTLINE, 0.9);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(f1 + 5.5, y - 13, 3, 3);

  const f2 = worldToX(16.3, view);
  drawCrewBody(ctx, f2, y, { ...kit, idle: t + 0.4 });
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(f2 + 5, y - 10);
  ctx.quadraticCurveTo(worldToX(18, view), y - 5, truckX - 4, y - 8);
  ctx.stroke();
  roundRect(ctx, f2 + 4, y - 12, 5, 3, 1);
  paint(ctx, "#1e293b", OUTLINE, 0.8);

  const f3 = worldToX(17.4, view);
  drawCrewBody(ctx, f3, y, { ...kit, idle: t + 0.9 });
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(f3 + 3, y - 18);
  ctx.lineTo(f3 + 3, y - 6);
  ctx.stroke();
  ctx.fillStyle = "#eab308";
  ctx.beginPath();
  ctx.moveTo(f3 + 3, y - 18);
  ctx.lineTo(f3 + 12, y - 14);
  ctx.lineTo(f3 + 3, y - 11);
  ctx.closePath();
  ctx.fill();
}

function drawRubberGrooves(ctx, view) {
  const lay = trackLayout(view);
  const x0 = worldToX(0, view);
  const x1 = Math.max(view.cssW + 40, worldToX(Math.max(view.max, FINISH_M), view));
  if (x1 <= x0) return;
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.fillRect(x0, lay.surfaceY - 3, x1 - x0, 4);
  ctx.fillRect(x0, lay.surfaceY + 7, x1 - x0, 4);
  ctx.restore();
}

function drawTrack(ctx, view, world) {
  const lay = trackLayout(view);
  const y = lay.floorY;
  ctx.save();
  ctx.fillStyle = world.asphalt;
  ctx.fillRect(0, y - 18, view.cssW, view.cssH - y + 18);
  ctx.fillStyle = world.soil;
  ctx.fillRect(0, y + 36, view.cssW, view.cssH);
  drawCraters(ctx, y + 48, 0, view.cssW, world);
  drawRubberGrooves(ctx, view);
  ctx.strokeStyle = world.asphaltLine;
  ctx.setLineDash([16, 18]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, y + 8);
  ctx.lineTo(view.cssW, y + 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#f4efe6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y - 16);
  ctx.lineTo(view.cssW, y - 16);
  ctx.moveTo(0, y + 28);
  ctx.lineTo(view.cssW, y + 28);
  ctx.stroke();
  ctx.shadowColor = "rgba(15, 23, 42, 0.85)";
  ctx.shadowOffsetY = 1;
  ctx.shadowBlur = 0;
  for (let m = Math.ceil(view.min); m <= Math.floor(view.max); m += 5) {
    const px = worldToX(m, view);
    ctx.fillStyle = m === 0 ? "#7dffb3" : "#f4efe6";
    ctx.shadowColor = "transparent";
    ctx.fillRect(px - 1, y - 18, 2, 12);
    if (m !== 0) {
      ctx.shadowColor = "rgba(15, 23, 42, 0.85)";
      ctx.fillStyle = RULER_INK;
      ctx.font = "700 9px IBM Plex Mono, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(`${m} m`, px, y + 22);
    }
  }
  ctx.shadowColor = "transparent";
  const start = worldToX(0, view);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 ? "#f4efe6" : "#1b2430";
    ctx.fillRect(start - 10 + (i % 2) * 10, y - 18 + Math.floor(i / 2) * 8, 10, 8);
  }
  ctx.restore();
}

function drawStartBadge(ctx, view) {
  const lay = trackLayout(view);
  const x = worldToX(0, view);
  const y = Math.min(lay.trackBottomY + 18, lay.rulerY - 16);
  ctx.save();
  roundRect(ctx, x - 28, y - 7, 56, 14, 3);
  paint(ctx, "rgba(15, 23, 42, 0.86)", "#f8fafc", 1);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("x₀ = 0 m", x, y);
  ctx.restore();
}

function drawWheel(ctx, x, y, r, spin, rim, lettered) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  paint(ctx, OUTLINE, OUTLINE, 1.4);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
  paint(ctx, rim, OUTLINE, 1.1);
  ctx.rotate(spin);
  if (lettered) {
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, i * 1.4, i * 1.4 + 0.22);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((i * Math.PI * 2) / 5) * r * 0.5, Math.sin((i * Math.PI * 2) / 5) * r * 0.5);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  paint(ctx, "#e2e8f0", OUTLINE, 1);
  ctx.restore();
}

function drawDragster(ctx, x, y, state, local, view) {
  const mode = speedingState(state);
  const face = state.velocity < -0.05 ? -1 : 1;
  const squat = mode === "accel" ? 1.1 : mode === "brake" ? -0.6 : 0;
  const bob = Math.abs(state.velocity) < 0.08 ? Math.sin(local.idle * 18) * 0.25 : 0;
  const flameOn = state.acceleration > 0.05;
  const flicker = 0.7 + 0.3 * Math.sin(local.idle * 28);
  const scale = view?.scale || 18;
  const spinRear = (local.travel * scale) / 8;
  const spinFront = (local.travel * scale) / 4.5;
  const bodyY = y + squat + bob;

  ctx.save();
  ctx.translate(x, bodyY);
  ctx.scale(face * HERO_SCALE, HERO_SCALE);

  ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
  ctx.beginPath();
  ctx.ellipse(4, 1, 34, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(42, -2.4);
  ctx.quadraticCurveTo(43.2, -1, 42, 0.4);
  ctx.lineTo(8, 0.6);
  ctx.lineTo(-30, 0.4);
  ctx.lineTo(-38, -2);
  ctx.lineTo(-36, -8);
  ctx.lineTo(-22, -11);
  ctx.lineTo(8, -13);
  ctx.lineTo(42, -5);
  ctx.closePath();
  paint(ctx, "#ffffff", OUTLINE, 2.2);
  ctx.beginPath();
  ctx.moveTo(-36, -8);
  ctx.lineTo(-22, -11);
  ctx.lineTo(8, -13);
  ctx.lineTo(42, -5);
  strokeHeroRim(ctx);

  ctx.beginPath();
  ctx.moveTo(36, -4.2);
  ctx.lineTo(10, -12.2);
  ctx.lineTo(6, -8);
  ctx.lineTo(32, -3.4);
  ctx.closePath();
  ctx.fillStyle = "#ff6b00";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(28, -3.6);
  ctx.lineTo(4, -11.4);
  ctx.lineTo(1, -8.4);
  ctx.lineTo(24, -3.2);
  ctx.closePath();
  ctx.fillStyle = "#1e293b";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-2, -13);
  ctx.quadraticCurveTo(10, -23.5, 20, -13.2);
  ctx.lineTo(18, -11);
  ctx.quadraticCurveTo(10, -12.2, 0, -11.6);
  ctx.closePath();
  const canopy = ctx.createLinearGradient(8, -23, 16, -11);
  canopy.addColorStop(0, "#0f172a");
  canopy.addColorStop(0.45, "#0284c7");
  canopy.addColorStop(1, "#0f172a");
  paint(ctx, canopy, OUTLINE, 1.5);
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(10, -18, 5.5, -2.5, -0.6);
  ctx.stroke();
  ctx.strokeStyle = "#67e8f9";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(10, -18, 4.6, -2.4, -0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(9, -17, 2.3, 0, Math.PI * 2);
  paint(ctx, "#ffffff", OUTLINE, 0.8);
  ctx.beginPath();
  ctx.ellipse(10.1, -17, 1.5, 1, 0, 0, Math.PI * 2);
  paint(ctx, "#f97316", OUTLINE, 0.6);

  roundRect(ctx, 14, -16.4, 12, 4.5, 1);
  const scoop = ctx.createLinearGradient(14, -16.4, 14, -12);
  scoop.addColorStop(0, "#e2e8f0");
  scoop.addColorStop(1, "#94a3b8");
  paint(ctx, scoop, OUTLINE, 1.1);
  ctx.fillStyle = "#dc2626";
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(16 + i * 3, -15.6, 1.6, 2.4);
  }

  for (let i = 0; i < 4; i += 1) {
    const px = 26;
    const py = -3.2 - i * 1.35;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-35 * DEG);
    ctx.fillStyle = "#cbd5e1";
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1;
    ctx.fillRect(0, -0.7, 4, 1.4);
    ctx.strokeRect(0, -0.7, 4, 1.4);
    if (flameOn) {
      const len = 6 + flicker * 6;
      const g = ctx.createLinearGradient(4, 0, 4 + len, 0);
      g.addColorStop(0, "#38bdf8");
      g.addColorStop(1, "#f97316");
      ctx.globalAlpha = 0.55 + flicker * 0.4;
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(4 + len, 0.4 - i * 0.3);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  const strutH = 11;
  const strutA = 18 * DEG;
  const rearAxle = -26;
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(rearAxle + 4, -12);
  ctx.lineTo(rearAxle + 4 - Math.tan(strutA) * strutH, -12 - strutH);
  ctx.moveTo(rearAxle - 6, -12);
  ctx.lineTo(rearAxle - 6 - Math.tan(strutA) * strutH, -12 - strutH);
  ctx.stroke();
  const wingX = rearAxle - 4 - Math.tan(strutA) * strutH;
  const wingY = -12 - strutH;
  roundRect(ctx, wingX - 8, wingY - 1.5, 16, 3, 1);
  paint(ctx, "#1e293b", OUTLINE, 1.2);
  ctx.fillStyle = "#ff6b00";
  ctx.fillRect(wingX - 7, wingY - 1.5, 14, 1);
  ctx.beginPath();
  ctx.moveTo(wingX - 8, wingY + 4);
  ctx.lineTo(wingX - 10, wingY - 5);
  ctx.lineTo(wingX - 5, wingY - 5);
  ctx.lineTo(wingX - 4, wingY + 1.5);
  ctx.closePath();
  paint(ctx, "#ff6b00", OUTLINE, 1.2);
  ctx.beginPath();
  ctx.moveTo(wingX + 8, wingY + 4);
  ctx.lineTo(wingX + 10, wingY - 5);
  ctx.lineTo(wingX + 5, wingY - 5);
  ctx.lineTo(wingX + 4, wingY + 1.5);
  ctx.closePath();
  paint(ctx, "#ff6b00", OUTLINE, 1.2);

  roundRect(ctx, rearAxle - 8, wingY + 3, 5, 5, 1);
  paint(ctx, OUTLINE, "#ff6b00", 1);
  ctx.fillStyle = "#ff6b00";
  ctx.fillRect(rearAxle - 7, wingY + 4, 3, 1.4);

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-36, -3);
  ctx.lineTo(-46, -1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-46, 0, 2, 0, Math.PI * 2);
  paint(ctx, "#cbd5e1", OUTLINE, 0.9);

  drawWheel(ctx, 38, -4.5, 4.5, spinFront, "#cbd5e1", false);
  drawWheel(ctx, rearAxle, -8, 8, spinRear, "#ff6b00", true);

  ctx.restore();

  const plateX = x + face * -12 * HERO_SCALE;
  const plateY = bodyY - 9 * HERO_SCALE;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(plateX - 6, plateY - 3);
  ctx.lineTo(plateX + 6, plateY - 4);
  ctx.lineTo(plateX + 5, plateY + 4);
  ctx.lineTo(plateX - 7, plateY + 3);
  ctx.closePath();
  paint(ctx, "#f8fafc", OUTLINE, 1.2);
  ctx.fillStyle = OUTLINE;
  ctx.font = "700 7px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(BIB, plateX, plateY);
  ctx.restore();
}

function drawRulerCaption(ctx, view, world) {
  const lay = trackLayout(view);
  ctx.save();
  ctx.fillStyle = RULER_INK;
  ctx.shadowColor = "rgba(15, 23, 42, 0.85)";
  ctx.shadowOffsetY = 1;
  ctx.shadowBlur = 0;
  ctx.font = "700 12px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(world.earth ? "Proving ground" : `${world.name} test facility`, 18, lay.rulerY - 10);
  ctx.restore();
}

function flavorPrompt(spec) {
  if (!spec) return "";
  if (spec.type === "stop-time") return "Bring the test vehicle to rest and check the stop time.";
  if (spec.type === "speeding-or-slowing") return "Watch the telemetry: is the car speeding up or braking?";
  if (spec.type === "average-velocity") return "Compare this run’s average velocity with the live readout.";
  return spec.prompt.replace("object", "vehicle");
}

export function createVehicleScene() {
  const local = { travel: 0, idle: 0, lastV: 0 };
  return {
    id: "vehicle",
    reset() {
      local.travel = 0;
      local.idle = 0;
      local.lastV = 0;
    },
    tick(dt, state) {
      local.idle += dt;
      local.travel += state.velocity * dt;
      if (local.lastV > 0.2 && state.velocity < -0.05) playMotionSceneSound("reverse");
      local.lastV = state.velocity;
    },
    flavorPrompt,
    draw(ctx, view, frame) {
      const world = motionWorld(frame.planetId);
      const state = frame.state;
      const entityX = worldToX(state.position, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const time = frameTime(frame);
      const lay = trackLayout(view);
      const layerOpts = { entityX, centerX, time, amp: 0 };
      drawSky(ctx, view, world);
      withLayer(ctx, view, { ...layerOpts, factor: FAR_PARALLAX }, (dx) => {
        drawStars(ctx, view, world, local.idle);
        drawEarthInSky(ctx, view, world);
        drawFarRidge(ctx, view, world, dx);
      });
      withLayer(ctx, view, { ...layerOpts, factor: MID_PARALLAX }, (dx) => {
        drawFoothills(ctx, view, world, dx);
        drawGrandstands(ctx, view, world);
        drawControlTower(ctx, view, world);
      });
      withLayer(ctx, view, { ...layerOpts, factor: APRON_PARALLAX }, () => {
        drawBarrierAndBoards(ctx, view);
      });
      drawTrack(ctx, view, world);
      drawFog(ctx, view, world);
      drawStagingGarage(ctx, view, world, state.time);
      drawFloodlights(ctx, view, world);
      drawChristmasTree(ctx, view, state);
      drawFinishGantry(ctx, view);
      drawPitCrew(ctx, view, world, local.idle);
      drawFireCrew(ctx, view, world, local.idle);
      if (world.flag) {
        const fx = worldToX(-6, view);
        ctx.save();
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.moveTo(fx, view.floorY - 70);
        ctx.lineTo(fx, view.floorY);
        ctx.stroke();
        ctx.fillStyle = "#1a4f8c";
        ctx.fillRect(fx, view.floorY - 70, 18, 10);
        ctx.fillStyle = "#c45c26";
        ctx.fillRect(fx, view.floorY - 60, 18, 4);
        ctx.restore();
      }
      drawStartBadge(ctx, view);
      const px = worldToX(state.position, view);
      const carY = lay.surfaceY;
      withHeroIsolation(ctx, () => drawDragster(ctx, px, carY, state, local, view));
      const canopyTopY = carY - 24;
      drawMotionVectors(ctx, view, state, carY - 8, {
        show: frame.showVectors,
        vY: canopyTopY - 22,
        aY: canopyTopY - 40,
        dxY: lay.trackTopY - 102,
        clampToView: true,
        vBadge: true,
        aBadge: true,
        aLabelAbove: true,
      });
      drawOriginMark(ctx, view, view.floorY, { below: true });
      drawAxisStrip(ctx, view, state, lay.rulerY, {
        ink: RULER_INK,
        stroke: RULER_STROKE,
        shadow: true,
      });
      drawRulerCaption(ctx, view, world);
      drawVectorLegend(ctx, view);
      drawTelemetry(ctx, "VEHICLE TELEMETRY", telemetryLines(state));
    },
  };
}

export { flavorPrompt, raceClockText as digitalClockText };
