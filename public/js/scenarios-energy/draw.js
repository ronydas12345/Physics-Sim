/**
 * Shared 3.4 scenery: hero contours, HUD clearance, cached far planes, energy tags.
 * KE / Ug / Us / Eth / Etotal are read from snapshot() only.
 */

import { CAMERA } from "../../../lib/camera.js";
import { forceArrowSpan, scaleForceMagnitude } from "../../../lib/forces.js";
import { COASTER_SPAN, formatSigned, formatUnsigned } from "../../../lib/conservation.js";
import { isSceneHudOpen } from "../platform/scene-hud.js";
import {
  OVERSCAN_PX,
  bleedX,
  createParallaxCache,
  fillBleed,
  withCachedLayer,
  withHeroIsolation,
} from "../scenarios/layers.js";
import { drawPlanetHorizon } from "../scenarios/planet-horizon.js";
import {
  CONTACT_SHADOW,
  ENERGY_COLOR,
  ENERGY_LAYER,
  HERO_INK,
  HERO_STROKE,
  HUD_SAFE_X,
  HUD_SAFE_Y,
  MID_SATURATE,
  MID_STROKE,
  MID_STROKE_W,
  SPECULAR,
  TELEMETRY,
  TELEMETRY_MAX_Y,
  TELEMETRY_RIGHT,
  energyHorizonOf,
  inTelemetryBox,
  massScale,
} from "./worlds.js";

export {
  ENERGY_LAYER,
  HUD_SAFE_X,
  HUD_SAFE_Y,
  OVERSCAN_PX,
  TELEMETRY,
  TELEMETRY_MAX_Y,
  TELEMETRY_RIGHT,
  createParallaxCache,
  energyHorizonOf,
  inTelemetryBox,
  massScale,
};

export function createEnergyView(canvas) {
  const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
  const cssW = Math.max(1, canvas.clientWidth || canvas.width || 1);
  const cssH = Math.max(1, canvas.clientHeight || canvas.height || 1);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return {
    cssW,
    cssH,
    dpr,
    datumY: cssH * 0.72,
    apronY: cssH * 0.86,
    pivotY: cssH * 0.2,
    hudBottom: cssH * 0.16,
  };
}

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

export function paint(ctx, fill, stroke = HERO_INK, width = MID_STROKE_W) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fill();
  ctx.stroke();
}

export function strokeHeroContour(ctx) {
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

export function drawContactShadow(ctx, x, y, rx = 16, ry = 3.2) {
  ctx.save();
  ctx.fillStyle = CONTACT_SHADOW;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const FORCE_COLOR = Object.freeze({
  Fx: "#c45c26",
  Fy: "#0f766e",
  net: "#6d28d9",
});

function escapeTelemetryLabel(label) {
  let x = label.x;
  let y = label.y;
  if (inTelemetryBox(x, y)) y = TELEMETRY_MAX_Y + 14;
  if (inTelemetryBox(x, y)) x = TELEMETRY_RIGHT + 16;
  return { ...label, x, y };
}

export function drawForceComponents(ctx, originX, originY, snap, body = {}) {
  const labels = [];
  if (!snap?.showVectors) return labels;
  const Fx = Number(snap.Fx) || 0;
  const Fy = Number(snap.Fy) || 0;
  const Fnet = Number(snap.Fnet) || 0;
  const wrap = (deg) => ((Number(deg) % 360) + 360) % 360;
  const paintOne = (dir, mag, color, symbol) => {
    if (Math.abs(mag) < 0.02) return null;
    const len = scaleForceMagnitude(Math.abs(mag));
    const span = forceArrowSpan(originX, originY, dir, len, body);
    drawArrow(ctx, span.x1, span.y1, span.x2, span.y2, color, 2.6);
    const vertical = Math.abs(wrap(dir) - 90) < 1 || Math.abs(wrap(dir) - 270) < 1;
    return {
      x: span.x2 + (span.x2 >= originX ? 8 : -8),
      y: span.y2 + (vertical ? 0 : -12),
      text: `${symbol} ${formatSigned(mag, "N")}`,
      align: span.x2 >= originX ? "left" : "right",
      stroke: color,
    };
  };
  const fxLabel = paintOne(Fx >= 0 ? 0 : 180, Fx, FORCE_COLOR.Fx, "Fx");
  const fyLabel = paintOne(Fy >= 0 ? 90 : 270, Fy, FORCE_COLOR.Fy, "Fy");
  if (fxLabel) labels.push(escapeTelemetryLabel(fxLabel));
  if (fyLabel) labels.push(escapeTelemetryLabel(fyLabel));
  if (Fnet > 0.05) {
    const dir = Number(snap.fAngleDeg) || 0;
    const len = scaleForceMagnitude(Fnet);
    const span = forceArrowSpan(originX, originY, dir, len, body);
    ctx.save();
    ctx.setLineDash([6, 4]);
    drawArrow(ctx, span.x1, span.y1, span.x2, span.y2, FORCE_COLOR.net, 2.2);
    ctx.restore();
    const rad = (dir * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = -Math.sin(rad);
    const px = -uy;
    const py = ux;
    const along = 8;
    const side = 16;
    const lx = span.x2 + ux * along + px * side;
    const ly = span.y2 + uy * along + py * side;
    const align = lx >= originX ? "left" : "right";
    labels.push(
      escapeTelemetryLabel({
        x: lx,
        y: ly,
        text: `Fnet ${formatUnsigned(Fnet, "N")}`,
        align,
        stroke: FORCE_COLOR.net,
      }),
    );
    labels.push(
      escapeTelemetryLabel({
        x: lx,
        y: ly + 16,
        text: `θnet ${formatSigned(dir, "°")}`,
        align,
        stroke: FORCE_COLOR.net,
      }),
    );
  }
  return labels;
}

export function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.4) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(9, Math.max(6, len * 0.22));
  ctx.save();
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
  ctx.restore();
}

const HUD_LANE_GAP = 6;
const HUD_PILL_H = 16;

function paintHudPill(ctx, px, py, text, stroke, fill) {
  const w = ctx.measureText(text).width + 12;
  const h = HUD_PILL_H;
  roundRect(ctx, px, py - h / 2, w, h, 8);
  ctx.fillStyle = fill || "rgba(15, 23, 42, 0.88)";
  ctx.fill();
  ctx.strokeStyle = stroke || "rgba(248, 250, 252, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, px + 6, py);
  return { x: px, y: py - h / 2, w, h };
}

/** Compact energy/kinematic strip inside the upper-left telemetry safe zone. */
export function drawHudLane(ctx, view, rows) {
  if (!rows?.length) return;
  ctx.save();
  ctx.setTransform(view.dpr || 1, 0, 0, view.dpr || 1, 0, 0);
  ctx.shadowColor = "transparent";
  ctx.font = "700 11px Figtree, sans-serif";
  let y = TELEMETRY.y + 10;
  const x = TELEMETRY.x;
  for (const row of rows) {
    if (!row?.text) continue;
    if (y + HUD_PILL_H / 2 > TELEMETRY.maxY) break;
    paintHudPill(ctx, x, y, row.text, row.stroke, row.fill);
    y += HUD_PILL_H + HUD_LANE_GAP;
  }
  ctx.restore();
}

export function drawCalloutLeaders(ctx, view, labels) {
  ctx.save();
  ctx.setTransform(view.dpr || 1, 0, 0, view.dpr || 1, 0, 0);
  ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  for (const item of labels || []) {
    if (!item?.from || !item.text) continue;
    const tickX = item.align === "right" ? item.x + 4 : item.x - 6;
    ctx.beginPath();
    ctx.moveTo(item.from.x, item.from.y);
    ctx.lineTo(tickX, item.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tickX, item.y - 3);
    ctx.lineTo(tickX, item.y + 3);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawUnmirroredLabels(ctx, view, labels) {
  ctx.save();
  ctx.setTransform(view.dpr || 1, 0, 0, view.dpr || 1, 0, 0);
  ctx.shadowColor = "transparent";
  for (const item of labels) {
    if (!item?.allowTelemetry && inTelemetryBox(item.x, item.y)) continue;
    ctx.font = item.font || "700 11px Figtree, sans-serif";
    const w = ctx.measureText(item.text).width + 12;
    const px = item.align === "right" ? item.x - w : item.align === "center" ? item.x - w / 2 : item.x;
    paintHudPill(ctx, px, item.y, item.text, item.stroke, item.fill);
  }
  ctx.restore();
}

export function coasterToPx(x, h, view) {
  const padL = 52;
  const padR = 52;
  const pxPerM = (view.cssW - padL - padR) / (2 * COASTER_SPAN);
  const pyPerM = (view.cssH * 0.48) / 12;
  return {
    x: padL + (x + COASTER_SPAN) * pxPerM,
    y: view.datumY - h * pyPerM,
    pxPerM,
    pyPerM,
  };
}

export function pendulumPivot(view) {
  return { x: view.cssW * 0.5, y: view.pivotY };
}

export function pendulumToPx(theta, length, view) {
  const pivot = pendulumPivot(view);
  const pxPerM = Math.min(view.cssW * 0.22, view.cssH * 0.52) / 4;
  const L = length * pxPerM;
  return {
    pivot,
    bobX: pivot.x + Math.sin(theta) * L,
    bobY: pivot.y + Math.cos(theta) * L,
    pxPerM,
    L,
  };
}

export function sledToPx(x, view) {
  const padL = 70;
  const padR = 48;
  const span = 8.6;
  const pxPerM = (view.cssW - padL - padR) / span;
  return {
    x: padL + (x + 0.6) * pxPerM,
    y: view.cssH * 0.6,
    pxPerM,
  };
}

export function cameraOffset(view) {
  const cam = view?.camera;
  if (!cam || cam.mode === CAMERA.ORIGIN) return { x: 0, y: 0 };
  return { x: Number(cam.offsetX) || 0, y: Number(cam.offsetY) || 0 };
}

export function toScreen(view, x, y) {
  const o = cameraOffset(view);
  return { x: x - o.x, y: y - o.y };
}

export function shiftLabels(view, labels) {
  const o = cameraOffset(view);
  if (!o.x && !o.y) return labels;
  return labels.map((item) => ({ ...item, x: item.x - o.x, y: item.y - o.y }));
}

export function withSceneCamera(ctx, view, draw) {
  const o = cameraOffset(view);
  ctx.save();
  if (o.x || o.y) ctx.translate(-o.x, -o.y);
  draw();
  ctx.restore();
}

export function layerOpts(view, entityX) {
  const cam = view?.camera || {};
  const center = view.cssW / 2;
  const follow = cam.mode === CAMERA.FOLLOW;
  const tracked = Number.isFinite(cam.parallaxX) ? center + cam.parallaxX : Number.isFinite(entityX) ? entityX : center;
  return {
    entityX: follow ? tracked : center,
    centerX: center,
    extraPx: OVERSCAN_PX,
    factor: ENERGY_LAYER.SKY,
  };
}

function drawStarfield(ctx, view) {
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.fillStyle = "#f8fafc";
  for (let i = 0; i < 88; i += 1) {
    const x = x0 + hash01(i * 19.1) * (x1 - x0);
    const y = 8 + hash01(i * 7.7) * view.cssH * 0.5;
    ctx.globalAlpha = 0.22 + hash01(i * 11.2) * 0.7;
    ctx.beginPath();
    ctx.arc(x, y, 0.4 + hash01(i * 3.3) * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function paintEnergySky(ctx, view, snap, scene = "coaster") {
  const hz = energyHorizonOf(snap);
  if (hz.family === "airless") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#060913");
    g.addColorStop(1, "#111827");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
    drawStarfield(ctx, view);
  } else if (hz.family === "mars") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#c97a4b");
    g.addColorStop(0.55, "#a34828");
    g.addColorStop(1, "#8f4726");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#fde68a";
    fillBleed(ctx, view, 0, view.cssH * 0.28);
    ctx.restore();
  } else if (hz.family === "venus") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#d97706");
    g.addColorStop(1, "#92400e");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
  } else if (hz.family === "ice") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#0f172a");
    g.addColorStop(1, "#334155");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
  } else if (hz.family === "chamber") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#111827");
    g.addColorStop(1, "#1e293b");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.15;
    const { x0, x1 } = bleedX(view);
    for (let x = x0 + 40; x < x1; x += 92) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, view.cssH);
      ctx.stroke();
    }
    ctx.restore();
  } else if (scene === "sled") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#1e293b");
    g.addColorStop(0.38, "#334155");
    g.addColorStop(1, "#64748b");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
    const horizon = view.cssH * 0.5;
    const sea = ctx.createLinearGradient(0, horizon, 0, view.cssH);
    sea.addColorStop(0, "#0f766e");
    sea.addColorStop(0.45, "#115e59");
    sea.addColorStop(1, "#042f2e");
    ctx.fillStyle = sea;
    fillBleed(ctx, view, horizon, view.cssH - horizon);
  } else if (scene === "pendulum") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#1e3a5f");
    g.addColorStop(0.45, "#64748b");
    g.addColorStop(1, "#94a3b8");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH * 0.55);
    g.addColorStop(0, "#334155");
    g.addColorStop(0.48, "#5b6d82");
    g.addColorStop(1, "#94a3b8");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
  }
  if (hz.family !== "earth" && hz.family !== "chamber") {
    const horizonY = scene === "coaster" ? view.cssH * 0.4 : view.cssH * 0.48;
    drawPlanetHorizon(ctx, view, { planetId: hz.planetId, horizonY, extraPx: OVERSCAN_PX });
  }
  return hz;
}

export function paintCachedBackdrop(ctx, view, cache, key, entityX, drawSky, drawMid) {
  const opts = layerOpts(view, entityX);
  withCachedLayer(
    ctx,
    view,
    cache,
    "sky",
    { ...opts, factor: ENERGY_LAYER.SKY, extraPx: OVERSCAN_PX, key: `${key}-sky` },
    (bctx) => drawSky(bctx, view),
  );
  withCachedLayer(
    ctx,
    view,
    cache,
    "mid",
    {
      ...opts,
      factor: ENERGY_LAYER.MID,
      extraPx: OVERSCAN_PX,
      saturate: MID_SATURATE,
      key: `${key}-mid`,
    },
    (bctx) => drawMid(bctx, view),
  );
}

export function drawApron(ctx, view, topY, c0, c1) {
  const g = ctx.createLinearGradient(0, topY, 0, view.cssH);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  ctx.fillStyle = g;
  fillBleed(ctx, view, topY, view.cssH - topY);
}

export function drawHeightGauge(ctx, x, yTop, yBot, label) {
  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.85)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 5, yTop);
  ctx.lineTo(x + 5, yTop);
  ctx.moveTo(x, yTop);
  ctx.lineTo(x, yBot);
  ctx.moveTo(x - 5, yBot);
  ctx.lineTo(x + 5, yBot);
  ctx.stroke();
  ctx.restore();
  void label;
}

export function drawGBadge(ctx, view, snap, titleBox = null) {
  const hz = energyHorizonOf(snap);
  const text = `g ${formatUnsigned(hz.g, "m/s²")}`;
  ctx.save();
  ctx.font = "700 11px IBM Plex Mono, monospace";
  const w = ctx.measureText(text).width + 16;
  const h = 20;
  const toolbarKeepout = 128;
  let x = HUD_SAFE_X + 10;
  let y = 14;
  if (titleBox) {
    x = titleBox.x + titleBox.w + 8;
    y = titleBox.y + (titleBox.h - h) / 2;
    if (x + w > view.cssW - toolbarKeepout) x = titleBox.x - w - 8;
    if (x < HUD_SAFE_X + 10) {
      x = HUD_SAFE_X + 10;
      y = titleBox.y + titleBox.h + HUD_LANE_GAP;
    }
  }
  const score = scorebugRect(view);
  if (rectsOverlap({ x, y, w, h }, score, 8)) y = score.y - h - 8;
  roundRect(ctx, x, y, w, h, 8);
  paint(ctx, "rgba(15, 23, 42, 0.82)", "rgba(148, 163, 184, 0.4)", 1);
  ctx.fillStyle = "#e2e8f0";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + 8, y + h / 2);
  ctx.restore();
}

export function drawEnergyHud(ctx, view, snap, title, board) {
  const box = drawHudTitle(ctx, view, snap, title);
  drawGBadge(ctx, view, snap, box);
  drawScorebug(ctx, view, board);
}

export function drawHudTitle(ctx, view, snap, title) {
  if (!isSceneHudOpen()) return null;
  const text = `${title} · t = ${snap.time.toFixed(2)} s`;
  ctx.save();
  ctx.font = "700 13px Figtree, sans-serif";
  const w = ctx.measureText(text).width + 20;
  let x = view.cssW / 2;
  const y = (view.hudBottom || view.cssH * 0.16) * 0.5;
  if (x - w / 2 < HUD_SAFE_X && y <= TELEMETRY.maxY) x = HUD_SAFE_X + 12 + w / 2;
  roundRect(ctx, x - w / 2, y - 11, w, 22, 10);
  paint(ctx, "rgba(15, 23, 42, 0.82)", "rgba(148, 163, 184, 0.35)", 1);
  ctx.fillStyle = "#e2e8f0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
  return { x: x - w / 2, y: y - 11, w, h: 22 };
}

export function scorebugRect(view) {
  const w = 108;
  const h = 22;
  return { x: view.cssW - w - 22, y: view.cssH - h - 18, w, h };
}

export function rectsOverlap(a, b, pad = 6) {
  if (!a || !b) return false;
  return !(a.x + a.w < b.x - pad || a.x > b.x + b.w + pad || a.y + a.h < b.y - pad || a.y > b.y + b.h + pad);
}

export function drawScorebug(ctx, view, board) {
  if (!board) return;
  const { x, y, w, h } = scorebugRect(view);
  roundRect(ctx, x, y, w, h, 8);
  paint(ctx, "rgba(15, 23, 42, 0.88)", "#e2e8f0", 1);
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`HOME +${board.home ?? 0}  AWAY +${board.away ?? 0}`, x + w / 2, y + h / 2);
}

export function drawClassicPaper(ctx, view) {
  ctx.fillStyle = "#e8eef4";
  fillBleed(ctx, view, 0, view.cssH);
  ctx.fillStyle = "#cbd5e1";
  fillBleed(ctx, view, view.cssH * 0.86, view.cssH * 0.14);
}

export function drawClassicSchematic(ctx, view, snap) {
  const labels = [];
  withSceneCamera(ctx, view, () => {
    drawClassicPaper(ctx, view);
    if (snap.model === "pendulum") {
      const pose = pendulumToPx(snap.theta, snap.length, view);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pose.pivot.x, pose.pivot.y);
      ctx.lineTo(pose.bobX, pose.bobY);
      ctx.stroke();
      ctx.strokeStyle = HERO_INK;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      roundRect(ctx, pose.pivot.x - 12, pose.pivot.y - 10, 24, 18, 3);
      paint(ctx, "#64748b", HERO_INK, 2);
      const s = massScale(snap.mass);
      withHeroIsolation(ctx, () => {
        ctx.beginPath();
        ctx.arc(pose.bobX, pose.bobY, 11 * s, 0, Math.PI * 2);
        ctx.fillStyle = "#d97706";
        ctx.fill();
        strokeHeroContour(ctx);
      });
      labels.push(
        { x: pose.bobX, y: pose.bobY - 26, text: `θ ${formatSigned(snap.thetaDeg, "°")}`, align: "center" },
        { x: pose.bobX, y: pose.bobY - 44, text: `KE ${formatUnsigned(snap.KE, "J")}`, align: "center" },
      );
      labels.push(...drawForceComponents(ctx, pose.bobX, pose.bobY, snap, { radius: 11 * s }));
    } else if (snap.model === "sled") {
      const p = sledToPx(snap.x, view);
      const s = massScale(snap.mass);
      ctx.strokeStyle = ENERGY_COLOR.Us;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sledToPx(-0.55, view).x, p.y - 8);
      ctx.lineTo(p.x - 22 * s, p.y - 8);
      ctx.stroke();
      withHeroIsolation(ctx, () => {
        roundRect(ctx, p.x - 22 * s, p.y - 16 * s, 44 * s, 18 * s, 4);
        ctx.fillStyle = "#1d4ed8";
        ctx.fill();
        strokeHeroContour(ctx);
      });
      labels.push(
        { x: p.x, y: p.y - 36, text: `Us ${formatUnsigned(snap.Us, "J")}`, align: "center" },
        { x: p.x, y: p.y - 54, text: `KE ${formatUnsigned(snap.KE, "J")}`, align: "center" },
      );
      labels.push(...drawForceComponents(ctx, p.x, p.y - 8 * s, snap, { halfW: 22 * s, halfH: 10 * s }));
    } else {
      ctx.beginPath();
      for (let i = 0; i <= 48; i += 1) {
        const x = -COASTER_SPAN + (2 * COASTER_SPAN * i) / 48;
        const h = snap.curvature * x * x;
        const p = coasterToPx(x, h, view);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 4;
      ctx.stroke();
      const car = coasterToPx(snap.x, snap.h, view);
      const s = massScale(snap.mass);
      withHeroIsolation(ctx, () => {
        roundRect(ctx, car.x - 16 * s, car.y - 10 * s, 32 * s, 14 * s, 4);
        ctx.fillStyle = "#e2e8f0";
        ctx.fill();
        strokeHeroContour(ctx);
      });
      labels.push(
        { x: car.x, y: car.y - 28, text: `Ug ${formatUnsigned(snap.Ug, "J")}`, align: "center" },
        { x: car.x, y: car.y - 46, text: `KE ${formatUnsigned(snap.KE, "J")}`, align: "center" },
      );
      labels.push(...drawForceComponents(ctx, car.x, car.y - 4 * s, snap, { halfW: 16 * s, halfH: 10 * s }));
    }
  });
  drawUnmirroredLabels(ctx, view, shiftLabels(view, labels));
  const box = drawHudTitle(ctx, view, snap, "Classic");
  drawGBadge(ctx, view, snap, box);
}

export { bleedX, fillBleed, MID_STROKE, MID_STROKE_W, HERO_INK, HERO_STROKE, ENERGY_COLOR, withHeroIsolation };
