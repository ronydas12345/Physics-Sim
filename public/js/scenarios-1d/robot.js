/**
 * Delivery robot scenario for Simulation 1.1. Decorative only.
 * Inbound storage → central assembly → outbound shipping.
 * Physics stays in lib/vectors1d.js.
 */

import { playMotionSound } from "./audio.js";
import { ROBOT_PLACES, consumeArrival, nearestPlace, walkPhase } from "./math.js";
import {
  drawHud,
  drawLabOverlays,
  drawPlaceLabel,
  paint,
  roundRect,
  worldToX,
} from "./motion.js";
import {
  KIN_LAYER,
  OVERSCAN_PX,
  bleedX,
  eachWorldTick,
  fillBleed,
  frameTime,
  hazeScenery,
  strokeHeroRim,
  withHeroIsolation,
  withLayer,
  worldOverscan,
} from "../scenarios/layers.js";
import { drawPlanetHorizon, horizonFamily } from "../scenarios/planet-horizon.js";

const PICKUP = new Set(["aisle", "parts", "line"]);
const DROPOFF = new Set(["station-a", "station-b", "station-c"]);

const OUTLINE = "#475569";
const DETAIL = "#334155";
export const FAR_A = KIN_LAYER.SKY;
export const FAR_BAY = KIN_LAYER.MID;
export const CRANE_PARALLAX = KIN_LAYER.MID;
export const FAR_B = KIN_LAYER.MID;
export const NEAR = KIN_LAYER.NEAR;
export const AISLE_H = 60;
export const ROOF_DECK_Y = 26;
const PARALLAX_AMP = 0;
const SIL_A = "#5a6b7c";
const SIL_B = "#68798a";
const SIL_C = "#5b6c7d";
const SIL_D = "#738496";

const LABEL_ABOVE = {
  receiving: 94,
  charge: 64,
  "station-a": 96,
  aisle: 60,
  hub: 132,
  parts: 90,
  "station-b": 96,
  line: 60,
  "station-c": 96,
  shipping: 94,
};

function box(ctx, x, y, w, h, fill, stroke = OUTLINE, width = 1.25, r = 0) {
  if (r) roundRect(ctx, x, y, w, h, r);
  else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
  }
  paint(ctx, fill, stroke, width);
}

function backWallBaseY(floorY) {
  return floorY - AISLE_H;
}

function patrolWorldX(timeMs, lo, hi, speedPx, pauseMs, scale, phaseMs = 0) {
  const speed = speedPx / Math.max(8, scale);
  const span = hi - lo;
  const travelMs = (span / Math.max(0.05, speed)) * 1000;
  const half = travelMs + pauseMs;
  const cycle = half * 2;
  let t = ((timeMs + phaseMs) % cycle + cycle) % cycle;
  if (t < travelMs) return { x: lo + (t / travelMs) * span, facing: 1 };
  if (t < half) return { x: hi, facing: 1 };
  t -= half;
  if (t < travelMs) return { x: hi - (t / travelMs) * span, facing: -1 };
  return { x: lo, facing: -1 };
}

function drawSkyAndRoof(ctx, view, wallY, planetId) {
  const { x0, w } = bleedX(view);
  const sky = ctx.createLinearGradient(0, 0, 0, wallY);
  sky.addColorStop(0, "#6d7a86");
  sky.addColorStop(1, "#8b9fb0");
  ctx.fillStyle = sky;
  ctx.fillRect(x0, 0, w, wallY);
  if (horizonFamily(planetId) !== "earth") {
    drawPlanetHorizon(ctx, view, { planetId, horizonY: wallY * 0.9 });
  }

  ctx.fillStyle = "#49525c";
  ctx.fillRect(x0, 0, w, 26);
  ctx.strokeStyle = "#68737f";
  ctx.lineWidth = 2;
  const bay = Math.max(72, w / 18);
  for (let x = x0 - 20; x < x0 + w + 40; x += bay) {
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 28, 8);
    ctx.lineTo(x + 56, 26);
    ctx.stroke();
  }
  ctx.fillStyle = "#a5c4d4";
  ctx.globalAlpha = 0.7;
  for (let x = x0 + 28; x < x0 + w; x += 96) {
    ctx.fillRect(x, ROOF_DECK_Y - 23, 52, 16);
    ctx.strokeStyle = "rgba(71, 85, 105, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 17, ROOF_DECK_Y - 23);
    ctx.lineTo(x + 17, ROOF_DECK_Y - 7);
    ctx.moveTo(x + 35, ROOF_DECK_Y - 23);
    ctx.lineTo(x + 35, ROOF_DECK_Y - 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  for (let x = x0 + 40; x < x0 + w; x += w / 8) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x + 48, wallY * 0.55);
    ctx.lineTo(x + 16, 16);
    ctx.fill();
  }
  for (let sx = x0 + 40; sx < x0 + w; sx += 180) {
    ctx.fillStyle = "#eef4f8";
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(sx, 22, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawColumn(ctx, x, roofY, wallY) {
  ctx.fillStyle = "#6d7782";
  ctx.fillRect(x - 5, roofY, 10, wallY - roofY);
  ctx.strokeStyle = "#4b5563";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x - 5, roofY, 10, wallY - roofY);
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(x - 1.5, roofY, 3, wallY - roofY);
  box(ctx, x - 9, wallY - 6, 18, 6, "#64748b", OUTLINE, 1.2);
}

function drawCorrugatedWall(ctx, x0, x1, wallY, dadoH = 22) {
  const w = x1 - x0;
  ctx.fillStyle = "#8b9fb0";
  ctx.fillRect(x0, 26, w, wallY - 26 - dadoH);
  ctx.strokeStyle = "rgba(30, 41, 59, 0.22)";
  ctx.lineWidth = 1;
  for (let x = x0; x < x1; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x, wallY - dadoH);
    ctx.stroke();
  }
  ctx.fillStyle = "#6d7d8c";
  ctx.fillRect(x0, wallY - dadoH, w, dadoH);
  ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
  ctx.fillRect(x0, wallY - 3, w, 3);
}

function drawContainerStack(ctx, x, wallY, colors, ids) {
  const w = 50;
  colors.forEach((color, i) => {
    const h = i === 0 ? 26 : 22;
    const y = wallY - (i === 0 ? 26 : 26 + 22);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    box(ctx, x - w / 2, y, w, h, color, OUTLINE, 1.4);
    ctx.restore();
    ctx.strokeStyle = "rgba(15,23,42,0.28)";
    ctx.lineWidth = 1;
    for (let k = 6; k < w - 4; k += 5) {
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + k, y + 2);
      ctx.lineTo(x - w / 2 + k, y + h - 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - w / 2, y, 4, 4);
    ctx.fillRect(x + w / 2 - 4, y, 4, 4);
    ctx.fillRect(x - w / 2, y + h - 4, 4, 4);
    ctx.fillRect(x + w / 2 - 4, y + h - 4, 4, 4);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 8, y + 4);
    ctx.lineTo(x + w / 2 - 8, y + h - 4);
    ctx.moveTo(x + w / 2 - 12, y + 4);
    ctx.lineTo(x + w / 2 - 12, y + h - 4);
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 6px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ids[i] || "MSKU", x, y + h * 0.58);
  });
}

function baySpan(wallY) {
  return Math.max(80, wallY - ROOF_DECK_Y);
}

function drawAsrsTower(ctx, x, wallY, height, tiers = 5) {
  const h = height ?? Math.max(108, Math.round(baySpan(wallY) * 0.66));
  ctx.save();
  ctx.globalAlpha *= 0.4;
  const w = 40;
  const top = wallY - h;
  ctx.strokeStyle = SIL_C;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, wallY);
  ctx.lineTo(x - w / 2, top);
  ctx.moveTo(x + w / 2, wallY);
  ctx.lineTo(x + w / 2, top);
  ctx.stroke();
  const pitch = h / tiers;
  for (let tier = 0; tier < tiers; tier += 1) {
    const ty = wallY - 6 - tier * pitch;
    ctx.strokeStyle = SIL_D;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, ty);
    ctx.lineTo(x + w / 2, ty);
    ctx.stroke();
    ctx.fillStyle = SIL_D;
    ctx.fillRect(x - w / 2 + 4, ty - 10, 14, 8);
    ctx.fillRect(x + 2, ty - 9, 12, 7);
  }
  ctx.restore();
}

function drawStackerMast(ctx, x, wallY, height) {
  const h = height ?? Math.max(116, Math.round(baySpan(wallY) * 0.7));
  ctx.save();
  ctx.globalAlpha *= 0.38;
  ctx.fillStyle = SIL_C;
  ctx.fillRect(x - 4, wallY - h, 8, h);
  ctx.fillStyle = SIL_B;
  ctx.fillRect(x - 14, wallY - h * 0.52, 28, 12);
  ctx.fillRect(x - 3, wallY - h, 6, 8);
  ctx.restore();
}

function drawJibCrane(ctx, x, wallY, dir) {
  ctx.save();
  ctx.globalAlpha *= 0.4;
  const h = Math.max(118, baySpan(wallY) - 18);
  const boom = 58;
  ctx.fillStyle = SIL_C;
  ctx.beginPath();
  ctx.moveTo(x - 5, wallY);
  ctx.lineTo(x - 3, wallY - h);
  ctx.lineTo(x + 3, wallY - h);
  ctx.lineTo(x + 5, wallY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = SIL_B;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, wallY - 22);
  ctx.lineTo(x + dir * 18, wallY - h + 28);
  ctx.stroke();
  ctx.fillStyle = SIL_A;
  ctx.fillRect(dir > 0 ? x : x - boom, wallY - h + 8, boom, 6);
  ctx.strokeStyle = "rgba(71, 85, 105, 0.55)";
  ctx.lineWidth = 1;
  const tip = x + dir * boom;
  for (let i = 0; i < 4; i += 1) {
    const a = x + dir * (8 + i * 12);
    const b = a + dir * 12;
    ctx.beginPath();
    ctx.moveTo(a, wallY - h + 14);
    ctx.quadraticCurveTo((a + b) / 2, wallY - h + 22, b, wallY - h + 14);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(tip - dir * 6, wallY - h + 14);
  ctx.lineTo(tip - dir * 6, wallY - h + 48);
  ctx.stroke();
  ctx.fillStyle = SIL_C;
  ctx.fillRect(tip - dir * 6 - 4, wallY - h + 46, 8, 6);
  ctx.restore();
}

function drawDuctRiser(ctx, x, wallY) {
  ctx.save();
  ctx.globalAlpha *= 0.34;
  ctx.fillStyle = "#64748b";
  ctx.fillRect(x - 4.5, ROOF_DECK_Y, 9, wallY - ROOF_DECK_Y);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
  ctx.lineWidth = 1;
  for (let y = ROOF_DECK_Y + 10; y < wallY - 4; y += 22) {
    ctx.strokeRect(x - 6, y, 12, 3);
  }
  ctx.fillStyle = SIL_C;
  ctx.fillRect(x + 10, ROOF_DECK_Y, 3, wallY - ROOF_DECK_Y);
  ctx.restore();
}

function drawBridgeCrane(ctx, view, time) {
  const { x0, x1 } = bleedX(view, OVERSCAN_PX);
  const railY = ROOF_DECK_Y + 18;
  ctx.save();
  ctx.globalAlpha *= 0.42;
  ctx.strokeStyle = "#ca8a04";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, railY);
  ctx.lineTo(x1, railY);
  ctx.stroke();
  ctx.strokeStyle = "#526374";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, railY + 5);
  ctx.lineTo(x1, railY + 5);
  ctx.stroke();

  const cx = worldToX(-6.5, view);
  const bw = 115;
  const bh = 14;
  const bx = cx - bw / 2;
  const by = railY - 4;
  ctx.fillStyle = "#526374";
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = "rgba(71, 85, 105, 0.5)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(bx + 8 + i * 13, by);
    ctx.lineTo(bx + 16 + i * 13, by + bh);
    ctx.stroke();
  }
  ctx.fillStyle = "#475569";
  ctx.fillRect(bx - 4, by + 2, 10, 10);
  ctx.fillRect(bx + bw - 6, by + 2, 10, 10);
  ctx.beginPath();
  ctx.arc(bx, railY + 6, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + bw, railY + 6, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillRect(cx - 11, by + bh, 22, 10);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1;
  const drop = 52;
  [-6, -2, 2, 6].forEach((dx) => {
    ctx.beginPath();
    ctx.moveTo(cx + dx, by + bh + 10);
    ctx.lineTo(cx + dx, by + bh + 10 + drop);
    ctx.stroke();
  });
  ctx.fillRect(cx - 9, by + bh + 10 + drop, 18, 8);
  ctx.fillStyle = "#ca8a04";
  ctx.globalAlpha *= 0.65;
  ctx.fillRect(cx - 9, by + bh + 12 + drop, 4, 4);
  ctx.fillRect(cx + 5, by + bh + 12 + drop, 4, 4);
  ctx.restore();
}

function drawBaySilhouettes(ctx, view) {
  const wallY = backWallBaseY(view.floorY);
  const cranes = [-22, -10.5, 10.2, 22];
  cranes.forEach((wx, i) => drawJibCrane(ctx, worldToX(wx, view), wallY, i % 2 ? -1 : 1));
  [-19, -8.5, 6.5, 9.2, 15.5, 24].forEach((wx) => drawAsrsTower(ctx, worldToX(wx, view), wallY));
  drawStackerMast(ctx, worldToX(7.85, view), wallY);
  drawStackerMast(ctx, worldToX(-16.4, view), wallY);
  drawStackerMast(ctx, worldToX(19.2, view), wallY);
  eachWorldTick(view, 7, (wx) => {
    if (Math.abs(wx) < 1.6) return;
    drawDuctRiser(ctx, worldToX(wx, view), wallY);
  }, undefined, -4.8);
}

function drawMezzanine(ctx, view, wallY) {
  const cx = worldToX(0, view);
  const x = cx - 70;
  const y = wallY - 48;
  const w = 140;
  const h = 28;
  ctx.fillStyle = "#3f4a55";
  ctx.fillRect(x + 10, y + h, 6, Math.max(4, wallY - (y + h)));
  ctx.fillRect(x + w - 16, y + h, 6, Math.max(4, wallY - (y + h)));
  box(ctx, x, y, w, h, "#4b5563", OUTLINE, 1.6);
  for (let i = 0; i < 6; i += 1) {
    box(ctx, x + 8 + i * 22, y + 5, 18, 16, "#334155", DETAIL, 1);
    ctx.fillStyle = "rgba(147, 197, 253, 0.28)";
    ctx.fillRect(x + 10 + i * 22, y + 7, 14, 6);
  }
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + 6 + i * 12, y + h - 6);
    ctx.lineTo(x + 6 + i * 12, y + h);
    ctx.stroke();
  }
  const stairTopX = worldToX(-1.6, view);
  const stairTopY = y;
  const landingX = worldToX(-3.9, view);
  const run = landingX - stairTopX;
  const rise = wallY - stairTopY;
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  const steps = 9;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const sx = stairTopX + u * run;
    const sy = stairTopY + u * rise;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy);
    ctx.lineTo(sx + 10, sy);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(stairTopX - 8, stairTopY);
  ctx.lineTo(landingX - 8, wallY);
  ctx.moveTo(stairTopX + 10, stairTopY);
  ctx.lineTo(landingX + 10, wallY);
  ctx.stroke();
  ctx.fillStyle = "#64748b";
  ctx.fillRect(landingX - 14, wallY - 4, 32, 4);
  ctx.fillStyle = "#475569";
  ctx.fillRect(landingX - 16, wallY - 2, 6, 4);
  ctx.fillRect(landingX + 14, wallY - 2, 6, 4);
  const boardX = worldToX(0.5, view);
  box(ctx, boardX - 40, y + 6, 80, 12, "#0f172a", OUTLINE, 1);
  ctx.fillStyle = "#4ade80";
  ctx.font = "700 6px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TARGET: 120  |  RATE: 98%", boardX, y + 14);
}

function drawLayerFar(ctx, view, planetId) {
  const wallY = backWallBaseY(view.floorY);
  drawSkyAndRoof(ctx, view, wallY, planetId);
}

function drawLayerMidWall(ctx, view) {
  const wallY = backWallBaseY(view.floorY);
  const span = worldOverscan(view);
  const left = worldToX(span.lo, view);
  const z1 = worldToX(-4.5, view);
  const z2 = worldToX(4.5, view);
  const right = worldToX(span.hi, view);
  drawCorrugatedWall(ctx, left, z1, wallY);
  drawCorrugatedWall(ctx, z2, right, wallY, 18);
  ctx.fillStyle = "#7b8793";
  ctx.fillRect(z1, 26, z2 - z1, wallY - 26);
  drawMezzanine(ctx, view, wallY);
  eachWorldTick(view, 5, (wx) => drawColumn(ctx, worldToX(wx, view), 26, wallY));
  const stacks = [
    { x: -22, colors: ["#52667a"], ids: ["YARD-02"] },
    { x: -16.5, colors: ["#8c7248", "#52667a"], ids: ["TRLU-21", "MSKU-55"] },
    { x: -9.5, colors: ["#52667a", "#8c7248"], ids: ["MSKU-42", "TRLU-09"] },
    { x: -6.5, colors: ["#586958", "#52667a"], ids: ["CMAU-17", "MSKU-08"] },
    { x: 11, colors: ["#8c7248"], ids: ["OUT-04"] },
    { x: 16.8, colors: ["#52667a", "#586958"], ids: ["OUT-11", "CMAU-30"] },
    { x: 22.4, colors: ["#8c7248"], ids: ["YARD-08"] },
  ];
  stacks.forEach((s) => {
    if (s.x < span.lo || s.x > span.hi) return;
    drawContainerStack(ctx, worldToX(s.x, view), wallY, s.colors, s.ids);
  });
}

function drawMidgroundFloor(ctx, view) {
  const { cssW, floorY } = view;
  const wallY = backWallBaseY(floorY);
  const { x0, w } = bleedX(view);
  ctx.fillStyle = "#7c8792";
  ctx.fillRect(x0, wallY, w, floorY - wallY);
  for (let i = x0; i < x0 + w; i += 10) {
    ctx.fillStyle = i % 20 === 0 ? "#eab308" : "#1e293b";
    ctx.fillRect(i, wallY, 10, 5);
  }
  ctx.strokeStyle = "rgba(30, 41, 59, 0.25)";
  ctx.lineWidth = 1;
  const vanish = Number.isFinite(view.originX) ? view.originX : cssW / 2;
  for (let i = -14; i <= 14; i += 1) {
    ctx.beginPath();
    ctx.moveTo(vanish + i * 70, wallY + 5);
    ctx.lineTo(vanish + i * 110, floorY);
    ctx.stroke();
  }
  ctx.strokeStyle = "#ca8a04";
  ctx.globalAlpha = 0.5;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(x0, floorY - 26);
  ctx.lineTo(x0 + w, floorY - 26);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(226, 232, 240, 0.28)";
  ctx.font = "700 9px Figtree, sans-serif";
  ctx.textAlign = "center";
  [
    [-16, "BAY 00"],
    [-8, "BAY 01"],
    [0, "BAY 02"],
    [8, "BAY 03"],
    [16, "BAY 04"],
    [24, "BAY 05"],
  ].forEach(([wx, bay]) => ctx.fillText(bay, worldToX(wx, view), floorY - 38));
}

function drawTrackApron(ctx, view) {
  const { cssH, floorY } = view;
  ctx.fillStyle = "#8b959e";
  fillBleed(ctx, view, floorY, cssH - floorY);
  ctx.fillStyle = DETAIL;
  fillBleed(ctx, view, floorY, 2);
}

function drawForklift(ctx, x, y, t, facing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const wheel = (wx, r) => {
    ctx.beginPath();
    ctx.arc(wx, -r, r, 0, Math.PI * 2);
    paint(ctx, "#1e242b", OUTLINE, 1);
    ctx.beginPath();
    ctx.arc(wx, -r, r * 0.45, 0, Math.PI * 2);
    paint(ctx, "#64748b", OUTLINE, 0.8);
  };
  wheel(-12, 4.5);
  wheel(8, 3.5);
  box(ctx, -16, -18, 22, 12, "#c98a28", "#29323c", 1.5, 2);
  box(ctx, -20, -16, 8, 10, "#3b444e", OUTLINE, 1);
  ctx.strokeStyle = DETAIL;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-18, -14 + i * 2);
    ctx.lineTo(-14, -14 + i * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-8, -30, 14, 14);
  ctx.beginPath();
  ctx.moveTo(-8, -16);
  ctx.lineTo(-8, -30);
  ctx.lineTo(6, -30);
  ctx.lineTo(6, -16);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-1, -22, 3.2, 0, Math.PI * 2);
  paint(ctx, "#e4b894", OUTLINE, 0.9);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-4, -26, 6, 3);
  box(ctx, -5, -18, 8, 6, "#84cc16", OUTLINE, 0.8);
  ctx.fillStyle = t % 800 < 400 ? "#f59e0b" : "#7a3e08";
  ctx.beginPath();
  ctx.arc(-1, -32, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6, -16);
  ctx.lineTo(6, -42);
  ctx.moveTo(10, -16);
  ctx.lineTo(10, -42);
  ctx.stroke();
  ctx.strokeStyle = "#94a3b8";
  ctx.beginPath();
  ctx.moveTo(6, -20);
  ctx.lineTo(14, -28);
  ctx.stroke();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, -18);
  ctx.lineTo(24, -18);
  ctx.moveTo(10, -14);
  ctx.lineTo(24, -14);
  ctx.stroke();
  box(ctx, 16, -26, 14, 8, "#9a7449", OUTLINE, 1);
  box(ctx, 18, -32, 10, 6, "#c69258", OUTLINE, 1);
  ctx.restore();
}

function drawTech(ctx, x, y, t, kind) {
  const vest = kind % 2 ? "#c98a2c" : "#84cc16";
  const sway = Math.sin(t * 0.004 + kind) * (kind === 1 ? 4 : 0.6);
  ctx.save();
  ctx.translate(x + sway, y);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-3, -11);
  ctx.lineTo(-4, 0);
  ctx.moveTo(3, -11);
  ctx.lineTo(4, 0);
  ctx.stroke();
  box(ctx, -6, -22, 12, 12, vest, OUTLINE, 1, 2);
  ctx.beginPath();
  ctx.arc(0, -27, 4.2, 0, Math.PI * 2);
  paint(ctx, "#e4b894", OUTLINE, 0.9);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-5, -32, 10, 4);
  if (kind === 0) {
    box(ctx, 6, -20, 7, 5, "#0f172a", OUTLINE, 0.8, 1);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(7, -19, 5, 3);
  } else if (kind === 1) {
    box(ctx, 6, -18, 5, 7, "#e2e8f0", OUTLINE, 0.8);
  } else if (kind === 2) {
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(4, -18);
    ctx.lineTo(10, -28);
    ctx.stroke();
    box(ctx, 8, -22, 5, 6, "#e2e8f0", OUTLINE, 0.8);
  } else {
    box(ctx, 7, -16, 8, 3, "#1e293b", OUTLINE, 0.8, 1);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(13, -17, 2, 2);
  }
  ctx.restore();
}

function drawLayerNear(ctx, view, time) {
  drawMidgroundFloor(ctx, view);
  const y = view.floorY - 12;
  const a = patrolWorldX(time, -9.5, 9.5, 16, 1500, view.scale, 0);
  const b = patrolWorldX(time, -9.5, 9.5, 16, 1500, view.scale, 4200);
  drawForklift(ctx, worldToX(a.x, view), y, time, a.facing);
  drawForklift(ctx, worldToX(b.x, view), y, time + 900, b.facing);
  drawTech(ctx, worldToX(-14.4, view), y, time, 2);
  drawTech(ctx, worldToX(-3.2, view), y, time, 0);
  drawTech(ctx, worldToX(1.6, view), y, time, 1);
  drawTech(ctx, worldToX(4.2, view), y, time, 2);
  drawTech(ctx, worldToX(9.0, view), y, time, 3);
  drawTech(ctx, worldToX(17.6, view), y, time, 0);
}

function andon(ctx, x, y) {
  box(ctx, x - 2, y - 14, 4, 14, "#1e293b", OUTLINE, 1);
  const colors = ["#ef4444", "#f59e0b", "#22c55e"];
  colors.forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(x, y - 12 + i * 5, 2, 0, Math.PI * 2);
    paint(ctx, c, OUTLINE, 0.7);
  });
}

function drawDock(ctx, x, floorY, inbound) {
  const w = 66;
  const h = 48;
  box(ctx, x - w / 2 - 4, floorY - h, 4, h, "#374151", OUTLINE, 1.4);
  box(ctx, x + w / 2, floorY - h, 4, h, "#374151", OUTLINE, 1.4);
  box(ctx, x - w / 2, floorY - h, w, h, "#4b5563", OUTLINE, 2);
  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, floorY - h + i * 6);
    ctx.lineTo(x + w / 2, floorY - h + i * 6);
    ctx.stroke();
  }
  box(ctx, x - w / 2 - 6, floorY - h - 6, w + 12, 6, "#64748b", OUTLINE, 1.2);
  box(ctx, x - w / 2 - 4, floorY - 12, 6, 12, "#eab308", OUTLINE, 1);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - w / 2 - 4, floorY - 9, 6, 3);
  box(ctx, x + w / 2 - 2, floorY - 12, 6, 12, "#eab308", OUTLINE, 1);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x + w / 2 - 2, floorY - 9, 6, 3);
  ctx.beginPath();
  ctx.arc(x + w / 2 + 8, floorY - h + 10, 3, 0, Math.PI * 2);
  paint(ctx, inbound ? "#22c55e" : "#ef4444", OUTLINE, 0.9);
  box(ctx, x - 28, floorY - h - 16, 56, 10, "#0f172a", OUTLINE, 1);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 6px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(inbound ? "BAY 01 — INBOUND" : "BAY 02 — OUTBOUND", x, floorY - h - 9);
}

function drawCharger(ctx, x, floorY) {
  box(ctx, x - 12, floorY - 30, 24, 30, "#27303b", OUTLINE, 2, 2);
  ctx.strokeStyle = DETAIL;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - 8, floorY - 24 + i * 4);
    ctx.lineTo(x - 4, floorY - 24 + i * 4);
    ctx.stroke();
  }
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(x + 2, floorY - 24, 3, 6);
  ctx.fillRect(x + 6, floorY - 22, 3, 4);
  ctx.fillRect(x + 10, floorY - 20, 3, 2);
  ctx.beginPath();
  ctx.arc(x, floorY - 32, 3, 0, Math.PI * 2);
  paint(ctx, "#22c55e", OUTLINE, 1);
  ctx.strokeStyle = "#16a34a";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + 12, floorY - 18);
  ctx.quadraticCurveTo(x + 28, floorY - 10, x + 14, floorY - 2);
  ctx.stroke();
  ctx.fillStyle = "#eab308";
  ctx.fillRect(x - 19, floorY - 4, 38, 4);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 19, floorY - 2, 38, 2);
}

function drawArm(ctx, x, y, t) {
  const a = Math.sin(t * 0.002) * 0.35;
  ctx.strokeStyle = "#ea580c";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  const x1 = x + Math.cos(-0.6 + a) * 10;
  const y1 = y + Math.sin(-0.6 + a) * 10;
  const x2 = x1 + Math.cos(0.4 + a) * 9;
  const y2 = y1 + Math.sin(0.4 + a) * 9;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.arc(x1, y1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x2 - 3, y2);
  ctx.lineTo(x2 + 3, y2);
  ctx.stroke();
}

function drawMachine(ctx, x, floorY, kind, t) {
  const w = 60;
  const h = 54;
  box(ctx, x - w / 2, floorY - h, w, h, "#3f4852", OUTLINE, 2);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(x - w / 2, floorY - h, w, 5);
  ctx.fillStyle = "#1e293b";
  for (let i = 0; i < 8; i += 1) {
    ctx.fillRect(x - w / 2 + i * 8, floorY - h, 4, 5);
  }
  box(ctx, x - 16, floorY - h + 12, 32, 26, "rgba(147,197,253,0.35)", DETAIL, 1);
  if (kind === "pick") {
    drawArm(ctx, x, floorY - h + 28, t);
    box(ctx, x - w / 2 - 12, floorY - 16, 12, 10, "#64748b", OUTLINE, 1);
  } else if (kind === "laser") {
    ctx.beginPath();
    ctx.arc(x, floorY - h + 28, 6, 0, Math.PI * 2);
    paint(ctx, "#94a3b8", DETAIL, 1);
    ctx.strokeStyle = "#38bdf8";
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.4;
    const scan = Math.sin(t * 0.004) * 10;
    ctx.beginPath();
    ctx.moveTo(x - 12, floorY - h + 22 + scan * 0.3);
    ctx.lineTo(x + 12, floorY - h + 22 + scan * 0.3);
    ctx.stroke();
    ctx.globalAlpha = 1;
    box(ctx, x + w / 2 - 2, floorY - 22, 7, 9, "#1e293b", OUTLINE, 1, 1);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(x + w / 2 - 1, floorY - 20, 5, 5);
  } else {
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, floorY - h + 16);
    ctx.lineTo(x - 8, floorY - h + 34);
    ctx.moveTo(x + 8, floorY - h + 16);
    ctx.lineTo(x + 8, floorY - h + 34);
    ctx.stroke();
    box(ctx, x - 10, floorY - h + 16, 20, 6, "#ea580c", OUTLINE, 1);
    ctx.beginPath();
    ctx.arc(x + 14, floorY - h + 14, 4, 0, Math.PI * 2);
    paint(ctx, "#cbd5e1", DETAIL, 1);
    box(ctx, x + w / 2 - 8, floorY - 22, 8, 12, "#1e293b", OUTLINE, 1);
    ctx.strokeStyle = "#64748b";
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 4, floorY - 22);
    ctx.lineTo(x + w / 2 - 4, floorY - h + 8);
    ctx.stroke();
  }
  andon(ctx, x + w / 2 - 4, floorY - h);
}

function drawRollerConveyor(ctx, x, floorY, t, { cage = false } = {}) {
  const w = 58;
  const h = 22;
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(x - 20, floorY - 8, 5, 8);
  ctx.fillRect(x + 15, floorY - 8, 5, 8);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 21, floorY - 2, 7, 2);
  ctx.fillRect(x + 14, floorY - 2, 7, 2);
  box(ctx, x - w / 2, floorY - h, w, h - 6, "#334155", OUTLINE, 2);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(x - w / 2, floorY - h, 4, h - 6);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - w / 2 + 2, floorY - h + 2, 2, h - 10);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(x + w / 2 - 4, floorY - h, 4, h - 6);
  const shift = (t * 0.02) % 8;
  for (let i = 0; i < 8; i += 1) {
    const rx = x - w / 2 + 8 + i * 6 + (shift % 2);
    ctx.beginPath();
    ctx.ellipse(rx, floorY - h + 8, 3, 2.2, 0, 0, Math.PI * 2);
    paint(ctx, "#94a3b8", DETAIL, 0.8);
  }
  box(ctx, x + w / 2 - 2, floorY - h - 6, 10, 8, "#3b5978", OUTLINE, 1, 1);
  ctx.strokeStyle = DETAIL;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 + 2, floorY - h - 4);
  ctx.lineTo(x + w / 2 + 6, floorY - h);
  ctx.stroke();
  ctx.fillStyle = "#eab308";
  ctx.fillRect(x + w / 2 - 8, floorY - h - 8, 3, 10);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x + w / 2 - 8, floorY - h - 5, 3, 3);
  box(ctx, x - 14, floorY - h - 10, 12, 10, "#c69258", OUTLINE, 1, 1);
  box(ctx, x + 4, floorY - h - 10, 12, 10, "#d99b52", OUTLINE, 1, 1);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x - 12, floorY - h - 7, 8, 3);
  ctx.fillRect(x + 6, floorY - h - 7, 8, 3);
  if (cage) {
    const cw = 62;
    const ch = 48;
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x - cw / 2, floorY - ch, cw, ch);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - cw / 2 + 6 + i * 7, floorY - ch);
      ctx.lineTo(x - cw / 2 + i * 7, floorY);
      ctx.stroke();
    }
    box(ctx, x - 26, floorY - ch - 12, 52, 12, "#eab308", OUTLINE, 1.4);
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 7px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PARTS CAGE", x, floorY - ch - 4);
  }
}

function drawHub(ctx, x, floorY) {
  const h = 58;
  ctx.fillStyle = "#27303b";
  ctx.fillRect(x - 27, floorY - 6, 10, 6);
  ctx.fillRect(x + 17, floorY - 6, 10, 6);
  ctx.strokeStyle = "#27303b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 22, floorY);
  ctx.lineTo(x - 22, floorY - h);
  ctx.lineTo(x + 22, floorY - h);
  ctx.lineTo(x + 22, floorY);
  ctx.stroke();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 22, floorY - 8);
  ctx.lineTo(x - 14, floorY - 18);
  ctx.moveTo(x + 22, floorY - 8);
  ctx.lineTo(x + 14, floorY - 18);
  ctx.stroke();
  box(ctx, x - 22, floorY - h - 14, 44, 14, "#eab308", "#0f172a", 2);
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HUB", x, floorY - h - 4);
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.arc(x - 16, floorY - h - 18, 2.4, 0, Math.PI * 2);
  ctx.arc(x + 16, floorY - h - 18, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(x, floorY - h + 6, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawStation(ctx, x, floorY, place, t) {
  if (place.id === "receiving") drawDock(ctx, x, floorY, true);
  else if (place.id === "shipping") drawDock(ctx, x, floorY, false);
  else if (place.id === "charge") drawCharger(ctx, x, floorY);
  else if (place.id === "hub") drawHub(ctx, x, floorY);
  else if (place.id === "aisle") drawRollerConveyor(ctx, x, floorY, t);
  else if (place.id === "parts") drawRollerConveyor(ctx, x, floorY, t, { cage: true });
  else if (place.id === "line") drawRollerConveyor(ctx, x, floorY, t);
  else if (place.id === "station-a") drawMachine(ctx, x, floorY, "pick", t);
  else if (place.id === "station-b") drawMachine(ctx, x, floorY, "laser", t);
  else if (place.id === "station-c") drawMachine(ctx, x, floorY, "press", t);
  hazeScenery(ctx, x - 48, floorY - 110, 96, 110);
}

function drawAgv(ctx, x, floorY, motion, { charging, carrying }) {
  const gait = walkPhase(motion);
  const bounce = (motion.moving || motion.dragging ? Math.abs(gait) : 0) * 0.8;
  const reverse = motion.facing < 0;
  const spin = motion.gait * 1.6 * (reverse ? -1 : 1);
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
  ctx.beginPath();
  ctx.ellipse(x, floorY, 28, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(6, 182, 212, 0.2)";
  ctx.beginPath();
  ctx.ellipse(x, floorY, 22, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, floorY - bounce);
  ctx.scale(reverse ? -1 : 1, 1);

  const beam = ctx.createLinearGradient(24, -12, 72, -12);
  beam.addColorStop(0, charging ? "rgba(34,197,94,0.32)" : "rgba(254, 249, 195, 0.32)");
  beam.addColorStop(1, "rgba(254, 249, 195, 0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(24, -16);
  ctx.lineTo(72, -8);
  ctx.lineTo(72, -20);
  ctx.closePath();
  ctx.fill();

  const wheel = (wx) => {
    ctx.save();
    ctx.translate(wx, -5.5);
    ctx.rotate(spin);
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    paint(ctx, "#1e293b", "#0f172a", 1.2);
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    paint(ctx, "#f97316", "#0f172a", 0.8);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3.5, 0);
    ctx.lineTo(3.5, 0);
    ctx.moveTo(0, -3.5);
    ctx.lineTo(0, 3.5);
    ctx.stroke();
    ctx.restore();
  };
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-18, -10);
  ctx.lineTo(-10, -5);
  ctx.lineTo(10, -5);
  ctx.lineTo(18, -10);
  ctx.stroke();
  wheel(-18);
  wheel(-8);
  wheel(8);
  wheel(18);

  box(ctx, -27, -24, 54, 16, "#1e293b", "#0f172a", 2.5, 4);
  ctx.beginPath();
  ctx.moveTo(-25, -24);
  ctx.lineTo(25, -24);
  strokeHeroRim(ctx);
  box(ctx, -25, -23, 50, 13, "#ffffff", "#0f172a", 1.5, 3);
  ctx.fillStyle = "#f97316";
  ctx.fillRect(-27, -16, 7, 8);
  ctx.fillRect(20, -16, 7, 8);
  ctx.fillStyle = "#06b6d4";
  ctx.fillRect(-22, -11, 44, 2.6);

  if (carrying) {
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, -24);
    ctx.lineTo(0, -28);
    ctx.lineTo(8, -24);
    ctx.moveTo(-8, -24);
    ctx.lineTo(8, -28);
    ctx.moveTo(8, -24);
    ctx.lineTo(-8, -28);
    ctx.stroke();
    box(ctx, -8, -41, 16, 13, "#d99b52", "#0f172a", 2, 1);
    ctx.fillStyle = "#6b4226";
    ctx.fillRect(-8, -36, 16, 2);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-5, -39, 8, 3);
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-14, -22);
    ctx.lineTo(-14, -36);
    ctx.lineTo(-8, -36);
    ctx.moveTo(14, -22);
    ctx.lineTo(14, -36);
    ctx.lineTo(8, -36);
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-16, -34, 3, 6);
    ctx.fillRect(13, -34, 3, 6);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(12, -38, 3, 2);
  } else {
    box(ctx, -14, -26, 28, 3, DETAIL, "#0f172a", 1);
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.lineTo(-18, -26);
    ctx.lineTo(-8, -26);
    ctx.moveTo(18, -22);
    ctx.lineTo(18, -26);
    ctx.lineTo(8, -26);
    ctx.stroke();
    ctx.fillStyle = "#f97316";
    ctx.fillRect(-26, -26, 10, 3);
    ctx.fillRect(16, -26, 10, 3);
  }
  ctx.restore();
}

export function createRobotScene() {
  let carrying = false;
  return {
    id: "robot",
    reset() {
      carrying = false;
    },
    notifyMove({ reversing }) {
      playMotionSound("beep");
      if (reversing) playMotionSound("reverse");
    },
    draw(ctx, view, frame) {
      const { state, motion, showVectors } = frame;
      const time = frameTime(frame);
      const entityX = worldToX(motion.displayX, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const layerOpts = { entityX, centerX, time, amp: PARALLAX_AMP };

      const sky = ctx.createLinearGradient(0, 0, 0, view.floorY);
      sky.addColorStop(0, "#6d7a86");
      sky.addColorStop(1, "#8b9fb0");
      ctx.fillStyle = sky;
      fillBleed(ctx, view, 0, view.cssH);

      withLayer(ctx, view, { ...layerOpts, factor: FAR_A }, () => drawLayerFar(ctx, view, frame.planetId));
      withLayer(ctx, view, { ...layerOpts, factor: FAR_B }, () => drawLayerMidWall(ctx, view));
      withLayer(ctx, view, { ...layerOpts, factor: FAR_BAY }, () => drawBaySilhouettes(ctx, view));
      withLayer(ctx, view, { ...layerOpts, factor: CRANE_PARALLAX }, () => drawBridgeCrane(ctx, view, time));
      withLayer(ctx, view, { ...layerOpts, factor: NEAR }, () => drawLayerNear(ctx, view, time));
      drawTrackApron(ctx, view);

      drawLabOverlays(ctx, view, state, showVectors);

      for (const place of ROBOT_PLACES) {
        const px = worldToX(place.x, view);
        drawStation(ctx, px, view.floorY, place, time);
        drawPlaceLabel(ctx, view, state, place, view.floorY, {
          above: LABEL_ABOVE[place.id] || 86,
          pill: true,
        });
      }

      const here = nearestPlace(ROBOT_PLACES, motion.displayX, 0.5);
      if (consumeArrival(motion)) {
        playMotionSound("arrive");
        if (here?.id === "charge") playMotionSound("charge");
        if (here && PICKUP.has(here.id)) {
          carrying = true;
          playMotionSound("package");
        } else if (here && DROPOFF.has(here.id) && carrying) {
          carrying = false;
          playMotionSound("servo");
        }
      }
      const reversing = motion.facing < 0 && (motion.moving || motion.dragging);
      let status = "READY";
      if (motion.moving || motion.dragging) status = reversing ? "REVERSING" : "MOVING";
      else if (here?.id === "charge") status = "CHARGING";
      else if (here && here.id !== "hub") status = "ARRIVED";
      if (carrying) status = "HAUL";

      withHeroIsolation(ctx, () => {
        drawAgv(ctx, entityX, view.floorY, motion, {
          charging: here?.id === "charge" && !motion.moving,
          carrying,
        });
      });

      const dest = motion.moving
        ? `${motion.toX > motion.displayX ? "ahead" : "back"} ${Math.abs(motion.toX - motion.displayX).toFixed(1)} m`
        : here?.label || "—";
      drawHud(ctx, view, state, [
        `Direction  ${reversing ? "Reverse" : motion.moving || motion.dragging ? "Forward" : "—"}`,
        `Status  ${status}`,
        `Destination  ${dest}`,
      ]);
    },
  };
}
