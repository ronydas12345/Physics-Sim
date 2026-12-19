/**
 * Shared 1.3 scenario drawing: 70 px runoff, telemetry safe zone, motion-diagram strip.
 * Physics state stays in lib/kinematics1d.js.
 */

import { CAMERA, cameraRange } from "../../../lib/camera.js";
import {
  DIAGRAM_DT,
  diagramLanes,
  formatSigned,
  formatUnsigned,
  motionDiagramSamples,
  signedForDisplay,
} from "../../../lib/kinematics1d.js";
import { isSceneHudOpen } from "../platform/scene-hud.js";
import { OVERSCAN_PX, fillBleed } from "../scenarios/layers.js";

export const INK = "#0f172a";
export const DISP = "#c45c26";
export const VEL = "#0d9488";
export const ACC = "#b45309";
export const ORIGIN = "#b0892e";
export const DOT_A = "#f97316";
export const DOT_B = "#2563eb";
export const RLAYER = Object.freeze({ SKY: 0.08, MID: 0.22, NEAR: 0.45, FORE: 0 });
export const RAMP = 6;
export const TRACK_MARGIN = 70;
export const TELEMETRY = Object.freeze({ x: 16, y: 14, w: 214, h: 141 });
export const DIR_CUE_X = 242;

export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  const x0 = w < 0 ? x + w : x;
  const y0 = h < 0 ? y + h : y;
  const bw = Math.abs(w);
  const bh = Math.abs(h);
  ctx.beginPath();
  ctx.moveTo(x0 + rad, y0);
  ctx.arcTo(x0 + bw, y0, x0 + bw, y0 + bh, rad);
  ctx.arcTo(x0 + bw, y0 + bh, x0, y0 + bh, rad);
  ctx.arcTo(x0, y0 + bh, x0, y0, rad);
  ctx.arcTo(x0, y0, x0 + bw, y0, rad);
  ctx.closePath();
}

export function paint(ctx, fill, stroke = INK, width = 1.5) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fill();
  ctx.stroke();
}

export function worldToX(world, view) {
  return view.originX + world * view.scale;
}

export function xToWorld(px, view) {
  return (px - view.originX) / view.scale;
}

export function createScenarioView(canvas, followX, cameraOpts = {}) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const { viewPad, ...rangeOpts } = cameraOpts;
  const pad = { l: TRACK_MARGIN, r: TRACK_MARGIN, t: 12, b: 36, ...viewPad };
  const range = cameraRange([followX], {
    mode: CAMERA.ORIGIN,
    pad: 2,
    minSpan: 50,
    followSpan: 36,
    followEdge: 4,
    ...rangeOpts,
  });
  const min = range.lo;
  const max = range.hi;
  const plotW = cssW - pad.l - pad.r;
  const scale = plotW / Math.max(max - min, 1);
  const originX = pad.l + (0 - min) * scale;
  const floorY = cssH * 0.72;
  return { cssW, cssH, dpr, pad, scale, originX, floorY, min, max };
}

export function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawArrow(ctx, x1, y1, x2, y2, color, width = 3) {
  const ang = Math.atan2(y2 - y1, x2 - y1);
  const head = 8;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.4), y2 - head * Math.sin(ang - 0.4));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.4), y2 - head * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

export function drawSky(ctx, view, world) {
  const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
  g.addColorStop(0, world.skyTop);
  g.addColorStop(1, world.skyBottom);
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, view.cssH);
  ctx.fillStyle = "rgba(219, 232, 244, 0.35)";
  fillBleed(ctx, view, 0, view.cssH * 0.42);
}

export function drawCirrus(ctx, view, t = 0) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#f8fafc";
  for (let i = 0; i < 6; i += 1) {
    const x = -OVERSCAN_PX + ((hash01(i + 2) * (view.cssW + OVERSCAN_PX * 2) + t * 0.008 * (i + 1)) % (view.cssW + OVERSCAN_PX * 2));
    const y = 18 + hash01(i + 9) * 46;
    ctx.beginPath();
    ctx.ellipse(x, y, 46 + hash01(i) * 30, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawContactShadow(ctx, x, y, rx = 18, ry = 3.5) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.38)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawStationPill(ctx, x, y, lines, { dark = false } = {}) {
  const text = Array.isArray(lines) ? lines : [lines];
  ctx.save();
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = Math.max(36, ...text.map((line) => ctx.measureText(line).width)) + 14;
  const h = text.length * 12 + 8;
  roundRect(ctx, x - w / 2, y - h, w, h, 5);
  paint(ctx, dark ? "rgba(15,23,42,0.88)" : "rgba(248,250,252,0.94)", "rgba(15,23,42,0.28)", 1);
  ctx.fillStyle = dark ? "#f1f5f9" : "#1e293b";
  text.forEach((line, i) => ctx.fillText(line, x, y - h + 8 + i * 12));
  ctx.restore();
}

export function drawRuler(ctx, view, y, { dark = true, step = 5, edgeToEdge = false, font, width, inset = 0 } = {}) {
  ctx.save();
  ctx.strokeStyle = edgeToEdge ? "#f1f5f9" : dark ? "rgba(241,245,249,0.55)" : "rgba(30,41,59,0.45)";
  ctx.fillStyle = dark ? "#f1f5f9" : "#1e293b";
  ctx.lineWidth = width ?? (edgeToEdge ? 1.5 : 1.2);
  const x0 = edgeToEdge ? inset : view.pad.l;
  const x1 = edgeToEdge ? view.cssW - inset : view.cssW - view.pad.r;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.font = font || (edgeToEdge ? "700 11px IBM Plex Mono, monospace" : "600 10px IBM Plex Mono, monospace");
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const lo = Math.ceil(view.min);
  const hi = Math.floor(view.max);
  for (let x = lo; x <= hi; x += 1) {
    const px = worldToX(x, view);
    const major = x % step === 0;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + (major ? 8 : 3));
    ctx.stroke();
    if (major) ctx.fillText(`${x}`, px, y + 10);
  }
  ctx.restore();
}

export function drawOriginPin(ctx, view, rulerY, { lift = 0 } = {}) {
  const x = worldToX(0, view);
  const y = rulerY - lift;
  ctx.save();
  ctx.fillStyle = ORIGIN;
  ctx.beginPath();
  ctx.moveTo(x, y - 10);
  ctx.lineTo(x + 5, y);
  ctx.lineTo(x - 5, y);
  ctx.closePath();
  ctx.fill();
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = ORIGIN;
  ctx.fillText("x₀", x, y + 2);
  ctx.restore();
}

export function drawDirectionCue(ctx, y = 28, { pill = false, fill } = {}) {
  ctx.save();
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const label = "West ← 0 → East";
  if (pill) {
    const w = ctx.measureText(label).width + 16;
    roundRect(ctx, DIR_CUE_X - 8, y - 10, w, 20, 8);
    paint(ctx, "rgba(248,250,252,0.94)", "rgba(15,23,42,0.22)", 1);
    ctx.fillStyle = "#1e293b";
  } else {
    ctx.fillStyle = fill || "rgba(30, 41, 59, 0.78)";
  }
  ctx.fillText(label, DIR_CUE_X, y);
  ctx.restore();
}

export function drawTelemetryCard(ctx, title, lines) {
  if (!isSceneHudOpen()) return;
  const { x, y, w } = TELEMETRY;
  const headerHeight = 26;
  const lineHeight = 16;
  const h = headerHeight + lines.length * lineHeight + 14;
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  paint(ctx, "rgba(250,247,240,0.94)", "rgba(36,48,68,0.22)", 1);
  ctx.fillStyle = INK;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(title, x + 10, y + 8);
  ctx.font = "650 11px IBM Plex Mono, monospace";
  lines.forEach((line, i) => {
    ctx.fillStyle = line.color || INK;
    ctx.fillText(line.text, x + 10, y + headerHeight + i * lineHeight);
  });
  ctx.restore();
}

export function telemetryLines(state, extra) {
  const dx = state.position - state.initialPosition;
  const pr = state.positiveRight !== false;
  const rows = [
    { text: `t   ${formatUnsigned(state.time, "s")}` },
    { text: `x   ${formatSigned(signedForDisplay(state.position, pr), "m")}` },
    { text: `v   ${formatSigned(signedForDisplay(state.velocity, pr), "m/s")}`, color: VEL },
    { text: `a   ${formatSigned(signedForDisplay(state.acceleration, pr), "m/s²")}`, color: ACC },
    { text: `Δx  ${formatSigned(signedForDisplay(dx, pr), "m")}`, color: DISP },
    { text: `D   ${formatUnsigned(state.distance, "m")}` },
  ];
  if (extra) rows.push(extra);
  return rows;
}

export function drawMotionVectors(ctx, view, state, objectY, { show = true, skipVelocity = false } = {}) {
  if (!show) return;
  const x = worldToX(state.position, view);
  const vPx = Math.max(-80, Math.min(80, state.velocity * 6));
  const aPx = Math.max(-56, Math.min(56, state.acceleration * 12));
  const clampX = (px) => Math.max(12, Math.min(view.cssW - 12, px));
  ctx.save();
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  if (!skipVelocity && Math.abs(vPx) > 5) {
    drawArrow(ctx, clampX(x), objectY - 30, clampX(x + vPx), objectY - 30, VEL, 2.6);
    ctx.fillStyle = VEL;
    ctx.fillText("v", clampX(x + vPx / 2), objectY - 42);
  }
  if (Math.abs(aPx) > 5) {
    drawArrow(ctx, clampX(x), objectY + 22, clampX(x + aPx), objectY + 22, ACC, 2.2);
    ctx.fillStyle = ACC;
    ctx.fillText("a", clampX(x + aPx / 2), objectY + 36);
  }
  ctx.restore();
}

export function drawGhostTrail(ctx, view, state, y, { color = DOT_A, interval = DIAGRAM_DT, ghost = true } = {}) {
  const lanes = diagramLanes(motionDiagramSamples(state, interval));
  ctx.save();
  lanes.forEach((dot, i) => {
    const px = worldToX(dot.position, view);
    const py = y + (dot.lane ? 10 : 0);
    if (i > 0) {
      const prev = lanes[i - 1];
      const x0 = worldToX(prev.position, view);
      const y0 = y + (prev.lane ? 10 : 0);
      ctx.strokeStyle = "rgba(15,23,42,0.28)";
      ctx.lineWidth = 1.2;
      if (prev.lane !== dot.lane || dot.turning) {
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + px) / 2, y + 22, px, py);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (ghost && Math.abs(dot.velocity) > 0.15) {
      const vLen = Math.max(-28, Math.min(28, dot.velocity * 3.2));
      drawArrow(ctx, px, py - 11, px + vLen, py - 11, VEL, 1.4);
    }
    if (ghost && i > 0) {
      const dv = dot.velocity - lanes[i - 1].velocity;
      if (Math.abs(dv) > 0.2) {
        const aLen = Math.max(-18, Math.min(18, dv * 6));
        drawArrow(ctx, px, py + 11, px + aLen, py + 11, ACC, 1.2);
      }
    }
  });
  ctx.restore();
}

export function drawUnmirroredLabel(ctx, x, y, text, { fill = "#f8fafc", font = "700 8px Figtree, sans-serif" } = {}) {
  ctx.save();
  ctx.setTransform(ctx.getTransform());
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function speedingState(state) {
  const product = state.velocity * state.acceleration;
  if (Math.abs(state.velocity) < 0.08 && Math.abs(state.acceleration) > 0.05) return "poised";
  if (product > 0.05) return "accel";
  if (product < -0.05) return "brake";
  if (Math.abs(state.velocity) < 0.08) return "idle";
  return "cruise";
}

export function hitDotAt(view, state, cssX, cssY, stripY, interval = DIAGRAM_DT) {
  const lanes = diagramLanes(motionDiagramSamples(state, interval));
  for (const dot of lanes) {
    const px = worldToX(dot.position, view);
    const py = stripY + (dot.lane ? 10 : 0);
    if (Math.hypot(cssX - px, cssY - py) <= 10) return dot;
  }
  return null;
}
