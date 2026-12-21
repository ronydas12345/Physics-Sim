/**
 * Shared 2.3 scenery: cached far planes, hero contours, pair arrows from forcePair().
 */

import { CAMERA } from "../../../lib/camera.js";
import { FORCE_EPSILON, forceArrowSpan, formatUnsigned, scaleForceMagnitude } from "../../../lib/forces.js";
import { PAIR_EPS, directionInfo, netDirection } from "../../../lib/thirdlaw.js";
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
  COLOR_A,
  COLOR_B,
  COLOR_EXT,
  COLOR_NET,
  CONTACT_SHADOW,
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
  THIRD_LAYER,
  inTelemetryBox,
  thirdHorizonOf,
} from "./worlds.js";

export {
  COLOR_A,
  COLOR_B,
  COLOR_EXT,
  COLOR_NET,
  HUD_SAFE_X,
  HUD_SAFE_Y,
  OVERSCAN_PX,
  TELEMETRY,
  TELEMETRY_MAX_Y,
  TELEMETRY_RIGHT,
  THIRD_LAYER,
  createParallaxCache,
  inTelemetryBox,
  thirdHorizonOf,
};

void PAIR_EPS;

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

export function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.6) {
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

export function drawUnmirroredLabels(ctx, view, labels) {
  ctx.save();
  ctx.setTransform(view.dpr || 1, 0, 0, view.dpr || 1, 0, 0);
  ctx.shadowColor = "transparent";
  for (const item of labels) {
    if (inTelemetryBox(item.x, item.y)) continue;
    ctx.font = item.font || "700 11px Figtree, sans-serif";
    const w = ctx.measureText(item.text).width + 12;
    const h = 16;
    const px = item.align === "right" ? item.x - w : item.align === "center" ? item.x - w / 2 : item.x;
    roundRect(ctx, px, item.y - h / 2, w, h, 8);
    ctx.fillStyle = item.fill || "rgba(15, 23, 42, 0.88)";
    ctx.fill();
    ctx.strokeStyle = item.stroke || "rgba(248, 250, 252, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = item.color || "#f8fafc";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(item.text, px + 6, item.y);
  }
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
    factor: THIRD_LAYER.SKY,
  };
}

function drawStarfield(ctx, view) {
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.fillStyle = "#f8fafc";
  for (let i = 0; i < 80; i += 1) {
    const x = x0 + hash01(i * 19.1) * (x1 - x0);
    const y = 8 + hash01(i * 7.7) * view.cssH * 0.52;
    ctx.globalAlpha = 0.22 + hash01(i * 11.2) * 0.7;
    ctx.beginPath();
    ctx.arc(x, y, 0.4 + hash01(i * 3.3) * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function paintThirdSky(ctx, view, snap, scene = "coupler") {
  const hz = thirdHorizonOf(snap.g, snap.planetId);
  if (scene === "lander") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#020617");
    g.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
    drawStarfield(ctx, view);
    return hz;
  }
  if (hz.family === "airless") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#060913");
    g.addColorStop(1, "#111827");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
    drawStarfield(ctx, view);
  } else if (hz.family === "mars") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#7c2d12");
    g.addColorStop(0.55, "#c2410c");
    g.addColorStop(1, "#9a3412");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
  } else if (hz.family === "jupiter") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#78350f");
    g.addColorStop(0.45, "#92400e");
    g.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
  } else if (hz.family === "venus" || hz.family === "ice") {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, hz.family === "venus" ? "#d97706" : "#0f172a");
    g.addColorStop(1, hz.family === "venus" ? "#92400e" : "#334155");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
    g.addColorStop(0, "#7dd3fc");
    g.addColorStop(1, "#e0f2fe");
    ctx.fillStyle = g;
    fillBleed(ctx, view, 0, view.cssH);
  }
  if (hz.family !== "earth" && scene !== "lander") {
    const horizonY = scene === "coupler" || scene === "dock" ? view.cssH * 0.42 : view.cssH * 0.28;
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
    { ...opts, factor: THIRD_LAYER.SKY, extraPx: OVERSCAN_PX, key: `${key}-sky` },
    (bctx) => drawSky(bctx, view),
  );
  withCachedLayer(
    ctx,
    view,
    cache,
    "mid",
    { ...opts, factor: THIRD_LAYER.MID, extraPx: OVERSCAN_PX, saturate: MID_SATURATE, key: `${key}-mid` },
    (bctx) => drawMid(bctx, view),
  );
}

export function drawGBadge(ctx, view, snap) {
  const hz = thirdHorizonOf(snap.g, snap.planetId);
  const text = `g ${formatUnsigned(hz.g, "m/s²")}`;
  ctx.save();
  ctx.font = "700 11px IBM Plex Mono, monospace";
  const w = ctx.measureText(text).width + 16;
  const h = 20;
  const x = HUD_SAFE_X + 10;
  const y = 44;
  roundRect(ctx, x, y, w, h, 8);
  paint(ctx, "rgba(15, 23, 42, 0.82)", "rgba(148, 163, 184, 0.4)", 1);
  ctx.fillStyle = "#e2e8f0";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + 8, y + h / 2);
  ctx.restore();
}

export function scorebugRect(view) {
  const w = 108;
  const h = 22;
  return { x: view.cssW - w - 22, y: view.cssH - h - 18, w, h };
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

export function drawHudTitle(ctx, view, title) {
  if (!isSceneHudOpen()) return;
  ctx.save();
  ctx.font = "700 13px Figtree, sans-serif";
  const w = ctx.measureText(title).width + 20;
  let x = view.cssW / 2;
  const y = 22;
  if (x - w / 2 < HUD_SAFE_X) x = HUD_SAFE_X + 12 + w / 2;
  roundRect(ctx, x - w / 2, y - 11, w, 22, 10);
  paint(ctx, "rgba(15, 23, 42, 0.82)", "rgba(148, 163, 184, 0.35)", 1);
  ctx.fillStyle = "#e2e8f0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, x, y);
  ctx.restore();
}

function pushForceLabel(labels, ox, oy, span, text, color) {
  const x = span.x2 + (span.x2 >= ox ? 8 : -8);
  const y = span.y2 - 8;
  if (inTelemetryBox(x, y)) return;
  labels.push({
    x,
    y,
    text,
    align: span.x2 >= ox ? "left" : "right",
    stroke: color,
  });
}

export function drawPairForces(ctx, ax, ay, bx, by, live, state, bodyA = {}, bodyB = {}) {
  const labels = [];
  const pair = live.pair;
  if (pair?.forceBonA && pair.forceBonA.magnitude > FORCE_EPSILON) {
    const len = scaleForceMagnitude(pair.forceBonA.magnitude);
    const span = forceArrowSpan(ax, ay, pair.forceBonA.direction, len, bodyA);
    drawArrow(ctx, span.x1, span.y1, span.x2, span.y2, COLOR_A, 2.8);
    const info = directionInfo(pair.forceBonA.direction);
    pushForceLabel(
      labels,
      ax,
      ay,
      span,
      `B→A ${formatUnsigned(pair.forceBonA.magnitude, "N")} ${info.arrow}`,
      COLOR_A,
    );
  }
  if (pair?.forceAonB && pair.forceAonB.magnitude > FORCE_EPSILON) {
    const len = scaleForceMagnitude(pair.forceAonB.magnitude);
    const span = forceArrowSpan(bx, by, pair.forceAonB.direction, len, bodyB);
    drawArrow(ctx, span.x1, span.y1, span.x2, span.y2, COLOR_B, 2.8);
    const info = directionInfo(pair.forceAonB.direction);
    pushForceLabel(
      labels,
      bx,
      by,
      span,
      `A→B ${formatUnsigned(pair.forceAonB.magnitude, "N")} ${info.arrow}`,
      COLOR_B,
    );
  }
  for (const extra of state.extras || []) {
    if (extra.enabled === false || extra.magnitude < FORCE_EPSILON) continue;
    const onA = extra.target === "A";
    const ox = onA ? ax : bx;
    const oy = onA ? ay : by;
    const body = onA ? bodyA : bodyB;
    const len = scaleForceMagnitude(extra.magnitude);
    const span = forceArrowSpan(ox, oy, extra.direction, len, body);
    ctx.save();
    ctx.setLineDash([4, 3]);
    drawArrow(ctx, span.x1, span.y1, span.x2, span.y2, COLOR_EXT, 2.6);
    ctx.restore();
    pushForceLabel(labels, ox, oy, span, `Fext ${formatUnsigned(extra.magnitude, "N")}`, COLOR_EXT);
  }
  if (state.showNetForce) {
    for (const [obj, ox, oy, body] of [
      [live.A, ax, ay, bodyA],
      [live.B, bx, by, bodyB],
    ]) {
      if (!obj?.net || obj.net.magnitude <= FORCE_EPSILON) continue;
      const len = scaleForceMagnitude(obj.net.magnitude, 56);
      const span = forceArrowSpan(ox, oy, obj.net.direction, len, body);
      ctx.save();
      ctx.setLineDash([6, 4]);
      drawArrow(ctx, span.x1, span.y1, span.x2, span.y2, COLOR_NET, 2.2);
      ctx.restore();
      const info = netDirection(obj.net);
      labels.push({
        x: (span.x1 + span.x2) / 2,
        y: Math.max(span.y1, span.y2) + 14,
        text: `Fnet ${formatUnsigned(obj.net.magnitude, "N")} ${info.arrow}`,
        align: "center",
        stroke: COLOR_NET,
      });
    }
  }
  return labels.filter((item) => !inTelemetryBox(item.x, item.y));
}

export { bleedX, fillBleed, MID_STROKE, MID_STROKE_W, HERO_INK, HERO_STROKE, withHeroIsolation };
