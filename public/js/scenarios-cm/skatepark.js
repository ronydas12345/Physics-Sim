/**
 * Skatepark Grind — rider + board / rail-slide reskin for Simulation 2.1.
 * Decorative only. Motion-diagram dots for ◆ CM come from snapshot history.
 * Layer 0 / 1 are seamless looping OffscreenCanvas tiles (0.18x / 0.45x).
 */

import {
  OVERSCAN_PX,
  bleedX,
  blitLoopingTiles,
  createParallaxCache,
  eachWorldTick,
  ensureLoopTile,
  fillBleed,
  withHeroIsolation,
  wrapTileOffset,
} from "../scenarios/layers.js";
import {
  MID_STROKE,
  MID_STROKE_W,
  SKINS,
  drawActors,
  drawContactShadow,
  drawCoordinateRuler,
  drawHud,
  paint,
  roundRect,
  strokeHeroContour,
  worldToX,
} from "./draw.js";
import { HERO_INK, massScale } from "./worlds.js";

export const SKATE_FAR = 0.18;
export const SKATE_MID = 0.45;
export const TILE_W_FAR = 1200;
export const TILE_W_MID = 960;

const SKIN = SKINS.skatepark;
const JEANS = "#1e293b";
const MAPLE = "#d97706";
const TRUCK = "#334155";
const WHEEL = "#e7e5e4";
const COPING = "#cbd5e1";
const FAR_FILL = "#475569";
const FAR_LIFT = "#64748b";
const FACE = "#94a3b8";
const SUNLIT = "#cbd5e1";
const SHADE = "#64748b";
const STEEL = "#e2e8f0";
const POST = "#334155";

function ty(frac, tileH) {
  return ((frac - 0.14) / 0.34) * tileH;
}

function paintMuted(ctx, fill, stroke = MID_STROKE, width = MID_STROKE_W) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fill();
  ctx.stroke();
}

function drawFloodlight(ctx, x, tileH) {
  const base = tileH;
  const top = ty(0.2, tileH);
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.beginPath();
  ctx.moveTo(x - 5, top + 8);
  ctx.lineTo(x - 3, base);
  ctx.lineTo(x + 3, base);
  ctx.lineTo(x + 5, top + 8);
  ctx.closePath();
  ctx.fillStyle = FAR_FILL;
  ctx.fill();
  ctx.strokeStyle = FAR_LIFT;
  ctx.lineWidth = 1;
  ctx.stroke();
  roundRect(ctx, x - 10, top - 4, 20, 8, 2);
  ctx.fillStyle = "#94a3b8";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(254, 243, 199, 0.12)";
  ctx.beginPath();
  ctx.moveTo(x - 7, top + 4);
  ctx.lineTo(x - 22, base);
  ctx.lineTo(x + 22, base);
  ctx.lineTo(x + 7, top + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFarPipe(ctx, x0, x1, tileH, crestFrac) {
  const deck = ty(0.44, tileH);
  const crest = ty(crestFrac, tileH);
  const mid = (x0 + x1) / 2;
  ctx.beginPath();
  ctx.moveTo(x0, tileH);
  ctx.lineTo(x0, deck);
  ctx.quadraticCurveTo(mid, crest, x1, deck);
  ctx.lineTo(x1, tileH);
  ctx.closePath();
  ctx.fillStyle = FAR_FILL;
  ctx.fill();
}

function drawFarTile(ctx, tileW, tileH) {
  const sky = ctx.createLinearGradient(0, 0, 0, tileH);
  sky.addColorStop(0, "#1e293b");
  sky.addColorStop(0.48, "#64748b");
  sky.addColorStop(1, "#f59e0b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, tileW, tileH);

  ctx.save();
  ctx.globalAlpha = 0.32;
  drawFarPipe(ctx, 340, 860, tileH, 0.22);
  ctx.globalAlpha = 0.28;
  drawFarPipe(ctx, 40, 260, tileH, 0.3);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.strokeStyle = FAR_FILL;
  ctx.lineWidth = 1.2;
  const wireY = ty(0.22, tileH);
  for (const phase of [0, 0.4]) {
    ctx.beginPath();
    for (let x = 0; x <= tileW; x += 20) {
      const y = wireY + 8 + Math.sin((x / tileW) * Math.PI * 2 + phase) * 10;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  [180, 480, 780, 1080].forEach((x) => drawFloodlight(ctx, x, tileH));

  ctx.save();
  ctx.globalAlpha = 0.38;
  ctx.fillStyle = FAR_FILL;
  ctx.fillRect(0, ty(0.44, tileH), tileW, tileH - ty(0.44, tileH));
  ctx.fillStyle = FAR_LIFT;
  const tufts = [90, 220, 360, 510, 640, 790, 930, 1070];
  tufts.forEach((x, i) => {
    const r = 18 + (i % 3) * 5;
    ctx.beginPath();
    ctx.ellipse(x, ty(0.455, tileH), r, 11 + (i % 2) * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = FAR_LIFT;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, ty(0.445, tileH));
  ctx.lineTo(tileW, ty(0.445, tileH));
  ctx.stroke();
  ctx.restore();
}

function edgeHighlight(ctx, x0, y, x1) {
  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.restore();
}

function drawStairSet(ctx, deckY) {
  const x0 = 70;
  const x1 = 220;
  const steps = 6;
  const landingW = 36;
  const run = (x1 - x0 - landingW) / steps;
  const rise = Math.min(16, Math.max(10, (deckY - 40) / steps));
  const topY = deckY - steps * rise;

  ctx.beginPath();
  ctx.moveTo(x0 - 14, deckY);
  ctx.lineTo(x0 - 14, deckY - 14);
  ctx.lineTo(x1 - landingW, topY + 12);
  ctx.lineTo(x1 - landingW, topY + 22);
  ctx.closePath();
  paintMuted(ctx, SHADE);

  for (let i = 0; i < steps; i += 1) {
    const sx = x0 + i * run;
    const sy = deckY - (i + 1) * rise;
    ctx.beginPath();
    ctx.rect(sx, sy, run + 1.2, rise + 0.6);
    ctx.fillStyle = SHADE;
    ctx.fill();
    ctx.strokeStyle = MID_STROKE;
    ctx.lineWidth = MID_STROKE_W;
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(sx, sy, run + 1.2, Math.max(5, rise * 0.42));
    ctx.fillStyle = SUNLIT;
    ctx.fill();
    edgeHighlight(ctx, sx, sy, sx + run);
  }
  ctx.beginPath();
  ctx.rect(x1 - landingW, topY, landingW, 12);
  paintMuted(ctx, FACE);
  edgeHighlight(ctx, x1 - landingW, topY, x1);

  const railA0 = { x: x0 + 8, y: deckY - 15 };
  const railA1 = { x: x1 - 10, y: topY - 9 };
  const railB0 = { x: x0 + 22, y: deckY - 15 };
  const railB1 = { x: x1 + 2, y: topY - 9 };
  ctx.save();
  ctx.lineCap = "round";
  for (const [a, b] of [
    [railA0, railA1],
    [railB0, railB1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = MID_STROKE;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = railA0.x + (railA1.x - railA0.x) * t;
    const y = railA0.y + (railA1.y - railA0.y) * t;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 15);
    ctx.strokeStyle = POST;
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }
}

function drawQuarterPipe(ctx, deckY) {
  const x0 = 290;
  const x1 = 440;
  const lipY = deckY - Math.min(82, deckY * 0.58);
  ctx.beginPath();
  ctx.moveTo(x0, deckY);
  ctx.bezierCurveTo(x0 + 18, deckY, x0 + 36, lipY + 8, x0 + 78, lipY);
  ctx.lineTo(x1, lipY);
  ctx.lineTo(x1, deckY);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, lipY, 0, deckY);
  g.addColorStop(0, FACE);
  g.addColorStop(1, SHADE);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0, deckY);
  ctx.bezierCurveTo(x0 + 18, deckY, x0 + 36, lipY + 8, x0 + 78, lipY);
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.strokeStyle = SHADE;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x0 + 78, lipY - 3, x1 - (x0 + 78), 7);
  paintMuted(ctx, STEEL, SHADE, 1);
  ctx.beginPath();
  ctx.moveTo(x0 + 86, lipY - 12);
  ctx.lineTo(x1 - 8, lipY - 12);
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  edgeHighlight(ctx, x0 + 78, lipY - 3, x1);
}

function drawFunbox(ctx, deckY) {
  const x0 = 520;
  const x1 = 720;
  const top = deckY - Math.min(56, deckY * 0.4);
  const bank = 48;
  ctx.beginPath();
  ctx.moveTo(x0, deckY);
  ctx.lineTo(x0 + bank, top);
  ctx.lineTo(x1 - bank, top);
  ctx.lineTo(x1, deckY);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, top, 0, deckY);
  g.addColorStop(0, SUNLIT);
  g.addColorStop(1, SHADE);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x0 + bank + 10, top - 8, x1 - x0 - bank * 2 - 20, 8);
  paintMuted(ctx, FACE, SHADE, 1);
  edgeHighlight(ctx, x0 + bank + 10, top - 8, x1 - bank - 10);
  ctx.save();
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0 + bank + 18, top - 12);
  ctx.lineTo(x1 - bank - 18, top - 12);
  ctx.stroke();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

function drawBowlSpine(ctx, deckY) {
  const x0 = 780;
  const x1 = 910;
  const crest = deckY - Math.min(62, deckY * 0.44);
  ctx.beginPath();
  ctx.moveTo(x0, deckY);
  ctx.quadraticCurveTo(x0 + 36, crest + 6, (x0 + x1) / 2, crest);
  ctx.quadraticCurveTo(x1 - 36, crest + 6, x1, deckY);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, crest, 0, deckY);
  g.addColorStop(0, FACE);
  g.addColorStop(1, SHADE);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = "rgba(51, 65, 85, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 + 22, deckY - 8);
  ctx.quadraticCurveTo((x0 + x1) / 2, crest + 18, x1 - 22, deckY - 8);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(x0 + 8, deckY - 4);
  ctx.quadraticCurveTo((x0 + x1) / 2, crest - 2, x1 - 8, deckY - 4);
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = SHADE;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.fillStyle = "rgba(51, 65, 85, 0.22)";
  ctx.fillRect(x0 + 6, deckY - 5, x1 - x0 - 12, 5);
}

function drawMidTile(ctx, tileW, tileH) {
  const deckY = tileH - 2;
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(0, deckY - 6, tileW, 8);
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, deckY - 6);
  ctx.lineTo(tileW, deckY - 6);
  ctx.stroke();
  drawStairSet(ctx, deckY);
  drawQuarterPipe(ctx, deckY);
  drawFunbox(ctx, deckY);
  drawBowlSpine(ctx, deckY);
}

function clipBackdrop(ctx, view, layout) {
  ctx.beginPath();
  ctx.rect(0, layout.backdropTop, view.cssW, layout.backdropBottom - layout.backdropTop);
  ctx.clip();
}

function paintLoopLayer(ctx, cache, slot, view, layout, { tileW, scrollX, factor, key }, paint) {
  const destY = layout.backdropTop;
  const destH = layout.backdropBottom - layout.backdropTop;
  const buf = ensureLoopTile(cache, slot, view, { tileW, tileH: destH, key }, paint);
  const offsetX = scrollX * factor;
  ctx.save();
  clipBackdrop(ctx, view, layout);
  if (buf) {
    blitLoopingTiles(ctx, buf, { offsetX, canvasW: view.cssW, destY, destH });
  } else {
    const ox = wrapTileOffset(offsetX, tileW);
    for (let x = -ox; x < view.cssW; x += tileW) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, destY, tileW, destH);
      ctx.clip();
      ctx.translate(x, destY);
      paint(ctx, tileW, destH);
      ctx.restore();
    }
  }
  ctx.restore();
}

function paintLoopingBackdrop(ctx, view, cache, snap) {
  const layout = view.layout;
  ctx.fillStyle = "#1e293b";
  fillBleed(ctx, view, 0, layout.backdropTop);
  const scrollX = worldToX(snap.xCM, view) - worldToX(0, view);
  paintLoopLayer(ctx, cache, "far", view, layout, { tileW: TILE_W_FAR, scrollX, factor: SKATE_FAR, key: "skate-far" }, drawFarTile);
  paintLoopLayer(ctx, cache, "mid", view, layout, { tileW: TILE_W_MID, scrollX, factor: SKATE_MID, key: "skate-mid" }, drawMidTile);
}

function drawCopingBracket(ctx, x, layout) {
  const y0 = layout.trackBottom;
  ctx.save();
  roundRect(ctx, x - 5.5, y0 - 1, 11, 13, 2);
  paint(ctx, "#475569", HERO_INK, 1.2);
  ctx.beginPath();
  ctx.arc(x, y0 + 6, 1.7, 0, Math.PI * 2);
  ctx.fillStyle = COPING;
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}

function drawTrack(ctx, view, layout) {
  const { x0, x1 } = bleedX(view);

  const plaza = ctx.createLinearGradient(0, layout.systemTop, 0, layout.trackTop);
  plaza.addColorStop(0, "#475569");
  plaza.addColorStop(1, "#334155");
  ctx.fillStyle = plaza;
  fillBleed(ctx, view, layout.systemTop, layout.trackTop - layout.systemTop);
  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.16)";
  ctx.lineWidth = 1;
  for (let y = layout.systemTop + 12; y < layout.trackTop - 4; y += 14) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  ctx.restore();

  const faceH = layout.apronTop - layout.trackBottom;
  const face = ctx.createLinearGradient(0, layout.trackBottom, 0, layout.apronTop);
  face.addColorStop(0, "#64748b");
  face.addColorStop(0.1, "#3f4b5c");
  face.addColorStop(1, "#2b3442");
  ctx.fillStyle = face;
  fillBleed(ctx, view, layout.trackBottom, faceH);
  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.28)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, layout.trackBottom + 1);
  ctx.lineTo(x1, layout.trackBottom + 1);
  ctx.stroke();
  ctx.restore();

  const apron = ctx.createLinearGradient(0, layout.apronTop, 0, view.cssH);
  apron.addColorStop(0, "#4b5563");
  apron.addColorStop(1, "#334155");
  ctx.fillStyle = apron;
  fillBleed(ctx, view, layout.apronTop, view.cssH - layout.apronTop);

  const railH = layout.trackBottom - layout.trackTop;
  const steel = ctx.createLinearGradient(0, layout.trackTop, 0, layout.trackBottom);
  steel.addColorStop(0, "#e2e8f0");
  steel.addColorStop(0.45, "#94a3b8");
  steel.addColorStop(1, "#64748b");
  ctx.fillStyle = steel;
  fillBleed(ctx, view, layout.trackTop, railH);
  ctx.save();
  ctx.strokeStyle = COPING;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, layout.trackTop + 1);
  ctx.lineTo(x1, layout.trackTop + 1);
  ctx.stroke();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, layout.trackTop);
  ctx.lineTo(x1, layout.trackTop);
  ctx.moveTo(x0, layout.trackBottom);
  ctx.lineTo(x1, layout.trackBottom);
  ctx.stroke();
  ctx.restore();

  eachWorldTick(view, 5, (wx) => drawCopingBracket(ctx, worldToX(wx, view), layout));
  drawCoordinateRuler(ctx, view, layout, {
    ink: "#f1f5f9",
    tick: "#cbd5e1",
    font: "700 10.5px IBM Plex Mono, monospace",
    strip: "rgba(15, 23, 42, 0.72)",
    stripStroke: "rgba(203, 213, 225, 0.25)",
    stripTop: view.cssH * 0.74,
    stripBottom: view.cssH * 0.82,
  });
}

function drawWheel(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = WHEEL;
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
  ctx.fillStyle = TRUCK;
  ctx.fill();
}

function drawSkater(ctx, x, contactY, mass) {
  const s = massScale(mass);
  const boardY = contactY - 5.4 * s;
  drawContactShadow(ctx, x, contactY + 2, 17 * s, 2.8);

  drawWheel(ctx, x - 13 * s, contactY - 3.2 * s, 3.15 * s);
  drawWheel(ctx, x + 13 * s, contactY - 3.2 * s, 3.15 * s);
  ctx.save();
  ctx.strokeStyle = TRUCK;
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 13 * s, contactY - 3.2 * s);
  ctx.lineTo(x - 13 * s, boardY + 1);
  ctx.moveTo(x + 13 * s, contactY - 3.2 * s);
  ctx.lineTo(x + 13 * s, boardY + 1);
  ctx.stroke();
  ctx.restore();

  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - 21 * s, boardY);
    ctx.quadraticCurveTo(x - 23 * s, boardY - 4.6 * s, x - 16 * s, boardY - 3.6 * s);
    ctx.lineTo(x + 16 * s, boardY - 3.6 * s);
    ctx.quadraticCurveTo(x + 23 * s, boardY - 4.6 * s, x + 21 * s, boardY);
    ctx.quadraticCurveTo(x, boardY + 2.6 * s, x - 21 * s, boardY);
    ctx.closePath();
    ctx.fillStyle = MAPLE;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  ctx.save();
  ctx.translate(x, boardY);
  ctx.rotate(-0.16);

  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  roundRect(ctx, -9 * s, -3.2 * s, 7 * s, 3.4 * s, 1.2);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, 3 * s, -3.2 * s, 7 * s, 3.4 * s, 1.2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = JEANS;
  ctx.lineWidth = 4.2 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5.5 * s, -3 * s);
  ctx.quadraticCurveTo(-9 * s, -11 * s, -2.5 * s, -17 * s);
  ctx.moveTo(6.5 * s, -3 * s);
  ctx.quadraticCurveTo(10 * s, -10 * s, 3.5 * s, -17 * s);
  ctx.stroke();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  withHeroIsolation(ctx, () => {
    roundRect(ctx, -6.5 * s, -22 * s, 12.5 * s, 8 * s, 3);
    ctx.fillStyle = JEANS;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-7.5 * s, -20 * s);
    ctx.lineTo(-6.5 * s, -33 * s);
    ctx.quadraticCurveTo(1 * s, -36.5 * s, 9.5 * s, -31 * s);
    ctx.lineTo(8.2 * s, -19 * s);
    ctx.quadraticCurveTo(0, -17 * s, -7.5 * s, -20 * s);
    ctx.closePath();
    ctx.fillStyle = SKIN.a;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  ctx.save();
  ctx.strokeStyle = SKIN.a;
  ctx.lineWidth = 3.1 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(7 * s, -29 * s);
  ctx.quadraticCurveTo(16 * s, -27 * s, 18 * s, -18 * s);
  ctx.moveTo(-5 * s, -28 * s);
  ctx.quadraticCurveTo(-15 * s, -22 * s, -11 * s, -12 * s);
  ctx.stroke();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.restore();

  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(2 * s, -38 * s, 5.4 * s, 5 * s, 0.1, 0, Math.PI * 2);
    ctx.fillStyle = HERO_INK;
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.beginPath();
  ctx.ellipse(3.6 * s, -37.2 * s, 2.3 * s, 2.1 * s, 0.1, 0, Math.PI * 2);
  ctx.fillStyle = "#99f6e4";
  ctx.fill();
  ctx.restore();
}

function drawDeckPack(ctx, x, contactY, mass) {
  const s = massScale(mass);
  const w = 50 * s;
  const boardY = contactY - 5.6 * s;
  drawContactShadow(ctx, x, contactY + 2, w * 0.42, 2.8);

  drawWheel(ctx, x - 16 * s, contactY - 3.3 * s, 3.3 * s);
  drawWheel(ctx, x + 16 * s, contactY - 3.3 * s, 3.3 * s);
  ctx.save();
  ctx.strokeStyle = TRUCK;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, contactY - 3.3 * s);
  ctx.lineTo(x - 16 * s, boardY + 1);
  ctx.moveTo(x + 16 * s, contactY - 3.3 * s);
  ctx.lineTo(x + 16 * s, boardY + 1);
  ctx.stroke();
  ctx.restore();

  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, boardY);
    ctx.quadraticCurveTo(x - w / 2 - 4 * s, boardY - 5.4 * s, x - w / 2 + 7 * s, boardY - 4.4 * s);
    ctx.lineTo(x + w / 2 - 7 * s, boardY - 4.4 * s);
    ctx.quadraticCurveTo(x + w / 2 + 4 * s, boardY - 5.4 * s, x + w / 2, boardY);
    ctx.quadraticCurveTo(x, boardY + 2.4 * s, x - w / 2, boardY);
    ctx.closePath();
    ctx.fillStyle = "#c2410c";
    ctx.fill();
    strokeHeroContour(ctx);
  });

  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(x - 13 * s, boardY - 6 * s);
    ctx.quadraticCurveTo(x - 14 * s, boardY - 22 * s, x, boardY - 23 * s);
    ctx.quadraticCurveTo(x + 14 * s, boardY - 22 * s, x + 13 * s, boardY - 6 * s);
    ctx.closePath();
    ctx.fillStyle = SKIN.b;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  ctx.save();
  ctx.strokeStyle = JEANS;
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 8 * s, boardY - 18 * s);
  ctx.lineTo(x - 8 * s, boardY - 4 * s);
  ctx.moveTo(x + 8 * s, boardY - 18 * s);
  ctx.lineTo(x + 8 * s, boardY - 4 * s);
  ctx.moveTo(x - 8 * s, boardY - 11 * s);
  ctx.lineTo(x + 8 * s, boardY - 11 * s);
  ctx.stroke();
  roundRect(ctx, x - 3.4 * s, boardY - 13.4 * s, 6.8 * s, 4.4 * s, 1.2);
  paint(ctx, COPING, HERO_INK, 1);
  ctx.restore();
}

export function createSkateparkScene() {
  const cache = createParallaxCache();
  return {
    id: "skatepark",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const layout = view.layout;
      paintLoopingBackdrop(ctx, view, cache, frame.snap);
      drawTrack(ctx, view, layout);
      drawActors(ctx, view, layout, frame, SKIN, (c, slots) => {
        drawSkater(c, slots.xA, slots.y, slots.snap.A.mass);
        drawDeckPack(c, slots.xB, slots.y, slots.snap.B.mass);
      });
      drawHud(ctx, view, layout, frame, SKIN);
      void OVERSCAN_PX;
    },
  };
}
