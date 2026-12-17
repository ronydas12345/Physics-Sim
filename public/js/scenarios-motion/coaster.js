/**
 * Launch-coaster testing facility for Simulation 1.2.
 * The train follows one horizontal coordinate; loops in the background are scenery.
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
  telemetryLines,
  worldToX,
} from "./draw.js";
import {
  KIN_LAYER,
  OVERSCAN_PX,
  SCENERY_INK,
  SCENERY_STROKE,
  fillBleed,
  frameTime,
  hazeScenery,
  strokeHeroRim,
  withHeroIsolation,
  withLayer,
} from "../scenarios/layers.js";
import { motionWorld } from "./worlds.js";
import { drawPlanetHorizon } from "../scenarios/planet-horizon.js";

export const FAR_PARALLAX = KIN_LAYER.SKY;
export const MID_PARALLAX = KIN_LAYER.MID;
export const NEAR_PARALLAX = KIN_LAYER.NEAR;
export const TRAIN_W = 104;
export const TRACK_H = 11;
export const HERO_SCALE = 1.12;
const HERO_INK = "#090d16";

const OUTLINE = "#0f172a";
const DEG = Math.PI / 180;

function parkLayout(view) {
  const groundSurfaceY = view.floorY;
  const trackTopY = groundSurfaceY - 52;
  const trackBottomY = trackTopY + TRACK_H;
  const trainTopY = trackTopY - 16;
  const rulerY = view.cssH - 22;
  return { groundSurfaceY, trackTopY, trackBottomY, trainTopY, rulerY };
}

function hillSpan(view, dx = 0) {
  const extra = Math.abs(dx) + OVERSCAN_PX;
  return { x0: -OVERSCAN_PX - extra, x1: view.cssW + OVERSCAN_PX + extra };
}

function sculptRidge(ctx, x0, x1, horizonY, minH, maxH, seed, step = 14) {
  ctx.beginPath();
  ctx.moveTo(x0, horizonY + 28);
  ctx.lineTo(x0, horizonY - minH);
  for (let x = x0 + step; x <= x1; x += step) {
    const roll = Math.sin(x * 0.007 + seed);
    const jag = Math.sin(x * 0.019 + seed * 1.4);
    const n = hash01(x * 0.11 + seed);
    const h = minH + (maxH - minH) * (0.4 + 0.6 * (0.5 + 0.5 * roll * 0.8 + jag * 0.2 + (n - 0.5) * 0.18));
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(x1, horizonY + 28);
  ctx.closePath();
}

function drawConifer(ctx, x, groundY, h, dark) {
  const w = 7 + h * 0.16;
  ctx.fillStyle = "#3f2f22";
  ctx.fillRect(x - 1.1, groundY - 5, 2.2, 6);
  const shades = dark ? ["#3b5e3c", "#416844"] : ["#4a7048", "#527a50"];
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x, groundY - h + i * h * 0.2);
    ctx.lineTo(x + w * (0.45 + i * 0.22), groundY - h * 0.28 + i * h * 0.16);
    ctx.lineTo(x - w * (0.45 + i * 0.22), groundY - h * 0.28 + i * h * 0.16);
    ctx.closePath();
    ctx.fillStyle = shades[i % shades.length];
    ctx.fill();
  }
}

function drawParkSky(ctx, view, world) {
  if (!world.earth) {
    drawSky(ctx, view, world);
    return;
  }
  const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
  g.addColorStop(0, "#82b8e3");
  g.addColorStop(1, "#cfe4f5");
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, view.cssH);
}

function drawClouds(ctx, view, t) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.52)";
  for (let i = 0; i < 7; i += 1) {
    const x = -240 + i * 210 + Math.sin(t * 0.00032 + i) * 18;
    const y = 22 + (i % 3) * 14;
    ctx.beginPath();
    ctx.ellipse(x, y, 28, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 18, y + 2, 20, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 16, y + 3, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHills(ctx, view, world, dx = 0) {
  const lay = parkLayout(view);
  const horizonY = lay.groundSurfaceY - 8;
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
  sculptRidge(ctx, x0, x1, horizonY, 52, 88, 1.1, 16);
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = "#769470";
  ctx.fill();
  ctx.globalAlpha = 1;
  sculptRidge(ctx, x0, x1, horizonY, 24, 56, 3.8, 13);
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = "#5c7d56";
  ctx.fill();
  ctx.globalAlpha = 1;
  if (world.trees) {
    for (let cluster = x0 + 40; cluster < x1; cluster += 58 + hash01(cluster) * 40) {
      const n = 2 + Math.floor(hash01(cluster + 2) * 3);
      for (let i = 0; i < n; i += 1) {
        const x = cluster + i * (8 + hash01(cluster + i) * 7);
        const h = 18 + hash01(x * 0.17) * 16;
        const gy = horizonY - 22 - hash01(x * 0.09) * 16;
        drawConifer(ctx, x, gy, h, hash01(x + 3) > 0.5);
      }
    }
  }
  ctx.restore();
}

function drawDistantCoaster(ctx, view) {
  const lay = parkLayout(view);
  const x0 = worldToX(12, view);
  const x1 = worldToX(28, view);
  const base = lay.groundSurfaceY - 36;
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x0, base);
  ctx.quadraticCurveTo(x0 + 48, base - 72, x0 + 96, base - 18);
  ctx.quadraticCurveTo(x0 + 118, base + 8, x0 + 138, base - 8);
  ctx.stroke();
  const lx = x0 + 168;
  const ly = base - 30;
  ctx.beginPath();
  ctx.arc(lx, ly, 26, 0.15, Math.PI * 2 - 0.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0 + 138, base - 8);
  ctx.lineTo(lx - 24, ly + 8);
  ctx.moveTo(lx + 24, ly + 4);
  ctx.lineTo(x1, base - 6);
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let x = x0 + 10; x < x1; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, base + 18);
    ctx.lineTo(x - 4, base - 8 - Math.sin((x - x0) * 0.04) * 20);
    ctx.lineTo(x + 4, base - 8 - Math.sin((x - x0) * 0.04) * 20);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function drawFerrisWheel(ctx, view, t) {
  const lay = parkLayout(view);
  const cx = worldToX(20, view);
  const ground = lay.groundSurfaceY;
  const r = 44;
  const cy = ground - 58;
  ctx.save();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 22, ground);
  ctx.lineTo(cx, cy + 6);
  ctx.lineTo(cx + 22, ground);
  ctx.stroke();
  ctx.fillStyle = "#475569";
  ctx.fillRect(cx - 26, ground - 5, 16, 6);
  ctx.fillRect(cx + 10, ground - 5, 16, 6);
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + t * 0.12;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
    ctx.lineTo(cx + Math.cos(a + 0.4) * r, cy + Math.sin(a + 0.4) * r);
    ctx.stroke();
    const gx = cx + Math.cos(a) * (r - 11);
    const gy = cy + Math.sin(a) * (r - 11) + 4;
    roundRect(ctx, gx - 4, gy - 3, 8, 10, 1);
    paint(ctx, i % 2 ? "#ea580c" : "#0284c7", OUTLINE, 0.9);
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  paint(ctx, "#e2e8f0", OUTLINE, 1.2);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
    ctx.strokeStyle = "#334155";
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlaza(ctx, view, world) {
  const lay = parkLayout(view);
  const y = lay.groundSurfaceY;
  ctx.save();
  ctx.fillStyle = world.earth ? "#4d7c47" : world.ground;
  fillBleed(ctx, view, y, view.cssH - y + 8);
  ctx.fillStyle = world.earth ? "#cbd5e1" : world.metal;
  fillBleed(ctx, view, y, 18);
  ctx.fillStyle = world.earth ? "#5c4033" : world.soil;
  ctx.fillRect(0, y + 22, view.cssW, 10);
  ctx.fillStyle = world.earth ? "#4d7c47" : world.ground;
  ctx.fillRect(0, y + 32, view.cssW, view.cssH);
  drawCraters(ctx, y + 40, 0, view.cssW, world);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.65)";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(0, y + 8);
  ctx.lineTo(view.cssW, y + 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawLamp(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 36);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - 38, 4.2, 0, Math.PI * 2);
  paint(ctx, "#fef08a", OUTLINE, 0.9);
  ctx.fillStyle = "rgba(254, 240, 138, 0.18)";
  ctx.beginPath();
  ctx.moveTo(x - 3, y - 34);
  ctx.lineTo(x + 10, y);
  ctx.lineTo(x - 10, y);
  ctx.fill();
  ctx.restore();
}

function drawBench(ctx, x, y) {
  ctx.save();
  roundRect(ctx, x - 10, y - 8, 20, 3, 1);
  paint(ctx, "#7c4d32", OUTLINE, 0.9);
  ctx.fillStyle = "#334155";
  ctx.fillRect(x - 8, y - 5, 2, 5);
  ctx.fillRect(x + 6, y - 5, 2, 5);
  ctx.restore();
}

function drawPlanter(ctx, x, y) {
  roundRect(ctx, x - 7, y - 6, 14, 6, 1);
  paint(ctx, "#5c4033", OUTLINE, 0.8);
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.arc(x - 3, y - 8, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.arc(x + 2, y - 9, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4d7c47";
  ctx.fillRect(x - 1, y - 7, 2, 3);
}

function drawGuest(ctx, x, y, t, kind) {
  const bob = Math.sin(t + kind) * 0.5;
  const skins = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524"];
  const shirts = ["#0284c7", "#dc2626", "#f8fafc", "#f97316", "#1d4ed8", "#0f766e"];
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = "rgba(15,23,42,0.32)";
  ctx.beginPath();
  ctx.ellipse(0, 1, 5, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-2.4, -7);
  ctx.lineTo(-2.8, 0);
  ctx.moveTo(2.4, -7);
  ctx.lineTo(2.8, 0);
  ctx.stroke();
  roundRect(ctx, -4.2, -14, 8.4, 8, 2);
  paint(ctx, shirts[kind % shirts.length], OUTLINE, 1.4);
  roundRect(ctx, -4.2, -7, 8.4, 5, 1);
  paint(ctx, "#1e293b", OUTLINE, 1);
  ctx.beginPath();
  ctx.arc(0, -16.5, 2.8, 0, Math.PI * 2);
  paint(ctx, skins[kind % skins.length], OUTLINE, 1.2);
  if (kind % 4 === 0) {
    ctx.strokeStyle = "#e11d48";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(4, -18);
    ctx.quadraticCurveTo(9, -28, 7, -12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(7, -12, 3.2, 0, Math.PI * 2);
    paint(ctx, "#38bdf8", OUTLINE, 0.8);
  }
  if (kind % 3 === 1) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3, -12);
    ctx.lineTo(-3, -24);
    ctx.stroke();
  }
  if (kind % 5 === 2) {
    roundRect(ctx, 3, -12, 4, 6, 1);
    paint(ctx, "#92400e", OUTLINE, 0.8);
  }
  ctx.restore();
}

function drawFoodStand(ctx, view, world) {
  const x = worldToX(-7.5, view);
  const y = parkLayout(view).groundSurfaceY;
  ctx.save();
  roundRect(ctx, x - 24, y - 28, 48, 28, 2);
  paint(ctx, world.earth ? "#dce3ea" : world.habitat, SCENERY_INK, SCENERY_STROKE);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 ? "#dc2626" : "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(x - 26 + i * 7, y - 34);
    ctx.lineTo(x - 19 + i * 7, y - 28);
    ctx.lineTo(x - 26 + i * 7, y - 28);
    ctx.closePath();
    ctx.fill();
  }
  roundRect(ctx, x - 26, y - 38, 52, 10, 2);
  paint(ctx, "#b91c1c", SCENERY_INK, SCENERY_STROKE);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 7px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("EATS & DRINKS", x, y - 33);
  roundRect(ctx, x - 20, y - 20, 40, 8, 1);
  paint(ctx, "#475569", SCENERY_INK, 0.8);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "600 6px IBM Plex Mono, monospace";
  ctx.fillText("MENU", x, y - 16);
  ctx.fillStyle = "#7c4d32";
  ctx.fillRect(x - 18, y - 10, 36, 4);
  hazeScenery(ctx, x - 26, y - 38, 52, 38);
  ctx.restore();
}

function drawPhotoKiosk(ctx, view, world) {
  const x = worldToX(11.5, view);
  const y = parkLayout(view).groundSurfaceY;
  ctx.save();
  roundRect(ctx, x - 23, y - 28, 46, 28, 2);
  paint(ctx, world.earth ? "#7a5a48" : world.habitat, SCENERY_INK, SCENERY_STROKE);
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 28);
  ctx.lineTo(x, y - 42);
  ctx.lineTo(x + 26, y - 28);
  ctx.closePath();
  paint(ctx, "#4b5563", SCENERY_INK, SCENERY_STROKE);
  roundRect(ctx, x - 18, y - 22, 14, 10, 1);
  paint(ctx, "#475569", SCENERY_INK, 0.8);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(x - 16, y - 20, 10, 6);
  roundRect(ctx, x + 2, y - 22, 14, 10, 1);
  paint(ctx, "#475569", SCENERY_INK, 0.8);
  ctx.fillStyle = "#f97316";
  ctx.fillRect(x + 4, y - 20, 10, 6);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 6px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ON-RIDE PHOTOS", x, y - 6);
  hazeScenery(ctx, x - 26, y - 42, 52, 42);
  ctx.restore();
}

function drawMidway(ctx, view, world, t) {
  const y = parkLayout(view).groundSurfaceY;
  drawFoodStand(ctx, view, world);
  drawPhotoKiosk(ctx, view, world);
  const lamps = [-9.2, -5.4, 9.4, 13.6];
  lamps.forEach((wx) => drawLamp(ctx, worldToX(wx, view), y));
  drawBench(ctx, worldToX(-6.2, view), y);
  drawBench(ctx, worldToX(10.2, view), y);
  drawPlanter(ctx, worldToX(-8.8, view), y);
  drawPlanter(ctx, worldToX(12.8, view), y);
  const guests = [-8.4, -6.8, -5.6, 9.6, 10.8, 12.2, 13.4, 14.4];
  guests.forEach((wx, i) => drawGuest(ctx, worldToX(wx, view), y, t, i));
}

function drawStation(ctx, view, world, t) {
  const lay = parkLayout(view);
  const deck = lay.trackTopY;
  const ground = lay.groundSurfaceY;
  const x = worldToX(-0.5, view);
  ctx.save();
  ctx.fillStyle = "#475569";
  ctx.fillRect(x - 40, ground - 6, 10, 6);
  ctx.fillRect(x + 28, ground - 6, 10, 6);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 35, ground);
  ctx.lineTo(x - 35, deck);
  ctx.moveTo(x + 33, ground);
  ctx.lineTo(x + 33, deck);
  ctx.stroke();
  roundRect(ctx, x - 44, deck, 88, 6, 1);
  paint(ctx, "#94a3b8", SCENERY_INK, SCENERY_STROKE);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(x - 44, deck, 88, 2);

  ctx.fillStyle = "#1e3a5f";
  ctx.beginPath();
  ctx.moveTo(x - 48, deck - 28);
  ctx.lineTo(x, deck - 54);
  ctx.lineTo(x + 48, deck - 28);
  ctx.lineTo(x + 44, deck - 22);
  ctx.lineTo(x - 44, deck - 22);
  ctx.closePath();
  paint(ctx, "#3d4a58", SCENERY_INK, SCENERY_STROKE);
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.2;
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 10, deck - 24);
    ctx.lineTo(x, deck - 50);
    ctx.stroke();
  }
  roundRect(ctx, x - 36, deck - 36, 72, 12, 2);
  paint(ctx, "#334155", "#d97706", SCENERY_STROKE);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("LAUNCH STATION", x, deck - 30);

  const opsX = worldToX(-2.2, view);
  roundRect(ctx, opsX - 12, deck - 26, 24, 26, 2);
  paint(ctx, "#3d4a58", SCENERY_INK, SCENERY_STROKE);
  roundRect(ctx, opsX - 9, deck - 22, 18, 12, 1);
  paint(ctx, "#93c5d8", SCENERY_INK, 0.9);
  ctx.fillStyle = "rgba(15,23,42,0.2)";
  ctx.fillRect(opsX - 9, deck - 22, 7, 12);
  roundRect(ctx, opsX - 8, deck - 8, 16, 6, 1);
  paint(ctx, "#334155", SCENERY_INK, 0.8);
  const blink = Math.sin(t * 6) > 0;
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(opsX - 6, deck - 6, 4, 2);
  ctx.fillStyle = blink ? "#f59e0b" : "#854d0e";
  ctx.fillRect(opsX + 1, deck - 6, 4, 2);
  ctx.fillStyle = "#86efac";
  ctx.font = "700 5px IBM Plex Mono, monospace";
  ctx.fillText("LAUNCH: ARMED", opsX, deck - 16);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 6px Figtree, sans-serif";
  ctx.fillText("OPS", opsX, deck - 24);
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(opsX - 2, deck - 12, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const gx = worldToX(0, view) - 8 - i * 22;
    ctx.beginPath();
    ctx.moveTo(gx, deck);
    ctx.lineTo(gx, deck - 16);
    ctx.stroke();
    ctx.fillStyle = "#eab308";
    ctx.fillRect(gx - 2, deck - 17, 4, 3);
  }
  hazeScenery(ctx, x - 50, deck - 54, 100, ground - (deck - 54));
  ctx.restore();
}

function drawAFrame(ctx, x, ground, trackY, world) {
  ctx.save();
  roundRect(ctx, x - 7, ground - 6, 14, 6, 1);
  paint(ctx, "#475569", OUTLINE, 1);
  ctx.strokeStyle = world.earth ? "#64748b" : world.metal;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 8, ground - 6);
  ctx.lineTo(x, trackY + 2);
  ctx.lineTo(x + 8, ground - 6);
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - 5, ground - 18);
  ctx.lineTo(x + 5, ground - 18);
  ctx.moveTo(x - 3, (ground + trackY) / 2);
  ctx.lineTo(x + 3, (ground + trackY) / 2);
  ctx.stroke();
  ctx.restore();
}

function drawTrack(ctx, view, world, state) {
  const lay = parkLayout(view);
  const y0 = lay.trackTopY;
  const y1 = lay.trackBottomY;
  const spine = y0 + 7;
  ctx.save();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, y0 + 1.5);
  ctx.lineTo(view.cssW + OVERSCAN_PX, y0 + 1.5);
  ctx.moveTo(-OVERSCAN_PX, y0 + 4.5);
  ctx.lineTo(view.cssW + OVERSCAN_PX, y0 + 4.5);
  ctx.stroke();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, y1 - 1.5);
  ctx.lineTo(view.cssW + OVERSCAN_PX, y1 - 1.5);
  ctx.stroke();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.1;
  for (let x = -40; x < view.cssW + 40; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y0 + 2);
    ctx.lineTo(x + 5, spine);
    ctx.lineTo(x, y1 - 1);
    ctx.stroke();
  }
  const lsm0 = worldToX(-2.5, view);
  const lsm1 = worldToX(4.5, view);
  for (let x = lsm0; x < lsm1; x += 8) {
    roundRect(ctx, x, spine - 2, 5, 5, 1);
    paint(ctx, "#b45309", "#334155", 0.9);
    if (state.acceleration > 0.05 && Math.abs(worldToX(state.position, view) - x) < 48) {
      ctx.fillStyle = "rgba(56, 189, 248, 0.45)";
      ctx.beginPath();
      ctx.ellipse(x + 2.5, spine, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const b0 = worldToX(27, view);
  const b1 = worldToX(32, view);
  for (let x = b0; x < b1; x += 5) {
    ctx.fillStyle = "#d97706";
    ctx.fillRect(x, y0 + 1, 3, 8);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.7;
    ctx.strokeRect(x, y0 + 1, 3, 8);
  }
  ctx.restore();
}

function drawSupports(ctx, view, world) {
  const lay = parkLayout(view);
  for (let m = Math.floor(view.min) - 4; m < view.max + 6; m += 4) {
    if (m > -4 && m < 3) continue;
    drawAFrame(ctx, worldToX(m, view), lay.groundSurfaceY, lay.trackTopY, world);
  }
}

function drawBogie(ctx, x, railY, spin) {
  ctx.save();
  ctx.translate(x, railY + 3);
  ctx.rotate(spin);
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  paint(ctx, "#1e293b", OUTLINE, 0.8);
  ctx.restore();
  ctx.save();
  ctx.translate(x, railY + 8);
  ctx.beginPath();
  ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
  paint(ctx, "#334155", OUTLINE, 0.7);
  ctx.restore();
  ctx.save();
  ctx.translate(x + 3.2, railY + 5);
  ctx.beginPath();
  ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
  paint(ctx, "#475569", OUTLINE, 0.7);
  ctx.restore();
}

function drawRider(ctx, x, y, skin, hair, armsUp) {
  ctx.beginPath();
  ctx.arc(x, y, 2.6, 0, Math.PI * 2);
  paint(ctx, skin, OUTLINE, 0.8);
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(x, y - 1.4, 2.2, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (armsUp) {
    ctx.moveTo(x - 2, y + 3);
    ctx.lineTo(x - 5, y - 6);
    ctx.moveTo(x + 2, y + 3);
    ctx.lineTo(x + 5, y - 6);
  } else {
    ctx.moveTo(x - 2, y + 3);
    ctx.lineTo(x - 3, y + 7);
    ctx.moveTo(x + 2, y + 3);
    ctx.lineTo(x + 3, y + 7);
  }
  ctx.stroke();
}

function drawTrain(ctx, x, railY, state, local, view) {
  const face = state.velocity < -0.05 ? -1 : 1;
  const armsUp = Math.abs(state.velocity) > 5;
  const blur = Math.abs(state.velocity) > 6;
  const scale = view?.scale || 18;
  const spin = (local.travel * scale) / 2.4;
  const skins = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524"];
  const hair = ["#1e293b", "#78350f", "#f8fafc", "#a16207"];
  const shells = ["#06b6d4", "#ffffff", "#0891b2", "#ff6b00"];
  const widths = [26, 20, 20, 20];
  ctx.save();
  ctx.translate(x, railY);
  ctx.scale(face * HERO_SCALE, HERO_SCALE);
  ctx.fillStyle = "rgba(15,23,42,0.28)";
  ctx.beginPath();
  ctx.ellipse(-28, 13, 38, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  if (blur) {
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-6, -9 - i * 3);
      ctx.lineTo(-20 - i * 4, -9 - i * 3);
      ctx.stroke();
    }
  }

  let front = 0;
  widths.forEach((w, i) => {
    const left = front - w;
    const cx = left + w / 2;
    const shell = shells[i];
    if (i === 0) {
      ctx.beginPath();
      ctx.moveTo(front + 10, -3);
      ctx.quadraticCurveTo(front + 14, -8, front + 4, -15);
      ctx.lineTo(left + 4, -16);
      ctx.lineTo(left, -3);
      ctx.lineTo(front, 2);
      ctx.closePath();
      paint(ctx, shell, HERO_INK, 2.5);
      ctx.beginPath();
      ctx.moveTo(front + 4, -15);
      ctx.lineTo(left + 4, -16);
      strokeHeroRim(ctx);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(front - 8, -12, 12, 2);
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(front + 8, -5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      roundRect(ctx, left, -16, w, 14, 3);
      paint(ctx, shell, HERO_INK, 2.5);
      ctx.beginPath();
      ctx.moveTo(left + 2, -16);
      ctx.lineTo(left + w - 2, -16);
      strokeHeroRim(ctx);
    }
    ctx.fillStyle = "#ff6b00";
    ctx.fillRect(left + 3, -15, w - 6, 2);
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 5, -6);
    ctx.quadraticCurveTo(cx, 2, cx + 5, -6);
    ctx.stroke();
    drawRider(ctx, cx - 4, -20, skins[i % 4], hair[i % 4], armsUp);
    drawRider(ctx, cx + 4, -20, skins[(i + 2) % 4], hair[(i + 1) % 4], armsUp);
    drawBogie(ctx, cx - 6, 0, spin);
    drawBogie(ctx, cx + 6, 0, spin);
    if (i < widths.length - 1) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(left - 3, -11, 4, 6);
    }
    front = left - 2;
  });
  ctx.restore();
}

function drawX0Badge(ctx, view) {
  const lay = parkLayout(view);
  const x = worldToX(0, view);
  const y = lay.groundSurfaceY + 14;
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

function drawTitleBadge(ctx, view, world) {
  const lay = parkLayout(view);
  const label = world.earth ? "Linear Test Track" : `${world.name} park loop`;
  ctx.save();
  roundRect(ctx, 14, lay.rulerY - 22, 132, 14, 3);
  paint(ctx, "rgba(248,250,252,0.92)", "rgba(36,48,68,0.25)", 1);
  ctx.fillStyle = INK;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 20, lay.rulerY - 15);
  ctx.restore();
}

function flavorPrompt(spec) {
  if (!spec) return "";
  if (spec.type === "stop-time") return "Brake the test train to rest and check the time.";
  if (spec.type === "average-velocity") return "Compare launch average velocity with the telemetry.";
  return spec.prompt.replace("object", "coaster train");
}

export function createCoasterScene() {
  const local = { travel: 0, idle: 0, lastV: 0 };
  return {
    id: "coaster",
    reset() {
      local.travel = 0;
      local.idle = 0;
      local.lastV = 0;
    },
    tick(dt, state) {
      local.idle += dt;
      local.travel += state.velocity * dt;
      if (Math.abs(state.velocity) > 8 && Math.abs(local.lastV) < 8) playMotionSceneSound("launch");
      local.lastV = state.velocity;
    },
    flavorPrompt,
    draw(ctx, view, frame) {
      const world = motionWorld(frame.planetId);
      const state = frame.state;
      const entityX = worldToX(state.position, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const time = frameTime(frame);
      const lay = parkLayout(view);
      const layerOpts = { entityX, centerX, time, amp: 0 };
      drawParkSky(ctx, view, world);
      withLayer(ctx, view, { ...layerOpts, factor: FAR_PARALLAX }, (dx) => {
        drawStars(ctx, view, world, local.idle);
        drawEarthInSky(ctx, view, world);
        drawClouds(ctx, view, local.idle);
        drawHills(ctx, view, world, dx);
      });
      withLayer(ctx, view, { ...layerOpts, factor: MID_PARALLAX, blur: 0.6 }, () => {
        drawDistantCoaster(ctx, view);
        drawFerrisWheel(ctx, view, local.idle);
      });
      drawPlaza(ctx, view, world);
      withLayer(ctx, view, { ...layerOpts, factor: NEAR_PARALLAX }, () => {
        drawMidway(ctx, view, world, local.idle);
      });
      drawSupports(ctx, view, world);
      drawTrack(ctx, view, world, state);
      drawStation(ctx, view, world, local.idle);
      drawFog(ctx, view, world);
      const px = worldToX(state.position, view);
      withHeroIsolation(ctx, () => drawTrain(ctx, px, lay.trackTopY, state, local, view));
      drawMotionVectors(ctx, view, state, lay.trainTopY, {
        show: frame.showVectors,
        vY: lay.trainTopY - 14,
        aY: lay.trainTopY - 32,
        dxY: lay.trackTopY - 86,
        clampToView: true,
        vBadge: true,
        aBadge: true,
        dxBadge: true,
        aLabelAbove: true,
        aBadgeStyle: {
          fill: "rgba(248, 250, 252, 0.90)",
          stroke: "#7a3e08",
          ink: "#7a3e08",
        },
      });
      drawOriginMark(ctx, view, lay.trackBottomY, { below: true });
      drawX0Badge(ctx, view);
      drawAxisStrip(ctx, view, state, lay.rulerY);
      drawTitleBadge(ctx, view, world);
      drawVectorLegend(ctx, view);
      drawTelemetry(ctx, "COASTER TELEMETRY", telemetryLines(state));
    },
  };
}

export { flavorPrompt };
