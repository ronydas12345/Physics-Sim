/**
 * Missile / target-truck scenario for simulation 1.5.
 * Physics stays in lib/projectile.js. This file only draws and times the scene.
 */

import { createView } from "../render.js";
import { playScenarioSound, stopThruster } from "./audio.js";
import {
  HAZE,
  OVERSCAN_PX,
  bleedX,
  createParallaxCache,
  drawPlanetBadge,
  fillBleed,
  frameTime,
  withCachedLayer,
  withLayer,
} from "./layers.js";
import { drawEarthFromMoon } from "./lunar-earth.js";
import { drawPlanetFloor } from "../planet-surface.js";
import { isGasGiant, planetSurfaceKind } from "/lib/planets.js";
import {
  FLOOR_Y,
  createMissileMachine,
  lerp,
  tankRaiseLayout,
  tankXFrom,
} from "./missile-machine.js";

const INK = "#243044";
const HERO_INK = "#0f172a";
const AERO_INK = "#181c22";
const RANGE_FAR = 0;
const RANGE_MID = 0;
const RANGE_NEAR = 0;
const CIRRUS_DRIFT_PX_S = 0.15;

function labPack(frame) {
  const scene = frame.scene;
  return scene?.id === "custom" || !scene?.name;
}

function spaceLook(frame) {
  if (labPack(frame)) return false;
  return frame.planetId && frame.planetId !== "earth";
}

function lookOf(frame) {
  if (labPack(frame)) return "lab";
  if (spaceLook(frame)) return "space";
  return "earth";
}

function worldKind(frame) {
  if (labPack(frame)) return "lab";
  const id = frame.planetId;
  if (!id || id === "earth") return "earth";
  if (id === "moon" || id === "mercury") return "airless";
  if (id === "mars") return "mars";
  if (isGasGiant(id)) return "gas";
  return "rocky";
}

function unit(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function sound(frame, court, lab) {
  playScenarioSound(labPack(frame) ? lab || `lab-${court}` : court);
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function polygon(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
  ctx.closePath();
}

function paint(ctx, fill, stroke = INK, width = 1.5) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fill();
  ctx.stroke();
}

function kit(look) {
  if (look === "lab") {
    return {
      body: "#9aa3ad",
      bodyDark: "#6d7782",
      bodyLight: "#c5ccd4",
      cab: "#b7c0c8",
      window: "#d7e0e6",
      stripe: "#c9a227",
      metal: "#5c636c",
      rubber: "#2a3038",
      hub: "#8a939c",
      missile: "#e8c547",
      fin: "#4a5564",
      tank: "#b8bfc6",
      tankDark: "#7a838d",
      turret: "#8d97a1",
      track: "#3a4048",
      accent: "#c9a227",
      flame: "#f4efe6",
      flameCore: "#f4efe6",
      flameGlow: "#e8c547",
      ink: "#243044",
    };
  }
  if (look === "space") {
    return {
      body: "#e2e5e9",
      bodyDark: "#4b5563",
      bodyLight: "#f1f5f9",
      cab: "#e2e5e9",
      window: "#f59e0b",
      stripe: "#d96b27",
      metal: "#4b5563",
      rubber: "#374151",
      hub: "#9ca3af",
      missile: "#d97706",
      fin: "#4b5563",
      tank: "#94a3b8",
      tankDark: "#d6cbbd",
      turret: "#cbd5e1",
      track: "#272e36",
      accent: "#d96b27",
      flame: "#e5e7eb",
      flameCore: "#f8fafc",
      flameGlow: "#94a3b8",
      ink: AERO_INK,
    };
  }
  return {
    body: "#4d6142",
    bodyDark: "#3d4b34",
    bodyLight: "#6e7f58",
    cab: "#4e5e40",
    window: "#7d9098",
    stripe: "#3f4c32",
    metal: "#4a5248",
    rubber: "#1a1c1a",
    hub: "#4a4c48",
    missile: "#c9b36a",
    fin: "#4a5248",
    tank: "#d6b888",
    tankDark: "#8c734b",
    turret: "#ddcca0",
    track: "#2c2a26",
    accent: "#6a5a3a",
    flame: "#ffb15c",
    flameCore: "#ffe7a0",
    flameGlow: "#e24a10",
    ink: "#243044",
  };
}

function groundTopY(view) {
  return view.originY;
}

function fillSpline(ctx, view, y, fill, heightFn, dip = 0) {
  const { x0, x1 } = bleedX(view);
  ctx.beginPath();
  ctx.moveTo(x0, y + 10);
  ctx.lineTo(x0, y - heightFn(x0) + dip);
  for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, y - heightFn(x) + dip);
  ctx.lineTo(x1, y + 10);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function alpineHeight(view, x) {
  const { x0, w } = bleedX(view);
  const t = Math.max(0, Math.min(1, (x - x0) / Math.max(1, w)));
  return 75 + Math.sin(t * Math.PI * 1.6) * 18 + Math.sin(t * Math.PI * 4.2) * 10 + t * 8;
}

function hillHeight(view, x) {
  const { x0, w } = bleedX(view);
  const t = Math.max(0, Math.min(1, (x - x0) / Math.max(1, w)));
  return 22 + Math.sin(t * Math.PI * 2.4) * 14 + Math.sin(t * Math.PI * 6.1) * 6;
}

function wrapSpan(offset, span) {
  const width = Math.max(1, span);
  return ((offset % width) + width) % width;
}

function drawCumulous(ctx, view, timeMs, kind) {
  if (kind !== "earth") return;
  ctx.save();
  ctx.globalAlpha = 0.75;
  const span = view.cssW + OVERSCAN_PX * 2;
  const t = timeMs / 1000;
  for (let i = 0; i < 4; i += 1) {
    const x = wrapSpan(t * CIRRUS_DRIFT_PX_S + i * 220, span) - OVERSCAN_PX;
    const y = 20 + i * 16;
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.ellipse(x + 10, y + 8, 42, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(x, y, 28, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 24, y - 6, 22, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 46, y + 2, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX + wrapSpan(t * CIRRUS_DRIFT_PX_S * 0.5, 400), 28);
  ctx.lineTo(view.cssW * 0.55, 22);
  ctx.stroke();
  ctx.restore();
}

function drawRangeSky(ctx, view, scene, frame, time) {
  const { cssH, originY } = view;
  const kind = worldKind(frame);
  const sky = ctx.createLinearGradient(0, 0, 0, originY);
  if (kind === "earth") {
    sky.addColorStop(0, "#76b3e2");
    sky.addColorStop(1, "#cfe4f5");
  } else if (kind === "airless") {
    sky.addColorStop(0, "#090d16");
    sky.addColorStop(1, "#1e293b");
  } else if (kind === "mars") {
    sky.addColorStop(0, "#c97a4b");
    sky.addColorStop(1, "#8f4726");
  } else {
    sky.addColorStop(0, scene.skyTop);
    sky.addColorStop(1, scene.skyBottom);
  }
  ctx.fillStyle = sky;
  fillBleed(ctx, view, 0, cssH);
  if (kind === "airless") {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 26; i += 1) {
      const x = 16 + ((i * 97) % Math.max(40, view.cssW - 32));
      const y = 10 + ((i * 53) % Math.max(36, originY - 70));
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? 1.6 : 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (frame.planetId === "moon") drawEarthFromMoon(ctx, view);
  }
  if (kind === "earth") drawCumulous(ctx, view, time, kind);
  if (labPack(frame)) {
    ctx.strokeStyle = scene.grid;
    ctx.lineWidth = 1;
    for (let x = view.pad.l; x < view.cssW; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, originY);
      ctx.stroke();
    }
  }
}

function drawRangeFar(ctx, view, scene, frame) {
  if (labPack(frame)) return;
  const y = groundTopY(view) - 52;
  const kind = worldKind(frame);
  if (kind === "earth") {
    fillSpline(ctx, view, y, "#93a8ba", (x) => alpineHeight(view, x), 8);
    fillSpline(ctx, view, y, "#6c8772", (x) => alpineHeight(view, x) * 0.62, 0);
    ctx.fillStyle = "rgba(248, 250, 252, 0.35)";
    const { x0, x1 } = bleedX(view);
    for (let x = x0; x < x1; x += 28) {
      const h = alpineHeight(view, x);
      if (h > 88) ctx.fillRect(x, y - h - 4, 10, 8);
    }
  } else if (kind === "mars") {
    fillSpline(ctx, view, y, "#9a4a2a", (x) => alpineHeight(view, x) * 0.9, 10);
    ctx.save();
    ctx.globalAlpha = 0.65;
    fillSpline(ctx, view, y, "#7c361d", (x) => alpineHeight(view, x) * 0.7, 0);
    ctx.restore();
    ctx.fillStyle = "#7a2e16";
    ctx.beginPath();
    ctx.ellipse(view.cssW * 0.72, y - 88, 54, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "airless") {
    fillSpline(ctx, view, y, "#6b7280", (x) => alpineHeight(view, x) * 0.7, 6);
    fillSpline(ctx, view, y, "#4b5563", (x) => alpineHeight(view, x) * 0.48, 0);
    ctx.fillStyle = "#1e3a8a";
    for (let i = 0; i < 9; i += 1) ctx.fillRect(view.cssW * 0.58 + i * 14, y - 20, 11, 7);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(view.cssW * 0.7, y - 8);
    ctx.lineTo(view.cssW * 1.08, y - 26);
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(view.cssW * 0.42, y, 14, Math.PI, 0);
    ctx.fill();
  } else {
    fillSpline(ctx, view, y, scene.groundDark, (x) => alpineHeight(view, x) * 0.5, 0);
  }
  const { x0, w } = bleedX(view);
  ctx.fillStyle = kind === "earth" ? "rgba(203, 218, 230, 0.35)" : HAZE;
  ctx.fillRect(x0, y - 24, w, 40);
}

function drawPineGrove(ctx, x, y, s) {
  ctx.fillStyle = "#2f4f32";
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s * 0.38, y - s * 0.35);
  ctx.lineTo(x - s * 0.38, y - s * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3e6341";
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.72);
  ctx.lineTo(x + s * 0.32, y - s * 0.18);
  ctx.lineTo(x - s * 0.32, y - s * 0.18);
  ctx.closePath();
  ctx.fill();
}

function drawBunker(ctx, x, y) {
  ctx.fillStyle = "#94a3b8";
  ctx.strokeStyle = "rgba(51, 65, 85, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 8, y - 32);
  ctx.lineTo(x + 68, y - 32);
  ctx.lineTo(x + 76, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(x + 18, y - 24, 28, 6);
  ctx.strokeRect(x + 18, y - 24, 28, 6);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x + 58, y - 40, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(x + 70, y - 46);
  ctx.lineTo(x + 82, y - 58);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.moveTo(x + 82, y - 58);
  ctx.lineTo(x + 92, y - 54);
  ctx.lineTo(x + 82, y - 50);
  ctx.closePath();
  ctx.fill();
}

function drawRadarTower(ctx, x, y) {
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.lineTo(x, y - 64);
  ctx.lineTo(x + 10, y);
  ctx.moveTo(x - 6, y - 22);
  ctx.lineTo(x + 6, y - 22);
  ctx.moveTo(x - 5, y - 40);
  ctx.lineTo(x + 5, y - 40);
  ctx.stroke();
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.arc(x, y - 70, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(51, 65, 85, 0.35)";
  ctx.stroke();
  ctx.strokeStyle = "#94a3b8";
  ctx.beginPath();
  ctx.ellipse(x + 14, y - 62, 8, 3, -0.4, 0, Math.PI * 2);
  ctx.stroke();
}

function drawLookout(ctx, x, y) {
  ctx.fillStyle = "#64748b";
  ctx.fillRect(x, y - 20, 36, 20);
  ctx.strokeStyle = "rgba(51, 65, 85, 0.35)";
  ctx.strokeRect(x, y - 20, 36, 20);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 48, y);
  ctx.lineTo(x + 48, y - 52);
  ctx.lineTo(x + 40, y - 52);
  ctx.lineTo(x + 56, y - 52);
  ctx.stroke();
  ctx.fillStyle = "#bae6fd";
  ctx.fillRect(x + 40, y - 64, 16, 12);
  ctx.strokeRect(x + 40, y - 64, 16, 12);
}

function drawHangar(ctx, x, y) {
  ctx.fillStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 28, y - 36, x + 56, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(x + 70, y - 28, 10, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
}

function drawHabitatRow(ctx, x, y, kind) {
  ctx.fillStyle = kind === "airless" ? "#e2e8f0" : "#f8fafc";
  ctx.strokeStyle = AERO_INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y - 14, 16, Math.PI, 0);
  ctx.lineTo(x + 16, y);
  ctx.lineTo(x - 16, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#d97706";
  ctx.fillRect(x + 18, y - 18, 22, 18);
  ctx.strokeRect(x + 18, y - 18, 22, 18);
}

function drawRangeMid(ctx, view, frame) {
  if (labPack(frame)) return;
  const y = groundTopY(view) - 18;
  const kind = worldKind(frame);
  if (kind === "earth") {
    fillSpline(ctx, view, y, "#567549", (x) => hillHeight(view, x) + 8, 6);
    fillSpline(ctx, view, y, "#49663d", (x) => hillHeight(view, x), 0);
    const { x0, x1 } = bleedX(view);
    for (let x = x0 + 40; x < x1; x += 46) {
      if (unit(x) > 0.45) drawPineGrove(ctx, x, y - hillHeight(view, x) * 0.2, 16 + unit(x * 2) * 10);
    }
    drawBunker(ctx, view.cssW * 0.14, y);
    drawRadarTower(ctx, view.cssW * 0.3, y);
    drawLookout(ctx, view.cssW * 0.58, y);
    drawHangar(ctx, view.cssW * 0.82, y);
  } else if (kind === "mars") {
    fillSpline(ctx, view, y, "#8c3b1e", (x) => hillHeight(view, x) + 10, 4);
    fillSpline(ctx, view, y, "#7c361d", (x) => hillHeight(view, x), 0);
    drawHabitatRow(ctx, view.cssW * 0.22, y, kind);
    drawHabitatRow(ctx, view.cssW * 0.48, y, kind);
    drawRadarTower(ctx, view.cssW * 0.7, y);
  } else if (kind === "airless") {
    fillSpline(ctx, view, y, "#6b7280", (x) => hillHeight(view, x), 0);
    drawHabitatRow(ctx, view.cssW * 0.28, y, kind);
    drawHabitatRow(ctx, view.cssW * 0.62, y, kind);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(view.cssW * 0.72, y - 8);
    ctx.lineTo(view.cssW * 1.05, y - 28);
    ctx.stroke();
  }
}

function drawTech(ctx, x, y) {
  ctx.fillStyle = "rgba(15, 23, 42, 0.4)";
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 5, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 2, y - 6);
  ctx.lineTo(x - 3, y);
  ctx.moveTo(x + 2, y - 6);
  ctx.lineTo(x + 3, y);
  ctx.stroke();
  ctx.fillStyle = "#4d6142";
  ctx.fillRect(x - 4, y - 14, 8, 8);
  ctx.strokeRect(x - 4, y - 14, 8, 8);
  ctx.beginPath();
  ctx.arc(x, y - 18, 3, 0, Math.PI * 2);
  paint(ctx, "#e4b894", HERO_INK, 1);
}

function drawRangeNear(ctx, view, frame, time) {
  if (labPack(frame)) return;
  const y = groundTopY(view);
  const kind = worldKind(frame);
  const { x0, x1, w } = bleedX(view);
  const roadY = y - 8;
  ctx.fillStyle = kind === "airless" ? "#4b5563" : kind === "mars" ? "#5c3a28" : "#6b7280";
  ctx.fillRect(x0, roadY, w, 8);
  ctx.strokeStyle = kind === "earth" ? "#e2e8f0" : "rgba(226,232,240,0.35)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(x0, roadY + 4);
  ctx.lineTo(x1, roadY + 4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#cbd5e1";
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  for (let m = 0; m <= 50; m += 10) {
    const p = view.toScreen(m, FLOOR_Y);
    ctx.fillRect(p.x - 3, y - 22, 6, 14);
    ctx.strokeRect(p.x - 3, y - 22, 6, 14);
    ctx.fillStyle = m % 20 === 0 ? "#dc2626" : "#f8fafc";
    ctx.fillRect(p.x - 3, y - 22, 6, 5);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 8px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${m} m`, p.x, y - 26);
    ctx.fillStyle = "#cbd5e1";
  }
  ctx.fillStyle = "#eab308";
  for (let i = 0; i < 8; i += 1) {
    const bx = x0 + 80 + i * 90;
    ctx.fillRect(bx, y - 16, 4, 10);
    ctx.fillStyle = HERO_INK;
    ctx.fillRect(bx, y - 16, 4, 3);
    ctx.fillStyle = "#eab308";
  }
  const vanX = view.cssW * 0.24 + Math.sin(time * 0.0004) * 6;
  ctx.fillStyle = "#4b5d44";
  ctx.fillRect(vanX, roadY - 14, 44, 16);
  ctx.strokeStyle = "#334155";
  ctx.strokeRect(vanX, roadY - 14, 44, 16);
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(vanX + 28, roadY - 20, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawTech(ctx, view.cssW * 0.32, y);
  drawTech(ctx, view.cssW * 0.36, y);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(view.cssW * 0.34, y - 6);
  ctx.lineTo(view.cssW * 0.34, y - 18);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(view.cssW * 0.34, y - 22, 8, 3, -0.3, 0, Math.PI * 2);
  ctx.stroke();
}

function drawRangeTicks(ctx, view) {
  ctx.strokeStyle = "rgba(248, 250, 252, 0.7)";
  ctx.fillStyle = "rgba(248, 250, 252, 0.82)";
  ctx.lineWidth = 1.2;
  ctx.font = "600 9px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const step = 10;
  const xHi = view.xHi ?? 40;
  for (let x = 0; x <= xHi + 0.01; x += step) {
    const p = view.toScreen(x, FLOOR_Y);
    ctx.beginPath();
    ctx.moveTo(p.x, view.cssH - 18);
    ctx.lineTo(p.x, view.cssH - (x % 20 === 0 ? 28 : 22));
    ctx.stroke();
    if (x > 0) ctx.fillText(`${x}`, p.x, view.cssH - 16);
  }
}

function drawRangeFore(ctx, view, scene, frame) {
  const { cssH, originY } = view;
  const kind = worldKind(frame);
  const dirt = ctx.createLinearGradient(0, originY, 0, cssH);
  dirt.addColorStop(0, kind === "earth" ? "#547344" : scene.ground);
  dirt.addColorStop(1, kind === "earth" ? "#5c4938" : scene.soil || scene.groundDark);
  ctx.fillStyle = dirt;
  fillBleed(ctx, view, originY, cssH - originY);
  ctx.fillStyle = kind === "earth" ? "#6b533b" : scene.soil;
  fillBleed(ctx, view, originY, 6);
  if (kind === "earth") {
    const { x0, x1 } = bleedX(view);
    ctx.strokeStyle = "#3f5a32";
    ctx.lineWidth = 1;
    for (let x = x0 + 8; x < x1; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, originY + 2);
      ctx.lineTo(x + 2, originY - 4 - unit(x) * 4);
      ctx.stroke();
    }
  }
  drawPlanetFloor(ctx, view, scene, planetSurfaceKind(frame.planetId));
  const { x0, x1 } = bleedX(view);
  ctx.strokeStyle = "rgba(27, 36, 48, 0.22)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0, originY + i * 7);
    ctx.lineTo(x1, originY + i * 7);
    ctx.stroke();
  }
  drawRangeTicks(ctx, view);
}

function drawStaticWheel(ctx, x, y, r, colors, look) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  paint(ctx, colors.rubber, colors.ink, 1.1);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.58, 0, Math.PI * 2);
  paint(ctx, colors.hub, colors.ink, 0.9);
  if (look === "space") {
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.32, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
    paint(ctx, colors.metal, colors.ink, 0.8);
  }
}

function hexagon(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawGreebles(ctx, x, y, w, h, colors) {
  if (w < 8 || h < 8) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = colors.bodyDark;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x + w * 0.08, y + h * 0.12, w * 0.28, h * 0.34);
  ctx.fillRect(x + w * 0.52, y + h * 0.48, w * 0.34, h * 0.32);
  ctx.strokeStyle = colors.bodyLight;
  ctx.lineWidth = 1.1;
  ctx.globalAlpha = 1;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.42, y + 1.5);
  ctx.lineTo(x + w * 0.42, y + h - 1.5);
  ctx.stroke();
  ctx.fillStyle = colors.accent;
  ctx.globalAlpha = 0.8;
  ctx.fillRect(x + w * 0.1, y + h * 0.16, 2.2, h * 0.24);
  ctx.fillRect(x + w * 0.54, y + h * 0.52, w * 0.22, 2);
  ctx.fillRect(x + w * 0.78, y + h * 0.18, w * 0.1, 3);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawOutrigger(ctx, attachX, attachY, footX, footY, s, colors, look) {
  roundRect(ctx, attachX - s * 0.13, attachY - s * 0.09, s * 0.26, s * 0.18, 3);
  paint(ctx, colors.metal, colors.ink, 1.2);
  ctx.strokeStyle = colors.bodyDark;
  ctx.lineWidth = Math.max(6, s * 0.12);
  ctx.lineCap = "square";
  ctx.beginPath();
  ctx.moveTo(attachX, attachY);
  ctx.lineTo(footX, attachY);
  ctx.stroke();
  ctx.strokeStyle = look === "space" ? colors.accent : colors.bodyLight;
  ctx.lineWidth = Math.max(2, s * 0.04);
  ctx.beginPath();
  ctx.moveTo(attachX, attachY);
  ctx.lineTo(footX, attachY);
  ctx.stroke();
  ctx.strokeStyle = colors.metal;
  ctx.lineWidth = Math.max(7, s * 0.13);
  ctx.beginPath();
  ctx.moveTo(footX, attachY);
  ctx.lineTo(footX, footY - s * 0.06);
  ctx.stroke();
  ctx.strokeStyle = look === "space" ? colors.stripe : colors.bodyLight;
  ctx.lineWidth = 1.6;
  const midY = (attachY + footY) / 2;
  ctx.beginPath();
  ctx.moveTo(footX - s * 0.05, attachY + s * 0.1);
  ctx.lineTo(footX + s * 0.05, attachY + s * 0.1);
  ctx.moveTo(footX - s * 0.05, midY);
  ctx.lineTo(footX + s * 0.05, midY);
  ctx.stroke();
  polygon(ctx, [
    [footX - s * 0.32, footY - s * 0.1],
    [footX + s * 0.32, footY - s * 0.1],
    [footX + s * 0.24, footY + s * 0.03],
    [footX - s * 0.24, footY + s * 0.03],
  ]);
  paint(ctx, look === "space" ? colors.accent : colors.metal, colors.ink, 1.4);
  ctx.fillStyle = colors.bodyDark;
  ctx.beginPath();
  ctx.arc(footX - s * 0.12, footY - s * 0.04, s * 0.03, 0, Math.PI * 2);
  ctx.arc(footX + s * 0.12, footY - s * 0.04, s * 0.03, 0, Math.PI * 2);
  ctx.fill();
}

function launcherGeometry(origin, s, angleRad, recoil) {
  const hingeX = origin.x - s * 0.2 - recoil;
  const hingeY = origin.y - s * 0.52;
  const boxLen = s * 1.78;
  const boxH = s * 0.74;
  const c = Math.cos(-angleRad);
  const sn = Math.sin(-angleRad);
  return {
    hingeX,
    hingeY,
    boxLen,
    boxH,
    mouthX: hingeX + c * boxLen,
    mouthY: hingeY + sn * boxLen,
    ramX: hingeX + c * boxLen * 0.4 - sn * boxH * 0.52,
    ramY: hingeY + sn * boxLen * 0.4 + c * boxH * 0.52,
  };
}

function drawLauncherBox(ctx, geo, angleRad, doors, charge, colors, look) {
  const { hingeX, hingeY, boxLen, boxH } = geo;
  ctx.save();
  ctx.translate(hingeX, hingeY);
  ctx.rotate(-angleRad);

  roundRect(ctx, -boxH * 0.16, -boxH * 0.2, boxH * 0.34, boxH * 0.4, 3);
  paint(ctx, colors.metal, colors.ink, 1.2);

  if (look === "space") {
    polygon(ctx, [
      [0, -boxH * 0.22],
      [boxLen * 0.08, -boxH * 0.52],
      [boxLen * 0.96, -boxH * 0.48],
      [boxLen, -boxH * 0.18],
      [boxLen, boxH * 0.18],
      [boxLen * 0.96, boxH * 0.48],
      [boxLen * 0.08, boxH * 0.52],
      [0, boxH * 0.22],
    ]);
    paint(ctx, colors.body, colors.bodyLight, 1.6);
    drawGreebles(ctx, boxLen * 0.1, -boxH * 0.42, boxLen * 0.78, boxH * 0.84, colors);
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(boxLen * 0.1, 0);
    ctx.lineTo(boxLen * 0.92, 0);
    ctx.stroke();
    ctx.fillStyle = colors.window;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i += 1) {
      ctx.fillRect(boxLen * 0.18 + i * boxLen * 0.14, -boxH * 0.08, boxLen * 0.06, boxH * 0.16);
    }
    ctx.globalAlpha = 1;
  } else {
    roundRect(ctx, 0, -boxH / 2, boxLen, boxH * 0.48, 3);
    paint(ctx, colors.body, colors.ink, 1.6);
    roundRect(ctx, 0, boxH * 0.02, boxLen, boxH * 0.48, 3);
    paint(ctx, colors.bodyDark, colors.ink, 1.6);
    ctx.strokeStyle = colors.bodyLight;
    ctx.lineWidth = 1.1;
    for (let row = 0; row < 3; row += 1) {
      const y0 = -boxH * 0.42 + row * boxH * 0.28;
      for (let i = 0; i < 4; i += 1) {
        ctx.strokeRect(boxLen * 0.12 + i * boxLen * 0.2, y0, boxLen * 0.16, boxH * 0.22);
      }
    }
    ctx.fillStyle = colors.metal;
    ctx.fillRect(boxLen * 0.04, -boxH * 0.06, boxLen * 0.9, boxH * 0.12);
  }

  const open = doors;
  if (open > 0.04) {
    ctx.fillStyle = look === "space" ? "#061018" : "#1a1c18";
    ctx.beginPath();
    ctx.ellipse(boxLen - 3, -boxH * 0.22, 6, boxH * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(boxLen - 3, boxH * 0.22, 6, boxH * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const doorW = boxH * 0.22;
  ctx.save();
  ctx.translate(boxLen, -boxH / 2);
  ctx.rotate(-open * 1.35);
  if (look === "space") {
    polygon(ctx, [
      [-2, 0],
      [doorW, boxH * 0.04],
      [doorW * 0.85, boxH * 0.5],
      [-2, boxH * 0.48],
    ]);
    paint(ctx, colors.bodyLight, colors.accent, 1.2);
  } else {
    roundRect(ctx, -3, 0, doorW, boxH * 0.5, 2);
    paint(ctx, colors.bodyLight, colors.ink, 1.3);
    ctx.strokeStyle = colors.bodyDark;
    ctx.strokeRect(1, boxH * 0.08, doorW * 0.55, boxH * 0.34);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(boxLen, boxH / 2);
  ctx.rotate(open * 1.35);
  if (look === "space") {
    polygon(ctx, [
      [-2, 0],
      [doorW, -boxH * 0.04],
      [doorW * 0.85, -boxH * 0.5],
      [-2, -boxH * 0.48],
    ]);
    paint(ctx, colors.bodyDark, colors.accent, 1.2);
  } else {
    roundRect(ctx, -3, -boxH * 0.5, doorW, boxH * 0.5, 2);
    paint(ctx, colors.body, colors.ink, 1.3);
    ctx.strokeStyle = colors.bodyDark;
    ctx.strokeRect(1, -boxH * 0.42, doorW * 0.55, boxH * 0.34);
  }
  ctx.restore();

  if (charge > 0.05) {
    ctx.fillStyle = `rgba(255, 200, 80, ${0.22 + charge * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(boxLen - 2, 0, 8 + charge * 10, boxH * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMeshWheel(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  paint(ctx, "#374151", AERO_INK, 1.2);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
  paint(ctx, "#9ca3af", AERO_INK, 0.9);
  ctx.strokeStyle = "#9ca3af";
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85);
    ctx.stroke();
  }
}

function drawAeroLauncher(ctx, origin, opts) {
  const { angleRad, hatch, recoil, shake, colors } = opts;
  const s = opts.scale;
  const kick = recoil * s * 0.12;
  const jig = shake * Math.sin(opts.clock * 28) * 3;
  const x = origin.x - kick + jig;
  const y = origin.y + jig * 0.15;
  const geo = launcherGeometry({ x: origin.x, y: origin.y }, s, angleRad, kick);
  ctx.fillStyle = "rgba(15, 23, 42, 0.4)";
  ctx.beginPath();
  ctx.ellipse(x + s * 1.1, y + 2, s * 1.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x, y - 24, 78, 24, 3);
  paint(ctx, "#e2e5e9", AERO_INK, 2);
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(x, y - 8, 78, 8);
  ctx.fillStyle = "#d96b27";
  ctx.fillRect(x + 6, y - 22, 18, 8);
  ctx.fillRect(x + 54, y - 22, 16, 6);
  const cabX = x + 56;
  roundRect(ctx, cabX, y - 36, 22, 16, 2);
  paint(ctx, "#e2e5e9", AERO_INK, 1.6);
  const glass = ctx.createLinearGradient(cabX, y - 34, cabX + 20, y - 22);
  glass.addColorStop(0, "#b45309");
  glass.addColorStop(1, "#f59e0b");
  ctx.fillStyle = glass;
  ctx.fillRect(cabX + 3, y - 33, 16, 10);
  ctx.strokeStyle = AERO_INK;
  ctx.strokeRect(cabX + 3, y - 33, 16, 10);
  ctx.strokeStyle = "#4b5563";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 18, y - 24);
  ctx.lineTo(x + 18, y - 38);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + 18, y - 40, 7, 3, -0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#4b5563";
  for (let i = 0; i < 4; i += 1) ctx.fillRect(x + 64, y - 14 + i * 2, 12, 1.2);
  [10, 28, 48, 66].forEach((wx) => drawMeshWheel(ctx, x + wx, y, 6));
  drawOutrigger(ctx, x + 12, y - 18, x - 10, y, s * 0.7, colors, "space");
  drawOutrigger(ctx, x + 66, y - 18, x + 90, y, s * 0.7, colors, "space");
  ctx.save();
  ctx.translate(geo.hingeX, geo.hingeY);
  ctx.rotate(-angleRad);
  roundRect(ctx, 0, -10, geo.boxLen * 0.92, 20, 3);
  paint(ctx, "#d97706", AERO_INK, 1.8);
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(6 + i * 10, -8);
    ctx.quadraticCurveTo(10 + i * 10, 0, 6 + i * 10, 8);
    ctx.stroke();
  }
  if (opts.charge > 0.05 || hatch > 0.2) {
    ctx.fillStyle = `rgba(248, 250, 252, ${0.35 + opts.charge * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(geo.boxLen * 0.92, 0, 10 + opts.charge * 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(148, 163, 184, ${0.25 + hatch * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(geo.boxLen * 0.92 + 8, 0, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return geo;
}

function drawAeroRover(ctx, x, y, opts) {
  const { hit, colors, scale: s } = opts;
  const squash = 1 - hit * 0.12;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  ctx.fillStyle = "rgba(15, 23, 42, 0.4)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 32, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#272e36";
  ctx.fillRect(-32, -8, 64, 10);
  ctx.strokeStyle = AERO_INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(-32, -8, 64, 10);
  ctx.fillStyle = "#3f3f46";
  for (let i = 0; i < 7; i += 1) ctx.fillRect(-30 + i * 9, -7, 6, 8);
  polygon(ctx, [
    [-30, -8],
    [-26, -22],
    [18, -22],
    [30, -10],
    [30, -8],
  ]);
  paint(ctx, "#94a3b8", AERO_INK, 2);
  ctx.fillStyle = "#d6cbbd";
  ctx.fillRect(-22, -20, 28, 10);
  ctx.strokeRect(-22, -20, 28, 10);
  ctx.fillStyle = "#d97706";
  ctx.fillRect(10, -18, 14, 8);
  ctx.strokeRect(10, -18, 14, 8);
  ctx.strokeStyle = "#4b5563";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(16, -22);
  ctx.lineTo(16, -34);
  ctx.lineTo(22, -34);
  ctx.stroke();
  ctx.fillStyle = "#f97316";
  ctx.fillRect(-8, -32, 20, 10);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-8, -32, 20, 5);
  ctx.strokeStyle = AERO_INK;
  ctx.strokeRect(-8, -32, 20, 10);
  ctx.beginPath();
  ctx.moveTo(2, -32);
  ctx.lineTo(2, -22);
  ctx.moveTo(-8, -27);
  ctx.lineTo(12, -27);
  ctx.stroke();
  [-24, -8, 8, 24].forEach((wx) => drawMeshWheel(ctx, wx, 2, 6));
  ctx.restore();
}

function drawTruck(ctx, origin, opts) {
  if (opts.look === "space") return drawAeroLauncher(ctx, origin, opts);
  const { angleRad, hatch, recoil, shake, colors, look } = opts;
  const s = opts.scale;
  const kick = recoil * s * 0.12;
  const jig = shake * Math.sin(opts.clock * 28) * 3;
  const x = origin.x - kick + jig;
  const y = origin.y + jig * 0.15;
  const geo = launcherGeometry({ x: origin.x, y: origin.y }, s, angleRad, kick);

  ctx.fillStyle = "rgba(15, 23, 42, 0.40)";
  ctx.beginPath();
  ctx.ellipse(x + s * 1.55, y + 2, s * 1.75, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (look === "space") {
    polygon(ctx, [
      [x - s * 0.08, y],
      [x - s * 0.16, y - s * 0.22],
      [x + s * 0.08, y - s * 0.52],
      [x + s * 1.88, y - s * 0.58],
      [x + s * 2.05, y - s * 1.28],
      [x + s * 2.72, y - s * 1.18],
      [x + s * 3.05, y - s * 0.28],
      [x + s * 3.12, y],
    ]);
    paint(ctx, colors.body, colors.bodyLight, 1.4);
    if (s > 22) drawGreebles(ctx, x + s * 0.25, y - s * 0.5, s * 1.45, s * 0.32, colors);
    polygon(ctx, [
      [x + s * 2.02, y - s * 0.62],
      [x + s * 2.12, y - s * 1.18],
      [x + s * 2.58, y - s * 1.12],
      [x + s * 2.78, y - s * 0.62],
    ]);
    paint(ctx, colors.window, colors.accent, 1.2);
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + s * 2.32, y - s * 0.64);
    ctx.lineTo(x + s * 2.4, y - s * 1.14);
    ctx.stroke();
    polygon(ctx, [
      [x + s * 2.78, y - s * 0.12],
      [x + s * 2.78, y - s * 0.42],
      [x + s * 2.95, y - s * 0.42],
      [x + s * 3.08, y - s * 0.12],
    ]);
    paint(ctx, colors.window, colors.accent, 1);
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + s * 2.12, y - s * 1.24);
    ctx.lineTo(x + s * 2.12, y - s * 1.46);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + s * 2.12, y - s * 1.48, s * 0.04, 0, Math.PI * 2);
    paint(ctx, colors.window, colors.accent, 1);
  } else {
    roundRect(ctx, x - s * 0.04, y - s * 0.46, s * 3.12, s * 0.4, 4);
    paint(ctx, colors.body, colors.ink, 1.4);
    ctx.fillStyle = colors.bodyDark;
    ctx.fillRect(x - s * 0.04, y - s * 0.18, s * 3.12, s * 0.08);
    polygon(ctx, [
      [x + s * 1.95, y - s * 0.46],
      [x + s * 2.18, y - s * 1.22],
      [x + s * 3.16, y - s * 1.18],
      [x + s * 3.28, y - s * 0.16],
    ]);
    paint(ctx, colors.cab, colors.ink, 1.5);
    polygon(ctx, [
      [x + s * 2.22, y - s * 0.58],
      [x + s * 2.32, y - s * 1.1],
      [x + s * 3.0, y - s * 1.08],
      [x + s * 3.08, y - s * 0.58],
    ]);
    paint(ctx, colors.window, colors.ink, 1.1);
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x + s * 2.62, y - s * 0.58);
    ctx.lineTo(x + s * 2.68, y - s * 1.05);
    ctx.stroke();
    roundRect(ctx, x + s * 3.22, y - s * 0.4, s * 0.16, s * 0.18, 2);
    paint(ctx, colors.metal, colors.ink, 1);
    ctx.fillStyle = look === "lab" ? colors.stripe : "#c9a227";
    ctx.fillRect(x + s * 3.17, y - s * 0.36, s * 0.07, s * 0.05);
    ctx.fillRect(x + s * 3.17, y - s * 0.28, s * 0.07, s * 0.05);
    ctx.fillStyle = colors.window;
    ctx.beginPath();
    ctx.arc(x + s * 3.16, y - s * 0.22, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = colors.metal;
  ctx.lineWidth = Math.max(2.2, s * 0.08);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x + s * 1.22, y - s * 0.48);
  ctx.lineTo(x + s * 1.36, y - s * 0.72);
  ctx.lineTo(x + s * 1.78, y - s * 0.98);
  ctx.lineTo(x + s * 2.02, y - s * 0.48);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + s * 1.78, y - s * 0.98, s * 0.07, 0, Math.PI * 2);
  paint(ctx, colors.metal, colors.ink, 1);

  ctx.strokeStyle = colors.metal;
  ctx.lineWidth = Math.max(3.5, s * 0.08);
  ctx.beginPath();
  ctx.moveTo(x + s * 1.12, y - s * 0.44);
  ctx.lineTo(geo.ramX, geo.ramY);
  ctx.stroke();
  ctx.strokeStyle = look === "space" ? colors.accent : colors.bodyLight;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + s * 1.12, y - s * 0.44);
  ctx.lineTo(geo.ramX, geo.ramY);
  ctx.stroke();

  if (look === "lab") {
    ctx.fillStyle = colors.stripe;
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(x + s * 0.4 + i * s * 0.22, y - s * 0.42, s * 0.1, s * 0.12);
    }
  }

  const roadWheels = [s * 0.28, s * 0.68, s * 1.08, s * 1.48, s * 1.88, s * 2.38];
  ctx.fillStyle = colors.track;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.08, y - s * 0.24);
  ctx.lineTo(x + s * 2.58, y - s * 0.24);
  ctx.lineTo(x + s * 2.68, y + s * 0.05);
  ctx.lineTo(x - s * 0.04, y + s * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = colors.bodyDark;
  ctx.fillRect(x + s * 0.12, y - s * 0.2, s * 2.42, s * 0.08);
  roadWheels.forEach((wx) => {
    drawStaticWheel(ctx, x + wx, y - s * 0.02, s * 0.16, colors, look);
  });

  drawLauncherBox(ctx, geo, angleRad, hatch, opts.charge, colors, look);

  drawOutrigger(ctx, x + s * 0.28, y - s * 0.4, x - s * 0.7, y, s, colors, look);
  drawOutrigger(ctx, x + s * 2.05, y - s * 0.4, x + s * 2.72, y, s, colors, look);
  return geo;
}

function drawMissile(ctx, x, y, heading, s, colors, flame, look) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  if (flame > 0.04) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, 0);
    ctx.quadraticCurveTo(-s * (0.78 + flame * 0.4), -s * 0.14, -s * (1.05 + flame * 0.5), 0);
    ctx.quadraticCurveTo(-s * (0.78 + flame * 0.4), s * 0.14, -s * 0.42, 0);
    paint(ctx, colors.flameCore || colors.flame, colors.flameGlow || "#c45c26", 1);
  }
  ctx.beginPath();
  ctx.moveTo(-s * 0.38, 0);
  ctx.lineTo(-s * 0.22, -s * 0.16);
  ctx.lineTo(-s * 0.08, -s * 0.08);
  ctx.lineTo(-s * 0.08, s * 0.08);
  ctx.lineTo(-s * 0.22, s * 0.16);
  ctx.closePath();
  paint(ctx, colors.fin, colors.ink, 1.2);
  roundRect(ctx, -s * 0.36, -s * 0.1, s * 0.62, s * 0.2, 6);
  paint(ctx, colors.missile, colors.ink, 1.4);
  ctx.strokeStyle = colors.fin;
  ctx.beginPath();
  ctx.moveTo(-s * 0.12, -s * 0.1);
  ctx.lineTo(-s * 0.12, s * 0.1);
  ctx.moveTo(s * 0.08, -s * 0.1);
  ctx.lineTo(s * 0.08, s * 0.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.24, -s * 0.1);
  ctx.lineTo(s * 0.5, 0);
  ctx.lineTo(s * 0.24, s * 0.1);
  ctx.closePath();
  paint(ctx, look === "space" ? colors.accent : colors.fin, colors.ink, 1.2);
  ctx.restore();
}

function drawTrackPads(ctx, s, colors, look) {
  ctx.fillStyle = look === "space" ? colors.accent : "#3a3834";
  ctx.globalAlpha = look === "space" ? 0.5 : 0.45;
  for (let i = 0; i < 8; i += 1) {
    ctx.fillRect(-s * 0.92 + i * s * 0.23, -s * 0.08, s * 0.1, s * 0.07);
  }
  ctx.save();
  ctx.translate(-s * 1.22, -s * 0.22);
  ctx.rotate(-0.85);
  for (let i = 0; i < 4; i += 1) ctx.fillRect(i * s * 0.12, 0, s * 0.08, s * 0.06);
  ctx.restore();
  ctx.save();
  ctx.translate(s * 0.95, -s * 0.08);
  ctx.rotate(0.85);
  for (let i = 0; i < 4; i += 1) ctx.fillRect(i * s * 0.12, 0, s * 0.08, s * 0.06);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawTank(ctx, x, y, opts) {
  if (opts.look === "space") {
    drawAeroRover(ctx, x, y, opts);
    return;
  }
  const { hit, colors, look, scale: s } = opts;
  const raise = Math.max(0, Math.min(1, opts.turretRaise ?? 1));
  const pose = tankRaiseLayout(raise, look === "space" ? 0.7 : 0.72);
  const squash = 1 - hit * 0.12;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);

  ctx.fillStyle = "rgba(15, 23, 42, 0.40)";
  ctx.beginPath();
  ctx.ellipse(0, 2, s * 1.12, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  polygon(ctx, [
    [-s * 0.95, 0],
    [-s * 1.28, 0],
    [-s * 1.62, -s * 0.2],
    [-s * 1.42, -s * 0.78],
    [-s * 0.95, -s * 0.82],
    [s * 0.95, -s * 0.82],
    [s * 1.42, -s * 0.78],
    [s * 1.62, -s * 0.2],
    [s * 1.28, 0],
    [s * 0.95, 0],
  ]);
  paint(ctx, colors.track, look === "space" ? colors.bodyLight : colors.ink, 1.5);
  polygon(ctx, [
    [-s * 0.88, -s * 0.14],
    [-s * 1.22, -s * 0.28],
    [-s * 1.08, -s * 0.62],
    [s * 1.08, -s * 0.62],
    [s * 1.22, -s * 0.28],
    [s * 0.88, -s * 0.14],
  ]);
  paint(ctx, look === "space" ? colors.bodyDark : "#2a2824", colors.ink, 1);
  drawTrackPads(ctx, s, colors, look);

  if (look === "space") {
    hexagon(ctx, -s * 1.32, -s * 0.5, s * 0.18);
    paint(ctx, colors.hub, colors.accent, 1.2);
    hexagon(ctx, s * 1.32, -s * 0.5, s * 0.17);
    paint(ctx, colors.hub, colors.accent, 1.2);
  } else {
    ctx.beginPath();
    ctx.arc(-s * 1.32, -s * 0.5, s * 0.18, 0, Math.PI * 2);
    paint(ctx, colors.hub, colors.ink, 1.2);
    ctx.beginPath();
    ctx.arc(s * 1.32, -s * 0.5, s * 0.17, 0, Math.PI * 2);
    paint(ctx, colors.hub, colors.ink, 1.2);
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(s * 1.32, -s * 0.5);
      ctx.lineTo(s * 1.32 + Math.cos(a) * s * 0.13, -s * 0.5 + Math.sin(a) * s * 0.13);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 7; i += 1) {
    const wx = -s * 0.78 + i * s * 0.26;
    drawStaticWheel(ctx, wx, -s * 0.16, s * 0.135, colors, look);
  }

  if (look === "space") {
    polygon(ctx, [
      [-s * 1.28, -s * 0.58],
      [s * 0.35, -s * 0.62],
      [s * 1.15, -s * 0.95],
      [s * 0.62, -s * 1.22],
      [-s * 0.22, -s * 1.28],
      [-s * 1.32, -s * 0.92],
    ]);
    paint(ctx, colors.tank, colors.bodyLight, 1.5);
    drawGreebles(ctx, -s * 0.7, -s * 1.12, s * 1.15, s * 0.4, colors);
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-s * 0.48, -s * 0.82);
    ctx.lineTo(-s * 0.18, -s * 1.02);
    ctx.lineTo(s * 0.16, -s * 0.82);
    ctx.stroke();
    polygon(ctx, [
      [-s * 0.18, -s * 1.18],
      [s * 0.55, -s * 1.12],
      [s * 0.42, -s * 1.58],
      [s * 0.02, -s * 1.68],
      [-s * 0.42, -s * 1.42],
    ]);
    paint(ctx, colors.turret, colors.bodyLight, 1.4);
    drawGreebles(ctx, -s * 0.12, -s * 1.52, s * 0.48, s * 0.28, colors);
    ctx.save();
    ctx.translate(-s * 0.2, -s * 1.35);
    ctx.rotate(pose.barrelPitch);
    ctx.translate(s * 0.2, s * 1.35);
    polygon(ctx, [
      [-s * 1.88, -s * 1.48],
      [-s * 0.22, -s * 1.38],
      [-s * 0.18, -s * 1.26],
      [-s * 1.82, -s * 1.32],
    ]);
    paint(ctx, colors.metal, colors.accent, 1.2);
    ctx.strokeStyle = colors.window;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-s * 1.52, -s * 1.46);
    ctx.lineTo(-s * 1.52, -s * 1.3);
    ctx.moveTo(-s * 1.18, -s * 1.44);
    ctx.lineTo(-s * 1.18, -s * 1.3);
    ctx.moveTo(-s * 0.84, -s * 1.42);
    ctx.lineTo(-s * 0.84, -s * 1.3);
    ctx.stroke();
    ctx.restore();
  } else {
    polygon(ctx, [
      [-s * 1.12, -s * 0.58],
      [s * 0.78, -s * 0.58],
      [s * 1.18, -s * 0.82],
      [s * 0.95, -s * 1.08],
      [-s * 0.55, -s * 1.05],
      [-s * 1.18, -s * 0.78],
    ]);
    paint(ctx, colors.tank, colors.ink, 1.5);
    ctx.fillStyle = colors.tankDark;
    ctx.fillRect(-s * 1.12, -s * 0.72, s * 2.1, s * 0.08);
    ctx.fillStyle = colors.ink;
    ctx.font = `700 ${Math.max(10, s * 0.22)}px Figtree, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(look === "lab" ? "04" : "L4", s * 0.12, -s * 0.8);
    ctx.beginPath();
    ctx.arc(s * 0.78, -s * 0.78, s * 0.18, 0, Math.PI * 2);
    paint(ctx, "#f8fafc", HERO_INK, 1.2);
    ctx.beginPath();
    ctx.arc(s * 0.78, -s * 0.78, s * 0.11, 0, Math.PI * 2);
    paint(ctx, "#dc2626", HERO_INK, 1);
    ctx.beginPath();
    ctx.arc(s * 0.78, -s * 0.78, s * 0.05, 0, Math.PI * 2);
    paint(ctx, "#f8fafc", HERO_INK, 0.8);
    polygon(ctx, [
      [-s * 0.22, -s * 1.0],
      [s * 0.62, -s * 0.98],
      [s * 0.72, -s * 1.28],
      [s * 0.18, -s * 1.46],
      [-s * 0.42, -s * 1.38],
      [-s * 0.52, -s * 1.12],
    ]);
    paint(ctx, colors.turret, colors.ink, 1.5);
    roundRect(ctx, s * 0.28, -s * 1.22, s * 0.22, s * 0.16, 2);
    paint(ctx, colors.tankDark, colors.ink, 1);
    roundRect(ctx, s * 0.48, -s * 1.34, s * 0.18, s * 0.14, 2);
    paint(ctx, colors.tankDark, colors.ink, 1);
    roundRect(ctx, s * 0.55, -s * 1.18, s * 0.32, s * 0.2, 4);
    paint(ctx, colors.tankDark, colors.ink, 1.1);
    ctx.fillStyle = "#6a7a58";
    ctx.beginPath();
    ctx.ellipse(s * 0.78, -s * 1.08, s * 0.22, s * 0.12, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors.ink;
    ctx.stroke();
    ctx.save();
    ctx.translate(-s * 0.38, -s * 1.22);
    ctx.rotate(pose.barrelPitch);
    ctx.translate(s * 0.38, s * 1.22);
    roundRect(ctx, -s * 1.82, -s * 1.28, s * 1.42, s * 0.12, 2);
    paint(ctx, colors.tankDark, colors.ink, 1.2);
    ctx.fillStyle = colors.track;
    ctx.beginPath();
    ctx.arc(-s * 1.82, -s * 1.22, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-s * 1.32, -s * 1.28);
    ctx.lineTo(-s * 1.32, -s * 1.16);
    ctx.moveTo(-s * 1.14, -s * 1.28);
    ctx.lineTo(-s * 1.14, -s * 1.16);
    ctx.moveTo(-s * 0.96, -s * 1.28);
    ctx.lineTo(-s * 0.96, -s * 1.16);
    ctx.stroke();
    ctx.strokeStyle = colors.tank;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, -s * 1.18);
    ctx.lineTo(-s * 0.22, -s * 1.18);
    ctx.lineTo(-s * 0.22, -s * 1.3);
    ctx.lineTo(-s * 0.08, -s * 1.3);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawRubble(ctx, x, y, opts) {
  const { colors, look, kind } = opts;
  const s = opts.scale;
  const truck = kind === "truck";
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(27, 36, 48, 0.22)";
  ctx.beginPath();
  ctx.ellipse(truck ? s * 1.15 : 0, 3, s * (truck ? 1.85 : 1.22), s * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  const hull = look === "space" ? colors.bodyDark : colors.bodyDark;
  const plate = look === "space" ? colors.body : colors.tankDark;
  const edge = look === "space" ? colors.bodyLight : colors.ink;

  const heaps = truck
    ? [
        [
          [-s * 0.12, 0],
          [s * 0.55, -s * 0.08],
          [s * 1.42, -s * 0.42],
          [s * 1.95, -s * 0.18],
          [s * 2.35, 0],
          [s * 1.7, s * 0.04],
        ],
        [
          [s * 0.22, -s * 0.02],
          [s * 0.08, -s * 0.38],
          [s * 0.72, -s * 0.62],
          [s * 1.18, -s * 0.28],
          [s * 0.95, 0],
        ],
        [
          [s * 1.35, -s * 0.06],
          [s * 1.55, -s * 0.72],
          [s * 2.05, -s * 0.55],
          [s * 2.22, -s * 0.12],
        ],
        [
          [s * 0.55, -s * 0.22],
          [s * 0.82, -s * 0.08],
          [s * 1.28, -s * 0.18],
          [s * 1.05, -s * 0.48],
        ],
      ]
    : [
        [
          [-s * 1.05, 0],
          [-s * 0.35, -s * 0.12],
          [s * 0.55, -s * 0.08],
          [s * 1.12, 0],
          [s * 0.42, s * 0.05],
        ],
        [
          [-s * 0.72, -s * 0.02],
          [-s * 0.95, -s * 0.42],
          [-s * 0.18, -s * 0.58],
          [s * 0.38, -s * 0.32],
          [s * 0.22, 0],
        ],
        [
          [s * 0.12, -s * 0.04],
          [s * 0.42, -s * 0.48],
          [s * 0.95, -s * 0.38],
          [s * 1.05, -s * 0.08],
        ],
      ];
  heaps.forEach((pts, i) => {
    polygon(ctx, pts);
    paint(ctx, i % 2 ? plate : hull, edge, 1.3);
  });

  ctx.beginPath();
  ctx.ellipse(truck ? s * 0.38 : -s * 0.55, -s * 0.02, s * 0.2, s * 0.08, truck ? 0.35 : -0.4, 0, Math.PI * 2);
  paint(ctx, colors.rubber, edge, 1.1);
  ctx.beginPath();
  ctx.ellipse(truck ? s * 0.38 : -s * 0.55, -s * 0.02, s * 0.08, s * 0.03, truck ? 0.35 : -0.4, 0, Math.PI * 2);
  paint(ctx, colors.hub, edge, 0.9);

  if (truck) {
    polygon(ctx, [
      [s * 0.85, -s * 0.18],
      [s * 1.05, -s * 0.52],
      [s * 1.55, -s * 0.48],
      [s * 1.48, -s * 0.14],
    ]);
    paint(ctx, look === "lab" ? colors.stripe : colors.metal, edge, 1.1);
    roundRect(ctx, s * 1.62, -s * 0.22, s * 0.42, s * 0.12, 2);
    paint(ctx, colors.metal, edge, 1);
  } else {
    ctx.beginPath();
    ctx.ellipse(s * 0.08, -s * 0.22, s * 0.32, s * 0.1, 0.2, 0, Math.PI * 2);
    paint(ctx, colors.turret, edge, 1.2);
    polygon(ctx, [
      [-s * 0.05, -s * 0.28],
      [s * 0.55, -s * 0.42],
      [s * 0.62, -s * 0.32],
      [s * 0.08, -s * 0.18],
    ]);
    paint(ctx, colors.metal, edge, 1);
  }

  ctx.fillStyle = look === "space" ? colors.window : "#ffb15c";
  for (let i = 0; i < 5; i += 1) {
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc((truck ? s * 0.7 : 0) + (i - 2) * s * 0.18, -s * 0.12 - (i % 2) * s * 0.08, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawTrail(ctx, view, trail, colors) {
  if (!trail || trail.length < 2) return;
  ctx.beginPath();
  trail.forEach((pt, i) => {
    const p = view.toScreen(pt.x, Math.max(FLOOR_Y, pt.y));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colors.flameGlow || colors.flame;
  ctx.lineWidth = 9;
  ctx.globalAlpha = 0.28;
  ctx.stroke();
  ctx.strokeStyle = colors.flameCore || colors.flame;
  ctx.lineWidth = 3.4;
  ctx.globalAlpha = 0.72;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawBurst(ctx, view, bits, flash, shock, bx = 0, by = 0) {
  const p = view.toScreen(bx, by);
  if (flash > 0.02 || shock > 0.08) {
    ctx.fillStyle = `rgba(28, 16, 10, ${0.28 + Math.min(0.35, flash * 0.25)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, view.originY + 6, 36 + shock * 34, 7 + shock * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (flash > 0.04) {
    const rad = 28 + flash * 92 + shock * 36;
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, rad);
    g.addColorStop(0, `rgba(255, 252, 230, ${Math.min(1, 0.95 * flash)})`);
    g.addColorStop(0.12, `rgba(255, 210, 90, ${0.7 * flash})`);
    g.addColorStop(0.32, `rgba(255, 120, 28, ${0.5 * flash})`);
    g.addColorStop(0.58, `rgba(160, 40, 12, ${0.28 * flash})`);
    g.addColorStop(1, "rgba(40, 12, 6, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(40, 28, 22, ${0.22 * flash})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 18 - shock * 16, 22 + flash * 18, 10 + flash * 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 240, 180, ${0.65 * flash})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12 + shock * 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 140, 40, ${0.35 * flash})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22 + shock * 86, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const bit of bits) {
    const sp = view.toScreen(bit.x, bit.y);
    const a = Math.max(0, 1 - bit.age / bit.life);
    if (bit.kind === "debris") {
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(bit.spin + bit.age * 6);
      ctx.fillStyle = "#4a3a28";
      ctx.fillRect(-bit.r * 0.4, -bit.r * 0.2, bit.r, bit.r * 0.45);
      ctx.restore();
    } else if (bit.kind === "spark") {
      ctx.globalAlpha = a;
      ctx.strokeStyle = "#ffe7a0";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x - bit.vx * 2.2, sp.y + bit.vy * 2.2);
      ctx.stroke();
    } else {
      const smoke = bit.kind === "smoke" || bit.kind === "exhaust";
      ctx.globalAlpha = smoke ? a * 0.38 : a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, bit.r * (smoke ? 0.9 + (1 - a) * 1.1 : 0.7 + a * 0.55), 0, Math.PI * 2);
      ctx.fillStyle =
        bit.kind === "flash"
          ? "#fff6d0"
          : bit.kind === "fire"
            ? "#e07a2f"
            : smoke
              ? "rgba(72, 60, 50, 0.9)"
              : "rgba(55, 48, 42, 0.85)";
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBolt(ctx, from, to, u) {
  const x = lerp(from.x, to.x, u);
  const y = lerp(from.y, to.y, u) - Math.sin(u * Math.PI) * 36;
  ctx.strokeStyle = "#12c4d4";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 18);
  const midX = lerp(from.x, x, 0.5);
  const midY = lerp(from.y, y, 0.5) - 10;
  ctx.quadraticCurveTo(midX, midY, x, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  paint(ctx, "#f4efe6", "#12c4d4", 1.4);
}

function drawTrajectory(ctx, view, points, color, dash) {
  if (!points || points.length < 2) return;
  ctx.beginPath();
  points.forEach((pt, i) => {
    const p = view.toScreen(pt.x, Math.max(FLOOR_Y, pt.y));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawVectors(ctx, view, sim, pending, options) {
  if (!options.showVelocity && !options.showForces && !options.showAccel) return;
  const proj = view.toScreen(sim.x, Math.max(FLOOR_Y, sim.y));
  const vScale = Math.min(0.34, (view.worldH * 0.36) / Math.max(pending.v0, 1));
  const idle = !sim.isRunning && sim.t === 0 && !sim.landed;
  if (idle && options.showVelocity) {
    const theta = (pending.angleDeg * Math.PI) / 180;
    const ox = view.toScreen(0, FLOOR_Y);
    const tip = view.toScreen(pending.v0 * Math.cos(theta) * vScale, pending.v0 * Math.sin(theta) * vScale);
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ox.x, ox.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
  } else if (sim.isRunning && options.showVelocity) {
    const tip = view.toScreen(sim.x + sim.vx * vScale, sim.y + sim.vy * vScale);
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(proj.x, proj.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
  }
  if (sim.isRunning && !sim.landed && sim.y > 0.02 && options.showForces) {
    ctx.strokeStyle = "#b42318";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(proj.x, proj.y);
    ctx.lineTo(proj.x, proj.y + 32);
    ctx.stroke();
  }
}

export function createMissileScene() {
  const machine = createMissileMachine({ playSound: sound });
  const state = machine.state;
  const cache = createParallaxCache();

  function render(canvas, frame) {
    const pending = frame.pending;
    const sim = frame.sim;
    const tank = tankXFrom(frame);
    const look = lookOf(frame);
    const view = createView(canvas, pending.v0, pending.g, {
      targetRange: Math.max(
        tank || 0,
        sim.x,
        frame.challenge?.spec?.goalKey === "range" ? frame.challenge.spec.goalValue : 0,
      ),
      targetHeight: Math.max(sim.y, sim.maxHeight, 4),
      x: sim.x,
      y: Math.max(FLOOR_Y, sim.y),
      cameraMode: frame.cameraMode,
      lockLo: frame.cameraLock?.lo,
      lockHi: frame.cameraLock?.hi,
      lockYLo: frame.cameraLock?.yLo,
      lockYHi: frame.cameraLock?.yHi,
      padT: 48,
      padB: 86,
      padL: 80,
    });
    const ctx = canvas.getContext("2d");
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.cssW, view.cssH);

    const scene = frame.scene ?? {
      skyTop: "#7fb7dc",
      skyBottom: "#eaf4fb",
      ground: "#6f8f63",
      groundDark: "#4f6a46",
      soil: "#5c4634",
      ink: "#1b2430",
    };
    const colors = kit(look);
    const time = frameTime(frame);
    const origin = view.toScreen(0, FLOOR_Y);
    const startX = origin.x;
    const cacheKey = [frame.planetId || "earth", look, Math.round(view.cssW), Math.round(view.originY)].join("|");
    const layerOpts = { entityX: startX, time: 0, amp: 0, centerX: startX, key: cacheKey };
    drawRangeSky(ctx, view, scene, frame, time);
    withCachedLayer(ctx, view, cache, "far", { ...layerOpts, factor: RANGE_FAR, blur: 1.2, opacity: 0.6 }, (bctx) => {
      drawRangeFar(bctx, view, scene, frame);
    });
    withCachedLayer(ctx, view, cache, "mid", { ...layerOpts, factor: RANGE_MID, blur: 0.8, saturate: 0.72 }, (bctx) => {
      drawRangeMid(bctx, view, frame);
    });
    withLayer(ctx, view, { entityX: startX, factor: RANGE_NEAR, time: 0, amp: 0, centerX: startX }, () => {
      drawRangeNear(ctx, view, frame, time);
    });
    drawRangeFore(ctx, view, scene, frame);
    drawTrail(ctx, view, state.trail, colors);
    drawPlanetBadge(ctx, scene.name, { x: 24, y: 16 });
    const truckScale = Math.max(30, Math.min(44, view.m(1.2)));
    const angleRad = (pending.angleDeg * Math.PI) / 180;
    let geo = null;
    if (state.truckWreck) {
      drawRubble(ctx, origin.x, origin.y, {
        kind: "truck",
        colors,
        look,
        scale: truckScale,
      });
    } else {
      geo = drawTruck(ctx, origin, {
        angleRad,
        hatch: state.hatch,
        recoil: state.recoil,
        shake: state.shake,
        charge: state.charge,
        colors,
        look,
        scale: truckScale,
        clock: state.clock,
      });
    }

    const showTank =
      Number.isFinite(tank) && (state.phase === "idle" ? !frame.challenge?.active : state.targetSlide > 0.02);
    if (showTank) {
      const fromX = view.xHi + 3;
      const xWorld = lerp(fromX, tank, state.phase === "idle" ? 1 : state.targetSlide);
      const dest = view.toScreen(xWorld, FLOOR_Y);
      const tankScale = Math.max(28, Math.min(42, view.m(1.1)));
      if (state.tankWreck) {
        drawRubble(ctx, dest.x, dest.y, {
          kind: "tank",
          colors,
          look,
          scale: tankScale,
        });
      } else {
        drawTank(ctx, dest.x, dest.y, {
          hit: state.tankHit,
          turretRaise: state.turretRaise,
          colors,
          look,
          scale: tankScale,
        });
      }
    }

    if (sim.trajectory.length <= 1 && frame.predicted?.length > 1 && !frame.challenge?.active) {
      drawTrajectory(ctx, view, frame.predicted, "rgba(196, 92, 38, 0.5)", [7, 5]);
    }
    if (frame.ghost?.length > 1) drawTrajectory(ctx, view, frame.ghost, "rgba(28, 107, 115, 0.45)", [6, 5]);
    if (sim.trajectory.length > 1) drawTrajectory(ctx, view, sim.trajectory, "#c45c26", []);

    drawVectors(ctx, view, sim, pending, frame);

    const held = state.phase === "crew" || state.phase === "prep" || (state.phase === "idle" && !sim.isRunning);
    const missileS = Math.max(12, Math.min(18, view.m(0.42)));
    let mx = origin.x;
    let my = origin.y;
    let heading = -angleRad;
    let flame = 0;
    if (held && geo) {
      mx = geo.mouthX;
      my = geo.mouthY;
      heading = -angleRad;
      flame = state.charge * 0.45;
      if (state.hatch < 0.28) mx = null;
    } else if (state.phase === "impact" || state.phase === "retaliate" || state.phase === "settle") {
      mx = null;
    } else {
      const p = view.toScreen(sim.x, Math.max(FLOOR_Y, sim.y));
      mx = p.x;
      my = p.y;
      heading = -Math.atan2(sim.vy, Math.max(0.05, sim.vx));
      flame = 0.85;
    }
    if (mx != null) drawMissile(ctx, mx, my, heading, missileS, colors, flame, look);

    if (state.smoke.length) drawBurst(ctx, view, state.smoke, 0, 0, 0, 0);
    if (state.burst.length || state.flash > 0.04) {
      drawBurst(ctx, view, state.burst, state.flash, state.shock, state.blastX, state.blastY);
    }

    if (state.bolt && showTank) {
      const tankPt = view.toScreen(tank, FLOOR_Y);
      drawBolt(ctx, tankPt, origin, state.bolt.u);
    }

    if (state.truckHit > 0.12 && !state.truckWreck) {
      ctx.fillStyle = `rgba(40, 32, 28, ${0.28 * state.truckHit})`;
      ctx.beginPath();
      ctx.ellipse(origin.x - truckScale * 1.4, origin.y - truckScale * 1.1, 28, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    reset() {
      stopThruster();
      machine.reset();
    },
    cueLaunch(opts) {
      stopThruster();
      machine.cueLaunch(opts);
    },
    skipToPhysics: machine.skipToPhysics,
    togglePause: machine.togglePause,
    isPaused: machine.isPaused,
    isCinematic: machine.isCinematic,
    tick: machine.tick,
    notifyLanded: machine.notifyLanded,
    render,
    phase: machine.phase,
  };
}
