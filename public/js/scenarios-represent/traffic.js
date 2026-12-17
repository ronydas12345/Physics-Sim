/**
 * Urban highway monitoring corridor for Simulation 1.3.
 * Selectable sedan / SUV / van. Gravity stays off.
 */

import { formatSigned, formatUnsigned } from "../../../lib/kinematics1d.js";
import { OVERSCAN_PX, fillBleed, frameTime, hazeScenery, strokeHeroRim, withHeroIsolation, withLayer } from "../scenarios/layers.js";
import { playRepresentSceneSound } from "./audio.js";
import {
  ACC,
  DOT_A,
  DOT_B,
  RLAYER,
  VEL,
  drawArrow,
  drawCirrus,
  drawContactShadow,
  drawDirectionCue,
  drawGhostTrail,
  drawOriginPin,
  drawRuler,
  drawStationPill,
  drawTelemetryCard,
  hash01,
  paint,
  roundRect,
  speedingState,
  telemetryLines,
  worldToX,
} from "./draw.js";
import { ROAD_DOMAIN } from "./worlds.js";

export const PLATES = Object.freeze({ sedan: "KIN-13", suv: "AP1-X2", van: "LAB-07" });
const OUTLINE = "#0f172a";
const POLES = [0, 10, 20, 30, 40];
const CAR_H = 22;
const CAR_W = 72;
const WHEEL_R = 6.5;

function layout(view) {
  const { cssH } = view;
  const soundWallTopY = Math.round(cssH * 0.44);
  const soundWallBaseY = Math.round(cssH * 0.54);
  const jerseyTopY = Math.round(cssH * 0.67);
  const roadTopY = Math.round(cssH * 0.7);
  const roadBottomY = Math.round(cssH * 0.82);
  const contactY = roadTopY + Math.round((roadBottomY - roadTopY) * 0.58);
  return {
    soundWallTopY,
    soundWallBaseY,
    jerseyTopY,
    roadTopY,
    roadBottomY,
    contactY,
    carRoofTopY: contactY - CAR_H,
    rulerY: cssH - 18,
  };
}

function drawCorridorSky(ctx, view, lay) {
  const g = ctx.createLinearGradient(0, 0, 0, lay.soundWallTopY);
  g.addColorStop(0, "#7eb6e2");
  g.addColorStop(1, "#c5dceb");
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, lay.soundWallTopY);
}

function drawSkyline(ctx, view, lay) {
  const base = lay.soundWallTopY;
  ctx.save();
  for (let i = 0; i < 22; i += 1) {
    const x = -OVERSCAN_PX + i * 64;
    const h = 36 + hash01(i) * 64;
    ctx.fillStyle = i % 3 ? "#8fa4b8" : "#7b93a8";
    ctx.fillRect(x, base - h, 30 + hash01(i + 2) * 18, h);
    ctx.fillStyle = "rgba(226,232,240,0.28)";
    for (let wy = base - h + 6; wy < base - 6; wy += 7) {
      for (let wx = x + 4; wx < x + 26; wx += 7) ctx.fillRect(wx, wy, 2.5, 2.5);
    }
  }
  ctx.restore();
}

function drawMidBuilding(ctx, x, baseY, { w, stories, fill, trim }) {
  const storyH = 16;
  const h = stories * storyH + 10;
  const y0 = baseY - h;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(x, y0, w, h);
  ctx.fillStyle = trim;
  ctx.fillRect(x - 2, y0, w + 4, 5);
  ctx.fillRect(x + 6, y0 - 6, 10, 6);
  ctx.fillRect(x + w - 18, y0 - 5, 8, 5);
  ctx.fillStyle = "#475569";
  for (let row = 0; row < stories; row += 1) {
    for (let col = 0; col < Math.floor((w - 10) / 10); col += 1) {
      ctx.fillRect(x + 5 + col * 10, y0 + 8 + row * storyH, 6, 8);
    }
  }
  ctx.restore();
}

function drawMidgroundBuildings(ctx, view, lay) {
  drawMidBuilding(ctx, view.cssW * 0.06 - 36, lay.soundWallTopY, {
    w: 72,
    stories: 4,
    fill: "#c7bdb0",
    trim: "#9a8f82",
  });
  drawMidBuilding(ctx, view.cssW * 0.24 - 40, lay.soundWallTopY, {
    w: 80,
    stories: 3,
    fill: "#9a8f82",
    trim: "#7d7468",
  });
}

function drawTrees(ctx, view, lay) {
  const base = lay.soundWallTopY + 2;
  ctx.save();
  ctx.fillStyle = "#3b5e3c";
  for (let x = -OVERSCAN_PX; x < view.cssW + OVERSCAN_PX; x += 34) {
    const h = 28 + hash01(x) * 18;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(x + 12, base - h, x + 24, base);
    ctx.fill();
  }
  ctx.fillStyle = "#4f7942";
  for (let x = -OVERSCAN_PX + 16; x < view.cssW + OVERSCAN_PX; x += 30) {
    const h = 22 + hash01(x + 9) * 14;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(x + 11, base - h, x + 22, base);
    ctx.fill();
  }
  ctx.restore();
}

function drawSoundWall(ctx, view, lay) {
  const y = lay.soundWallTopY;
  const h = lay.soundWallBaseY - lay.soundWallTopY;
  ctx.save();
  ctx.fillStyle = "#94a3b8";
  fillBleed(ctx, view, y, h);
  ctx.fillStyle = "#64748b";
  fillBleed(ctx, view, y, 5);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  for (let x = -OVERSCAN_PX; x < view.cssW + OVERSCAN_PX; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, y + 5);
    ctx.lineTo(x + 0.5, y + h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOverpass(ctx, view, lay) {
  const x = worldToX(22, view);
  const deckY = lay.soundWallTopY - 14;
  const pierH = lay.soundWallBaseY - deckY;
  ctx.save();
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(x - 74, deckY, 8, pierH);
  ctx.fillRect(x + 66, deckY, 8, pierH);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(x - 78, deckY - 8, 156, 10);
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 78, deckY + 2);
  ctx.quadraticCurveTo(x, deckY - 36, x + 78, deckY + 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(51, 65, 85, 0.55)";
  ctx.lineWidth = 1;
  for (let i = -7; i <= 7; i += 1) {
    const px = x + i * 10;
    ctx.beginPath();
    ctx.moveTo(px, deckY - 8);
    ctx.lineTo(px, deckY - 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 18, deckY - 16, 3, 8);
  ctx.fillRect(x + 12, deckY - 16, 3, 8);
  ctx.fillStyle = "#e0ac69";
  ctx.beginPath();
  ctx.arc(x - 16.5, deckY - 18, 2, 0, Math.PI * 2);
  ctx.arc(x + 13.5, deckY - 18, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBooth(ctx, view, lay) {
  const x = worldToX(-6, view);
  const y = lay.soundWallBaseY - 40;
  ctx.save();
  roundRect(ctx, x - 36, y, 72, 40, 3);
  paint(ctx, "#3d4a58", "#475569", 1.25);
  ctx.fillStyle = "#bae6fd";
  ctx.fillRect(x - 30, y + 6, 60, 20);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 8, y + 12, 18, 12);
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(x - 26, y + 10, 8, 5);
  hazeScenery(ctx, x - 36, y, 72, 40);
  ctx.restore();
}

function drawServiceRoad(ctx, view, lay) {
  const h = lay.jerseyTopY - lay.soundWallBaseY;
  const g = ctx.createLinearGradient(0, lay.soundWallBaseY, 0, lay.jerseyTopY);
  g.addColorStop(0, "#64748b");
  g.addColorStop(1, "#525e6b");
  ctx.fillStyle = g;
  fillBleed(ctx, view, lay.soundWallBaseY, h);
  ctx.strokeStyle = "rgba(241,245,249,0.18)";
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, lay.soundWallBaseY + h * 0.55);
  ctx.lineTo(view.cssW + OVERSCAN_PX, lay.soundWallBaseY + h * 0.55);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawJersey(ctx, view, lay) {
  const y = lay.jerseyTopY;
  const h = lay.roadTopY - lay.jerseyTopY;
  ctx.save();
  ctx.fillStyle = "#cbd5e1";
  fillBleed(ctx, view, y, h);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-OVERSCAN_PX, y + 0.75, view.cssW + OVERSCAN_PX * 2, h - 1.5);
  ctx.fillStyle = "#eab308";
  for (let x = -OVERSCAN_PX + 6; x < view.cssW + OVERSCAN_PX; x += 18) {
    ctx.fillRect(x, y + 3, 4, 4);
  }
  ctx.restore();
}

function drawApron(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "#94a3b8";
  fillBleed(ctx, view, lay.roadBottomY, 8);
  ctx.fillStyle = "#2b343e";
  fillBleed(ctx, view, lay.roadBottomY + 8, view.cssH - lay.roadBottomY - 8);
  ctx.restore();
}

function drawGantry(ctx, view, lay, state) {
  const x = worldToX(15, view);
  const beamY = lay.roadTopY - 62;
  ctx.save();
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(x - 86, beamY, 172, 6);
  ctx.fillRect(x - 88, beamY, 6, lay.roadTopY - beamY);
  ctx.fillRect(x + 82, beamY, 6, lay.roadTopY - beamY);
  roundRect(ctx, x - 62, beamY - 32, 124, 32, 3);
  paint(ctx, "#0f172a", "#475569", 1.4);
  ctx.fillStyle = "#f59e0b";
  ctx.font = "700 9px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`RADAR  ${formatSigned(state.velocity, "m/s")}`, x, beamY - 21);
  ctx.fillText("ZONE A-1", x, beamY - 9);
  ctx.restore();
}

function drawPole(ctx, x, y, ping) {
  ctx.save();
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(x - 2, y - 36, 4, 36);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x - 7, y - 34, 14, 8);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 5, y - 24, 10, 6);
  ctx.fillStyle = "#64748b";
  ctx.fillRect(x - 6, y - 6, 12, 6);
  if (ping) {
    ctx.strokeStyle = "rgba(6, 182, 212, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + 7, y - 30, 12, -0.9, 0.9);
    ctx.stroke();
    ctx.fillStyle = "rgba(254, 240, 138, 0.7)";
    ctx.beginPath();
    ctx.arc(x, y - 20, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDistanceMarkers(ctx, view, lay) {
  ctx.save();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.4;
  for (const m of [0, 10, 20, 30]) {
    const x = worldToX(m, view);
    const pillY = lay.roadTopY - 22;
    ctx.beginPath();
    ctx.moveTo(x, pillY);
    ctx.lineTo(x, lay.roadTopY - 12);
    ctx.stroke();
    drawStationPill(ctx, x, pillY, [`${m} m`]);
  }
  ctx.restore();
}

function drawBgVehicle(ctx, x, y, { van = false } = {}) {
  ctx.save();
  ctx.globalAlpha = 0.72;
  const w = 34;
  ctx.fillStyle = van ? "#e2e8f0" : "#475569";
  ctx.beginPath();
  if (van) {
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 14);
    ctx.lineTo(x + 24, y - 14);
    ctx.lineTo(x + 30, y - 8);
    ctx.lineTo(x + w, y - 8);
    ctx.lineTo(x + w, y);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y - 8);
    ctx.lineTo(x + 10, y - 13);
    ctx.lineTo(x + 22, y - 13);
    ctx.lineTo(x + 28, y - 8);
    ctx.lineTo(x + w, y - 6);
    ctx.lineTo(x + w, y);
  }
  ctx.closePath();
  paint(ctx, van ? "#e2e8f0" : "#334155", OUTLINE, 1);
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(x + 8, y, 3.2, 0, Math.PI * 2);
  ctx.arc(x + 24, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoad(ctx, view, lay) {
  const h = lay.roadBottomY - lay.roadTopY;
  ctx.save();
  ctx.fillStyle = "#333b44";
  fillBleed(ctx, view, lay.roadTopY, h);
  ctx.fillStyle = "rgba(15,23,42,0.18)";
  for (let i = 0; i < 40; i += 1) {
    ctx.fillRect(-OVERSCAN_PX + hash01(i) * (view.cssW + OVERSCAN_PX * 2), lay.roadTopY + hash01(i + 3) * h, 2, 2);
  }
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, lay.roadTopY + 3);
  ctx.lineTo(view.cssW + OVERSCAN_PX, lay.roadTopY + 3);
  ctx.stroke();
  ctx.strokeStyle = "#eab308";
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, lay.roadTopY + h * 0.5);
  ctx.lineTo(view.cssW + OVERSCAN_PX, lay.roadTopY + h * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawOriginGuide(ctx, view, lay) {
  const x = worldToX(0, view);
  ctx.save();
  ctx.strokeStyle = "#eab308";
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x, lay.roadTopY);
  ctx.lineTo(x, lay.rulerY - 6);
  ctx.stroke();
  ctx.restore();
}

function drawSpokeWheel(ctx, wx, wy, theta, { caliper = true } = {}) {
  ctx.beginPath();
  ctx.arc(wx, wy, WHEEL_R, 0, Math.PI * 2);
  paint(ctx, "#0f172a", OUTLINE, 1.1);
  ctx.fillStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.arc(wx, wy, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 5; k += 1) {
    const a = theta + (k * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + Math.cos(a) * 5.2, wy + Math.sin(a) * 5.2);
    ctx.stroke();
  }
  if (caliper) {
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(wx - 1.5, wy - 5.2, 3, 2.2);
  }
}

function drawSedan(ctx, x, y, state, local) {
  const mode = speedingState(state);
  const face = state.velocity < -0.08 ? -1 : 1;
  const braking = mode === "brake" || state.acceleration * state.velocity < -0.02;
  const reverse = state.velocity < -0.08;
  const hw = CAR_W / 2;
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
  ctx.beginPath();
  ctx.ellipse(x, y + 1.5, 28, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y);
  ctx.save();
  ctx.scale(face, 1);
  ctx.beginPath();
  ctx.moveTo(-hw + 1, -3);
  ctx.lineTo(-hw, -8);
  ctx.lineTo(-hw + 8, -12);
  ctx.lineTo(-hw + 18, -22);
  ctx.lineTo(2, -22);
  ctx.lineTo(18, -13);
  ctx.lineTo(28, -10);
  ctx.lineTo(hw, -8);
  ctx.lineTo(hw, -3);
  ctx.quadraticCurveTo(22, 1.2, 16, -2);
  ctx.lineTo(-16, -2);
  ctx.quadraticCurveTo(-22, 1.2, -hw + 1, -3);
  ctx.closePath();
  paint(ctx, "#dc2626", OUTLINE, 2.2);
  ctx.beginPath();
  ctx.moveTo(-hw + 18, -21);
  ctx.lineTo(1, -21);
  strokeHeroRim(ctx);
  ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, -3);
  ctx.lineTo(-8, -14);
  ctx.moveTo(4, -3);
  ctx.lineTo(4, -13);
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(-20, -6.5, 7.5, 0, Math.PI * 2);
  ctx.arc(20, -6.5, 7.5, 0, Math.PI * 2);
  ctx.fill();
  const glass = ctx.createLinearGradient(0, -22, 0, -10);
  glass.addColorStop(0, "#38bdf8");
  glass.addColorStop(1, "#1e293b");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-hw + 20, -20.5);
  ctx.lineTo(-6, -20.5);
  ctx.lineTo(-6, -13);
  ctx.lineTo(-hw + 18, -13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, -20.5);
  ctx.lineTo(2, -20.5);
  ctx.lineTo(17, -13);
  ctx.lineTo(-2, -13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#b91c1c";
  ctx.fillRect(-5, -20.5, 3, 8);
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(3, -16, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(16, -14, 3, 3);
  ctx.fillStyle = "#fef08a";
  ctx.globalAlpha = 0.95;
  ctx.fillRect(hw - 5, -10, 5, 3);
  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.moveTo(hw, -9);
  ctx.lineTo(hw + 26, -4);
  ctx.lineTo(hw + 26, -14);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = reverse ? "#f8fafc" : braking ? "#ef4444" : "#7f1d1d";
  ctx.fillRect(-hw + 1, -11, 6, 3.5);
  if (braking) {
    ctx.fillStyle = "rgba(239, 68, 68, 0.4)";
    ctx.beginPath();
    ctx.arc(-hw + 4, -9, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  drawSpokeWheel(ctx, -20, -6.5, local.wheel);
  drawSpokeWheel(ctx, 20, -6.5, local.wheel);
  ctx.restore();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 6.5px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(PLATES.sedan, 0, -8);
  ctx.restore();
}

function drawUtilityVehicle(ctx, x, y, state, local, kind) {
  const suv = kind === "suv";
  const w = suv ? 74 : 76;
  const h = suv ? 26 : 24;
  const fill = suv ? "#2563eb" : "#f8fafc";
  const mode = speedingState(state);
  const face = state.velocity < -0.08 ? -1 : 1;
  const braking = mode === "brake" || state.acceleration * state.velocity < -0.02;
  const reverse = state.velocity < -0.08;
  ctx.save();
  drawContactShadow(ctx, x, y + 2, 28, 3.2);
  ctx.translate(x, y);
  ctx.save();
  ctx.scale(face, 1);
  ctx.beginPath();
  ctx.moveTo(-w / 2, -4);
  ctx.lineTo(-w / 2 + 4, -h);
  ctx.lineTo(suv ? w / 2 - 18 : w / 2 - 22, -h);
  ctx.lineTo(w / 2 - 6, -12);
  ctx.lineTo(w / 2, -10);
  ctx.lineTo(w / 2, -3);
  ctx.lineTo(-w / 2, -3);
  ctx.closePath();
  paint(ctx, fill, OUTLINE, 2);
  ctx.fillStyle = "#1e293b";
  ctx.globalAlpha = 0.7;
  roundRect(ctx, -w / 2 + 10, -h + 1, w * 0.5, 10, 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (!suv) {
    ctx.fillStyle = "#f97316";
    ctx.fillRect(-w / 2, -12, w, 4);
  }
  ctx.fillStyle = reverse ? "#f8fafc" : braking ? "#ef4444" : "#7f1d1d";
  ctx.fillRect(-w / 2 + 2, -12, 6, 3);
  ctx.fillStyle = "#fef08a";
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.moveTo(w / 2, -10);
  ctx.lineTo(w / 2 + 20, -4);
  ctx.lineTo(w / 2 + 20, -14);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  drawSpokeWheel(ctx, -w / 2 + 16, -6.5, local.wheel);
  drawSpokeWheel(ctx, w / 2 - 16, -6.5, local.wheel);
  ctx.restore();
  ctx.fillStyle = suv ? "#f8fafc" : "#0f172a";
  ctx.font = "700 6.5px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(suv ? PLATES.suv : PLATES.van, 0, -8);
  ctx.restore();
}

function drawVehicle(ctx, x, y, state, local, kind = "sedan") {
  withHeroIsolation(ctx, () => {
    if (kind === "suv" || kind === "van") {
      drawUtilityVehicle(ctx, x, y, state, local, kind);
      return;
    }
    drawSedan(ctx, x, y, state, local);
  });
}

function drawTrafficVectors(ctx, view, state, lay) {
  const x = worldToX(state.position, view);
  const vPx = Math.max(-80, Math.min(80, state.velocity * 6));
  const aPx = Math.max(-56, Math.min(56, state.acceleration * 12));
  const clampX = (px) => Math.max(12, Math.min(view.cssW - 12, px));
  if (Math.abs(state.velocity) >= 0.08) {
    const y = lay.carRoofTopY - 12;
    drawArrow(ctx, clampX(x), y, clampX(x + vPx), y, VEL, 2.6);
    const label = formatSigned(state.velocity, "m/s");
    ctx.save();
    ctx.font = "700 10px IBM Plex Mono, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lx = clampX((clampX(x) + clampX(x + vPx)) / 2);
    const ly = y - 12;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.strokeText(label, lx, ly);
    ctx.fillStyle = VEL;
    ctx.fillText(label, lx, ly);
    ctx.restore();
  }
  if (Math.abs(state.acceleration) >= 0.08) {
    const y = lay.roadBottomY + 12;
    drawArrow(ctx, clampX(x), y, clampX(x + aPx), y, ACC, 2.2);
    ctx.save();
    ctx.font = "700 10px IBM Plex Mono, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label = formatSigned(state.acceleration, "m/s²");
    const lx = clampX(x + aPx / 2);
    const tw = ctx.measureText(label).width + 10;
    roundRect(ctx, lx - tw / 2, y + 6, tw, 14, 4);
    paint(ctx, "rgba(255,247,237,0.94)", "rgba(180,83,9,0.35)", 1);
    ctx.fillStyle = ACC;
    ctx.fillText(label, lx, y + 13);
    ctx.restore();
  }
}

function flavorPrompt(spec) {
  if (!spec) return "";
  if (spec.type === "compare-ahead") return "Sedan vs delivery van: which is farther down the corridor at the given time?";
  return spec.prompt.replace("object", "vehicle");
}

export function createTrafficScene() {
  const local = { wheel: 0, lastX: 0, lastPole: null, kind: "sedan" };
  return {
    id: "traffic",
    domain: ROAD_DOMAIN,
    setKind(kind) {
      local.kind = kind === "suv" || kind === "van" ? kind : "sedan";
    },
    reset() {
      local.wheel = 0;
      local.lastPole = null;
    },
    tick(_dt, state) {
      local.wheel += (state.position - local.lastX) / (WHEEL_R / 18);
      local.lastX = state.position;
    },
    flavorPrompt,
    draw(ctx, view, frame) {
      const state = frame.state;
      const lay = layout(view);
      const t = frameTime(frame);
      const entityX = worldToX(state.position, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const kind = frame.vehicleKind || local.kind;
      const serviceY = lay.soundWallBaseY + (lay.jerseyTopY - lay.soundWallBaseY) * 0.62;
      const layerOpts = { entityX, centerX, time: t, amp: 0 };
      drawCorridorSky(ctx, view, lay);
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.SKY, blur: 0.7, opacity: 0.72 }, () => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-OVERSCAN_PX, 0, view.cssW + OVERSCAN_PX * 2, lay.soundWallTopY);
        ctx.clip();
        drawCirrus(ctx, view, t);
        drawSkyline(ctx, view, lay);
        ctx.restore();
      });
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.MID, blur: 0.45, saturate: 0.84 }, () => {
        drawMidgroundBuildings(ctx, view, lay);
        drawTrees(ctx, view, lay);
        drawSoundWall(ctx, view, lay);
      });
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.NEAR }, () => {
        drawServiceRoad(ctx, view, lay);
        drawBgVehicle(ctx, -OVERSCAN_PX + ((t * 0.018) % (view.cssW + 200)), serviceY, {});
        drawBgVehicle(ctx, 80 + ((t * 0.012) % (view.cssW + 240)), serviceY - 4, { van: true });
        drawJersey(ctx, view, lay);
      });
      ctx.filter = "none";
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.FORE }, () => {
        drawApron(ctx, view, lay);
        drawRoad(ctx, view, lay);
        drawOverpass(ctx, view, lay);
        drawBooth(ctx, view, lay);
        drawGantry(ctx, view, lay, state);
        POLES.forEach((m) => {
          const ping = Math.abs(state.position - m) < 0.4;
          drawPole(ctx, worldToX(m, view), lay.roadTopY, ping);
          if (ping && local.lastPole !== m) {
            local.lastPole = m;
            playRepresentSceneSound("radar");
          }
        });
        drawDistanceMarkers(ctx, view, lay);
        drawOriginGuide(ctx, view, lay);
        if (frame.showTrail !== false) drawGhostTrail(ctx, view, state, lay.contactY + 12, { color: DOT_A });
        if (frame.stateB) drawGhostTrail(ctx, view, frame.stateB, lay.contactY + 24, { color: DOT_B });
        drawVehicle(ctx, entityX, lay.contactY, state, local, kind);
        if (frame.stateB) {
          drawVehicle(ctx, worldToX(frame.stateB.position, view), lay.contactY - 16, frame.stateB, local, "van");
        }
        if (frame.showVectors) drawTrafficVectors(ctx, view, state, lay);
        drawRuler(ctx, view, lay.rulerY, {
          dark: true,
          edgeToEdge: true,
          inset: 24,
          font: "700 11px IBM Plex Mono, monospace",
          width: 1.5,
        });
        drawOriginPin(ctx, view, lay.rulerY, { lift: 6 });
      });
      drawTelemetryCard(ctx, `Corridor · ${PLATES[kind] || PLATES.sedan}`, [
        ...telemetryLines(state),
        { text: `radar ${formatSigned(state.velocity, "m/s")}` },
      ]);
      drawDirectionCue(ctx, 28, { pill: true });
      void formatUnsigned;
    },
  };
}
