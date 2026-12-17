/**
 * Orbital docking bay for Simulation 1.4. Hard-surface NASA/JPL materials.
 * Decorative only — rendezvous math stays in lib/relative-motion.js.
 */

import { formatSigned, SAFE_CAPTURE, STATION_X, screenShift, snapshot } from "../../../lib/relative-motion.js";
import {
  blitCachedLayer,
  createParallaxCache,
  ensureCachedLayer,
  fillBleed,
  OVERSCAN_PX,
} from "../scenarios/layers.js";
import {
  CRIMSON,
  HUD_SAFE_X,
  HUD_SAFE_Y,
  TEAL,
  createPlanView,
  drawArrow,
  drawTelemetryCard,
  drawUnmirroredLabel,
  drawVectorBadge,
  hash01,
  isolateHero,
  paint,
  roundRect,
  telemetryDocking,
  worldToX,
  worldToY,
} from "./draw.js";

export const CRAFT_ID = "ATV-04";
export const EARTH_R = 515;
export const EARTH_CX = -130;
export const EARTH_CY_EXTRA = 295;
export const CRAFT_W = 76;
export const CRAFT_H = 40;
export const STATION_W = 135;
export const STATION_H = 195;
const STRUCT = "#181c22";
const STATION_VEC = "#f59e0b";
const REL_SAFE = "#10b981";
const PILL = { fill: "#0f172a", dark: true };

function drawStarfield(ctx, view) {
  ctx.fillStyle = "#060913";
  fillBleed(ctx, view, 0, view.cssH);
  for (let i = 0; i < 180; i += 1) {
    const x = -OVERSCAN_PX + hash01(i + 2) * (view.cssW + OVERSCAN_PX * 2);
    const y = hash01(i + 9) * view.cssH;
    const mag = 0.55 + hash01(i + 21) * 1.35;
    ctx.fillStyle = i % 11 === 0 ? "#fde68a" : i % 7 === 0 ? "#bae6fd" : "#f8fafc";
    ctx.beginPath();
    ctx.arc(x, y, mag, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDetailedOrbitalEarth(ctx, width, height) {
  const cx = -130;
  const cy = height + 295;
  const r = 515;

  ctx.save();

  // 1. Outer Rayleigh Atmospheric Halo (multi-stop radial glow)
  const atmoGrad = ctx.createRadialGradient(cx, cy, r - 6, cx, cy, r + 24);
  atmoGrad.addColorStop(0, "rgba(186, 230, 253, 0.85)");
  atmoGrad.addColorStop(0.28, "rgba(56, 189, 248, 0.45)");
  atmoGrad.addColorStop(0.65, "rgba(14, 165, 233, 0.14)");
  atmoGrad.addColorStop(1, "rgba(2, 132, 199, 0)");
  ctx.fillStyle = atmoGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 24, 0, Math.PI * 2);
  ctx.fill();

  // 2. Clip strictly to the planetary sphere
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // 3. Deep Ocean Base (sunlit upper-right limb -> deep abyssal lower-left)
  const oceanGrad = ctx.createRadialGradient(cx + r * 0.58, cy - r * 0.62, r * 0.08, cx, cy, r * 1.05);
  oceanGrad.addColorStop(0, "#0284c7");
  oceanGrad.addColorStop(0.42, "#1d4ed8");
  oceanGrad.addColorStop(0.78, "#1e3a8a");
  oceanGrad.addColorStop(1, "#091126");
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Helper to draw a landmass with turquoise shallow coastal shelf + terrain
  const drawLandmass = (buildPath, baseColor, interiorColor) => {
    ctx.save();
    buildPath();
    // Shallow turquoise continental shelf glow
    ctx.lineJoin = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(34, 211, 238, 0.32)";
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(103, 232, 249, 0.45)";
    ctx.stroke();

    // Base coastal greenery
    ctx.fillStyle = baseColor;
    ctx.fill();

    // Arid/highland interior shading
    ctx.clip();
    const landGrad = ctx.createRadialGradient(cx + r * 0.45, cy - r * 0.55, 20, cx + r * 0.1, cy - r * 0.2, r * 0.85);
    landGrad.addColorStop(0, interiorColor);
    landGrad.addColorStop(1, "rgba(20, 45, 28, 0.65)");
    ctx.fillStyle = landGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  };

  // 4. Primary Continental Landmass (Sweeping peninsula + inland sea bays)
  drawLandmass(() => {
    ctx.beginPath();
    ctx.moveTo(cx + 120, cy - 495);
    ctx.bezierCurveTo(cx + 165, cy - 465, cx + 195, cy - 430, cx + 175, cy - 405);
    ctx.bezierCurveTo(cx + 152, cy - 385, cx + 190, cy - 365, cx + 225, cy - 350);
    ctx.bezierCurveTo(cx + 265, cy - 332, cx + 250, cy - 295, cx + 215, cy - 285);
    ctx.bezierCurveTo(cx + 185, cy - 275, cx + 210, cy - 245, cx + 245, cy - 230);
    ctx.bezierCurveTo(cx + 285, cy - 210, cx + 275, cy - 165, cx + 220, cy - 155);
    ctx.bezierCurveTo(cx + 160, cy - 142, cx + 135, cy - 195, cx + 105, cy - 220);
    ctx.bezierCurveTo(cx + 75, cy - 245, cx + 45, cy - 215, cx + 20, cy - 245);
    ctx.bezierCurveTo(cx - 10, cy - 280, cx + 35, cy - 335, cx + 70, cy - 375);
    ctx.bezierCurveTo(cx + 95, cy - 405, cx + 85, cy - 460, cx + 120, cy - 495);
    ctx.closePath();
  }, "#3f6212", "#a16207");

  // 5. Secondary Southern Continent & Coastal Archipelago
  drawLandmass(() => {
    ctx.beginPath();
    ctx.moveTo(cx + 295, cy - 315);
    ctx.bezierCurveTo(cx + 345, cy - 305, cx + 390, cy - 260, cx + 405, cy - 205);
    ctx.bezierCurveTo(cx + 418, cy - 155, cx + 370, cy - 120, cx + 325, cy - 135);
    ctx.bezierCurveTo(cx + 285, cy - 148, cx + 270, cy - 195, cx + 290, cy - 240);
    ctx.bezierCurveTo(cx + 305, cy - 275, cx + 265, cy - 305, cx + 295, cy - 315);
    ctx.closePath();
  }, "#4d7c0f", "#b45309");

  // Island chain off the cape
  drawLandmass(() => {
    ctx.beginPath();
    ctx.ellipse(cx + 262, cy - 372, 16, 7, -0.5, 0, Math.PI * 2);
    ctx.moveTo(cx + 296, cy - 348);
    ctx.ellipse(cx + 286, cy - 348, 10, 5, -0.3, 0, Math.PI * 2);
  }, "#4d7c0f", "#854d0e");

  // 6. Swirling Cyclonic & Jet-Stream Cloud Ribbons (curved along planetary limb)
  ctx.save();
  ctx.lineCap = "round";
  const drawCloudRibbon = (pts, widthPx, alpha) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = widthPx;
    ctx.stroke();
  };

  // Upper jet-stream cloud sweep
  drawCloudRibbon(
    [
      [cx + 60, cy - 475],
      [cx + 165, cy - 455],
      [cx + 265, cy - 400],
      [cx + 345, cy - 325],
    ],
    14,
    0.34,
  );
  drawCloudRibbon(
    [
      [cx + 85, cy - 468],
      [cx + 175, cy - 445],
      [cx + 255, cy - 392],
      [cx + 325, cy - 328],
    ],
    6,
    0.48,
  );

  // Mid-latitude comma cyclone swirl
  drawCloudRibbon(
    [
      [cx + 145, cy - 310],
      [cx + 215, cy - 335],
      [cx + 275, cy - 285],
      [cx + 235, cy - 235],
    ],
    16,
    0.3,
  );
  drawCloudRibbon(
    [
      [cx + 170, cy - 300],
      [cx + 225, cy - 315],
      [cx + 252, cy - 275],
      [cx + 222, cy - 252],
    ],
    7,
    0.45,
  );

  // Lower-right trade wind streaks
  drawCloudRibbon(
    [
      [cx + 280, cy - 220],
      [cx + 355, cy - 205],
      [cx + 425, cy - 165],
      [cx + 475, cy - 105],
    ],
    13,
    0.32,
  );
  ctx.restore();

  // 7. Day-Night Shadow Terminator (darkens lower-left night side smoothly)
  const termGrad = ctx.createRadialGradient(cx + r * 0.68, cy - r * 0.68, r * 0.35, cx + r * 0.25, cy - r * 0.25, r * 1.15);
  termGrad.addColorStop(0, "rgba(2, 6, 23, 0)");
  termGrad.addColorStop(0.58, "rgba(2, 6, 23, 0.25)");
  termGrad.addColorStop(0.85, "rgba(2, 6, 23, 0.72)");
  termGrad.addColorStop(1, "rgba(2, 6, 23, 0.90)");
  ctx.fillStyle = termGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // 8. Faint Golden City-Light Clusters along the Night-Side Coastlines
  const cityLights = [
    [cx + 115, cy - 215],
    [cx + 122, cy - 210],
    [cx + 108, cy - 222],
    [cx + 148, cy - 185],
    [cx + 155, cy - 180],
    [cx + 195, cy - 165],
    [cx + 292, cy - 175],
    [cx + 300, cy - 168],
    [cx + 312, cy - 155],
  ];
  ctx.fillStyle = "rgba(253, 224, 71, 0.65)";
  for (const [lx, ly] of cityLights) {
    ctx.beginPath();
    ctx.arc(lx, ly, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 9. Crisp Inner Horizon Rim Specular Line
  ctx.strokeStyle = "rgba(186, 230, 253, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawEarthLimb(ctx, view) {
  drawDetailedOrbitalEarth(ctx, view.cssW, view.cssH);
}

function drawGrid(ctx, view) {
  ctx.save();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.lineWidth = 1;
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.fillStyle = "#cbd5e1";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const topY = 22;
  const botY = view.cssH - 16;
  for (let x = -20; x <= 50; x += 10) {
    const px = worldToX(x, view, 1);
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, view.cssH);
    ctx.stroke();
    if (x < 0 || x > 50) continue;
    const label = `${x} m`;
    if (x === 0 && px < HUD_SAFE_X) {
      ctx.textBaseline = "bottom";
      ctx.fillText(label, px, botY);
      ctx.textBaseline = "top";
    } else if (px >= HUD_SAFE_X || topY >= HUD_SAFE_Y) {
      ctx.fillText(label, px, topY);
    }
  }
  for (let y = -20; y <= 20; y += 10) {
    const py = worldToY(y, view, 1);
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(view.cssW, py);
    ctx.stroke();
  }
  ctx.restore();
}

function drawApproachCone(ctx, view, snap) {
  const portX = worldToX(snap.world.xS - 6, view, 1);
  const portY = worldToY(snap.world.yS, view, 1);
  const left = worldToX(snap.world.xS - 48, view, 1);
  const half = 2.5 * Math.abs(view.scaleY);
  ctx.save();
  ctx.fillStyle = "rgba(16, 185, 129, 0.1)";
  ctx.beginPath();
  ctx.moveTo(portX, portY);
  ctx.lineTo(left, portY - half);
  ctx.lineTo(left, portY + half);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSolarBlanket(ctx, x, y, w, h, rot = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rot);
  roundRect(ctx, -w / 2, -h / 2, w, h, 2);
  paint(ctx, "#1e3a8a", STRUCT, 2);
  ctx.strokeStyle = "#3b82f6";
  ctx.lineWidth = 0.85;
  const cols = Math.max(3, Math.round(w / 9));
  const rows = Math.max(4, Math.round(h / 10));
  for (let i = 1; i < cols; i += 1) {
    const gx = -w / 2 + (w * i) / cols;
    ctx.beginPath();
    ctx.moveTo(gx, -h / 2 + 2);
    ctx.lineTo(gx, h / 2 - 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "#60a5fa";
  for (let j = 1; j < rows; j += 1) {
    const gy = -h / 2 + (h * j) / rows;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 2, gy);
    ctx.lineTo(w / 2 - 2, gy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTruss(ctx, x0, y0, x1, y1) {
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * 5;
  const ny = (dx / len) * 5;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 14; i += 1) {
    const t = i / 13;
    const ax = x0 + dx * t;
    const ay = y0 + dy * t;
    const t2 = Math.min(1, (i + 1) / 13);
    const bx = x0 + dx * t2;
    const by = y0 + dy * t2;
    ctx.beginPath();
    ctx.moveTo(ax - nx, ay - ny);
    ctx.lineTo(bx + nx, by + ny);
    ctx.moveTo(ax + nx, ay + ny);
    ctx.lineTo(bx - nx, by - ny);
    ctx.stroke();
  }
  ctx.strokeRect(Math.min(x0, x1) - 5, Math.min(y0, y1), 10, Math.abs(dy));
}

function drawStation(ctx, view, snap, time) {
  const x = worldToX(snap.world.xS, view, 1);
  const y = worldToY(snap.world.yS, view, 1);
  const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 6.2));
  ctx.save();
  ctx.translate(x, y);

  drawTruss(ctx, 10, -96, 10, 96);
  drawSolarBlanket(ctx, -42, -96, 36, 62);
  drawSolarBlanket(ctx, 22, -96, 36, 62);
  drawSolarBlanket(ctx, -42, 34, 36, 62);
  drawSolarBlanket(ctx, 22, 34, 36, 62);
  ctx.fillStyle = "#d97706";
  ctx.beginPath();
  ctx.arc(10, -96, 5, 0, Math.PI * 2);
  ctx.arc(10, 96, 5, 0, Math.PI * 2);
  ctx.arc(10, -34, 4, 0, Math.PI * 2);
  ctx.arc(10, 34, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = STRUCT;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  roundRect(ctx, 28, -22, 10, 44, 2);
  paint(ctx, "#e2e5e9", STRUCT, 2);
  ctx.fillStyle = "#94a3b8";
  for (let i = 0; i < 5; i += 1) ctx.fillRect(30, -18 + i * 8, 6, 3);

  roundRect(ctx, -18, -26, 52, 28, 8);
  paint(ctx, "#e2e5e9", STRUCT, 2);
  ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
  for (let i = 0; i < 3; i += 1) ctx.fillRect(-14, -20 + i * 8, 44, 5);
  ctx.beginPath();
  ctx.arc(8, -8, 6, 0, Math.PI * 2);
  paint(ctx, "#38bdf8", STRUCT, 1.5);
  ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
  ctx.beginPath();
  ctx.moveTo(8, -14);
  ctx.lineTo(8, -2);
  ctx.moveTo(2, -8);
  ctx.lineTo(14, -8);
  ctx.stroke();

  roundRect(ctx, -4, 4, 22, 36, 6);
  paint(ctx, "#e2e5e9", STRUCT, 2);
  ctx.fillStyle = "#bae6fd";
  ctx.fillRect(0, 10, 6, 8);
  ctx.fillRect(10, 10, 6, 8);
  ctx.fillRect(0, 22, 6, 8);
  ctx.strokeStyle = STRUCT;
  ctx.strokeRect(0, 10, 6, 8);
  ctx.strokeRect(10, 10, 6, 8);
  ctx.strokeRect(0, 22, 6, 8);

  roundRect(ctx, -40, -16, 24, 32, 5);
  paint(ctx, "#d97706", STRUCT, 2);
  ctx.fillStyle = "#f59e0b";
  ctx.globalAlpha = 0.45;
  ctx.fillRect(-36, -10, 16, 4);
  ctx.fillRect(-36, 2, 16, 4);
  ctx.globalAlpha = 1;

  ctx.beginPath();
  ctx.arc(-50, 0, 11, 0, Math.PI * 2);
  paint(ctx, "#cbd5e1", STRUCT, 2);
  ctx.beginPath();
  ctx.arc(-50, 0, 6.5, 0, Math.PI * 2);
  paint(ctx, "#94a3b8", STRUCT, 1.4);
  ctx.strokeStyle = STRUCT;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i += 1) {
    const a = Math.PI + (i - 1) * 0.55;
    ctx.beginPath();
    ctx.moveTo(-50 + Math.cos(a) * 11, Math.sin(a) * 11);
    ctx.lineTo(-50 + Math.cos(a) * 17, Math.sin(a) * 16);
    ctx.stroke();
  }
  const docked = Boolean(snap.world?.docked);
  const lightPulse = docked ? 0.55 + 0.45 * pulse : pulse * 0.35;
  ctx.fillStyle = docked ? `rgba(74, 222, 128, ${0.28 + 0.5 * pulse})` : "rgba(134, 239, 172, 0.18)";
  ctx.beginPath();
  ctx.arc(-50, 0, docked ? 22 : 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = docked ? `rgba(240, 253, 244, ${0.75 + 0.25 * pulse})` : "#86efac";
  ctx.globalAlpha = lightPulse;
  ctx.beginPath();
  ctx.arc(-50, 0, docked ? 6.5 : 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (!docked) {
    ctx.fillStyle = "#86efac";
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(-50, -8, 2.3, 0, Math.PI * 2);
    ctx.arc(-58, 0, 2.3, 0, Math.PI * 2);
    ctx.arc(-50, 8, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawCenterOfMass(ctx, view, snap) {
  const w = snap.world;
  if (w?.xCM == null || w?.yCM == null) return;
  const x = worldToX(w.xCM, view, 1);
  const y = worldToY(w.yCM, view, 1);
  const docked = Boolean(w.docked);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = docked ? "#86efac" : "#e2e5e9";
  ctx.fillStyle = docked ? "rgba(16, 185, 129, 0.28)" : "rgba(226, 229, 233, 0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(8, 0);
  ctx.lineTo(0, 10);
  ctx.lineTo(-8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.lineTo(11, 0);
  ctx.moveTo(0, -11);
  ctx.lineTo(0, 11);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(docked ? "CM · shared v" : "CM", 0, -14);
  ctx.restore();
}

function drawCraft(ctx, view, state, snap) {
  const x = worldToX(snap.world.xC, view, 1);
  const y = worldToY(snap.world.yC, view, 1);
  const firing = state.time < (state.rcsUntil || 0);
  isolateHero(ctx, () => {
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.translate(-6, -16);
    ctx.rotate(-0.42);
    drawSolarBlanket(ctx, -30, -7, 38, 13);
    ctx.restore();
    ctx.save();
    ctx.translate(-6, 16);
    ctx.rotate(0.42);
    drawSolarBlanket(ctx, -30, -6, 38, 13);
    ctx.restore();

    roundRect(ctx, -38, -11, 16, 22, 3);
    paint(ctx, "#334155", STRUCT, 2);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-36, -3, 12, 6);

    roundRect(ctx, -24, -14, 20, 28, 4);
    paint(ctx, "#d97706", STRUCT, 2);
    ctx.fillStyle = "#f59e0b";
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < 4; i += 1) ctx.fillRect(-21, -11 + i * 6, 14, 3);
    ctx.globalAlpha = 1;

    roundRect(ctx, -6, -16, 32, 32, 6);
    paint(ctx, "#f8fafc", STRUCT, 2);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.6;
    for (const rx of [-2, 10, 20]) {
      ctx.beginPath();
      ctx.moveTo(rx, -15);
      ctx.lineTo(rx, 15);
      ctx.stroke();
    }
    ctx.fillStyle = "#64748b";
    ctx.font = "700 7px IBM Plex Mono, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ATV-04", 10, 0);

    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(26, -3, 12, 6);
    ctx.strokeStyle = STRUCT;
    ctx.lineWidth = 2;
    ctx.strokeRect(26, -3, 12, 6);
    ctx.beginPath();
    ctx.moveTo(38, 0);
    ctx.lineTo(46, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(42, -4);
    ctx.lineTo(42, 4);
    ctx.moveTo(40, -2);
    ctx.lineTo(44, 2);
    ctx.moveTo(40, 2);
    ctx.lineTo(44, -2);
    ctx.stroke();
    const docked = Boolean(snap.world?.docked);
    ctx.fillStyle = docked ? "#f0fdf4" : "#86efac";
    ctx.beginPath();
    ctx.arc(42, 0, docked ? 4.2 : 2, 0, Math.PI * 2);
    ctx.fill();
    if (docked) {
      ctx.fillStyle = "rgba(74, 222, 128, 0.45)";
      ctx.beginPath();
      ctx.arc(42, 0, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#4b5563";
    ctx.beginPath();
    ctx.arc(-4, -18, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, 17, 4.5, 0.15, Math.PI * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, 17, 2, 0, Math.PI * 2);
    paint(ctx, "#94a3b8", STRUCT, 1);

    const corners = [
      [-34, -16],
      [22, -16],
      [-34, 16],
      [22, 16],
    ];
    corners.forEach(([cx, cy], i) => {
      roundRect(ctx, cx - 3, cy - 3, 6, 6, 1);
      paint(ctx, "#1e293b", STRUCT, 1.2);
      if (firing) {
        ctx.fillStyle = "rgba(255,255,255,0.82)";
        ctx.beginPath();
        ctx.ellipse(cx + (i % 2 ? 10 : -10), cy, 8, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  });
  drawUnmirroredLabel(ctx, x, y + 28, CRAFT_ID, { fill: "#cbd5e1", font: "700 10px IBM Plex Mono, monospace" });
}

function drawVectors(ctx, view, state, snap) {
  const x = worldToX(snap.world.xC, view, 1);
  const y = worldToY(snap.world.yC, view, 1);
  const sx = worldToX(snap.world.xS, view, 1);
  const sy = worldToY(snap.world.yS, view, 1);
  const k = 16;
  const o = snap.observer;
  const w = snap.world;
  const vC = { x: (w.vCGx - o.vx) * k, y: (w.vCGy - o.vy) * k };
  const vS = { x: (w.vSGx - o.vx) * k, y: (w.vSGy - o.vy) * k };
  const vR = { x: w.vCSx * k, y: w.vCSy * k };
  const vCVal = w.vCGx - o.vx;
  const vSVal = w.vSGx - o.vx;
  const vRVal = w.vCSx;

  if (Math.hypot(vC.x, vC.y) > 5) drawArrow(ctx, x, y, x + vC.x, y + vC.y, TEAL, 2.5);
  drawVectorBadge(ctx, x, y - 42, `v_craft ${formatSigned(vCVal, "m/s")}`, TEAL, PILL);

  const stationTop = sy - STATION_H / 2;
  if (Math.hypot(vS.x, vS.y) > 5) drawArrow(ctx, sx, sy, sx + vS.x, sy + vS.y, STATION_VEC, 2.5);
  else {
    ctx.save();
    ctx.strokeStyle = STATION_VEC;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 10, sy);
    ctx.stroke();
    ctx.restore();
  }
  drawVectorBadge(ctx, sx, stationTop - 16, `v_station ${formatSigned(vSVal, "m/s")}`, STATION_VEC, PILL);

  const relColor = snap.captureSafe ? REL_SAFE : CRIMSON;
  drawArrow(ctx, x, y, x + vR.x, y + vR.y, relColor, 3);
  drawVectorBadge(ctx, x, y + 44, `v_rel ${formatSigned(vRVal, "m/s")}`, relColor, PILL);
  void SAFE_CAPTURE;
}

export function createDockingScene() {
  const cache = createParallaxCache();
  return {
    id: "docking",
    reset() {},
    draw(ctx, view, state) {
      const snap = snapshot(state);
      const buf = ensureCachedLayer(cache, "dock-space", view, { extraPx: OVERSCAN_PX, key: "earth-limb-v2" }, (bctx) => {
        drawStarfield(bctx, view);
        drawEarthLimb(bctx, view);
      });
      if (buf) blitCachedLayer(ctx, buf, 0, 1);
      else {
        drawStarfield(ctx, view);
        drawEarthLimb(ctx, view);
      }
      drawGrid(ctx, view);
      drawApproachCone(ctx, view, snap);
      drawStation(ctx, view, snap, state.time);
      drawCraft(ctx, view, state, snap);
      drawCenterOfMass(ctx, view, snap);
      drawVectors(ctx, view, state, snap);
      drawTelemetryCard(ctx, "Proximity · ATV-04", telemetryDocking(state, snap));
    },
  };
}

export function dockingView(canvas, state) {
  const shift = screenShift(state);
  const xStation = Number.isFinite(state.xStation0) ? state.xStation0 : STATION_X;
  return createPlanView(canvas, {
    xMin: Math.min(-12, (state.xC0 ?? 0) - 10),
    xMax: Math.max(STATION_X + 18, xStation + 18),
    yMin: -18,
    yMax: 18,
    shiftX: shift.x,
    shiftY: shift.y,
    ySign: -1,
    pad: { l: 12, r: 16, t: 10, b: 10 },
  });
}
