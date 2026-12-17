/**
 * Airport Walkway concourse for Simulation 1.4. Decorative only.
 * Galilean physics stay in lib/relative-motion.js.
 */

import { CAMERA, cameraRange } from "../../../lib/camera.js";
import { BELT, screenShift, snapshot } from "../../../lib/relative-motion.js";
import {
  blitCachedLayer,
  createParallaxCache,
  ensureCachedLayer,
  fillBleed,
  OVERSCAN_PX,
  SCENERY_INK,
  SCENERY_STROKE,
} from "../scenarios/layers.js";
import {
  AMBER,
  CRIMSON,
  HUD_SAFE_X,
  HUD_SAFE_Y,
  INK,
  REL_LAYER,
  TEAL,
  createAxisView,
  drawArrow,
  drawContactEllipse,
  drawDirectionCue,
  drawRuler,
  drawTelemetryCard,
  drawUnmirroredLabel,
  drawVectorBadge,
  hash01,
  isolateHero,
  paint,
  roundRect,
  telemetryAirport,
  worldToX,
} from "./draw.js";

export const WALKWAY_ID = "PAX-1";
export const STAFF_ID = "SEC-2";
export const TARMAC_FAR = 0.14;
export const TARMAC_NEAR = 0.28;
export const GATE_PERIOD = 26;
export const AIRPORT_CAM_PAD = 5;
export const AIRPORT_CAM_MIN_SPAN = 32;
const FAR_ALPHA = 0.48;
const NEAR_ALPHA = 0.72;
const KIOSK_W = 74;

function clamp01(t) {
  return Math.max(0, Math.min(1, t));
}

function easeInOut(t) {
  const k = clamp01(t);
  return k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
}

function wrapSpan(offset, span) {
  const width = Math.max(1, span);
  return ((offset % width) + width) % width;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Jetway/GSE/plane cycle for a gated stand. Time is seconds. */
export function gateOpsAt(time, period = GATE_PERIOD, phase = 0) {
  const span = Math.max(8, period);
  const t = wrapSpan((Number(time) || 0) + phase, span);
  const dock = 5;
  const clear = 2.5;
  const takeoff = 3.5;
  const empty = 5;
  const land = 3.5;
  const reconnect = 3.5;
  const t1 = dock;
  const t2 = t1 + clear;
  const t3 = t2 + takeoff;
  const t4 = t3 + empty;
  const t5 = t4 + land;
  if (t < t1) return { plane: "docked", planeU: 0, jetway: 1, gse: 0 };
  if (t < t2) {
    const u = easeInOut((t - t1) / clear);
    return { plane: "docked", planeU: 0, jetway: 1 - u, gse: u };
  }
  if (t < t3) return { plane: "takeoff", planeU: (t - t2) / takeoff, jetway: 0, gse: 1 };
  if (t < t4) return { plane: "gone", planeU: 1, jetway: 0, gse: 1 };
  if (t < t5) return { plane: "landing", planeU: (t - t4) / land, jetway: 0, gse: 1 };
  const u = easeInOut((t - t5) / reconnect);
  return { plane: "docked", planeU: 1, jetway: u, gse: 1 - u };
}

export function airportApparentRange(state, cameraOpts = {}) {
  const shift = screenShift(state);
  const world = snapshot(state).world;
  const mode = cameraOpts.mode || CAMERA.FIT;
  const xs = [world.xP + shift.x, world.xS + shift.x];
  if (mode === CAMERA.ORIGIN) xs.push(shift.x);
  return cameraRange(xs, {
    mode,
    pad: cameraOpts.pad ?? AIRPORT_CAM_PAD,
    minSpan: cameraOpts.minSpan ?? AIRPORT_CAM_MIN_SPAN,
    followSpan: cameraOpts.followSpan ?? AIRPORT_CAM_MIN_SPAN,
    followEdge: cameraOpts.followEdge ?? AIRPORT_CAM_PAD,
    lockLo: cameraOpts.lockLo,
    lockHi: cameraOpts.lockHi,
  });
}

function planeFlight(ops, parkedX, { dir = -1, takeoffDist = 420, climbH = 72 } = {}) {
  if (!ops || ops.plane === "gone") return { visible: false, x: parkedX, climb: 0, pitch: 0 };
  if (ops.plane === "docked") return { visible: true, x: parkedX, climb: 0, pitch: 0 };
  const sign = dir >= 0 ? 1 : -1;
  if (ops.plane === "takeoff") {
    const u = clamp01(ops.planeU);
    const roll = Math.min(1, u / 0.42);
    const air = clamp01((u - 0.42) / 0.58);
    return {
      visible: true,
      x: parkedX + sign * takeoffDist * (0.28 * easeInOut(roll) + 0.72 * air),
      climb: air * air * climbH,
      pitch: air * 0.24,
    };
  }
  const u = clamp01(ops.planeU);
  const air = Math.min(1, u / 0.58);
  const roll = clamp01((u - 0.58) / 0.42);
  const startX = parkedX - sign * takeoffDist;
  return {
    visible: true,
    x: startX + sign * takeoffDist * (0.72 * easeInOut(air) + 0.28 * roll),
    climb: (1 - air) * (1 - air) * climbH,
    pitch: (1 - air) * -0.1,
  };
}

function zones(h) {
  return {
    roof1: h * 0.12,
    glass1: h * 0.46,
    wall1: h * 0.64,
    floor1: h * 0.84,
    walk0: h * 0.7,
    walk1: h * 0.79,
    staffY: h * 0.67,
    rulerY: h * 0.9,
  };
}

function tarmacGroundY(z) {
  return z.glass1 - 6;
}

function spanX(view) {
  return { x0: -OVERSCAN_PX, x1: view.cssW + OVERSCAN_PX, w: view.cssW + OVERSCAN_PX * 2 };
}

function clipGlass(ctx, view, z, drawFn) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-OVERSCAN_PX, z.roof1, view.cssW + OVERSCAN_PX * 2, z.glass1 - z.roof1);
  ctx.clip();
  drawFn();
  ctx.restore();
}

function towerLayout(x, ground) {
  const H = 118;
  const top = ground - H;
  const roofH = 7;
  const cabH = 18;
  const deckH = 10;
  const baseH = 22;
  return {
    x,
    ground,
    H,
    top,
    roofH,
    cabH,
    deckH,
    baseH,
    shaftH: H - roofH - cabH - deckH - baseH,
    roofY: top,
    cabY: top + roofH,
    deckY: top + roofH + cabH,
    shaftY: top + roofH + cabH + deckH,
    baseY: ground - baseH,
  };
}

function drawAtcTower(ctx, x, ground) {
  const t = towerLayout(x, ground);
  roundRect(ctx, x - 26, t.baseY, 52, t.baseH, 2);
  paint(ctx, "#cbd5e1", "#64748b", 1);
  ctx.fillStyle = "#334155";
  for (let row = 0; row < 2; row += 1) {
    roundRect(ctx, x - 22, t.baseY + 4 + row * 9, 44, 5, 1);
    ctx.fill();
  }

  const waistY = t.shaftY + t.shaftH * 0.52;
  ctx.beginPath();
  ctx.moveTo(x - 13, t.shaftY);
  ctx.lineTo(x + 13, t.shaftY);
  ctx.lineTo(x + 9, waistY);
  ctx.lineTo(x + 10, t.baseY);
  ctx.lineTo(x - 10, t.baseY);
  ctx.lineTo(x - 9, waistY);
  ctx.closePath();
  paint(ctx, "#94a3b8", "#64748b", 1);
  ctx.strokeStyle = "rgba(51, 65, 85, 0.42)";
  ctx.lineWidth = 1.1;
  for (const dx of [-6, -2, 2, 6]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, t.shaftY + 2);
    ctx.lineTo(x + dx * 0.72, t.baseY);
    ctx.stroke();
  }
  ctx.fillStyle = "#64748b";
  ctx.fillRect(x + 7, t.shaftY, 9, t.shaftH);
  ctx.strokeStyle = "#475569";
  ctx.strokeRect(x + 7, t.shaftY, 9, t.shaftH);
  ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
  for (let i = 0; i < 5; i += 1) {
    const ey = t.shaftY + 8 + i * 10;
    ctx.strokeRect(x + 8.5, ey, 6, 6);
  }

  roundRect(ctx, x - 19, t.deckY, 38, t.deckH, 1);
  paint(ctx, "#475569", "#1e293b", 1);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 20, t.deckY - 1, 40, 4);
  ctx.beginPath();
  ctx.moveTo(x - 20, t.deckY + 1);
  ctx.lineTo(x + 20, t.deckY + 1);
  ctx.stroke();
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.ellipse(x - 14, t.deckY + 5, 5, 2.6, -0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 14, t.deckY + 5);
  ctx.lineTo(x - 14, t.deckY + 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + 13, t.deckY + 5, 4.2, 2.2, 0.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 19, t.cabY + t.cabH);
  ctx.lineTo(x + 19, t.cabY + t.cabH);
  ctx.lineTo(x + 24, t.cabY);
  ctx.lineTo(x - 24, t.cabY);
  ctx.closePath();
  const cabG = ctx.createLinearGradient(x, t.cabY, x, t.cabY + t.cabH);
  cabG.addColorStop(0, "#34d399");
  cabG.addColorStop(0.4, "#059669");
  cabG.addColorStop(1, "#022c22");
  paint(ctx, cabG, "#0f172a", 1.2);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i += 1) {
    const u = i / 6;
    ctx.beginPath();
    ctx.moveTo(x - 24 + 48 * u, t.cabY);
    ctx.lineTo(x - 19 + 38 * u, t.cabY + t.cabH);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(254, 240, 138, 0.42)";
  roundRect(ctx, x - 11, t.cabY + 7, 22, 6, 1);
  ctx.fill();

  roundRect(ctx, x - 27, t.roofY, 54, t.roofH, 1.5);
  paint(ctx, "#f8fafc", "#cbd5e1", 1);
  ctx.beginPath();
  ctx.arc(x, t.roofY - 1, 7, 0, Math.PI * 2);
  paint(ctx, "#e2e8f0", "#94a3b8", 1);
  ctx.strokeStyle = "rgba(100, 116, 139, 0.55)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(x, t.roofY - 1, 4.2, 0, Math.PI * 2);
  ctx.moveTo(x - 7, t.roofY - 1);
  ctx.lineTo(x + 7, t.roofY - 1);
  ctx.moveTo(x, t.roofY - 8);
  ctx.lineTo(x, t.roofY + 6);
  ctx.stroke();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + 16, t.roofY);
  ctx.lineTo(x + 16, t.roofY - 11);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 16, t.roofY - 11, 2.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(x + 19, t.roofY - 11, 1.4, 0, Math.PI * 2);
  ctx.arc(x + 13, t.roofY - 11, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(x - 20, t.roofY + 2, 2.1, 0, Math.PI * 2);
  ctx.arc(x + 22, t.roofY + 2, 2.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawAirliner(ctx, cx, groundY, { w = 195, detailed = true, dir = -1, climb = 0, pitch = 0 } = {}) {
  const fuseH = detailed ? 16 : 11;
  const fuseBottom = detailed ? -10 : -6;
  const fuseTop = fuseBottom - fuseH;
  const midY = (fuseTop + fuseBottom) / 2;
  const airborne = climb > 8;
  ctx.save();
  ctx.translate(cx, groundY - climb);
  if (dir > 0) ctx.scale(-1, 1);
  ctx.rotate(-pitch);
  ctx.translate(-w / 2, 0);

  if (detailed && !airborne) {
    drawContactEllipse(ctx, w * 0.18, 1, 8, 2);
    drawContactEllipse(ctx, w * 0.48, 1, 14, 2.4);
  }

  const wingX = w * 0.4;
  ctx.beginPath();
  ctx.moveTo(wingX + 8, midY);
  ctx.lineTo(wingX + 28, midY + 3);
  ctx.lineTo(wingX + (detailed ? 78 : 52), midY + (detailed ? 13 : 9));
  ctx.lineTo(wingX + (detailed ? 86 : 58), midY + (detailed ? 10 : 7));
  ctx.lineTo(wingX + 22, fuseTop + 4);
  ctx.closePath();
  paint(ctx, detailed ? "#cbd5e1" : "#94a3b8", "#64748b", 1);
  if (detailed) {
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(wingX + 84, midY + 11, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(wingX + 10, midY + 1, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const nacelleW = detailed ? 24 : 14;
  const nacelleH = detailed ? 11 : 7;
  const nx = wingX + (detailed ? 20 : 14);
  const ny = fuseBottom + 1;
  roundRect(ctx, nx, ny, nacelleW, nacelleH, nacelleH / 2);
  paint(ctx, "#94a3b8", "#475569", 1);
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.ellipse(nx + 1, ny + nacelleH / 2, 2.4, nacelleH * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  if (detailed) {
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.ellipse(nx + nacelleW - 2, ny + nacelleH / 2, 1.6, nacelleH * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(14, fuseTop);
  ctx.quadraticCurveTo(5, fuseTop + 1, 0, midY);
  ctx.quadraticCurveTo(5, fuseBottom - 1, 16, fuseBottom);
  ctx.lineTo(w - 30, fuseBottom);
  ctx.quadraticCurveTo(w - 14, fuseBottom, w - 8, midY + 1);
  ctx.quadraticCurveTo(w - 12, fuseTop + 2, w - 28, fuseTop);
  ctx.closePath();
  paint(ctx, detailed ? "#f8fafc" : "#e2e8f0", "#64748b", 1);
  if (detailed) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(8, midY + 1, w - 22, fuseBottom - midY + 2);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(14, fuseTop);
    ctx.quadraticCurveTo(5, fuseTop + 1, 0, midY);
    ctx.quadraticCurveTo(5, fuseBottom - 1, 16, fuseBottom);
    ctx.lineTo(w - 30, fuseBottom);
    ctx.quadraticCurveTo(w - 14, fuseBottom, w - 8, midY + 1);
    ctx.quadraticCurveTo(w - 12, fuseTop + 2, w - 28, fuseTop);
    ctx.closePath();
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.moveTo(7, fuseTop + 2);
  ctx.lineTo(22, fuseTop + 2.5);
  ctx.lineTo(20, fuseTop + 7);
  ctx.lineTo(9, fuseTop + 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(248, 250, 252, 0.35)";
  ctx.lineWidth = 0.6;
  ctx.stroke();

  const winCount = detailed ? 18 : 8;
  const win0 = detailed ? 28 : 22;
  const winGap = detailed ? (w - 86) / 17 : (w - 52) / 7;
  ctx.fillStyle = "#334155";
  for (let i = 0; i < winCount; i += 1) {
    roundRect(ctx, win0 + i * winGap, fuseTop + (detailed ? 4 : 3), detailed ? 3 : 2.4, detailed ? 4 : 3, 0.6);
    ctx.fill();
  }

  if (detailed) {
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    ctx.strokeRect(36, fuseTop + 1, 6, fuseH - 2);
    ctx.strokeRect(w - 52, fuseTop + 1, 6, fuseH - 2);
    ctx.strokeStyle = "#475569";
    ctx.strokeRect(w * 0.58, fuseBottom - 5, 11, 5);
    ctx.strokeRect(w * 0.74, fuseBottom - 5, 11, 5);
  }

  const tailH = detailed ? 24 : 14;
  ctx.beginPath();
  ctx.moveTo(w - 32, fuseTop);
  ctx.lineTo(w - 24, fuseTop - tailH);
  ctx.lineTo(w - 8, fuseTop - tailH + 3);
  ctx.lineTo(w - 12, fuseTop);
  ctx.closePath();
  paint(ctx, detailed ? "#1d4ed8" : "#64748b", detailed ? "#1e3a8a" : "#475569", 1);
  if (detailed) {
    ctx.beginPath();
    ctx.arc(w - 20, fuseTop - 12, 4.2, 0, Math.PI * 2);
    paint(ctx, "#f8fafc", "#eab308", 1.1);
    ctx.fillStyle = "#eab308";
    ctx.beginPath();
    ctx.moveTo(w - 20, fuseTop - 15.2);
    ctx.lineTo(w - 18.2, fuseTop - 9.5);
    ctx.lineTo(w - 23.4, fuseTop - 13.2);
    ctx.lineTo(w - 16.6, fuseTop - 13.2);
    ctx.lineTo(w - 21.8, fuseTop - 9.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(w - 28, midY);
  ctx.lineTo(w - 8, midY - 3);
  ctx.lineTo(w - 4, midY + 1);
  ctx.lineTo(w - 22, midY + 4);
  ctx.closePath();
  paint(ctx, "#cbd5e1", "#64748b", 1);

  if (detailed && !airborne) {
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(22, fuseBottom);
    ctx.lineTo(22, -2);
    ctx.moveTo(wingX + 18, fuseBottom);
    ctx.lineTo(wingX + 16, -2);
    ctx.moveTo(wingX + 30, fuseBottom);
    ctx.lineTo(wingX + 32, -2);
    ctx.stroke();
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.ellipse(20, -1, 2.4, 1.6, 0, 0, Math.PI * 2);
    ctx.ellipse(24, -1, 2.4, 1.6, 0, 0, Math.PI * 2);
    ctx.ellipse(wingX + 13, -1, 2.6, 1.7, 0, 0, Math.PI * 2);
    ctx.ellipse(wingX + 19, -1, 2.6, 1.7, 0, 0, Math.PI * 2);
    ctx.ellipse(wingX + 29, -1, 2.6, 1.7, 0, 0, Math.PI * 2);
    ctx.ellipse(wingX + 35, -1, 2.6, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawJetway(ctx, fromX, fromY, doorX, doorY, ground) {
  const sections = 3;
  for (let i = 0; i < sections; i += 1) {
    const t0 = i / sections;
    const t1 = (i + 1) / sections;
    const x0 = fromX + (doorX - fromX) * t0;
    const y0 = fromY + (doorY - fromY) * t0;
    const x1 = fromX + (doorX - fromX) * t1;
    const y1 = fromY + (doorY - fromY) * t1;
    const hw = 7.5 - i * 0.9;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const nx = Math.sin(ang) * hw;
    const ny = -Math.cos(ang) * hw;
    ctx.beginPath();
    ctx.moveTo(x0 - nx, y0 - ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.lineTo(x0 + nx, y0 + ny);
    ctx.closePath();
    paint(ctx, "#cbd5e1", "#475569", 1);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1;
    for (let r = 1; r < 4; r += 1) {
      const u = r / 4;
      const x = x0 + (x1 - x0) * u;
      const y = y0 + (y1 - y0) * u;
      ctx.beginPath();
      ctx.moveTo(x - nx, y - ny);
      ctx.lineTo(x + nx, y + ny);
      ctx.stroke();
    }
    ctx.fillStyle = "#bae6fd";
    roundRect(ctx, (x0 + x1) / 2 - 3.5, (y0 + y1) / 2 - 2.4, 7, 4.2, 1);
    ctx.fill();
  }
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.ellipse(doorX + 1, doorY, 3.6, 7.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  const colX = fromX + (doorX - fromX) * 0.52;
  const colY = fromY + (doorY - fromY) * 0.52;
  roundRect(ctx, colX - 5, colY, 10, ground - colY, 1);
  paint(ctx, "#334155", "#1e293b", 1);
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(colX - 7, ground - 2, 3.4, 0, Math.PI * 2);
  ctx.arc(colX + 7, ground - 2, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBeltLoader(ctx, x, ground) {
  roundRect(ctx, x, ground - 14, 34, 11, 2);
  paint(ctx, "#eab308", "#1e293b", 1);
  ctx.fillStyle = "#64748b";
  ctx.fillRect(x + 2, ground - 13, 10, 6);
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(x + 8, ground - 3, 3.1, 0, Math.PI * 2);
  ctx.arc(x + 26, ground - 3, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x + 28, ground - 12);
  ctx.lineTo(x + 52, ground - 30);
  ctx.stroke();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 29, ground - 13);
  ctx.lineTo(x + 51, ground - 29);
  ctx.stroke();
  const bags = ["#dc2626", "#2563eb", "#f97316"];
  bags.forEach((color, i) => {
    const u = 0.18 + i * 0.3;
    const bx = x + 28 + 24 * u;
    const by = ground - 12 - 18 * u;
    roundRect(ctx, bx - 3, by - 5, 7, 5, 1);
    paint(ctx, color, "#1e293b", 0.8);
  });
}

function drawFollowMe(ctx, x, ground) {
  roundRect(ctx, x, ground - 11, 22, 9, 2);
  paint(ctx, "#facc15", "#1e293b", 1);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x + 1, ground - 8, 20, 3);
  ctx.fillStyle = "#f8fafc";
  roundRect(ctx, x + 12, ground - 10, 8, 5, 1);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(x + 6, ground - 2, 2.3, 0, Math.PI * 2);
  ctx.arc(x + 17, ground - 2, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.arc(x + 3, ground - 12, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawCateringTruck(ctx, x, ground) {
  roundRect(ctx, x, ground - 22, 36, 18, 2);
  paint(ctx, "#f8fafc", "#334155", 1);
  ctx.fillStyle = "#0ea5e9";
  ctx.fillRect(x, ground - 8, 36, 4);
  roundRect(ctx, x + 24, ground - 14, 11, 8, 1);
  paint(ctx, "#7dd3fc", "#334155", 1);
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(x + 8, ground - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(x + 28, ground - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPedestrian(ctx, x, footY, { facing = 1, bag = false, fill = "#334155", phase = 0 } = {}) {
  const swing = Math.sin(phase) * 5;
  ctx.save();
  ctx.translate(x, footY);
  ctx.scale(facing, 1);
  ctx.translate(-x, -footY);
  ctx.strokeStyle = SCENERY_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 2.6, footY - 12);
  ctx.lineTo(x - 3.6, footY - swing * 0.12);
  ctx.moveTo(x + 2.6, footY - 12);
  ctx.lineTo(x + 4, footY + swing * 0.12);
  ctx.stroke();
  roundRect(ctx, x - 5.5, footY - 20, 11, 10, 2);
  paint(ctx, fill, SCENERY_INK, 1.1);
  ctx.beginPath();
  ctx.arc(x, footY - 24, 3.3, 0, Math.PI * 2);
  paint(ctx, "#e4b894", SCENERY_INK, 0.9);
  if (bag) {
    roundRect(ctx, x - 13, footY - 12, 7, 11, 1.2);
    paint(ctx, "#e2e8f0", SCENERY_INK, 1);
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.arc(x - 11.2, footY, 1.3, 0, Math.PI * 2);
    ctx.arc(x - 7.6, footY, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = SCENERY_INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 6, footY - 14);
    ctx.lineTo(x - 10, footY - 11);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTugAndCarts(ctx, x, ground) {
  roundRect(ctx, x, ground - 14, 24, 11, 2);
  paint(ctx, "#f8fafc", "#334155", 1);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(x, ground - 7, 24, 4);
  ctx.fillStyle = "#7dd3fc";
  roundRect(ctx, x + 3, ground - 13, 9, 5, 1);
  ctx.fill();
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.arc(x + 12, ground - 15.5, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(x + 6, ground - 2.2, 2.4, 0, Math.PI * 2);
  ctx.arc(x + 18, ground - 2.2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 24, ground - 6);
  ctx.lineTo(x + 28, ground - 6);
  ctx.stroke();

  const bagColors = ["#dc2626", "#1d4ed8", "#0d9488", "#f59e0b", "#475569"];
  for (let c = 0; c < 2; c += 1) {
    const cx = x + 28 + c * 32;
    roundRect(ctx, cx, ground - 14, 28, 12, 1);
    paint(ctx, "#64748b", "#334155", 1);
    ctx.strokeStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(cx, ground - 6);
    ctx.lineTo(cx - 4, ground - 6);
    ctx.stroke();
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(cx + 5, ground - 2, 2, 0, Math.PI * 2);
    ctx.arc(cx + 23, ground - 2, 2, 0, Math.PI * 2);
    ctx.fill();
    for (let b = 0; b < 6; b += 1) {
      const col = b % 3;
      const row = Math.floor(b / 3);
      roundRect(ctx, cx + 3 + col * 8, ground - 8 - row * 6, 7, 5, 1);
      paint(ctx, bagColors[(b + c) % bagColors.length], "#1e293b", 0.7);
    }
  }
}

function drawSkyApron(ctx, view, z) {
  const g = ctx.createLinearGradient(0, z.roof1, 0, z.glass1);
  g.addColorStop(0, "#7dd3fc");
  g.addColorStop(0.42, "#bae6fd");
  g.addColorStop(1, "#e0f2fe");
  ctx.fillStyle = g;
  fillBleed(ctx, view, z.roof1, z.glass1 - z.roof1);

  const tarmacTop = z.glass1 - (z.glass1 - z.roof1) * 0.4;
  const tg = ctx.createLinearGradient(0, tarmacTop, 0, z.glass1);
  tg.addColorStop(0, "#94a3b8");
  tg.addColorStop(1, "#64748b");
  ctx.fillStyle = tg;
  fillBleed(ctx, view, tarmacTop, z.glass1 - tarmacTop);

  ctx.save();
  ctx.strokeStyle = "rgba(248, 250, 252, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, z.glass1 - 16);
  ctx.lineTo(view.cssW + OVERSCAN_PX, z.glass1 - 16);
  ctx.stroke();
  ctx.setLineDash([6, 14]);
  ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, z.glass1 - 28);
  ctx.lineTo(view.cssW + OVERSCAN_PX, z.glass1 - 28);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.ellipse(-OVERSCAN_PX + 70 + i * 190, z.roof1 + 18 + hash01(i) * 16, 42 + hash01(i + 3) * 18, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFarLayer(ctx, view, z) {
  clipGlass(ctx, view, z, () => {
    drawSkyApron(ctx, view, z);
    const ground = tarmacGroundY(z);
    ctx.save();
    ctx.globalAlpha = FAR_ALPHA;
    drawAtcTower(ctx, view.cssW * 0.28, ground);
    ctx.restore();
  });
}

function drawJetwayStand(ctx, fromX, fromY, doorX, doorY, ground, connect) {
  const parkedX = fromX + 22;
  const parkedY = fromY + 10;
  const x1 = lerp(parkedX, doorX, connect);
  const y1 = lerp(parkedY, doorY, connect);
  if (connect < 0.02 && connect > 0) {
    /* still draw a stub */
  }
  drawJetway(ctx, fromX, fromY, x1, y1, ground);
}

function drawFarOps(ctx, view, z, time) {
  clipGlass(ctx, view, z, () => {
    const ground = tarmacGroundY(z);
    const farApronY = z.roof1 + (z.glass1 - z.roof1) * 0.52;
    const taxiX = Math.max(view.cssW * 0.44, HUD_SAFE_X + 160);
    const farOps = gateOpsAt(time, GATE_PERIOD, 9);
    const farFlight = planeFlight(farOps, taxiX, { dir: 1, takeoffDist: 360, climbH: 48 });
    ctx.save();
    ctx.globalAlpha = 0.55;
    if (farFlight.visible) {
      drawAirliner(ctx, farFlight.x, farApronY, {
        w: 115,
        detailed: false,
        dir: 1,
        climb: farFlight.climb,
        pitch: farFlight.pitch,
      });
    }
    const farFromX = taxiX - 64;
    const farDoorX = taxiX - 28;
    drawJetwayStand(ctx, farFromX, farApronY - 16, farDoorX, farApronY - 8, farApronY, farOps.jetway);
    const farLoader = lerp(taxiX + 40, view.cssW + 70, farOps.gse);
    drawBeltLoader(ctx, farLoader, farApronY);
    ctx.restore();

    const flyOps = gateOpsAt(time, 22, 4);
    const flyPark = view.cssW * 0.82;
    const fly = planeFlight(flyOps, flyPark, { dir: 1, takeoffDist: 520, climbH: 86 });
    if (fly.visible) {
      ctx.save();
      ctx.globalAlpha = 0.48;
      drawAirliner(ctx, fly.x, ground - 18, {
        w: 115,
        detailed: false,
        dir: 1,
        climb: fly.climb + 22,
        pitch: fly.pitch + 0.08,
      });
      ctx.restore();
    }

    const span = view.cssW + 240;
    drawFollowMe(ctx, wrapSpan(time * 42 + 30, span) - 80, farApronY + 10);
    drawCateringTruck(ctx, wrapSpan(-time * 28 + 160, span) - 80, farApronY + 18);
    drawTugAndCarts(ctx, wrapSpan(time * 22 + 300, span) - 80, farApronY + 6);
  });
}

function drawNearOps(ctx, view, z, time) {
  clipGlass(ctx, view, z, () => {
    const ground = tarmacGroundY(z);
    const doorX = view.cssW * 0.59;
    const planeW = 195;
    const planeCx = doorX - 40 + planeW / 2;
    const doorY = ground - 20;
    const ops = gateOpsAt(time);
    const flight = planeFlight(ops, planeCx, { dir: -1, takeoffDist: 460, climbH: 78 });
    if (flight.visible) {
      drawAirliner(ctx, flight.x, ground, {
        w: planeW,
        detailed: true,
        dir: -1,
        climb: flight.climb,
        pitch: flight.pitch,
      });
    }
    const fromX = view.cssW * 0.52;
    const fromY = z.glass1 - 2;
    drawJetwayStand(ctx, fromX, fromY, doorX, doorY, ground, ops.jetway);
    drawBeltLoader(ctx, lerp(view.cssW * 0.73, view.cssW + 110, ops.gse), ground);
    drawTugAndCarts(ctx, lerp(view.cssW * 0.79, view.cssW + 170, ops.gse), ground);
    const leftSpan = Math.max(160, view.cssW * 0.46) + 80;
    drawFollowMe(ctx, wrapSpan(time * 34 + 20, leftSpan) - 50, ground);
    drawCateringTruck(ctx, wrapSpan(-time * 20 + 90, leftSpan) - 50, ground);
  });
}

function drawCurtainWall(ctx, view, z) {
  ctx.save();
  ctx.fillStyle = "rgba(186, 230, 253, 0.16)";
  fillBleed(ctx, view, z.roof1, z.glass1 - z.roof1);
  ctx.strokeStyle = "rgba(71, 85, 105, 0.58)";
  ctx.lineWidth = 2.5;
  for (let x = -OVERSCAN_PX; x < view.cssW + OVERSCAN_PX; x += 85) {
    ctx.beginPath();
    ctx.moveTo(x, z.roof1);
    ctx.lineTo(x, z.glass1);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, (z.roof1 + z.glass1) / 2);
  ctx.lineTo(view.cssW + OVERSCAN_PX, (z.roof1 + z.glass1) / 2);
  ctx.stroke();
  ctx.fillStyle = "#94a3b8";
  fillBleed(ctx, view, z.glass1 - 4, 4);
  ctx.restore();
}

function drawLiveBeacons(ctx, view, z, dxFar, time) {
  const x = view.cssW * 0.28 + dxFar;
  const t = towerLayout(x, tarmacGroundY(z));
  const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 7.2));
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#ef4444";
  ctx.shadowColor = "#ef4444";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(t.x - 20, t.roofY + 2, 2.3, 0, Math.PI * 2);
  ctx.arc(t.x + 22, t.roofY + 2, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoof(ctx, view, z) {
  const { x0, w } = spanX(view);
  ctx.fillStyle = "#262f38";
  ctx.fillRect(x0, 0, w, z.roof1);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.6;
  for (let i = -2; i < 18; i += 1) {
    const x = i * 92 - 40;
    ctx.beginPath();
    ctx.moveTo(x, 2);
    ctx.lineTo(x + 46, z.roof1 - 2);
    ctx.lineTo(x + 92, 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#f8fafc";
  for (let i = 0; i < 12; i += 1) {
    const x = -OVERSCAN_PX + 70 + i * 130;
    roundRect(ctx, x, 6, 54, 5, 2);
    ctx.fill();
  }
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const signX = Math.max(HUD_SAFE_X + 8, view.cssW * 0.42);
  roundRect(ctx, signX, 10, 148, 18, 3);
  paint(ctx, "#facc15", "#0f172a", 1.2);
  ctx.fillStyle = "#0f172a";
  ctx.fillText("GATES B1–B24  →", signX + 8, 19);
}

function drawKiosk(ctx, x, wall1) {
  const w = KIOSK_W;
  const h = 46;
  const y = wall1 - h;
  roundRect(ctx, x, y + 16, w, h - 16, 4);
  paint(ctx, "#9a3412", SCENERY_INK, SCENERY_STROKE);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 16);
  ctx.lineTo(x + w + 5, y + 16);
  ctx.lineTo(x + w - 1, y + 3);
  ctx.lineTo(x + 1, y + 3);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? "#78350f" : "#d97706";
    ctx.fillRect(x - 6 + i * 8, y, 8, 18);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 16);
  ctx.lineTo(x + w + 5, y + 16);
  ctx.lineTo(x + w - 1, y + 3);
  ctx.lineTo(x + 1, y + 3);
  ctx.closePath();
  ctx.strokeStyle = SCENERY_INK;
  ctx.lineWidth = SCENERY_STROKE;
  ctx.stroke();
  roundRect(ctx, x + 6, y + 20, 24, 18, 2);
  paint(ctx, "#bae6fd", "#334155", 1);
  ctx.fillStyle = "#fbbf24";
  roundRect(ctx, x + 9, y + 28, 7, 5, 1);
  ctx.fill();
  ctx.fillStyle = "#f97316";
  roundRect(ctx, x + 18, y + 27, 8, 6, 1);
  ctx.fill();
  roundRect(ctx, x + 34, y + 18, 18, 20, 2);
  paint(ctx, "#475569", "#1e293b", 1);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x + 38, y + 22, 10, 5);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 43, y + 27);
  ctx.lineTo(x + 43, y + 34);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  roundRect(ctx, x + 56, y + 28, 7, 8, 1);
  ctx.fill();
  ctx.strokeStyle = SCENERY_INK;
  ctx.strokeRect(x + 56, y + 28, 7, 8);
  roundRect(ctx, x + 12, y - 14, 50, 15, 3);
  paint(ctx, "#1e293b", "#0f172a", 1);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("COFFEE", x + 37, y - 6);
}

function drawFids(ctx, x, wall1) {
  roundRect(ctx, x, wall1 - 46, 154, 38, 5);
  paint(ctx, "#0f172a", "#1e293b", 1.2);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.fillStyle = "#fbbf24";
  ctx.fillText("FLT 104  |  GATE B12", x + 10, wall1 - 33);
  ctx.fillStyle = "#4ade80";
  ctx.fillText("BOARDING  ·  ON TIME", x + 10, wall1 - 18);
}

function drawGatePodium(ctx, x, wall1) {
  roundRect(ctx, x + 20, wall1 - 78, 32, 40, 3);
  paint(ctx, "#0f172a", "#1e293b", 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 8px IBM Plex Mono, monospace";
  ctx.fillStyle = "#38bdf8";
  ctx.fillText("GATE", x + 36, wall1 - 64);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 12px IBM Plex Mono, monospace";
  ctx.fillText("B12", x + 36, wall1 - 50);
  roundRect(ctx, x, wall1 - 36, 72, 36, 3);
  paint(ctx, "#1e3a5f", SCENERY_INK, SCENERY_STROKE);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x - 2, wall1 - 40, 76, 6);
  ctx.strokeStyle = SCENERY_INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 2, wall1 - 40, 76, 6);
  const ax = x + 12;
  const ay = wall1 - 40;
  ctx.fillStyle = "#e4b894";
  ctx.beginPath();
  ctx.arc(ax, ay - 22, 3.6, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, ax - 6, ay - 18, 12, 16, 2);
  paint(ctx, "#1e3a8a", SCENERY_INK, 1);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(ax - 6, ay - 16, 12, 4);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(ax - 5, ay - 12, 10, 3);
}

function drawWall(ctx, view, z) {
  ctx.fillStyle = "#e2e8f0";
  fillBleed(ctx, view, z.glass1, z.wall1 - z.glass1 - 24);
  ctx.fillStyle = "#94a3b8";
  fillBleed(ctx, view, z.wall1 - 24, 24);
  ctx.fillStyle = "#334155";
  fillBleed(ctx, view, z.wall1 - 4, 4);
}

function drawConcourseWalkers(ctx, view, z, time) {
  const y = z.wall1;
  const span = view.cssW + 280;
  const people = [
    { seed: 0.12, speed: 26, bag: true, fill: "#1e3a8a" },
    { seed: 0.31, speed: -22, bag: false, fill: "#9a3412" },
    { seed: 0.48, speed: 18, bag: true, fill: "#334155" },
    { seed: 0.63, speed: -16, bag: false, fill: "#0f766e" },
    { seed: 0.79, speed: 21, bag: true, fill: "#7c2d12" },
    { seed: 0.91, speed: -19, bag: false, fill: "#1e3a5f" },
  ];
  people.forEach((p, i) => {
    const x = wrapSpan(time * p.speed + p.seed * span, span) - 100;
    const facing = p.speed >= 0 ? 1 : -1;
    drawPedestrian(ctx, x, y, {
      facing,
      bag: p.bag,
      fill: p.fill,
      phase: time * 5.2 + i,
    });
  });
}

function drawConcourseSet(ctx, view, z) {
  const kioskX = view.cssW * 0.16;
  if (kioskX + KIOSK_W < HUD_SAFE_X || z.wall1 > HUD_SAFE_Y) {
    drawKiosk(ctx, kioskX, z.wall1);
  }
  drawFids(ctx, view.cssW * 0.41, z.wall1);
  const gateX = view.cssW * 0.6;
  drawGatePodium(ctx, gateX, z.wall1);
  for (let row = 0; row < 2; row += 1) {
    for (let c = 0; c < 3; c += 1) {
      const cx = gateX + 84 + c * 22;
      const cy = z.wall1 - 8 - row * 16;
      roundRect(ctx, cx, cy - 10, 16, 10, 2);
      paint(ctx, "#64748b", SCENERY_INK, 1);
      if (row === 1 || c < 2) {
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.arc(cx + 8, cy - 16, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  roundRect(ctx, gateX + 154, z.wall1 - 14, 10, 12, 2);
  paint(ctx, "#94a3b8", SCENERY_INK, 1);
}

function drawFloor(ctx, view, z, state, snap) {
  ctx.fillStyle = "#cbd5e1";
  fillBleed(ctx, view, z.wall1, z.floor1 - z.wall1);
  ctx.strokeStyle = "rgba(71, 85, 105, 0.16)";
  ctx.lineWidth = 1;
  for (let x = Math.floor(view.min) - 4; x <= view.max + 4; x += 2) {
    const px = worldToX(x, view, 1);
    ctx.beginPath();
    ctx.moveTo(px, z.wall1);
    ctx.lineTo(px, z.floor1);
    ctx.stroke();
  }
  const belt0 = worldToX(BELT.x0, view, 1);
  const belt1 = worldToX(BELT.x1, view, 1);
  const beltW = belt1 - belt0;
  roundRect(ctx, belt0 - 6, z.walk0, beltW + 12, z.walk1 - z.walk0, 4);
  paint(ctx, "#94a3b8", "#334155", 1.5);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(belt0 - 4, z.walk0 + 2, 8, z.walk1 - z.walk0 - 4);
  ctx.fillRect(belt1 - 4, z.walk0 + 2, 8, z.walk1 - z.walk0 - 4);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(belt0 + 6, z.walk0 + 5, beltW - 12, z.walk1 - z.walk0 - 10);
  const vBelt = state.vWG - snap.observer.vx;
  const chev = ((vBelt * state.time * view.scale) % 18 + 18) % 18;
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  for (let x = belt0 + 10 - chev; x < belt1 - 8; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, z.walk0 + 8);
    ctx.lineTo(x + 7, (z.walk0 + z.walk1) / 2);
    ctx.lineTo(x, z.walk1 - 8);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
  ctx.fillRect(belt0, z.walk0 - 16, beltW, 16);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(belt0, z.walk0 - 19, beltW, 3);
  const labelY = z.walk1 + 11;
  ctx.fillStyle = "#1e293b";
  const tickStep = view.max - view.min > 55 ? 10 : 5;
  const tick0 = Math.ceil(view.min / tickStep) * tickStep;
  for (let mark = tick0; mark <= view.max + 0.01; mark += tickStep) {
    const px = worldToX(mark, view, 1);
    ctx.fillRect(px - 0.75, z.walk1 + 1, 1.5, 6);
    drawUnmirroredLabel(ctx, px, labelY, `${mark} m`, {
      fill: "#1e293b",
      font: "700 9.5px IBM Plex Mono, monospace",
    });
  }
  ctx.fillStyle = "#334155";
  fillBleed(ctx, view, z.floor1, 6);
  ctx.fillStyle = "#262f38";
  fillBleed(ctx, view, z.floor1 + 6, view.cssH - z.floor1 - 6);
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, z.rulerY, view.cssW, 22);
  drawRuler(ctx, view, z.rulerY + 2, { min: Math.ceil(view.min), max: Math.floor(view.max), step: tickStep, color: "#0f172a" });
  const origin = worldToX(0, view, 1);
  ctx.save();
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(origin, z.walk0);
  ctx.lineTo(origin, z.rulerY);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#eab308";
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("x₀", origin, z.rulerY - 4);
}

function walkPhase(v, t) {
  return t * Math.abs(v) * 2.4;
}

function drawTraveler(ctx, x, footY, state, facing) {
  const h = 32;
  const phase = walkPhase(state.vPW, state.time);
  const swing = Math.sin(phase) * 7 * Math.min(1, Math.abs(state.vPW) / 1.2);
  isolateHero(ctx, () => {
    drawContactEllipse(ctx, x, footY + 1, 11, 2.6);
    ctx.save();
    ctx.translate(x, footY);
    ctx.scale(facing, 1);
    ctx.translate(-x, -footY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 3, footY - 14);
    ctx.lineTo(x - 5, footY - swing * 0.15);
    ctx.moveTo(x + 3, footY - 14);
    ctx.lineTo(x + 6, footY + swing * 0.15);
    ctx.stroke();
    roundRect(ctx, x - 9, footY - 4, 8, 4, 1.5);
    paint(ctx, "#1e293b", INK, 1.2);
    roundRect(ctx, x + 1, footY - 4, 8, 4, 1.5);
    paint(ctx, "#1e293b", INK, 1.2);
    roundRect(ctx, x - 7, footY - 22, 14, 12, 3);
    paint(ctx, "#1e3a8a", INK, 2.2);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - 6, footY - 14, 12, 8);
    ctx.beginPath();
    ctx.arc(x, footY - 26, 4.4, 0, Math.PI * 2);
    paint(ctx, "#e4b894", INK, 1.6);
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.ellipse(x, footY - 28, 4.6, 2.4, 0, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 6, footY - 20);
    ctx.lineTo(x + 11, footY - 12 - swing * 0.2);
    ctx.stroke();
    roundRect(ctx, x - 22, footY - 16, 12, 16, 2);
    paint(ctx, "#e2e8f0", INK, 1.6);
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.arc(x - 19, footY, 1.8, 0, Math.PI * 2);
    ctx.arc(x - 13, footY, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  drawUnmirroredLabel(ctx, x, footY - h - 6, WALKWAY_ID, { fill: "#0f172a", font: "700 9px IBM Plex Mono, monospace" });
}

function drawStaff(ctx, x, footY, state) {
  const phase = walkPhase(state.vOG, state.time);
  const swing = Math.sin(phase) * 5;
  const facing = state.vOG >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(x, footY);
  ctx.scale(facing, 1);
  ctx.translate(-x, -footY);
  ctx.strokeStyle = SCENERY_INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 3, footY - 12);
  ctx.lineTo(x - 4, footY - swing * 0.1);
  ctx.moveTo(x + 3, footY - 12);
  ctx.lineTo(x + 5, footY + swing * 0.1);
  ctx.stroke();
  roundRect(ctx, x - 6, footY - 20, 12, 10, 3);
  paint(ctx, "#facc15", SCENERY_INK, 1.25);
  ctx.fillStyle = "#1e3a5f";
  ctx.fillRect(x - 6, footY - 14, 12, 8);
  ctx.beginPath();
  ctx.arc(x, footY - 24, 3.6, 0, Math.PI * 2);
  paint(ctx, "#e4b894", SCENERY_INK, 1);
  ctx.restore();
  drawUnmirroredLabel(ctx, x, footY - 32, STAFF_ID, { fill: "#334155", font: "700 8px IBM Plex Mono, monospace" });
}

function drawVectorChain(ctx, x, headY, state) {
  const px = (v) => Math.max(-110, Math.min(110, v * 16));
  const v1 = px(state.vPW);
  const v2 = px(state.vWG);
  const v3 = px(state.vPW + state.vWG);
  const y1 = headY - 8;
  const y2 = headY - 26;
  const y3 = headY - 44;
  const badge = { fill: "#f8fafc" };
  if (Math.abs(v1) > 4) {
    drawArrow(ctx, x, y1, x + v1, y1, TEAL, 2.5);
    drawVectorBadge(ctx, x + v1 / 2, y1 - 10, "v_PW", TEAL, badge);
  }
  const start2 = x + v1;
  if (Math.abs(v2) > 4) {
    drawArrow(ctx, start2, y2, start2 + v2, y2, AMBER, 2.5);
    drawVectorBadge(ctx, start2 + v2 / 2, y2 - 10, "v_WG", AMBER, badge);
  }
  if (Math.abs(v3) > 4) {
    drawArrow(ctx, x, y3, x + v3, y3, CRIMSON, 3);
    drawVectorBadge(ctx, x + v3 / 2, y3 - 10, "v_PG", CRIMSON, badge);
  }
}

export function createAirportScene() {
  const cache = createParallaxCache();
  let clock = 0;
  let lastMs = 0;
  function ambientTime() {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (lastMs) clock += Math.min(0.05, (now - lastMs) / 1000);
    lastMs = now;
    return clock;
  }
  return {
    id: "airport",
    reset() {
      clock = 0;
      lastMs = 0;
    },
    draw(ctx, view, state) {
      const z = zones(view.cssH);
      const snap = snapshot(state);
      const time = ambientTime();
      const farBuf = ensureCachedLayer(cache, "airport-far", view, { blur: 0.35, extraPx: OVERSCAN_PX, key: "tarmac-far-v5" }, (bctx) => {
        drawFarLayer(bctx, view, z);
      });
      const midBuf = ensureCachedLayer(cache, "airport-wall", view, { saturate: 0.8, extraPx: OVERSCAN_PX, key: "wall-fill-v1" }, (bctx) => {
        drawWall(bctx, view, z);
      });
      const dxFar = (view.originX - view.parallaxEntityX) * TARMAC_FAR;
      const dxNear = (view.originX - view.parallaxEntityX) * TARMAC_NEAR;
      const dxMid = (view.originX - view.parallaxEntityX) * REL_LAYER.MID;
      if (farBuf) blitCachedLayer(ctx, farBuf, dxFar, 1);
      else {
        ctx.save();
        ctx.translate(dxFar, 0);
        drawFarLayer(ctx, view, z);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(dxFar, 0);
      drawFarOps(ctx, view, z, time);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha *= NEAR_ALPHA;
      ctx.translate(dxNear, 0);
      drawNearOps(ctx, view, z, time);
      ctx.restore();
      drawLiveBeacons(ctx, view, z, dxFar, time);
      drawRoof(ctx, view, z);
      ctx.save();
      ctx.translate(dxMid, 0);
      drawCurtainWall(ctx, view, z);
      ctx.restore();
      if (midBuf) blitCachedLayer(ctx, midBuf, dxMid, 1);
      else {
        ctx.save();
        ctx.translate(dxMid, 0);
        drawWall(ctx, view, z);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(dxMid, 0);
      drawConcourseWalkers(ctx, view, z, time);
      drawConcourseSet(ctx, view, z);
      ctx.restore();
      drawFloor(ctx, view, z, state, snap);
      const staffX = worldToX(snap.world.xS, view, 1);
      drawStaff(ctx, staffX, z.staffY, state);
      const paxX = worldToX(snap.world.xP, view, 1);
      const beltY = z.walk1 - 2;
      const facing = state.vPW + state.vWG >= 0 ? 1 : -1;
      drawTraveler(ctx, paxX, beltY, state, facing);
      const kioskRight = view.cssW * 0.16 + dxMid + KIOSK_W + 14;
      const chainX = Math.max(paxX + 22, HUD_SAFE_X + 18, kioskRight);
      drawVectorChain(ctx, chainX, Math.min(z.wall1 - 18, beltY - 58), state);
      if (view.cssH * 0.08 > 20) drawDirectionCue(ctx, Math.max(z.roof1 + 16, 28));
      drawTelemetryCard(ctx, "Concourse · PAX-1", telemetryAirport(state, snap));
    },
  };
}

export function airportView(canvas, state, cameraOpts = {}) {
  const shift = screenShift(state);
  const range = airportApparentRange(state, cameraOpts);
  return createAxisView(canvas, {
    min: range.lo,
    max: range.hi,
    shiftX: shift.x,
    pad: { l: 36, r: 40, t: 8, b: 8 },
  });
}
