/**
 * Shared 1.4 drawing: HUD safe zone, Galilean screen shift, vector badges, hero isolation.
 * Physics stays in lib/relative-motion.js.
 */

import { formatSigned, formatUnsigned } from "../../../lib/relative-motion.js";
import { isSceneHudOpen } from "../platform/scene-hud.js";
import { OVERSCAN_PX, fillBleed } from "../scenarios/layers.js";

export const INK = "#0f172a";
export const TEAL = "#0d9488";
export const AMBER = "#d97706";
export const CRIMSON = "#dc2626";
export const ORIGIN = "#eab308";
export const SCENERY = "#475569";

export const REL_LAYER = Object.freeze({
  SKY: 0.2,
  MID: 0.45,
  FORE: 1,
  HUD: 0,
});

export const TELEMETRY = Object.freeze({ x: 16, y: 14, w: 229 });
export const TELEMETRY_MAX_Y = 185;
export const DIR_CUE_X = 255;
export const HUD_SAFE_X = 255;
export const HUD_SAFE_Y = 195;

export const HERO_INK = "#0f172a";
export const HERO_STROKE = 2.2;
export const SPECULAR = "rgba(255, 255, 255, 0.92)";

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

export function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function worldToX(world, view, factor = 1) {
  return view.originX + (world + factor * (view.shiftX || 0)) * view.scale;
}

export function worldToY(world, view, factor = 1) {
  return view.originY + (world + factor * (view.shiftY || 0)) * view.scaleY;
}

export function xToWorld(px, view) {
  return (px - view.originX) / view.scale - (view.shiftX || 0);
}

export function isolateHero(ctx, draw) {
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.45)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;
  draw();
  ctx.restore();
}

export function strokeHeroOutline(ctx) {
  ctx.save();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = HERO_STROKE;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.strokeStyle = SPECULAR;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function drawContactEllipse(ctx, x, y, rx = 16, ry = 3.4) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.4)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.5) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return len;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(9, Math.max(6, len * 0.18));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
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
  ctx.restore();
  return len;
}

export function drawVectorBadge(ctx, x, y, label, color, { dark = false, fill } = {}) {
  ctx.save();
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = Math.max(36, ctx.measureText(label).width) + 14;
  const h = 16;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 8);
  if (fill) {
    paint(ctx, fill, color, 1.6);
    ctx.fillStyle = dark ? "#f8fafc" : "#0f172a";
  } else if (dark) {
    paint(ctx, "rgba(15, 23, 42, 0.88)", color, 1.5);
    ctx.fillStyle = "#f8fafc";
  } else {
    paint(ctx, "rgba(248, 250, 252, 0.94)", color, 1.5);
    ctx.fillStyle = "#0f172a";
  }
  ctx.fillText(label, x, y + 0.5);
  ctx.restore();
}

export function drawUnmirroredLabel(ctx, x, y, text, { fill = "#f8fafc", font = "700 9px IBM Plex Mono, monospace", align = "center" } = {}) {
  ctx.save();
  ctx.setTransform(ctx.getTransform());
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawTelemetryCard(ctx, title, lines) {
  if (!isSceneHudOpen()) return;
  const { x, y, w } = TELEMETRY;
  const headerHeight = 26;
  const lineHeight = 16;
  const h = headerHeight + lines.length * lineHeight + 16;
  ctx.save();
  roundRect(ctx, x, y, w, Math.min(h, TELEMETRY_MAX_Y - y), 10);
  paint(ctx, "rgba(250,247,240,0.94)", "rgba(36,48,68,0.22)", 1);
  ctx.fillStyle = INK;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(title, x + 10, y + 8);
  ctx.font = "650 11px IBM Plex Mono, monospace";
  lines.forEach((line, i) => {
    const rowY = y + headerHeight + i * lineHeight;
    if (rowY + 12 > TELEMETRY_MAX_Y) return;
    ctx.fillStyle = line.color || INK;
    ctx.fillText(line.text, x + 10, rowY);
  });
  ctx.restore();
  return h;
}

export function drawDirectionCue(ctx, y = 28, label = "West ← 0 → East") {
  ctx.save();
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(label).width + 16;
  roundRect(ctx, DIR_CUE_X, y - 10, w, 20, 8);
  paint(ctx, "rgba(248,250,252,0.94)", "rgba(15,23,42,0.22)", 1);
  ctx.fillStyle = "#1e293b";
  ctx.fillText(label, DIR_CUE_X + 8, y);
  ctx.restore();
}

export function attachGalileanView(view, shiftX = 0, shiftY = 0) {
  view.shiftX = shiftX;
  view.shiftY = shiftY;
  view.parallaxEntityX = view.originX - shiftX * view.scale;
  return view;
}

export function createAxisView(canvas, { min = -15, max = 25, pad, shiftX = 0, shiftY = 0 } = {}) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const box = { l: 28, r: 36, t: 12, b: 28, ...pad };
  const plotW = cssW - box.l - box.r;
  const scale = plotW / Math.max(max - min, 1);
  const originX = box.l + (0 - min) * scale;
  const view = {
    cssW,
    cssH,
    dpr,
    pad: box,
    scale,
    scaleY: scale,
    originX,
    originY: cssH * 0.5,
    min,
    max,
    floorY: cssH * 0.72,
  };
  return attachGalileanView(view, shiftX, shiftY);
}

export function createPlanView(canvas, { xMin, xMax, yMin, yMax, pad, shiftX = 0, shiftY = 0, ySign = 1 } = {}) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const box = { l: 8, r: 8, t: 8, b: 8, ...pad };
  const plotW = cssW - box.l - box.r;
  const plotH = cssH - box.t - box.b;
  const scaleX = plotW / Math.max(xMax - xMin, 1);
  const scaleY = plotH / Math.max(yMax - yMin, 1);
  const originX = box.l + (0 - xMin) * scaleX;
  const originY = box.t + (ySign > 0 ? (0 - yMin) * scaleY : (yMax - 0) * scaleY);
  const view = {
    cssW,
    cssH,
    dpr,
    pad: box,
    scale: scaleX,
    scaleY: ySign > 0 ? scaleY : -scaleY,
    originX,
    originY,
    min: xMin,
    max: xMax,
    yMin,
    yMax,
    ySign,
  };
  return attachGalileanView(view, shiftX, shiftY);
}

export function drawRuler(ctx, view, y, { min, max, step = 5, color = "#f1f5f9" } = {}) {
  const lo = min ?? Math.ceil(view.min);
  const hi = max ?? Math.floor(view.max);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  ctx.font = "700 11px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(view.cssW, y);
  ctx.stroke();
  for (let x = lo; x <= hi; x += 1) {
    const px = worldToX(x, view, 1);
    if (px < HUD_SAFE_X && y < HUD_SAFE_Y) continue;
    const major = x % step === 0;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + (major ? 8 : 3));
    ctx.stroke();
    if (major) ctx.fillText(`${x}`, px, y + 10);
  }
  ctx.restore();
}

export function telemetryAirport(state, snap) {
  return [
    { text: `t    ${formatUnsigned(state.time, "s")}` },
    { text: `v_PW ${formatSigned(state.vPW, "m/s")}`, color: TEAL },
    { text: `v_WG ${formatSigned(state.vWG, "m/s")}`, color: AMBER },
    { text: `v_PG ${formatSigned(snap.vPG, "m/s")}`, color: CRIMSON },
    { text: `x_P  ${formatSigned(snap.position, "m")}` },
    { text: `frame ${state.frame}` },
  ];
}

export function telemetryFerry(state, snap) {
  const tCross = snap.tCross;
  const yLand = snap.yLand;
  return [
    { text: `t     ${formatUnsigned(state.time, "s")}` },
    { text: `v_BW  ${formatUnsigned(state.vBW, "m/s")}`, color: TEAL },
    { text: `v_WS  ${formatUnsigned(state.vWS, "m/s")}`, color: AMBER },
    { text: `θ     ${state.headingDeg.toFixed(0)}°` },
    { text: `t_cross ${tCross == null ? "—" : formatUnsigned(tCross, "s")}` },
    { text: `y_land  ${yLand == null ? "—" : formatSigned(yLand, "m")}`, color: CRIMSON },
  ];
}

export function telemetryDocking(state, snap) {
  const liveCS = snap.world?.vCSx ?? snap.vCS ?? 0;
  const liveCG = snap.world?.vCGx ?? state.vCGx;
  const liveSG = snap.world?.vSGx ?? state.vSGx;
  const vCM = snap.world?.vCMx ?? snap.vCM ?? 0;
  const safe = snap.captureSafe;
  const light = Boolean(snap.world?.docked);
  const status = light
    ? "CAPTURE LIGHT ON"
    : state.allowCollision
      ? "COLLISION ARMED"
      : safe
        ? "SAFE CAPTURE ≤ 1.0"
        : "HIGH CLOSING SPEED";
  return [
    { text: `t      ${formatUnsigned(state.time, "s")}` },
    { text: `v_CG   ${formatSigned(liveCG, "m/s")}`, color: TEAL },
    { text: `v_SG   ${formatSigned(liveSG, "m/s")}`, color: AMBER },
    { text: `v_CS   ${formatSigned(liveCS, "m/s")}`, color: Math.abs(liveCS) <= 1 + 1e-9 ? "#059669" : CRIMSON },
    { text: `v_CM   ${formatSigned(vCM, "m/s")}` },
    { text: status, color: light ? "#059669" : state.allowCollision ? AMBER : safe ? "#059669" : AMBER },
  ];
}

export function fillZone(ctx, view, y0, y1, color) {
  ctx.fillStyle = color;
  fillBleed(ctx, view, y0, y1 - y0);
}

export { OVERSCAN_PX };
