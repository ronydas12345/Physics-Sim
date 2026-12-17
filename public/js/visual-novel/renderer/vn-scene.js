/**
 * Story Mode scene: Scenario-style 2D vector facility with speaker-centered
 * camera and four parallax planes. Physics stays out of this file.
 */

import {
  OVERSCAN_PX,
  blitCachedLayer,
  createParallaxCache,
  ensureCachedLayer,
  fillBleed,
} from "../../scenarios/layers.js";

export const STORY_LAYER = Object.freeze({
  SKY: 0.15,
  MID: 0.38,
  NEAR: 0.75,
  FORE: 1,
});

export const CAMERA_MIN = -450;
export const CAMERA_MAX = 450;
export const CAMERA_MS = 550;
export const ORIGIN_CAMERA_X = 0;
export const MOON_RADIUS = 20;
export const CHARACTER_HEIGHT = 32;
export const STORY_OVERSCAN = OVERSCAN_PX;
export const CAMERA_BEZIER = Object.freeze([0.22, 1, 0.36, 1]);

export const SPEAKER_STATIONS = Object.freeze({
  mara: 40,
  elias: 240,
  ops: 420,
  narrator: 80,
});

const HERO_INK = "#0f172a";
const HERO_STROKE = 2.2;
const MID_INK = "#475569";
const MID_STROKE = 1.25;
const SPECULAR = "rgba(255, 255, 255, 0.92)";

export function speakerWorldX(speakerId) {
  if (!speakerId) return SPEAKER_STATIONS.narrator;
  return SPEAKER_STATIONS[speakerId] ?? SPEAKER_STATIONS.narrator;
}

export function clampCameraX(x) {
  return Math.max(CAMERA_MIN, Math.min(CAMERA_MAX, x));
}

export function storyLayerShift(cameraX, factor) {
  const dx = -(Number(cameraX) - ORIGIN_CAMERA_X) * factor;
  return dx === 0 ? 0 : dx;
}

export function cubicBezierEase(t, x1 = CAMERA_BEZIER[0], y1 = CAMERA_BEZIER[1], x2 = CAMERA_BEZIER[2], y2 = CAMERA_BEZIER[3]) {
  const target = Math.max(0, Math.min(1, t));
  let u = target;
  for (let i = 0; i < 8; i += 1) {
    const omu = 1 - u;
    const x = 3 * omu * omu * u * x1 + 3 * omu * u * u * x2 + u * u * u;
    const dx = 3 * omu * omu * x1 + 6 * omu * u * (x2 - x1) + 3 * u * u * (1 - x2);
    if (Math.abs(dx) < 1e-6) break;
    u -= (x - target) / dx;
    u = Math.max(0, Math.min(1, u));
  }
  const omu = 1 - u;
  return 3 * omu * omu * u * y1 + 3 * omu * u * u * y2 + u * u * u;
}

export function createStoryCamera() {
  return {
    x: ORIGIN_CAMERA_X,
    from: ORIGIN_CAMERA_X,
    to: ORIGIN_CAMERA_X,
    start: 0,
    duration: CAMERA_MS,
  };
}

export function retargetCamera(cam, speakerId, now, { snap = false } = {}) {
  const next = clampCameraX(speakerWorldX(speakerId));
  if (snap || Math.abs(next - cam.x) < 0.35) {
    cam.x = next;
    cam.from = next;
    cam.to = next;
    cam.start = now;
    return cam;
  }
  cam.from = cam.x;
  cam.to = next;
  cam.start = now;
  return cam;
}

export function stepCamera(cam, now) {
  const t = (now - cam.start) / (cam.duration || CAMERA_MS);
  if (t >= 1) {
    cam.x = cam.to;
    return cam.x;
  }
  if (t <= 0) return cam.x;
  cam.x = cam.from + (cam.to - cam.from) * cubicBezierEase(t);
  return cam.x;
}

const BUNKER_LEFT = -120;
const BUNKER_RIGHT = 260;
const BAY0_WORLD = -72;
const BAY1_WORLD = 28;
const BAY_W = 72;

export function layoutStoryScene(cssW, cssH) {
  const w = Math.max(1, cssW || 0);
  const h = Math.max(1, cssH || 0);
  return {
    cssW: w,
    cssH: h,
    originX: w * 0.5,
    groundTopY: h * 0.74,
    soilY: h * 0.85,
    railY: h * 0.78,
    horizonY: h * 0.56,
    moonX: w * 0.78,
    moonY: h * 0.16,
    moonR: MOON_RADIUS,
  };
}

function hash01(n) {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx, x, y, w, h, r = 3) {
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

function paintHero(ctx, fill, stroke = HERO_INK, width = HERO_STROKE) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fill();
  ctx.stroke();
}

function specularTop(ctx, x, y, w) {
  ctx.save();
  ctx.strokeStyle = SPECULAR;
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 1);
  ctx.lineTo(x + w - 2, y + 1);
  ctx.stroke();
  ctx.restore();
}

function worldX(layout, x, cameraX, factor) {
  return layout.originX + x + storyLayerShift(cameraX, factor);
}

function drawCircularMoon(ctx, cx, cy, r = MOON_RADIUS) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(243, 234, 216, 0.18)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#f3ead8";
  ctx.fill();
  ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.08, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.22, cy + r * 0.18, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + r * 0.05, cy - r * 0.32, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFarRidge(ctx, view, y, color, minH, maxH, seed, bottomY) {
  const x0 = -STORY_OVERSCAN;
  const x1 = view.cssW + STORY_OVERSCAN;
  const floor = Number.isFinite(bottomY) ? bottomY : y + 48;
  ctx.beginPath();
  ctx.moveTo(x0, floor);
  ctx.lineTo(x0, y - minH);
  for (let x = x0 + 16; x <= x1; x += 16) {
    const roll = Math.sin(x * 0.008 + seed);
    const jag = Math.sin(x * 0.021 + seed * 1.3);
    const n = hash01(x * 0.13 + seed);
    const h = minH + (maxH - minH) * (0.42 + 0.58 * (0.5 + 0.5 * roll * 0.85 + jag * 0.18 + (n - 0.5) * 0.16));
    ctx.lineTo(x, y - h);
  }
  ctx.lineTo(x1, floor);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = "rgba(15, 23, 42, 0.28)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawLatticeMast(ctx, x, groundY, h) {
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 5, groundY);
  ctx.lineTo(x, groundY - h);
  ctx.lineTo(x + 5, groundY);
  ctx.moveTo(x - 4, groundY - h * 0.35);
  ctx.lineTo(x + 4, groundY - h * 0.35);
  ctx.moveTo(x - 3, groundY - h * 0.65);
  ctx.lineTo(x + 3, groundY - h * 0.65);
  ctx.moveTo(x - 2.2, groundY - h * 0.18);
  ctx.lineTo(x + 2.2, groundY - h * 0.52);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(x, groundY - h - 3, 2.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawLayer0(ctx, view, layout) {
  const horizon = layout.horizonY;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#1e334d");
  sky.addColorStop(0.48, "#486b8a");
  sky.addColorStop(1, "#9db7cc");
  ctx.fillStyle = sky;
  fillBleed(ctx, view, 0, view.cssH, STORY_OVERSCAN);
  drawCircularMoon(ctx, layout.moonX, layout.moonY, layout.moonR);
  drawFarRidge(ctx, view, horizon, "#5b738a", 38, 82, 1.2, layout.groundTopY);
  drawFarRidge(ctx, view, horizon + 18, "#496178", 22, 52, 2.8, layout.groundTopY);
  drawLatticeMast(ctx, view.cssW * 0.11, horizon + 16, 44);
  drawLatticeMast(ctx, view.cssW * 0.84, horizon + 12, 44);
}

function drawFloodlight(ctx, x, groundY) {
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.lineTo(x, groundY - 58);
  ctx.stroke();
  roundRect(ctx, x - 8, groundY - 66, 20, 11, 2);
  paintHero(ctx, "#475569", HERO_INK, 1.6);
  ctx.fillStyle = "rgba(254, 240, 138, 0.55)";
  ctx.beginPath();
  ctx.moveTo(x + 2, groundY - 56);
  ctx.lineTo(x + 42, groundY);
  ctx.lineTo(x - 12, groundY);
  ctx.closePath();
  ctx.fill();
}

function drawFence(ctx, view, layout) {
  const y = layout.groundTopY - 26;
  const x0 = view.cssW * 0.25 - STORY_OVERSCAN * 0.15;
  const x1 = view.cssW * 1.4 + STORY_OVERSCAN * 0.2;
  ctx.save();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.moveTo(x0, y + 22);
  ctx.lineTo(x1, y + 22);
  ctx.stroke();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2.2;
  for (let x = x0; x <= x1; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, y - 2);
    ctx.lineTo(x, layout.groundTopY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 2);
    ctx.lineTo(x - 6, y - 10);
    ctx.moveTo(x, y - 2);
    ctx.lineTo(x + 6, y - 10);
    ctx.moveTo(x - 6, y - 10);
    ctx.lineTo(x + 6, y - 10);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(100, 116, 139, 0.35)";
  ctx.lineWidth = 1;
  for (let x = x0; x <= x1; x += 11) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 11, y + 22);
    ctx.moveTo(x + 11, y);
    ctx.lineTo(x, y + 22);
    ctx.stroke();
  }
  const gateX = view.cssW * 0.92;
  roundRect(ctx, gateX, y - 4, 58, 32, 2);
  ctx.fillStyle = "rgba(148, 163, 184, 0.45)";
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = MID_INK;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(gateX + 8, y);
  ctx.lineTo(gateX + 50, y + 22);
  ctx.moveTo(gateX + 50, y);
  ctx.lineTo(gateX + 8, y + 22);
  ctx.stroke();
  ctx.restore();
  drawFloodlight(ctx, x0 + 40, layout.groundTopY);
  drawFloodlight(ctx, view.cssW * 1.12, layout.groundTopY);
}

function drawScrub(ctx, view, layout) {
  const y0 = layout.groundTopY;
  const y1 = layout.soilY;
  const grass = ctx.createLinearGradient(0, y0, 0, y1);
  grass.addColorStop(0, "#7a825c");
  grass.addColorStop(1, "#666e4c");
  ctx.fillStyle = grass;
  fillBleed(ctx, view, y0, y1 - y0, STORY_OVERSCAN);
  ctx.strokeStyle = "#4d5938";
  ctx.lineWidth = 1.15;
  const { x0, x1 } = { x0: -STORY_OVERSCAN, x1: view.cssW + STORY_OVERSCAN };
  for (let x = x0 + 6; x < x1; x += 9) {
    const h = 4 + hash01(x * 0.7) * 7;
    ctx.beginPath();
    ctx.moveTo(x, y0 + 2);
    ctx.quadraticCurveTo(x + 2, y0 - h * 0.6, x + 1, y0 - h);
    ctx.stroke();
  }
  ctx.fillStyle = "#7c6a52";
  for (let x = x0 + 18; x < x1; x += 37) {
    ctx.beginPath();
    ctx.arc(x, y0 + 8 + hash01(x) * 6, 1.6 + hash01(x + 3) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLayer1(ctx, view, layout) {
  drawScrub(ctx, view, layout);
  drawFence(ctx, view, layout);
}

function drawBerm(ctx, x, groundY, w, h, left) {
  ctx.beginPath();
  if (left) {
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + w * 0.16, groundY - h);
    ctx.lineTo(x + w * 0.92, groundY - h * 0.18);
    ctx.lineTo(x + w, groundY);
  } else {
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + w * 0.08, groundY - h * 0.18);
    ctx.lineTo(x + w * 0.84, groundY - h);
    ctx.lineTo(x + w, groundY);
  }
  ctx.closePath();
  const soil = ctx.createLinearGradient(x, groundY - h, x, groundY);
  soil.addColorStop(0, "#5c6b43");
  soil.addColorStop(0.62, "#5c6b43");
  soil.addColorStop(1, "#6b5b45");
  paintHero(ctx, soil);
  ctx.save();
  ctx.beginPath();
  if (left) {
    ctx.moveTo(x + w * 0.04, groundY - 6);
    ctx.lineTo(x + w * 0.18, groundY - h + 4);
    ctx.lineTo(x + w * 0.78, groundY - h * 0.28);
    ctx.lineTo(x + w * 0.9, groundY - 8);
  } else {
    ctx.moveTo(x + w * 0.1, groundY - 8);
    ctx.lineTo(x + w * 0.22, groundY - h * 0.28);
    ctx.lineTo(x + w * 0.82, groundY - h + 4);
    ctx.lineTo(x + w * 0.96, groundY - 6);
  }
  ctx.closePath();
  ctx.fillStyle = "#5c6b43";
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#4d5938";
  ctx.lineWidth = 1.1;
  const tuftX = left ? x + w * 0.22 : x + w * 0.7;
  for (let i = 0; i < 7; i += 1) {
    const tx = tuftX + i * 8 * (left ? 1 : -1);
    ctx.beginPath();
    ctx.moveTo(tx, groundY - h * 0.82);
    ctx.lineTo(tx + 1, groundY - h * 0.82 - 5);
    ctx.stroke();
  }
}

function drawChevrons(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#eab308";
  for (let i = -h; i < w + h; i += 9) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i + 7, y);
    ctx.lineTo(x + i + 7 - h, y + h);
    ctx.lineTo(x + i - h, y + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBlastBay(ctx, x, y, w, h) {
  drawChevrons(ctx, x - 7, y - 8, w + 14, 8);
  drawChevrons(ctx, x - 7, y + h, w + 14, 8);
  roundRect(ctx, x - 3, y - 2, w + 6, h + 4, 2);
  paintHero(ctx, "#334155");
  roundRect(ctx, x, y, w, h, 2);
  paintHero(ctx, "#475569");
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 8);
  ctx.lineTo(x + w - 8, y + h - 8);
  ctx.moveTo(x + w - 8, y + 8);
  ctx.lineTo(x + 8, y + h - 8);
  ctx.moveTo(x + w / 2, y + 6);
  ctx.lineTo(x + w / 2, y + h - 6);
  ctx.stroke();
  ctx.fillStyle = "rgba(254, 240, 138, 0.82)";
  roundRect(ctx, x + 10, y - 6, w - 20, 5, 1);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x + 16, y + h - 7, w - 32, 7);
}

function drawBunker(ctx, layout, cameraX) {
  const groundY = layout.groundTopY;
  const left = worldX(layout, BUNKER_LEFT, cameraX, STORY_LAYER.NEAR);
  const right = worldX(layout, BUNKER_RIGHT, cameraX, STORY_LAYER.NEAR);
  const w = right - left;
  const h = 124;
  const y = groundY - h + 10;
  drawBerm(ctx, left - 78, groundY, 108, 92, true);
  drawBerm(ctx, right - 32, groundY, 110, 92, false);

  ctx.beginPath();
  ctx.moveTo(left - 4, groundY);
  ctx.lineTo(left + 22, y + 26);
  ctx.lineTo(left + w - 22, y + 26);
  ctx.lineTo(left + w + 4, groundY);
  ctx.closePath();
  paintHero(ctx, "#94a3b8");

  roundRect(ctx, left + 20, y, w - 40, h - 10, 3);
  paintHero(ctx, "#cbd5e1");
  specularTop(ctx, left + 20, y, w - 40);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.15;
  for (let gx = left + 52; gx < left + w - 36; gx += 28) {
    ctx.beginPath();
    ctx.moveTo(gx, y + 8);
    ctx.lineTo(gx, groundY - 8);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(left + 26, y + 34);
  ctx.lineTo(left + w - 26, y + 34);
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = HERO_STROKE;
  [
    [left + 6, y + 30, 24, h - 42],
    [left + w * 0.5 - 15, y + 20, 30, h - 30],
    [left + w - 32, y + 30, 24, h - 42],
  ].forEach(([bx, by, bw]) => {
    ctx.beginPath();
    ctx.moveTo(bx, groundY);
    ctx.lineTo(bx + 7, by);
    ctx.lineTo(bx + bw - 7, by);
    ctx.lineTo(bx + bw, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  const bay0 = worldX(layout, BAY0_WORLD, cameraX, STORY_LAYER.NEAR);
  const bay1 = worldX(layout, BAY1_WORLD, cameraX, STORY_LAYER.NEAR);
  drawBlastBay(ctx, bay0, y + 48, BAY_W, 66);
  drawBlastBay(ctx, bay1, y + 48, BAY_W, 66);

  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(left + 32, y + 56);
  ctx.lineTo(left + 32, y + 16);
  ctx.lineTo(left + w - 36, y + 16);
  ctx.lineTo(left + w - 36, y + 40);
  ctx.stroke();
  roundRect(ctx, left + w - 54, y + 8, 16, 14, 2);
  paintHero(ctx, "#64748b", HERO_INK, 1.5);

  const cabX = left + w * 0.4;
  const cabY = y - 36;
  ctx.beginPath();
  ctx.moveTo(cabX - 6, cabY + 40);
  ctx.lineTo(cabX + 4, cabY);
  ctx.lineTo(cabX + 92, cabY);
  ctx.lineTo(cabX + 98, cabY + 40);
  ctx.closePath();
  paintHero(ctx, "#94a3b8");
  specularTop(ctx, cabX + 4, cabY, 88);
  roundRect(ctx, cabX + 10, cabY + 8, 22, 18, 2);
  paintHero(ctx, "#bae6fd", HERO_INK, 1.6);
  roundRect(ctx, cabX + 36, cabY + 8, 22, 18, 2);
  paintHero(ctx, "#38bdf8", HERO_INK, 1.6);
  roundRect(ctx, cabX + 62, cabY + 8, 18, 18, 2);
  paintHero(ctx, "#bae6fd", HERO_INK, 1.6);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(cabX - 2, cabY + 40);
  ctx.lineTo(cabX - 2, cabY - 2);
  ctx.lineTo(cabX + 96, cabY - 2);
  ctx.lineTo(cabX + 96, cabY + 40);
  ctx.stroke();

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cabX + 112, cabY + 12, 13, 0.35, Math.PI * 1.72);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cabX + 128, cabY + 8, 15, 5.5, -0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cabX + 112, cabY + 24);
  ctx.lineTo(cabX + 112, cabY + 40);
  ctx.stroke();

  const stackX = left - 48;
  [
    [stackX, 80, 10],
    [stackX + 18, 64, 10],
  ].forEach(([sx, sh, sw]) => {
    roundRect(ctx, sx, groundY - sh, sw, sh, 1);
    paintHero(ctx, "#475569");
    roundRect(ctx, sx - 2, groundY - sh - 5, sw + 4, 6, 1);
    paintHero(ctx, "#334155");
  });

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(right - 6, groundY);
  ctx.lineTo(right + 8, groundY - 82);
  ctx.lineTo(right + 22, groundY);
  ctx.moveTo(right, groundY - 30);
  ctx.lineTo(right + 16, groundY - 30);
  ctx.moveTo(right + 2, groundY - 54);
  ctx.lineTo(right + 14, groundY - 54);
  ctx.stroke();
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(right + 8, groundY - 86, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrack(ctx, x0, x1, y) {
  const lo = Math.min(x0, x1);
  const hi = Math.max(x0, x1);
  ctx.fillStyle = "#64748b";
  ctx.fillRect(lo - 4, y + 5, hi - lo + 12, 7);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(lo - 4, y + 5, hi - lo + 12, 7);
  for (let x = lo; x < hi; x += 14) {
    roundRect(ctx, x, y + 2, 10, 9, 1);
    paintHero(ctx, "#5c4938", HERO_INK, 1.15);
  }
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(x0, y + 3);
  ctx.lineTo(x1, y + 3);
  ctx.moveTo(x0, y + 9);
  ctx.lineTo(x1, y + 9);
  ctx.stroke();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x0, y + 2);
  ctx.lineTo(x1, y + 2);
  ctx.moveTo(x0, y + 8);
  ctx.lineTo(x1, y + 8);
  ctx.stroke();
}

function drawRails(ctx, layout, cameraX) {
  const door0 = worldX(layout, BAY0_WORLD, cameraX, STORY_LAYER.NEAR);
  const door1 = worldX(layout, BAY1_WORLD, cameraX, STORY_LAYER.NEAR);
  const end0 = worldX(layout, 520, cameraX, STORY_LAYER.NEAR);
  const end1 = worldX(layout, 555, cameraX, STORY_LAYER.NEAR);
  drawTrack(ctx, door0, end0, layout.groundTopY + 6);
  drawTrack(ctx, door1, end1, layout.groundTopY + 18);
}

function drawSignalMast(ctx, x, groundY) {
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.lineTo(x, groundY - 36);
  ctx.stroke();
  roundRect(ctx, x - 7, groundY - 54, 14, 22, 2);
  paintHero(ctx, "#1e293b", HERO_INK, 1.8);
  ["#ef4444", "#f59e0b", "#22c55e"].forEach((color, i) => {
    ctx.beginPath();
    ctx.arc(x, groundY - 48 + i * 7, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}

function drawJunctionBox(ctx, x, groundY) {
  roundRect(ctx, x, groundY - 16, 18, 16, 2);
  paintHero(ctx, "#94a3b8", HERO_INK, 1.5);
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.fillRect(x + 3, groundY - 12, 12, 3);
}

function drawSoil(ctx, view, layout) {
  const y0 = layout.soilY;
  const top = ctx.createLinearGradient(0, y0, 0, view.cssH);
  top.addColorStop(0, "#5c4938");
  top.addColorStop(0.45, "#5c4938");
  top.addColorStop(1, "#423326");
  ctx.fillStyle = top;
  fillBleed(ctx, view, y0, view.cssH - y0, STORY_OVERSCAN);
  ctx.strokeStyle = "rgba(27, 20, 15, 0.35)";
  ctx.lineWidth = 1;
  const { x0, x1 } = { x0: -STORY_OVERSCAN, x1: view.cssW + STORY_OVERSCAN };
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0 + i * 7);
    ctx.lineTo(x1, y0 + i * 7 + Math.sin(i) * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(90, 74, 58, 0.55)";
  for (let x = x0 + 20; x < x1; x += 54) {
    ctx.beginPath();
    ctx.ellipse(x, y0 + 14, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFigure(ctx, x, groundY, { coat, hair, skin = "#e8c4a8", speaking, name }) {
  const s = CHARACTER_HEIGHT * (speaking ? 1.2 : 1);
  const hipY = groundY - s * 0.4;
  const shoulderY = hipY - s * 0.34;
  const headY = shoulderY - s * 0.26;
  ctx.save();
  if (speaking) {
    ctx.fillStyle = "rgba(254, 243, 199, 0.55)";
    ctx.beginPath();
    ctx.arc(x, headY, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(253, 224, 71, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x, groundY + 2, 14, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x - 4, hipY);
  ctx.lineTo(x - 5, groundY - 2);
  ctx.moveTo(x + 4, hipY);
  ctx.lineTo(x + 6, groundY - 2);
  ctx.stroke();
  roundRect(ctx, x - 7, groundY - 5, 6, 5, 1);
  paintHero(ctx, "#1e293b", HERO_INK, 1.4);
  roundRect(ctx, x + 2, groundY - 5, 6, 5, 1);
  paintHero(ctx, "#1e293b", HERO_INK, 1.4);
  roundRect(ctx, x - 6, hipY - 2, 12, 8, 3);
  paintHero(ctx, "#1e293b");
  roundRect(ctx, x - 8, shoulderY, 16, hipY - shoulderY + 3, 4);
  paintHero(ctx, coat);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x - 7, shoulderY + 4);
  ctx.lineTo(x - 11, hipY + (speaking ? -6 : 4));
  ctx.moveTo(x + 7, shoulderY + 4);
  ctx.lineTo(x + 11, hipY + (speaking ? -2 : 4));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, headY, 6.2, 0, Math.PI * 2);
  paintHero(ctx, skin, HERO_INK, 1.8);
  ctx.beginPath();
  ctx.arc(x, headY - 2, 6.4, Math.PI, Math.PI * 2);
  paintHero(ctx, hair, HERO_INK, 1.4);
  if (speaking) {
    ctx.strokeStyle = "rgba(253, 230, 138, 0.95)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, headY, 7.4, 0, Math.PI * 2);
    ctx.stroke();
    const label = name || " ";
    ctx.font = "700 9px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tw = Math.max(28, ctx.measureText(label).width + 10);
    roundRect(ctx, x - tw / 2, headY - 22, tw, 12, 6);
    ctx.fillStyle = "#fef3c7";
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.4;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = HERO_INK;
    ctx.fillText(label, x, headY - 16);
  }
  ctx.restore();
}

function drawCast(ctx, layout, cameraX, speakerId, indoor) {
  const groundY = indoor ? layout.groundTopY + 10 : layout.groundTopY + 12;
  const factor = STORY_LAYER.FORE;
  const maraX = worldX(layout, SPEAKER_STATIONS.mara, cameraX, factor);
  const eliasX = worldX(layout, SPEAKER_STATIONS.elias, cameraX, factor);
  const opsX = worldX(layout, SPEAKER_STATIONS.ops, cameraX, factor);
  drawFigure(ctx, maraX, groundY, {
    coat: "#3d5a80",
    hair: "#1b2430",
    speaking: speakerId === "mara",
    name: "Mara",
  });
  drawFigure(ctx, eliasX, groundY, {
    coat: "#9a3f12",
    hair: "#4a3424",
    skin: "#d9b08c",
    speaking: speakerId === "elias",
    name: "Elias",
  });
  drawFigure(ctx, opsX, groundY, {
    coat: "#eab308",
    hair: "#1e293b",
    speaking: speakerId === "ops",
    name: "Ops",
  });
}

function drawInteriorVeil(ctx, view, layout, kind) {
  if (kind !== "facility-interior" && kind !== "control-room") return;
  ctx.fillStyle = kind === "control-room" ? "rgba(12, 16, 24, 0.42)" : "rgba(30, 41, 59, 0.28)";
  ctx.fillRect(0, 0, view.cssW, layout.groundTopY);
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(0, 0, 36, layout.groundTopY);
  ctx.fillRect(view.cssW - 36, 0, 36, layout.groundTopY);
  ctx.fillRect(0, 0, view.cssW, 22);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = HERO_STROKE;
  ctx.strokeRect(36, 22, view.cssW - 72, layout.groundTopY - 22);
  if (kind === "control-room") {
    roundRect(ctx, 54, layout.groundTopY - 70, 120, 48, 4);
    paintHero(ctx, "#1e293b");
    ctx.fillStyle = "#12c4d4";
    ctx.fillRect(64, layout.groundTopY - 58, 28, 10);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(98, layout.groundTopY - 58, 28, 10);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(132, layout.groundTopY - 58, 28, 10);
  }
}

export function drawStoryScene(ctx, view, state) {
  if (!ctx || !view) return;
  const layout = state?.layout || layoutStoryScene(view.cssW, view.cssH);
  const cameraX = Number.isFinite(state?.cameraX) ? state.cameraX : ORIGIN_CAMERA_X;
  const speakerId = state?.speakerId ?? null;
  const background = state?.background || "facility-exterior";
  const cache = state?.cache;
  const indoor = background === "facility-interior" || background === "control-room";

  const skyDx = storyLayerShift(cameraX, STORY_LAYER.SKY);
  const midDx = storyLayerShift(cameraX, STORY_LAYER.MID);
  const skyBuf = cache
    ? ensureCachedLayer(cache, "vn-sky", view, { extraPx: STORY_OVERSCAN, key: `${background}|sky` }, (bctx) => {
        drawLayer0(bctx, view, layout);
      })
    : null;
  if (skyBuf) blitCachedLayer(ctx, skyBuf, skyDx, 1);
  else {
    ctx.save();
    ctx.translate(skyDx, 0);
    drawLayer0(ctx, view, layout);
    ctx.restore();
  }

  const midBuf = cache
    ? ensureCachedLayer(cache, "vn-mid", view, { extraPx: STORY_OVERSCAN, key: `${background}|mid` }, (bctx) => {
        drawLayer1(bctx, view, layout);
      })
    : null;
  if (midBuf) blitCachedLayer(ctx, midBuf, midDx, indoor ? 0.55 : 1);
  else {
    ctx.save();
    ctx.globalAlpha = indoor ? 0.55 : 1;
    ctx.translate(midDx, 0);
    drawLayer1(ctx, view, layout);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(storyLayerShift(cameraX, STORY_LAYER.NEAR), 0);
  drawBunker(ctx, layout, 0);
  drawRails(ctx, layout, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(storyLayerShift(cameraX, STORY_LAYER.FORE), 0);
  drawSignalMast(ctx, worldX(layout, 168, 0, STORY_LAYER.FORE), layout.groundTopY);
  drawSignalMast(ctx, worldX(layout, 310, 0, STORY_LAYER.FORE), layout.groundTopY);
  drawJunctionBox(ctx, worldX(layout, 198, 0, STORY_LAYER.FORE), layout.groundTopY);
  drawJunctionBox(ctx, worldX(layout, 348, 0, STORY_LAYER.FORE), layout.groundTopY);
  ctx.restore();

  drawSoil(ctx, view, layout);
  drawInteriorVeil(ctx, view, layout, background);
  drawCast(ctx, layout, cameraX, speakerId, indoor);
}

export function mountStoryScene(host) {
  const canvas = host?.querySelector?.("[data-vn-scene-canvas]");
  if (!canvas || typeof requestAnimationFrame !== "function") {
    return {
      setSpeaker() {},
      setBackground() {},
      setReducedMotion() {},
      camera: createStoryCamera(),
      destroy() {},
    };
  }
  const cache = createParallaxCache();
  const camera = createStoryCamera();
  let background = host.dataset?.bg || "facility-exterior";
  let speakerId = null;
  let reduced = false;
  let raf = 0;
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let ctx = canvas.getContext("2d");

  function resize() {
    const bounds = host.getBoundingClientRect();
    cssW = Math.max(1, bounds.width || host.clientWidth || 1);
    cssH = Math.max(1, bounds.height || host.clientHeight || 1);
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function paint(now) {
    if (reduced) {
      camera.x = camera.to;
      camera.from = camera.to;
    } else stepCamera(camera, now);
    const view = { cssW, cssH, dpr };
    const layout = layoutStoryScene(cssW, cssH);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    drawStoryScene(ctx, view, { cameraX: camera.x, speakerId, background, cache, layout });
  }

  function loop(now) {
    paint(now);
    raf = requestAnimationFrame(loop);
  }

  resize();
  paint(performance.now());
  raf = requestAnimationFrame(loop);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => resize()) : null;
  ro?.observe(host);

  return {
    camera,
    setSpeaker(id, now = performance.now(), opts = {}) {
      speakerId = id || null;
      retargetCamera(camera, speakerId, now, { snap: reduced || opts.snap });
    },
    setBackground(id) {
      if (!id || id === background) return;
      background = id;
      cache.slots = Object.create(null);
    },
    setReducedMotion(on) {
      reduced = Boolean(on);
      if (reduced) {
        camera.x = camera.to;
        camera.from = camera.to;
      }
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    },
  };
}
