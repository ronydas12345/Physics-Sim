/**
 * School hallway scenario for Simulation 1.1. Decorative only.
 * Architectural school wing; physics stays in lib/vectors1d.js.
 */

import { playMotionSound } from "./audio.js";
import { HALLWAY_PLACES, consumeArrival, facingScale, nearestPlace, walkPhase } from "./math.js";
import {
  INK,
  drawHud,
  drawLabOverlays,
  drawPlaceLabel,
  paint,
  roundRect,
  worldToX,
} from "./motion.js";
import { indoorTheme } from "./worlds.js";
import {
  KIN_LAYER,
  OVERSCAN_PX,
  bleedX,
  eachWorldTick,
  fillBleed,
  frameTime,
  hazeScenery,
  strokeHeroRim,
  withHeroIsolation,
  withLayer,
  worldOverscan,
} from "../scenarios/layers.js";
import { drawPlanetHorizon } from "../scenarios/planet-horizon.js";

export const WALL_PARALLAX = KIN_LAYER.MID;
export const LIFE_PARALLAX = KIN_LAYER.NEAR;
export const PARALLAX_AMP = 0;
export const CEILING_H = 22;
export const MOLDING_H = 8;
export const WAINSCOT_H = 68;
export const BIN_W = 12;
export const BIN_H = 20;
export const STAIR_TREADS = 7;
export const CLOCK_R = 13;
export const CLOCK_HOUR = 10;
export const CLOCK_MINUTE = 10;
export const JUMP_MS = 620;
export const JUMP_PEAK = 22;
export const TARDY_MS = 1680;

export function jumpLiftAt(elapsedMs) {
  if (!(elapsedMs > 0) || elapsedMs >= JUMP_MS) return 0;
  const u = elapsedMs / JUMP_MS;
  return 4 * JUMP_PEAK * u * (1 - u);
}

const OUTLINE = "#475569";
const HERO_INK = "#0f172a";
const JAMB = "#475569";
const ALCOVE_JAMB = "#c7bdb0";
const ALCOVE_SOFFIT = "#b5aca0";
const BRICK = "#dfd6c7";
const PLASTER = "#e8e1d5";
const PILASTER = "#d6cec0";
const PILASTER_EDGE = "#b8ae9e";

export function clockHandsFromDate(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const h = d.getHours() % 12;
  const m = d.getMinutes();
  const s = d.getSeconds();
  const ms = d.getMilliseconds();
  const hourT = (h + m / 60 + s / 3600) / 12;
  const minT = (m + s / 60 + ms / 60000) / 60;
  const secT = (s + ms / 1000) / 60;
  return {
    hour: hourT * Math.PI * 2 - Math.PI / 2,
    minute: minT * Math.PI * 2 - Math.PI / 2,
    second: secT * Math.PI * 2 - Math.PI / 2,
    hours: d.getHours(),
    minutes: m,
    seconds: s,
  };
}

function ceilingBottomY() {
  return CEILING_H + MOLDING_H;
}

function wainscotTopY(floorY) {
  return floorY - WAINSCOT_H;
}

function box(ctx, x, y, w, h, fill, stroke = OUTLINE, width = 1.5, r = 0) {
  if (r) roundRect(ctx, x, y, w, h, r);
  else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
  }
  paint(ctx, fill, stroke, width);
}

function limb(ctx, x, y, ang, len, fill, ink = INK, width = 3.2) {
  const x2 = x + Math.cos(ang) * len;
  const y2 = y + Math.sin(ang) * len;
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x2, y2, 3.2, 0, Math.PI * 2);
  paint(ctx, fill, ink, 1.2);
  return { x: x2, y: y2 };
}

function drawStars(ctx, view, theme) {
  if (theme.earth) return;
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  const { x0, w } = bleedX(view);
  for (let i = 0; i < 48; i += 1) {
    const x = x0 + ((i * 89) % Math.max(8, w - 8));
    const y = 8 + ((i * 47) % Math.max(20, view.floorY * 0.28));
    ctx.beginPath();
    ctx.arc(x, y, i % 6 === 0 ? 1.4 : 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFarSky(ctx, view, theme) {
  const g = ctx.createLinearGradient(0, 0, 0, view.floorY);
  g.addColorStop(0, theme.skyTop);
  g.addColorStop(1, theme.skyBottom);
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = g;
  const { x0, w } = bleedX(view);
  ctx.fillRect(x0, 0, w, view.floorY * 0.55);
  ctx.globalAlpha = 1;
  drawStars(ctx, view, theme);
  if (!theme.earth) {
    drawPlanetHorizon(ctx, view, {
      planetId: theme.id,
      horizonY: view.floorY * 0.42,
    });
  }
}

function drawHallBase(ctx, view, theme) {
  const { cssW, cssH, floorY } = view;
  const dado = wainscotTopY(floorY);
  const wallY = ceilingBottomY();
  ctx.fillStyle = theme.ceiling;
  fillBleed(ctx, view, 0, CEILING_H);
  ctx.fillStyle = theme.molding;
  fillBleed(ctx, view, CEILING_H, MOLDING_H);
  const { x0, x1 } = bleedX(view);
  for (let x = x0 + 24; x < x1; x += 160) {
    roundRect(ctx, x, 8, 48, 6, 1);
    paint(ctx, theme.led, theme.ledBevel, 1);
  }
  ctx.fillStyle = theme.earth ? PLASTER : theme.plaster;
  fillBleed(ctx, view, wallY, dado - wallY);

  ctx.fillStyle = theme.wainscot;
  fillBleed(ctx, view, dado, WAINSCOT_H);
  ctx.strokeStyle = "rgba(0,0,0,0.06)";
  ctx.lineWidth = 1;
  for (let y = dado + 2; y < floorY - 8; y += 12) {
    ctx.beginPath();
    ctx.moveTo(-OVERSCAN_PX, y);
    ctx.lineTo(cssW + OVERSCAN_PX, y);
    ctx.stroke();
    const odd = Math.round((y - dado) / 12) % 2;
    for (let x = -OVERSCAN_PX + odd * 12; x < cssW + OVERSCAN_PX; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 12);
      ctx.stroke();
    }
  }
  ctx.fillStyle = theme.dado;
  fillBleed(ctx, view, dado, 5);
  ctx.fillStyle = theme.baseboard;
  fillBleed(ctx, view, floorY - 6, 6);
  if (theme.rustDust) {
    ctx.fillStyle = theme.rustDust;
    fillBleed(ctx, view, floorY - 10, 10);
  }
  ctx.fillStyle = theme.floor;
  fillBleed(ctx, view, floorY, cssH - floorY);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  const floorBleed = bleedX(view);
  for (let i = 0; i < 72; i += 1) {
    const px = floorBleed.x0 + ((i * 97) % Math.max(8, floorBleed.w));
    const py = floorY + 6 + ((i * 53) % Math.max(8, cssH - floorY - 8));
    ctx.fillRect(px, py, i % 3 ? 1.5 : 2.4, 1.2);
  }
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1;
  const vanish = Number.isFinite(view.originX) ? view.originX : cssW / 2;
  for (let i = -14; i <= 14; i += 1) {
    ctx.beginPath();
    ctx.moveTo(vanish + i * 70, floorY);
    ctx.lineTo(vanish + i * 90, cssH);
    ctx.stroke();
  }
}

function drawBrickBay(ctx, x0, x1, y0, y1) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.clip();
  ctx.fillStyle = BRICK;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeStyle = "rgba(0,0,0,0.055)";
  ctx.lineWidth = 1;
  const bw = 28;
  const bh = 11;
  let row = 0;
  for (let y = y0; y < y1 + bh; y += bh) {
    const off = row % 2 ? bw / 2 : 0;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    for (let x = x0 - off; x < x1 + bw; x += bw) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + bh);
      ctx.stroke();
    }
    row += 1;
  }
  ctx.restore();
}

function drawPlasterPanels(ctx, x0, x1, y0, y1) {
  ctx.fillStyle = PLASTER;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeStyle = "rgba(92, 80, 70, 0.28)";
  ctx.lineWidth = 1.5;
  const pw = 110;
  const ph = 64;
  const gap = 16;
  for (let x = x0 + 18; x + pw < x1 - 8; x += pw + gap) {
    const py = y0 + Math.max(8, (y1 - y0 - ph) / 2);
    ctx.strokeRect(x, py, pw, Math.min(ph, y1 - y0 - 16));
  }
}

function drawPilaster(ctx, x, y0, y1) {
  const w = 14;
  box(ctx, x - w / 2, y0, w, y1 - y0, PILASTER, PILASTER_EDGE, 1);
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(x - w / 2 + 1, y0, 2, y1 - y0);
  ctx.fillStyle = PILASTER_EDGE;
  ctx.fillRect(x - w / 2 - 2, y0, w + 4, 5);
}

function drawClerestory(ctx, x, y) {
  const w = 74;
  const h = 18;
  box(ctx, x - w / 2, y, w, h, "#475569", "#334155", 1.4);
  ctx.fillStyle = "#d2e3ed";
  ctx.fillRect(x - w / 2 + 3, y + 2, w - 6, h - 4);
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x, y + h - 2);
  ctx.moveTo(x - w / 4, y + 2);
  ctx.lineTo(x - w / 4, y + h - 2);
  ctx.moveTo(x + w / 4, y + 2);
  ctx.lineTo(x + w / 4, y + h - 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(30, 41, 59, 0.16)";
  ctx.fillRect(x - w / 2 + 8, y + 8, 10, 7);
  ctx.fillRect(x - 4, y + 7, 8, 8);
  ctx.beginPath();
  ctx.arc(x + 16, y + 11, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 6, y + 3);
  ctx.lineTo(x - 4, y + h - 3);
  ctx.stroke();
}

function drawConduit(ctx, view, y) {
  const { x0, x1 } = bleedX(view);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
}

function drawStemMural(ctx, x, y) {
  ctx.save();
  ctx.globalAlpha = 0.68;
  roundRect(ctx, x - 24, y, 48, 30, 3);
  paint(ctx, "rgba(244, 239, 230, 0.5)", "rgba(30, 58, 95, 0.32)", 1);
  ctx.strokeStyle = "#1e3a5f";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x - 8, y + 12, 10, 5, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x - 8, y + 12, 10, 5, 0.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#c98a2c";
  ctx.beginPath();
  ctx.arc(x - 8, y + 12, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2a6f7b";
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 22);
  ctx.quadraticCurveTo(x + 10, y + 4, x + 20, y + 14);
  ctx.stroke();
  ctx.strokeStyle = "#c98a2c";
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 20);
  ctx.lineTo(x + 14, y + 14);
  ctx.stroke();
  ctx.fillStyle = "#1e3a5f";
  ctx.font = "700 6px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("STEM WING", x, y + 27);
  ctx.restore();
}

function drawBanner(ctx, x, y, fill, year) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 9, y);
  ctx.lineTo(x + 9, y);
  ctx.lineTo(x + 9, y + 28);
  ctx.lineTo(x, y + 36);
  ctx.lineTo(x - 9, y + 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#c9a227";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 2);
  ctx.lineTo(x + 11, y - 2);
  ctx.stroke();
  ctx.fillStyle = "#eab308";
  ctx.font = "700 7px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.fillText(year, x, y + 18);
}

function drawCorkboard(ctx, x, y) {
  box(ctx, x - 19, y, 38, 24, "#b5895a", "#5c4033", 2);
  ctx.fillStyle = "rgba(92, 64, 51, 0.12)";
  for (let i = 0; i < 8; i += 1) ctx.fillRect(x - 17 + i * 5, y + 2, 1, 20);
  const flyers = [
    [x - 16, y + 6, 10, 12, "#f8fafc"],
    [x - 8, y + 8, 11, 11, "#fde68a"],
    [x + 1, y + 5, 9, 13, "#bae6fd"],
    [x + 7, y + 9, 10, 10, "#fecaca"],
    [x - 4, y + 10, 8, 9, "#f8fafc"],
  ];
  flyers.forEach(([fx, fy, fw, fh, fill]) => box(ctx, fx, fy, fw, fh, fill, "#5c4033", 0.8));
  ctx.fillStyle = "#5c4033";
  ctx.font = "700 5px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CLUBS & EVENTS", x, y + 5);
}

function drawArtGallery(ctx, x, y) {
  const palettes = [
    ["#c45c26", "#1a4f8c", "#e8d48a"],
    ["#2d523e", "#93c5fd", "#f4efe6"],
    ["#1e3a5f", "#c98a2c", "#86efac"],
  ];
  palettes.forEach((cols, i) => {
    const px = x + i * 16;
    box(ctx, px, y, 12, 15, "#f8fafc", HERO_INK, 1.2);
    ctx.fillStyle = cols[0];
    ctx.fillRect(px + 2, y + 2, 8, 5);
    ctx.fillStyle = cols[1];
    ctx.fillRect(px + 2, y + 7, 4, 6);
    ctx.fillStyle = cols[2];
    ctx.fillRect(px + 6, y + 7, 4, 6);
  });
}

function drawFireCabinet(ctx, x, floorY, dado) {
  const y = Math.min(dado - 24, floorY - 52);
  box(ctx, x - 6, y, 11, 22, "#cbd5e1", JAMB, 1.4);
  ctx.fillStyle = "rgba(226, 232, 240, 0.35)";
  ctx.fillRect(x - 5, y + 1, 9, 20);
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(x - 3, y + 4, 5, 14);
  ctx.beginPath();
  ctx.arc(x - 0.5, y + 5, 2.4, Math.PI, 0);
  ctx.fill();
  box(ctx, x + 8, y + 8, 5, 7, "#dc2626", HERO_INK, 1);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x + 9, y + 10, 3, 2);
}

function drawUpperWall(ctx, view, theme) {
  const { floorY } = view;
  const wallY = ceilingBottomY();
  const dado = wainscotTopY(floorY);
  const span = worldOverscan(view);
  const left = worldToX(span.lo, view);
  const right = worldToX(span.hi, view);
  const brickL2 = worldToX(-8.2, view);
  const brickR1 = worldToX(9.5, view);
  ctx.fillStyle = theme.earth ? PLASTER : theme.plaster;
  ctx.fillRect(left, wallY, right - left, dado - wallY);
  drawBrickBay(ctx, left, brickL2, wallY, dado);
  drawBrickBay(ctx, brickR1, right, wallY, dado);
  drawPlasterPanels(ctx, brickL2, brickR1, wallY, dado);
  drawConduit(ctx, view, wallY + 4);
  eachWorldTick(view, 3.2, (wx) => {
    if (Math.abs(wx) < 0.7) return;
    drawPilaster(ctx, worldToX(wx, view), wallY, dado);
  }, undefined, -10);
  const winY = wallY + 12;
  eachWorldTick(view, 5.5, (wx) => {
    if (Math.abs(wx) < 0.8) return;
    drawClerestory(ctx, worldToX(wx, view), winY);
  }, undefined, -8.5);
  HALLWAY_PLACES.filter((p) => ["gym", "office", "room-102", "room-104", "art", "exit"].includes(p.id)).forEach((p) => {
    const px = worldToX(p.x, view);
    box(ctx, px - 4, wallY + 1, 8, 5, "#94a3b8", JAMB, 1);
  });
  drawBanner(ctx, worldToX(-9.8, view), wallY + 16, "#1e3a5f", "2025");
  drawBanner(ctx, worldToX(1.3, view), wallY + 16, "#2d523e", "2026");
  eachWorldTick(view, 14, (wx) => {
    if (Math.abs(wx) < 12) return;
    drawBanner(ctx, worldToX(wx, view), wallY + 16, wx < 0 ? "#1e3a5f" : "#2d523e", wx < 0 ? "2019" : "2027");
  }, undefined, -9.8);
  drawStemMural(ctx, worldToX(-1.1, view), wallY + 34);
  drawCorkboard(ctx, worldToX(-3.8, view), wallY + 36);
  eachWorldTick(view, 12, (wx) => {
    if (Math.abs(wx + 3.8) < 0.4 || Math.abs(wx) < 8) return;
    drawCorkboard(ctx, worldToX(wx, view), wallY + 36);
  }, undefined, -3.8);
  drawArtGallery(ctx, worldToX(8.8, view), dado - 20);
  if (span.lo < -14) drawArtGallery(ctx, worldToX(-15.2, view), dado - 20);
  if (span.hi > 16) drawArtGallery(ctx, worldToX(19.4, view), dado - 20);
  drawFireCabinet(ctx, worldToX(11.1, view), floorY, dado);
  eachWorldTick(view, 11, (wx) => {
    if (Math.abs(wx - 11.1) < 0.4 || Math.abs(wx) < 10) return;
    drawFireCabinet(ctx, worldToX(wx, view), floorY, dado);
  }, undefined, 11.1);
}

function drawDistantHall(ctx, x, floorY, topY, innerW) {
  const h = floorY - topY;
  ctx.fillStyle = "#b7aea2";
  ctx.fillRect(x - innerW / 2, topY, innerW, h);
  ctx.fillStyle = "#9a9186";
  ctx.fillRect(x - innerW / 2, topY, innerW, 10);
  ctx.fillStyle = "#eef4f8";
  ctx.globalAlpha = 0.7;
  ctx.fillRect(x - 10, topY + 3, 7, 3);
  ctx.fillRect(x + 3, topY + 3, 7, 3);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#36648b";
  for (let i = 0; i < 4; i += 1) {
    const lx = x - innerW / 2 + 4 + i * 8;
    ctx.fillRect(lx, floorY - 40, 7, 34);
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1;
    ctx.strokeRect(lx, floorY - 40, 7, 34);
  }
  box(ctx, x - 8, floorY - 54, 16, 30, "#7c4a2d", OUTLINE, 1.2);
  ctx.fillStyle = "#15803d";
  ctx.fillRect(x - 7, floorY - 62, 14, 8);
}

function drawAlcove(ctx, view, worldX) {
  const x = worldToX(worldX, view);
  const { floorY } = view;
  const wallY = ceilingBottomY();
  const topY = wallY + 10;
  const w = 54;
  const jamb = 4;
  ctx.fillStyle = ALCOVE_SOFFIT;
  ctx.fillRect(x - w / 2, topY - 6, w, 6);
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.fillRect(x - w / 2 + jamb, topY, w - jamb * 2, floorY - topY);
  ctx.fillStyle = ALCOVE_JAMB;
  ctx.fillRect(x - w / 2, topY, jamb, floorY - topY);
  ctx.fillRect(x + w / 2 - jamb, topY, jamb, floorY - topY);
  ctx.fillRect(x - w / 2, topY, w, jamb);
  ctx.strokeStyle = "#a89f93";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - w / 2, topY, w, floorY - topY);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - w / 2 + jamb, topY + jamb, w - jamb * 2, floorY - topY - jamb);
  ctx.clip();
  drawDistantHall(ctx, x, floorY, topY + jamb, w - jamb * 2 - 4);
  ctx.restore();
}

function plaque(ctx, x, y, text, theme) {
  roundRect(ctx, x - 16, y, 32, 10, 2);
  paint(ctx, "#f4efe6", theme.foreInk, 1.2);
  ctx.fillStyle = theme.foreInk;
  ctx.font = "700 7px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 5);
}

function drawSwitch(ctx, x, floorY) {
  box(ctx, x, floorY - 34, 5, 8, "#e2e8f0", JAMB, 1);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x + 1.5, floorY - 31, 2, 3);
}

function drawDoor(ctx, x, floorY, theme, { label, double, glass, panic, art, classroom } = {}) {
  const w = double ? 36 : 22;
  const h = 62;
  const left = x - w / 2;
  const top = floorY - h;
  ctx.fillStyle = JAMB;
  ctx.fillRect(left - 3, top - 3, w + 6, h + 3);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(left - 3, floorY - 2, w + 6, 2);
  ctx.fillStyle = theme.oak;
  ctx.fillRect(left, top, w, h);
  ctx.strokeStyle = theme.foreInk;
  ctx.lineWidth = 2;
  ctx.strokeRect(left, top, w, h);
  if (double) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, floorY);
    ctx.stroke();
  }
  if (glass) {
    const gw = double ? 6 : 8;
    ctx.fillStyle = art ? "#f4d4a4" : "#b7d4e8";
    ctx.fillRect(left + 4, top + 8, gw, 22);
    ctx.fillRect(left + w - 4 - gw, top + 8, gw, 22);
    ctx.strokeStyle = theme.foreInk;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(left + 4, top + 8, gw, 22);
    ctx.strokeRect(left + w - 4 - gw, top + 8, gw, 22);
    if (art) {
      ctx.fillStyle = "#c45c26";
      ctx.beginPath();
      ctx.arc(left + 8, top + 16, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1a4f8c";
      ctx.fillRect(left + w - 12, top + 12, 6, 6);
      ctx.fillStyle = "#c9a227";
      ctx.fillRect(left + w - 12, top + 18, 6, 6);
    }
  }
  if (panic) {
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 4, top + 38);
    ctx.lineTo(left + w - 4, top + 38);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(left + w - 5, top + 34, 1.6, 0, Math.PI * 2);
    paint(ctx, "#c9a227", theme.foreInk, 0.8);
  }
  roundRect(ctx, left - 2, top - 8, w + 4, 8, 1);
  paint(ctx, "#d7e0e6", theme.foreInk, 1);
  if (label) plaque(ctx, x + w / 2 + 16, top + 10, label, theme);
  if (classroom) drawSwitch(ctx, left + w + 5, floorY);
}

function drawStairs(ctx, view, theme) {
  const { floorY } = view;
  const x = worldToX(-11, view);
  const x0 = worldToX(-11.45, view);
  const x1 = worldToX(-10.55, view);
  const w = Math.max(36, (x1 - x0) + 16);
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.fillRect(x - w / 2, floorY - 78, w, 78);
  ctx.fillStyle = "#a39a8e";
  ctx.fillRect(x - w / 2 + 3, floorY - 74, w - 6, 74);
  const n = STAIR_TREADS;
  const rise = 46 / n;
  const run = (x1 - x0) / n;
  for (let i = 0; i < n; i += 1) {
    const sx = x0 + i * run;
    const sy = floorY - i * rise;
    box(ctx, sx, sy - rise, run + 1, rise, "#8c8275", "#334155", 1.5);
    ctx.fillStyle = "#b8afa2";
    ctx.fillRect(sx, sy - rise, run + 1, 3.5);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy - rise);
    ctx.lineTo(sx + run, sy - rise);
    ctx.stroke();
  }
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x0, floorY - 4);
  ctx.lineTo(x1, floorY - 46);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 4; i += 1) {
    const u = i / 5;
    const bx = x0 + (x1 - x0) * u;
    const railY = floorY - 4 - 42 * u;
    const stepIndex = Math.min(n - 1, Math.floor(u * n));
    const treadY = floorY - (stepIndex + 1) * rise;
    ctx.beginPath();
    ctx.moveTo(bx, railY);
    ctx.lineTo(bx, treadY);
    ctx.stroke();
  }
  ctx.fillStyle = "#fde68a";
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(x1 - 2, floorY - 50, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  roundRect(ctx, x - 22, floorY - 92, 44, 12, 2);
  paint(ctx, "#f4efe6", theme.foreInk, 1.3);
  ctx.fillStyle = theme.foreInk;
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("STAIRS", x, floorY - 84);
}

function drawGym(ctx, x, floorY, theme) {
  drawDoor(ctx, x, floorY, theme, { double: true, glass: true, panic: true, classroom: true });
  plaque(ctx, x, floorY - 88, "GYM", theme);
}

function drawCafeteria(ctx, x, floorY, theme) {
  const w = 50;
  const h = 52;
  ctx.fillStyle = "#cfc5b6";
  ctx.fillRect(x - w / 2, floorY - h, w, h);
  ctx.strokeStyle = theme.foreInk;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, floorY - h, w, h);
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, floorY - h + 8 + i * 8);
    ctx.lineTo(x + w / 2, floorY - h + 8 + i * 8);
    ctx.stroke();
  }
  box(ctx, x - 20, floorY - h + 4, 40, 14, "#1e293b", OUTLINE, 1.2, 2);
  ctx.strokeStyle = "rgba(248,250,252,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 16, floorY - h + 9);
  ctx.lineTo(x + 16, floorY - h + 9);
  ctx.moveTo(x - 14, floorY - h + 13);
  ctx.lineTo(x + 10, floorY - h + 13);
  ctx.stroke();
  ctx.fillStyle = "#f4efe6";
  ctx.font = "700 7px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MENU", x, floorY - h + 14);
  ctx.fillStyle = "#64748b";
  for (let i = 0; i < 6; i += 1) ctx.fillRect(x - w / 2 + 4, floorY - 30 + i * 2, w - 8, 1.2);
  ctx.fillStyle = theme.oak;
  for (let i = 0; i < 8; i += 1) ctx.fillRect(x - w / 2 + 3 + i * 6, floorY - 22, 4, 14);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(x - w / 2 + 2, floorY - 10, w - 4, 3);
}

function drawOffice(ctx, x, floorY, theme) {
  drawDoor(ctx, x - 14, floorY, theme, { classroom: true });
  roundRect(ctx, x + 2, floorY - 54, 28, 28, 2);
  paint(ctx, "#d7e0e6", theme.foreInk, 1.5);
  ctx.fillStyle = "#9ec4d8";
  ctx.fillRect(x + 5, floorY - 51, 22, 22);
  ctx.strokeStyle = theme.mutedInk;
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + 5, floorY - 49 + i * 4);
    ctx.lineTo(x + 27, floorY - 49 + i * 4);
    ctx.stroke();
  }
  ctx.fillStyle = theme.oakDark;
  ctx.fillRect(x + 8, floorY - 36, 14, 6);
  plaque(ctx, x + 16, floorY - 66, "OFFICE", theme);
}

function drawLibrary(ctx, x, floorY, theme) {
  const w = 42;
  const h = 70;
  ctx.fillStyle = theme.oak;
  ctx.fillRect(x - w / 2, floorY - h, w, h);
  ctx.strokeStyle = theme.foreInk;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, floorY - h, w, h);
  ctx.fillStyle = theme.oakDark;
  ctx.fillRect(x - w / 2, floorY - 8, w, 8);
  ctx.fillRect(x - w / 2, floorY - h, w, 8);
  ctx.strokeStyle = theme.oakDark;
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 4; i += 1) {
    const sy = floorY - h + 10 + i * 12;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 3, sy);
    ctx.lineTo(x + w / 2 - 3, sy);
    ctx.stroke();
    const hues = ["#7a3e08", "#1a4f8c", "#355e4b", "#8a3d22", "#3d4c5c"];
    for (let b = 0; b < 7; b += 1) {
      ctx.fillStyle = hues[(b + i) % hues.length];
      const bh = 7 + ((b * i) % 4);
      ctx.fillRect(x - w / 2 + 4 + b * 5, sy - bh, 4, bh);
    }
  }
}

function drawLockers(ctx, x, floorY, theme) {
  const n = 5;
  const w = 12;
  const h = 70;
  const total = n * w;
  ctx.fillStyle = "#9aa3ad";
  ctx.fillRect(x - total / 2 - 1, floorY - 6, total + 2, 6);
  for (let i = 0; i < n; i += 1) {
    const lx = x - total / 2 + i * w;
    ctx.fillStyle = theme.lockers;
    ctx.fillRect(lx, floorY - h, w, h - 6);
    ctx.strokeStyle = theme.foreInk;
    ctx.lineWidth = 2;
    ctx.strokeRect(lx, floorY - h, w, h - 6);
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    for (let v = 0; v < 3; v += 1) ctx.fillRect(lx + 2, floorY - h + 5 + v * 2, w - 4, 1);
    for (let v = 0; v < 3; v += 1) ctx.fillRect(lx + 2, floorY - 18 + v * 2, w - 4, 1);
    box(ctx, lx + 1.5, floorY - h + 8, 9, 5, "#e2e8f0", "#94a3b8", 0.8);
    ctx.fillStyle = theme.foreInk;
    ctx.font = "700 5px IBM Plex Mono, monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(101 + i), lx + w / 2, floorY - h + 12);
    ctx.fillStyle = "#c5ccd4";
    ctx.fillRect(lx + w - 4, floorY - 36, 2, 6);
  }
}

function drawRecycleMark(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i += 1) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(-1.6, -2.4);
    ctx.lineTo(1.2, -2.4);
    ctx.lineTo(0.4, -1.2);
    ctx.moveTo(1.2, -2.4);
    ctx.lineTo(0.2, -3.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFountain(ctx, x, floorY, theme, view) {
  if (theme.suits) {
    roundRect(ctx, x - 14, floorY - 36, 28, 36, 3);
    paint(ctx, theme.steel, theme.foreInk, 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(x - 8, floorY - 28, 16, 6);
    ctx.font = "700 6px Figtree, sans-serif";
    ctx.fillStyle = theme.foreInk;
    ctx.textAlign = "center";
    ctx.fillText("H2O", x, floorY - 40);
    return;
  }
  ctx.fillStyle = "#8a939c";
  ctx.fillRect(x - 16, floorY - 22, 18, 22);
  ctx.fillRect(x + 2, floorY - 14, 14, 14);
  ctx.strokeStyle = theme.foreInk;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 16, floorY - 22, 18, 22);
  ctx.strokeRect(x + 2, floorY - 14, 14, 14);
  ctx.strokeStyle = "#c5ccd4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x - 7, floorY - 26, 4, Math.PI, 0);
  ctx.arc(x + 9, floorY - 18, 3, Math.PI, 0);
  ctx.stroke();
  const bx = view ? worldToX(2.4, view) : x + 10;
  box(ctx, bx - BIN_W / 2, floorY - BIN_H, BIN_W, BIN_H, "#3b6998", OUTLINE, 1.4, 1);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(bx - BIN_W / 2, floorY - BIN_H, BIN_W, 2);
  drawRecycleMark(ctx, bx, floorY - 10);
}

function drawTrophyCase(ctx, x, floorY, theme) {
  const w = 36;
  const h = 56;
  ctx.fillStyle = theme.oak;
  ctx.fillRect(x - w / 2, floorY - 14, w, 14);
  ctx.fillRect(x - w / 2, floorY - h, w, h - 14);
  ctx.strokeStyle = theme.foreInk;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, floorY - h, w, h);
  ctx.fillStyle = "#5c4033";
  ctx.fillRect(x - w / 2 - 2, floorY - h - 6, w + 4, 6);
  ctx.fillStyle = "rgba(254, 243, 199, 0.28)";
  ctx.fillRect(x - w / 2 + 3, floorY - h + 4, w - 6, h - 20);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 4, floorY - 40);
  ctx.lineTo(x + w / 2 - 4, floorY - 40);
  ctx.moveTo(x - w / 2 + 4, floorY - 28);
  ctx.lineTo(x + w / 2 - 4, floorY - 28);
  ctx.stroke();
  ctx.fillStyle = "#c9a227";
  ctx.fillRect(x - 8, floorY - 48, 5, 8);
  ctx.beginPath();
  ctx.arc(x - 5.5, floorY - 50, 3.2, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(x + 3, floorY - 36, 6, 7);
  ctx.beginPath();
  ctx.arc(x + 6, floorY - 38, 3, Math.PI, 0);
  ctx.fill();
  plaque(ctx, x, floorY - h - 14, "TROPHY", theme);
}

function drawSchoolClock(ctx, x, y, ringing = 0) {
  if (ringing > 0) {
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x, y, CLOCK_R + 5 + i * 8 + ringing * 3, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(15, 23, 42, ${0.3 * ringing * (1 - i / 3)})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
  const hands = clockHandsFromDate(new Date(2026, 0, 1, CLOCK_HOUR, CLOCK_MINUTE, 0, 0));
  ctx.beginPath();
  ctx.arc(x, y, CLOCK_R, 0, Math.PI * 2);
  paint(ctx, "#f4efe6", HERO_INK, 2);
  ctx.strokeStyle = HERO_INK;
  ctx.lineCap = "round";
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const major = i % 3 === 0;
    const inner = CLOCK_R - (major ? 5 : 3.2);
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * (CLOCK_R - 1.2), y + Math.sin(a) * (CLOCK_R - 1.2));
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(hands.hour) * 6, y + Math.sin(hands.hour) * 6);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(hands.minute) * 9, y + Math.sin(hands.minute) * 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 2, 0, Math.PI * 2);
  paint(ctx, HERO_INK, HERO_INK, 0.8);
}

function drawArtStudio(ctx, x, floorY, theme) {
  drawDoor(ctx, x, floorY, theme, { glass: true, art: true, label: "ART", classroom: true });
}

function drawExit(ctx, x, floorY, theme) {
  if (theme.suits) {
    ctx.beginPath();
    ctx.arc(x, floorY - 28, 22, 0, Math.PI * 2);
    paint(ctx, theme.steel, theme.foreInk, 2);
    ctx.beginPath();
    ctx.arc(x, floorY - 28, 14, 0, Math.PI * 2);
    paint(ctx, "#2a3344", theme.hazard, 2);
    ctx.fillStyle = theme.foreInk;
    ctx.font = "700 7px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("AIRLOCK", x, floorY - 54);
    return;
  }
  drawDoor(ctx, x, floorY, theme, { double: true, glass: true, panic: true, classroom: true });
  roundRect(ctx, x - 16, floorY - 82, 32, 12, 2);
  paint(ctx, "#1a7a3a", theme.foreInk, 1.4);
  ctx.fillStyle = "#f4efe6";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", x, floorY - 74);
}

function drawPlace(ctx, view, place, x, floorY, theme, reaction = {}) {
  switch (place.id) {
    case "stairs":
      drawStairs(ctx, view, theme);
      break;
    case "gym":
      drawGym(ctx, x, floorY, theme);
      break;
    case "cafeteria":
      drawCafeteria(ctx, x, floorY, theme);
      break;
    case "office":
      drawOffice(ctx, x, floorY, theme);
      break;
    case "library":
      drawLibrary(ctx, x, floorY, theme);
      break;
    case "lockers":
      drawLockers(ctx, x, floorY, theme);
      break;
    case "fountain":
      drawFountain(ctx, x, floorY, theme, view);
      break;
    case "trophy":
      drawTrophyCase(ctx, x, floorY, theme);
      {
        const ring = reaction.ringing || 0;
        const shake = ring ? Math.sin((reaction.time || 0) * 0.055) * 2 * ring : 0;
        drawSchoolClock(ctx, x + shake, floorY - 150 + shake * 0.35, ring);
      }
      break;
    case "room-102":
      drawDoor(ctx, x, floorY, theme, { glass: true, label: "102", classroom: true });
      break;
    case "room-104":
      drawDoor(ctx, x, floorY, theme, { glass: true, label: "104", classroom: true });
      break;
    case "art":
      drawArtStudio(ctx, x, floorY, theme);
      break;
    case "exit":
      drawExit(ctx, x, floorY, theme);
      break;
    default:
      break;
  }
  hazeScenery(ctx, x - 40, floorY - 120, 80, 120);
}

function bgStudentPose(timeMs) {
  const pauseX = -3.8;
  const lo = -7.2;
  const hi = 5.4;
  const walk1 = 5200;
  const dwell = 1600;
  const walk2 = 7000;
  const walk3 = 9000;
  const cycle = walk1 + dwell + walk2 + walk3;
  let t = ((timeMs % cycle) + cycle) % cycle;
  if (t < walk1) {
    const u = t / walk1;
    return { x: lo + (pauseX - lo) * u, facing: 1, looking: false };
  }
  t -= walk1;
  if (t < dwell) return { x: pauseX, facing: 1, looking: true };
  t -= dwell;
  if (t < walk2) {
    const u = t / walk2;
    return { x: pauseX + (hi - pauseX) * u, facing: 1, looking: false };
  }
  t -= walk2;
  const u = t / walk3;
  return { x: hi + (lo - hi) * u, facing: -1, looking: false };
}

function drawHeroStudent(ctx, x, floorY, motion, theme, { jumpY = 0, startled = false } = {}) {
  const s = 56;
  const gait = walkPhase(motion);
  const moving = motion.moving || motion.dragging;
  const bounce = moving ? Math.abs(gait) * 2.1 : Math.sin(motion.gait * 0.4) * 0.5;
  const face = facingScale(motion);
  const sx = Math.max(0.18, Math.abs(face)) * Math.sign(face || 1);
  const y = floorY - bounce;
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.32)";
  ctx.beginPath();
  ctx.ellipse(x, floorY, 14 - Math.min(6, jumpY * 0.2), 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, -jumpY);
  ctx.scale(sx, 1);
  ctx.translate(-x, 0);

  const hipY = y - s * 0.42;
  const shoulderY = hipY - s * 0.32;
  const headY = shoulderY - s * 0.24;
  const step = (moving ? gait : 0) * 0.52;
  const skin = theme.suits ? "#eef2f6" : "#e4b894";

  if (theme.suits) {
    limb(ctx, x - 6, hipY, 1.45 + step, s * 0.36, "#c5ccd4", HERO_INK, 3.2);
    limb(ctx, x + 6, hipY, 1.45 - step, s * 0.36, "#c5ccd4", HERO_INK, 3.2);
    roundRect(ctx, x - 13, shoulderY - 2, 26, hipY - shoulderY + 10, 7);
    paint(ctx, "#eef2f6", HERO_INK, 2);
    ctx.beginPath();
    ctx.arc(x, headY, s * 0.16, 0, Math.PI * 2);
    paint(ctx, "#eef2f6", HERO_INK, 2);
    ctx.beginPath();
    ctx.arc(x, headY, s * 0.16, Math.PI * 1.15, Math.PI * 1.85);
    strokeHeroRim(ctx);
    ctx.beginPath();
    ctx.ellipse(x + 2, headY, s * 0.1, s * 0.09, 0, 0, Math.PI * 2);
    paint(ctx, theme.visor, HERO_INK, 1.4);
    ctx.restore();
    return;
  }

  const foot = (side) => {
    const ang = 1.48 + side * step;
    const end = limb(ctx, x + side * 6, hipY, ang, s * 0.34, "#2563eb", HERO_INK, 3.4);
    roundRect(ctx, end.x - 6, y - 5, 12, 5, 1.5);
    paint(ctx, "#f8fafc", HERO_INK, 1.4);
    ctx.fillStyle = "#d96b27";
    ctx.fillRect(end.x - 4, y - 4, 5, 3);
  };
  foot(-1);
  foot(1);
  ctx.strokeStyle = "#2563eb";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 5, hipY);
  ctx.lineTo(x - 5, y - 8);
  ctx.moveTo(x + 5, hipY);
  ctx.lineTo(x + 5, y - 8);
  ctx.stroke();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 9);
  ctx.lineTo(x - 3, y - 9);
  ctx.moveTo(x + 3, y - 9);
  ctx.lineTo(x + 8, y - 9);
  ctx.stroke();

  const arm = (side) => {
    const ang = startled ? -Math.PI / 2 + side * 0.4 : 1.12 - side * step * 0.75;
    const hand = limb(ctx, x + side * 11, shoulderY + 5, ang, s * 0.26, skin, HERO_INK, 3);
    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + side * 11, shoulderY + 4);
    ctx.lineTo(hand.x, hand.y - 2);
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(x + side * 11, shoulderY + 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
  };
  arm(-1);
  arm(1);

  roundRect(ctx, x - 12, hipY - 2, 24, s * 0.2, 5);
  paint(ctx, "#2563eb", HERO_INK, 2);
  roundRect(ctx, x - 13, shoulderY - 1, 26, hipY - shoulderY + 8, 7);
  paint(ctx, "#d96b27", HERO_INK, 2);
  ctx.fillStyle = "#1e3a5f";
  ctx.fillRect(x - 13, shoulderY + 2, 6, hipY - shoulderY);
  ctx.fillRect(x + 7, shoulderY + 2, 6, hipY - shoulderY);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x - 6, shoulderY - 2, 12, 4);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, shoulderY + 2);
  ctx.lineTo(x, hipY + 4);
  ctx.stroke();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x - 7, shoulderY + 2);
  ctx.lineTo(x - 5, hipY + 2);
  ctx.moveTo(x + 7, shoulderY + 2);
  ctx.lineTo(x + 5, hipY + 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, headY, s * 0.145, 0, Math.PI * 2);
  paint(ctx, skin, HERO_INK, 2);
  ctx.beginPath();
  ctx.arc(x, headY, s * 0.145, Math.PI * 1.15, Math.PI * 1.85);
  strokeHeroRim(ctx);
  ctx.beginPath();
  ctx.ellipse(x, headY - 6, s * 0.15, s * 0.1, 0, Math.PI, Math.PI * 2);
  paint(ctx, "#2b241c", HERO_INK, 1.2);
  ctx.fillStyle = HERO_INK;
  ctx.beginPath();
  ctx.arc(x + 8, headY - 1, startled ? 2.1 : 1.5, 0, Math.PI * 2);
  ctx.fill();
  if (startled) {
    ctx.beginPath();
    ctx.arc(x + 7, headY + 5, 2.2, 0, Math.PI * 2);
    paint(ctx, "#7f1d1d", HERO_INK, 0.8);
  }
  ctx.restore();
}

function drawBgStudent(ctx, x, floorY, pose, time) {
  const gait = Math.sin(time * 0.008);
  const moving = !pose.looking;
  const bounce = moving ? Math.abs(gait) * 1.4 : 0;
  const y = floorY - 8 - bounce;
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.translate(x, 0);
  ctx.scale(0.88 * pose.facing, 0.88);
  ctx.translate(-x, 0);
  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  ctx.beginPath();
  ctx.ellipse(x, floorY - 8, 11, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const hipY = y - 22;
  const shoulderY = hipY - 14;
  const step = moving ? gait * 0.45 : 0;
  limb(ctx, x - 5, hipY, 1.45 + step, 16, "#7c8b99", "#475569", 2.6);
  limb(ctx, x + 5, hipY, 1.45 - step, 16, "#7c8b99", "#475569", 2.6);
  limb(ctx, x + 8, shoulderY, 1.15 - step * 0.6, 12, "#64748b", "#475569", 2.4);
  limb(ctx, x - 8, shoulderY, 1.15 + step * 0.6, 12, "#64748b", "#475569", 2.4);
  roundRect(ctx, x - 9, shoulderY - 1, 18, 18, 5);
  paint(ctx, "#64748b", "#475569", 1.4);
  ctx.beginPath();
  ctx.arc(x, shoulderY - 10, 6, 0, Math.PI * 2);
  paint(ctx, "#d7c4b0", "#475569", 1.3);
  if (pose.looking) {
    box(ctx, x + 6, shoulderY + 2, 5, 6, "#e2e8f0", "#475569", 0.8);
  }
  ctx.restore();
}

export function createHallwayScene() {
  const local = { jumpAt: -1, bellUntil: 0, pendingTardy: false };

  function reactionAt(time) {
    if (local.pendingTardy) {
      local.jumpAt = time;
      local.bellUntil = time + TARDY_MS;
      local.pendingTardy = false;
    }
    const active = local.jumpAt >= 0;
    const jumpY = active ? jumpLiftAt(time - local.jumpAt) : 0;
    const ringing =
      active && time < local.bellUntil
        ? 0.55 + 0.45 * Math.abs(Math.sin((time - local.jumpAt) * 0.028))
        : 0;
    return { jumpY, ringing, startled: jumpY > 0.5 || ringing > 0, time };
  }

  return {
    id: "hallway",
    reset() {
      local.jumpAt = -1;
      local.bellUntil = 0;
      local.pendingTardy = false;
    },
    notifyMove({ reversing }) {
      playMotionSound("footstep");
      if (reversing) playMotionSound("reverse");
    },
    notifyGrade(ok) {
      if (ok) return;
      local.pendingTardy = true;
      playMotionSound("tardy");
    },
    draw(ctx, view, frame) {
      const { state, motion, showVectors } = frame;
      const theme = indoorTheme(frame.planetId);
      const time = frameTime(frame);
      const reaction = reactionAt(time);
      const entityX = worldToX(motion.displayX, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const layerOpts = { entityX, centerX, time, amp: PARALLAX_AMP };

      withLayer(ctx, view, { ...layerOpts, factor: KIN_LAYER.SKY }, () => drawFarSky(ctx, view, theme));
      drawHallBase(ctx, view, theme);
      withLayer(ctx, view, { ...layerOpts, factor: WALL_PARALLAX }, () => {
        drawUpperWall(ctx, view, theme);
        drawAlcove(ctx, view, -6);
        drawAlcove(ctx, view, 5);
        drawAlcove(ctx, view, -17);
        drawAlcove(ctx, view, 17);
      });
      withLayer(ctx, view, { ...layerOpts, factor: LIFE_PARALLAX }, () => {
        const pose = bgStudentPose(time);
        drawBgStudent(ctx, worldToX(pose.x, view), view.floorY, pose, time);
      });

      drawLabOverlays(ctx, view, state, showVectors);

      for (const place of HALLWAY_PLACES) {
        const px = worldToX(place.x, view);
        drawPlace(ctx, view, place, px, view.floorY, theme, reaction);
        drawPlaceLabel(ctx, view, state, place, view.floorY, { above: 108 });
      }

      const px = worldToX(motion.displayX, view);
      const here = nearestPlace(HALLWAY_PLACES, motion.displayX, 0.45);
      withHeroIsolation(ctx, () => drawHeroStudent(ctx, px, view.floorY, motion, theme, reaction));
      if (consumeArrival(motion) && here) {
        playMotionSound("arrive");
        if (here.id === "exit" || here.id === "gym" || here.id === "office") playMotionSound("door");
      }

      drawHud(ctx, view, state, [
        reaction.startled
          ? "Tardy bell!"
          : here
            ? `Location  ${here.label}`
            : motion.moving
              ? "Walking"
              : "In the hall",
      ]);
    },
  };
}
