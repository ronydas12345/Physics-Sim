/**
 * Shared 3.3 scenario drawing: HUD safe zone, scalar energy badges, flat-capped height lines.
 * Potential energy is never drawn as a force arrow.
 */

import { CAMERA } from "../../../lib/camera.js";
import { formatSigned, formatUnsigned } from "../../../lib/potential.js";
import { isSceneHudOpen } from "../platform/scene-hud.js";
import { OVERSCAN_PX, bleedX, createParallaxCache, fillBleed, withCachedLayer } from "../scenarios/layers.js";

export const INK = "#0f172a";
export const HERO_INK = "#0f172a";
export const HERO_STROKE = 2.2;
export const SCENERY = "#475569";
export const SCENERY_STROKE = 1.25;
export const AMBER = "#f59e0b";
export const EMERALD = "#10b981";
export const CORAL = "#f43f5e";
export const CYAN = "#0284c7";
export const ORANGE = "#f97316";

export const TELEMETRY = Object.freeze({ x: 16, y: 14, w: 229 });
export const TELEMETRY_MAX_Y = 185;
export const HUD_SAFE_X = 255;
export const HUD_SAFE_Y = 195;
export const OBJECTIVE_W = 232;
export const PE_LAYER = Object.freeze({ SKY: 0.15, MID: 0.38 });
export const CONTACT_SHADOW = "rgba(15, 23, 42, 0.36)";
export const SPECULAR = "rgba(255, 255, 255, 0.92)";

export function peHorizonOf(g = 9.8, planetId = "") {
  const id = planetId || "";
  const gVal = Number.isFinite(Number(g)) ? Number(g) : 9.8;
  if (id === "moon" || id === "mercury") return { planetId: id, family: "airless", g: gVal };
  if (id === "mars") return { planetId: "mars", family: "mars", g: gVal };
  if (id === "venus") return { planetId: "venus", family: "venus", g: gVal };
  if (id === "jupiter" || id === "saturn" || id === "uranus" || id === "neptune") {
    return { planetId: id, family: "jupiter", g: gVal };
  }
  if (gVal < 2.4) return { planetId: "moon", family: "airless", g: gVal };
  if (gVal < 6) return { planetId: "mars", family: "mars", g: gVal };
  if (gVal > 18) return { planetId: "jupiter", family: "jupiter", g: gVal };
  return { planetId: id || "earth", family: "earth", g: gVal };
}

/** Open liquid water is stable on Earth-like surfaces only. */
export function supportsLiquidWater(g, planetId) {
  return peHorizonOf(g, planetId).family === "earth";
}

export function waterPalette(hz) {
  if (hz?.family === "airless") {
    return { top: "#155e75", mid: "#0e7490", deep: "#134e4a", lip: "#a5f3fc", poolTop: "#22d3ee", poolBot: "#0f766e" };
  }
  if (hz?.family === "mars") {
    return { top: "#b45309", mid: "#9a3412", deep: "#7c2d12", lip: "#fdba74", poolTop: "#ea580c", poolBot: "#7c2d12" };
  }
  if (hz?.family === "jupiter" || hz?.family === "venus") {
    return { top: "#d97706", mid: "#92400e", deep: "#78350f", lip: "#fde68a", poolTop: "#f59e0b", poolBot: "#78350f" };
  }
  return { top: "#0284c7", mid: "#0369a1", deep: "#0f294a", lip: "#bae6fd", poolTop: "#38bdf8", poolBot: "#0f766e" };
}

export function peLayerOpts(view, entityX, factor = PE_LAYER.SKY) {
  const cam = view?.camera || {};
  const center = view.cssW / 2;
  const follow = cam.mode === CAMERA.FOLLOW;
  const tracked = Number.isFinite(cam.parallaxX) ? center + cam.parallaxX : Number.isFinite(entityX) ? entityX : center;
  return {
    entityX: follow ? tracked : center,
    centerX: center,
    extraPx: OVERSCAN_PX,
    factor,
  };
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

export function createPeView(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return {
    cssW,
    cssH,
    dpr,
    originY: cssH * 0.88,
    floorY: cssH * 0.84,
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

export function paint(ctx, fill, stroke = INK, width = 1.5) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fill();
  ctx.stroke();
}

export function isolateHero(ctx, draw) {
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.38)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  draw();
  ctx.restore();
}

export function formatEnergy(U) {
  const a = Math.abs(U);
  const sign = U < 0 ? "−" : U > 0 ? "+" : "";
  if (a >= 1e6) return `${sign}${(a / 1e6).toFixed(2)} MJ`;
  if (a >= 1000) return `${sign}${(a / 1000).toFixed(2)} kJ`;
  return formatSigned(U, "J");
}

export function drawPill(ctx, x, y, text, { dark = true, align = "left" } = {}) {
  ctx.save();
  ctx.font = "700 11px IBM Plex Mono, monospace";
  const w = ctx.measureText(text).width + 14;
  const px = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
  roundRect(ctx, px, y - 9, w, 18, 8);
  if (dark) paint(ctx, "rgba(15, 23, 42, 0.88)", "rgba(248, 250, 252, 0.35)", 1.5);
  else paint(ctx, "rgba(248, 250, 252, 0.94)", "rgba(15, 23, 42, 0.28)", 1.5);
  ctx.fillStyle = dark ? "#f8fafc" : INK;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, px + 7, y);
  ctx.restore();
  return { x: px, w };
}

export function drawDimLine(ctx, x, y1, y2, label, { color = "#e2e8f0", badgeX } = {}) {
  const top = Math.min(y1, y2);
  const bot = Math.max(y1, y2);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(x - 5, top);
  ctx.lineTo(x + 5, top);
  ctx.moveTo(x, top);
  ctx.lineTo(x, bot);
  ctx.moveTo(x - 5, bot);
  ctx.lineTo(x + 5, bot);
  ctx.stroke();
  ctx.restore();
  if (label) {
    const mid = (top + bot) / 2;
    drawPill(ctx, badgeX ?? x + 8, mid, label, { dark: true });
  }
}

export function drawHrefLine(ctx, view, y, label, opts = {}) {
  ctx.save();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(view.cssW, y);
  ctx.stroke();
  ctx.setLineDash([]);
  const tabX = Number.isFinite(opts.tabX) ? opts.tabX : Math.max(HUD_SAFE_X + 12, view.cssW * 0.42);
  roundRect(ctx, tabX, y - 11, 132, 22, 8);
  paint(ctx, "#f59e0b", INK, 1.4);
  ctx.fillStyle = INK;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, tabX + 66, y);
  ctx.restore();
  return { x: tabX, y: y - 11, w: 132, h: 22 };
}

export function drawBandTint(ctx, view, yH, y0, ug) {
  const top = Math.min(yH, y0);
  const h = Math.abs(yH - y0);
  if (h < 1) return;
  ctx.fillStyle = ug >= 0 ? "rgba(16, 185, 129, 0.16)" : "rgba(244, 63, 94, 0.16)";
  ctx.fillRect(0, top, view.cssW, h);
}

export function drawTelemetryCard(ctx, title, lines) {
  if (!isSceneHudOpen()) return;
  const { x, y, w } = TELEMETRY;
  const headerHeight = 22;
  const lineHeight = 15;
  const font = "650 11px IBM Plex Mono, monospace";
  const wrapped = [];
  lines.forEach((line) => {
    wrapText(ctx, line.text, w - 20, font).forEach((text) => wrapped.push({ text, color: line.color }));
  });
  const h = Math.min(headerHeight + wrapped.length * lineHeight + 14, TELEMETRY_MAX_Y - y);
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  paint(ctx, "rgba(248, 250, 252, 0.94)", "rgba(15, 23, 42, 0.22)", 1);
  ctx.fillStyle = INK;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(title, x + 10, y + 7);
  ctx.font = font;
  wrapped.forEach((line, i) => {
    const rowY = y + headerHeight + i * lineHeight;
    if (rowY + 12 > TELEMETRY_MAX_Y) return;
    ctx.fillStyle = line.color || INK;
    ctx.fillText(line.text, x + 10, rowY);
  });
  ctx.restore();
}

export function drawObjectiveCard(ctx, view, title, body, challenge) {
  if (!isSceneHudOpen()) return { x: 0, y: 0, w: 0, h: 0 };
  const w = OBJECTIVE_W;
  const x = view.cssW - w - 12;
  const y = 52;
  const lines = wrapText(ctx, body, w - 20, "600 11px Figtree, sans-serif");
  const ch = challenge ? wrapText(ctx, challenge, w - 20, "650 11px Figtree, sans-serif") : [];
  const h = 36 + lines.length * 14 + (ch.length ? 10 + ch.length * 14 : 0) + 12;
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  paint(ctx, "rgba(15, 23, 42, 0.88)", "rgba(248, 250, 252, 0.22)", 1);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(title, x + 10, y + 8);
  ctx.font = "600 11px Figtree, sans-serif";
  ctx.fillStyle = "#cbd5e1";
  lines.forEach((line, i) => ctx.fillText(line, x + 10, y + 28 + i * 14));
  if (ch.length) {
    const cy = y + 32 + lines.length * 14;
    ctx.fillStyle = "#fde68a";
    ctx.font = "700 11px Figtree, sans-serif";
    ctx.fillText("Challenge", x + 10, cy);
    ctx.font = "650 11px Figtree, sans-serif";
    ctx.fillStyle = "#e2e8f0";
    ch.forEach((line, i) => ctx.fillText(line, x + 10, cy + 16 + i * 14));
  }
  ctx.restore();
  return { x, y, w, h };
}

export function drawFeedback(ctx, view, text, ok) {
  if (!text) return;
  ctx.save();
  ctx.font = "700 12px Figtree, sans-serif";
  const w = Math.min(view.cssW - HUD_SAFE_X - 28, ctx.measureText(text).width + 24);
  const x = HUD_SAFE_X + 8;
  const y = view.cssH - 36;
  roundRect(ctx, x, y, w, 24, 8);
  paint(ctx, ok ? "rgba(6, 78, 59, 0.92)" : "rgba(76, 29, 16, 0.92)", ok ? "#34d399" : "#fb923c", 1.4);
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + 12, y + 12);
  ctx.restore();
}

export function drawDisplacementArrow(ctx, x0, x1, y, color, label) {
  const dir = x1 >= x0 ? 1 : -1;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x1 - 9 * dir, y - 5);
  ctx.lineTo(x1 - 9 * dir, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (label) drawPill(ctx, (x0 + x1) / 2, y - 14, label, { dark: false, align: "center" });
}

export function wrapText(ctx, text, maxW, font) {
  ctx.save();
  ctx.font = font;
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let row = "";
  for (const word of words) {
    const next = row ? `${row} ${word}` : word;
    if (ctx.measureText(next).width > maxW && row) {
      lines.push(row);
      row = word;
    } else row = next;
  }
  if (row) lines.push(row);
  ctx.restore();
  return lines.slice(0, 5);
}

export function hitRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export { CAMERA, OVERSCAN_PX, bleedX, createParallaxCache, fillBleed, withCachedLayer, formatSigned, formatUnsigned };
