/**
 * Shared 1.1 scenario camera, path, and displacement drawing.
 * Numerical state stays in lib/vectors1d.js.
 */

import { CAMERA, cameraRange } from "../../../lib/camera.js";
import {
  displayedPosition,
  displacement,
  formatDistance,
  formatSignedMeters,
} from "../../../lib/vectors1d.js";
import { isSceneHudOpen } from "../platform/scene-hud.js";
import { AXIS_MAX, AXIS_MIN, pathLegs } from "./math.js";

export const INK = "#243044";
export const PATH_TEAL = "#1c6b73";
export const DISP_ORANGE = "#c45c26";
export const ORIGIN_GOLD = "#b0892e";

export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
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
  const pad = { l: 28, r: 28, t: 16, b: 34 };
  const range = cameraRange([followX], {
    mode: CAMERA.ORIGIN,
    pad: 1.5,
    minSpan: AXIS_MAX - AXIS_MIN,
    followSpan: 16,
    followEdge: 2,
    ...cameraOpts,
  });
  const min = range.lo;
  const max = range.hi;
  const plotW = cssW - pad.l - pad.r;
  const scale = plotW / Math.max(max - min, 1);
  const originX = pad.l + (0 - min) * scale;
  const floorY = cssH * 0.78;
  return { cssW, cssH, dpr, pad, scale, originX, floorY, min, max };
}

export function drawArrow(ctx, x1, y1, x2, y2, color, width = 3) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const head = 9;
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

export function drawAxisStrip(ctx, view, state, y) {
  ctx.save();
  ctx.strokeStyle = "rgba(36, 48, 68, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(view.pad.l, y);
  ctx.lineTo(view.cssW - view.pad.r, y);
  ctx.stroke();
  ctx.font = "600 10px Figtree, sans-serif";
  ctx.fillStyle = "rgba(36, 48, 68, 0.72)";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let x = Math.ceil(view.min); x <= Math.floor(view.max); x += 1) {
    const px = worldToX(x, view);
    const major = x % 2 === 0;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + (major ? 7 : 4));
    ctx.stroke();
    if (major) {
      const shown = state.positiveRight ? x : -x;
      ctx.fillText(String(shown), px, y + 8);
    }
  }
  const origin = worldToX(0, view);
  ctx.strokeStyle = ORIGIN_GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(origin, y - 6);
  ctx.lineTo(origin, y + 12);
  ctx.stroke();
  ctx.fillStyle = ORIGIN_GOLD;
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.fillText("0", origin, y + 8);
  ctx.restore();
}

export function drawDirectionCue(ctx, view, state, y) {
  const leftX = 235;
  ctx.save();
  ctx.font = "650 11px Figtree, sans-serif";
  ctx.fillStyle = "rgba(36, 48, 68, 0.7)";
  if (state.positiveRight) {
    ctx.textAlign = "right";
    ctx.fillText("positive →", view.cssW - 16, y);
    ctx.textAlign = "left";
    ctx.fillText("← negative", leftX, y);
  } else {
    ctx.textAlign = "left";
    ctx.fillText("← positive", leftX, y);
    ctx.textAlign = "right";
    ctx.fillText("negative →", view.cssW - 16, y);
  }
  ctx.restore();
}

function drawBarArrowhead(ctx, x1, y, x2, color) {
  const dir = Math.sign(x2 - x1);
  if (!dir) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y);
  ctx.lineTo(x2 - dir * 12, y - 6);
  ctx.lineTo(x2 - dir * 12, y + 6);
  ctx.closePath();
  ctx.fill();
}

function mergePathRuns(legs) {
  const runs = [];
  for (const leg of legs) {
    if (leg.length < 0.04) continue;
    const last = runs[runs.length - 1];
    const dir = Math.sign(leg.to - leg.from);
    if (last && Math.sign(last.to - last.from) === dir) {
      last.to = leg.to;
      last.length += leg.length;
    } else {
      runs.push({
        from: leg.from,
        to: leg.to,
        length: leg.length,
        rightward: dir >= 0,
        lane: 0,
      });
    }
  }
  return runs;
}

function drawTrackChevron(ctx, x, y, dir, color) {
  ctx.fillStyle = color;
  ctx.font = "700 13px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(dir > 0 ? "»" : "«", x + dir * 7, y);
}

export function drawTravelPath(ctx, view, state, floorY, {
  labels = true,
  laneSpread = true,
  pillPrefix = "",
  pillWorldX,
  clampTrack = false,
} = {}) {
  const legs = pathLegs(state.history);
  const runs = labels ? legs.filter((leg) => leg.length >= 0.04) : mergePathRuns(legs);
  if (!runs.length) return;
  const maxLane = runs.reduce((m, leg) => Math.max(m, leg.lane || 0), 0);
  const avail = Math.max(10, view.cssH - 26 - (floorY + 6));
  const laneH = laneSpread ? Math.min(12, avail / (maxLane + 1)) : 0;
  const trackLo = AXIS_MIN;
  const trackHi = AXIS_MAX;
  const longHaul = clampTrack && state.distanceTraveled > trackHi - trackLo;
  ctx.save();
  let xMin = Infinity;
  let xMax = -Infinity;
  const drawClampedBar = (from, to, y, color) => {
    let a = from;
    let b = to;
    if (clampTrack) {
      a = Math.max(trackLo, Math.min(trackHi, a));
      b = Math.max(trackLo, Math.min(trackHi, b));
    }
    if (Math.abs(b - a) < 0.04) return;
    const x1 = worldToX(a, view);
    const x2 = worldToX(b, view);
    xMin = Math.min(xMin, x1, x2);
    xMax = Math.max(xMax, x1, x2);
    const dir = Math.sign(x2 - x1) || 1;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2 - dir * 11, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawBarArrowhead(ctx, x1, y, x2, color);
    if (clampTrack && (from < trackLo || to < trackLo || longHaul)) {
      drawTrackChevron(ctx, worldToX(trackLo, view), y, -1, color);
    }
    if (clampTrack && (from > trackHi || to > trackHi || longHaul)) {
      drawTrackChevron(ctx, worldToX(trackHi, view), y, 1, color);
    }
  };
  if (longHaul && !labels) {
    drawClampedBar(trackLo, trackHi, floorY, PATH_TEAL);
  } else {
    runs.forEach((leg) => {
      const y = floorY + (laneSpread ? 8 + (leg.lane || 0) * laneH : 0);
      const x1 = worldToX(leg.from, view);
      const x2 = worldToX(leg.to, view);
      const color = labels
        ? ((leg.rightward ?? x2 >= x1) ? PATH_TEAL : DISP_ORANGE)
        : PATH_TEAL;
      if (clampTrack) {
        drawClampedBar(leg.from, leg.to, y, color);
      } else {
        xMin = Math.min(xMin, x1, x2);
        xMax = Math.max(xMax, x1, x2);
        const dir = Math.sign(x2 - x1) || 1;
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = color;
        ctx.lineWidth = 6;
        ctx.lineCap = "butt";
        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2 - dir * 11, y);
        ctx.stroke();
        ctx.globalAlpha = 1;
        drawBarArrowhead(ctx, x1, y, x2, color);
      }
      if (labels && Math.abs(x2 - x1) > 36) {
        const mid = (x1 + x2) / 2;
        ctx.fillStyle = color;
        ctx.font = "700 10px Figtree, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(formatDistance(leg.length), mid, y - 5);
      }
    });
  }
  if (!labels && Number.isFinite(xMin) && xMax > xMin) {
    const total = formatDistance(state.distanceTraveled);
    const text = pillPrefix ? `${pillPrefix}${total}` : total;
    const mid = Number.isFinite(pillWorldX) ? worldToX(pillWorldX, view) : (xMin + xMax) / 2;
    const y = floorY;
    ctx.font = "700 10px Figtree, sans-serif";
    const w = Math.max(36, ctx.measureText(text).width + 12);
    const pillTop = clampTrack ? y - 7 : y - 20;
    roundRect(ctx, mid - w / 2, pillTop, w, 14, 7);
    paint(ctx, "rgba(244, 239, 230, 0.94)", PATH_TEAL, 1.2);
    ctx.fillStyle = PATH_TEAL;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, mid, pillTop + 7);
  }
  ctx.restore();
}

export function drawDisplacementArrow(ctx, view, state, y, showVectors, { pill = false } = {}) {
  if (!showVectors) return;
  const dxWorld = state.currentPosition - state.initialPosition;
  const x0 = worldToX(state.initialPosition, view);
  if (Math.abs(dxWorld) < 0.05) {
    ctx.save();
    ctx.fillStyle = DISP_ORANGE;
    ctx.font = "700 11px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const labelX = pill ? x0 + 48 : x0;
    const labelY = pill ? y : view.cssH - 48;
    ctx.fillText("Δx = 0", labelX, labelY);
    ctx.restore();
    return;
  }
  const x1 = worldToX(state.currentPosition, view);
  const dir = Math.sign(x1 - x0) || 1;
  ctx.save();
  ctx.strokeStyle = DISP_ORANGE;
  ctx.lineWidth = pill ? 6 : 3.2;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1 - dir * 11, y);
  ctx.stroke();
  ctx.fillStyle = DISP_ORANGE;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x1 - dir * 12, y - 6);
  ctx.lineTo(x1 - dir * 12, y + 6);
  ctx.closePath();
  ctx.fill();
  const shown = displacement(state);
  const label = pill ? `Δx: ${formatSignedMeters(shown)}` : `Δx ${formatSignedMeters(shown)}`;
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  const mid = (x0 + x1) / 2;
  if (pill) {
    const w = Math.max(44, ctx.measureText(label).width + 12);
    roundRect(ctx, mid - w / 2, y + 6, w, 14, 7);
    paint(ctx, "rgba(244, 239, 230, 0.94)", DISP_ORANGE, 1.2);
    ctx.fillStyle = DISP_ORANGE;
    ctx.textBaseline = "middle";
    ctx.fillText(label, mid, y + 13);
  } else {
    ctx.textBaseline = "bottom";
    ctx.fillText(`${label} ${shown > 0 ? "→" : "←"}`, mid, y - 6);
  }
  ctx.restore();
}

/** Shared 1.1 physics overlay. Scenarios must not restyle these arrows. */
export function drawLabOverlays(ctx, view, state, showVectors) {
  drawOriginMark(ctx, view, view.floorY);
  drawTravelPath(ctx, view, state, view.floorY);
  drawDisplacementArrow(ctx, view, state, view.floorY - 54, showVectors);
  drawInitialMarker(ctx, view, state, view.floorY - 4);
  drawAxisStrip(ctx, view, state, view.cssH - 22);
  drawDirectionCue(ctx, view, state, 38);
}

export function drawOriginMark(ctx, view, floorY) {
  const x = worldToX(0, view);
  const rulerY = view.cssH - 22;
  ctx.save();
  ctx.strokeStyle = ORIGIN_GOLD;
  ctx.setLineDash([3, 4]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, floorY - 16);
  ctx.lineTo(x, rulerY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ORIGIN_GOLD;
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("origin", x, rulerY - 8);
  ctx.restore();
}

export function drawHud(ctx, view, state, extraLines = []) {
  if (!isSceneHudOpen()) return;
  const x = displayedPosition(state);
  const dx = displacement(state);
  const lines = [
    `Position  ${formatSignedMeters(x)}`,
    `Distance  ${formatDistance(state.distanceTraveled)}`,
    `Displacement  ${formatSignedMeters(dx)}${Math.abs(dx) < 0.05 ? "" : dx > 0 ? "  →" : "  ←"}`,
    ...extraLines.filter(Boolean),
  ];
  const w = 210;
  const h = 16 + lines.length * 16;
  ctx.save();
  roundRect(ctx, 10, 10, w, h, 10);
  paint(ctx, "rgba(250, 247, 240, 0.88)", "rgba(36, 48, 68, 0.22)", 1);
  ctx.fillStyle = INK;
  ctx.font = "650 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 1 ? PATH_TEAL : i === 2 ? DISP_ORANGE : INK;
    ctx.fillText(line, 20, 18 + i * 16);
  });
  ctx.restore();
}

export function compactPlaceName(label) {
  return String(label || "")
    .replace(/\s+Station$/i, "")
    .replace(/^South Terminal$/i, "South")
    .replace(/^North Terminal$/i, "Terminal")
    .replace(/^River Park$/i, "Park")
    .replace(/^Bridge Vista$/i, "Vista");
}

export function drawPlaceLabel(ctx, view, state, place, floorY, { above = 108, pill = false, compact = false } = {}) {
  const px = worldToX(place.x, view);
  const shown = displayedAtLabel(state, place.x);
  const name = compact ? compactPlaceName(place.label) : place.label;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  if (compact) {
    ctx.font = "650 10.5px Figtree, sans-serif";
    const w = Math.max(36, ctx.measureText(name).width + 14);
    const top = floorY - above - 16;
    roundRect(ctx, px - w / 2, top, w, 22, 4);
    ctx.fillStyle = "rgba(250, 247, 240, 0.9)";
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(name, px, top + 12);
    ctx.font = "600 9.5px IBM Plex Mono, monospace";
    ctx.fillStyle = "rgba(36, 48, 68, 0.65)";
    ctx.fillText(shown, px, top + 21);
    ctx.restore();
    return;
  }
  ctx.font = "700 11px Figtree, sans-serif";
  if (pill) {
    const w = Math.max(52, ctx.measureText(place.label).width + 12);
    roundRect(ctx, px - w / 2, floorY - above - 12, w, 28, 6);
    paint(ctx, "rgba(244, 239, 230, 0.9)", "rgba(36, 48, 68, 0.18)", 1);
  }
  ctx.fillStyle = INK;
  ctx.fillText(place.label, px, floorY - above);
  ctx.font = "600 10px IBM Plex Mono, monospace";
  ctx.fillStyle = "rgba(36, 48, 68, 0.7)";
  ctx.fillText(shown, px, floorY - above + 13);
  ctx.restore();
}

function displayedAtLabel(state, worldX) {
  const value = state.positiveRight ? worldX : -worldX;
  return formatSignedMeters(value);
}

export function drawInitialMarker(ctx, view, state, y, { labelDx = 0, labelDy = 0, pill = false } = {}) {
  const x = worldToX(state.initialPosition, view);
  ctx.save();
  ctx.fillStyle = "rgba(192, 92, 38, 0.85)";
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "600 10px Figtree, sans-serif";
  const tx = x + labelDx;
  const ty = y - 8 + labelDy;
  if (pill) {
    const w = ctx.measureText("start").width + 10;
    roundRect(ctx, tx - (labelDx ? 2 : w / 2), ty - 11, w, 14, 6);
    paint(ctx, "rgba(244, 239, 230, 0.94)", "rgba(192, 92, 38, 0.7)", 1);
  }
  ctx.fillStyle = "rgba(192, 92, 38, 0.95)";
  ctx.textAlign = labelDx ? "left" : "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("start", tx, ty);
  ctx.restore();
}
