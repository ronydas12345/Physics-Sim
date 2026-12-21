/**
 * Maglev Train — elevated guideway reskin for Simulation 2.2.
 */

import {
  bleedX,
  createParallaxCache,
  drawContactShadow,
  drawGBadge,
  drawSceneForces,
  drawUnmirroredLabels,
  fbdHorizonOf,
  fillBleed,
  hash01,
  paint,
  paintCachedBackdrop,
  paintFbdSky,
  roundRect,
  strokeHeroContour,
  withHeroIsolation,
} from "./draw.js";
import { MID_STROKE, MID_STROKE_W } from "./worlds.js";

const DECK = 0.66;

function deckY(view) {
  return view.cssH * DECK;
}

function heroY(view) {
  return view.hanging ? view.boxY : deckY(view) - 22;
}

function drawCoast(ctx, view) {
  const { x0, x1 } = bleedX(view);
  const y = view.cssH * 0.44;
  ctx.save();
  ctx.fillStyle = "#38bdf8";
  ctx.globalAlpha = 0.35;
  fillBleed(ctx, view, y + 18, 28);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#64748b";
  ctx.beginPath();
  ctx.moveTo(x0, y + 36);
  for (let x = x0; x <= x1; x += 48) {
    const h = 10 + hash01(x * 0.02) * 28;
    ctx.lineTo(x, y + 8 - h);
  }
  ctx.lineTo(x1, y + 36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.stroke();
  ctx.restore();
}

function drawSky(ctx, view, snap) {
  const hz = paintFbdSky(ctx, view, snap, "maglev");
  if (hz.family === "earth") drawCoast(ctx, view);
}

function drawMid(ctx, view, snap) {
  const hz = fbdHorizonOf(snap.g, snap.planetId);
  const { x0, x1 } = bleedX(view);
  const y = deckY(view);
  const pier = hz.family === "jupiter" ? "#cbd5e1" : "#64748b";
  ctx.save();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  for (let x = x0 + 28; x < x1; x += 108) {
    ctx.beginPath();
    ctx.moveTo(x - 9, view.cssH);
    ctx.lineTo(x - 5, y + 6);
    ctx.lineTo(x + 5, y + 6);
    ctx.lineTo(x + 9, view.cssH);
    ctx.closePath();
    paint(ctx, pier, MID_STROKE, MID_STROKE_W);
    ctx.fillRect(x + 22, y - 28, 6, 28);
    ctx.strokeRect(x + 22, y - 28, 6, 28);
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 4);
    ctx.lineTo(x + 16, y - 22);
    ctx.stroke();
  }
  if (hz.family === "jupiter") {
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = MID_STROKE_W;
    for (let x = x0 + 60; x < x1; x += 140) {
      ctx.strokeRect(x, y - 52, 48, 20);
      ctx.beginPath();
      ctx.moveTo(x, y - 52);
      ctx.lineTo(x + 48, y - 32);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawRail(ctx, view, snap) {
  const y = deckY(view);
  const hz = fbdHorizonOf(snap.g, snap.planetId);
  const g = ctx.createLinearGradient(0, y, 0, view.cssH);
  g.addColorStop(0, hz.family === "mars" ? "#7c2d12" : "#334155");
  g.addColorStop(1, "#0f172a");
  ctx.fillStyle = g;
  fillBleed(ctx, view, y, view.cssH - y);
  ctx.save();
  ctx.fillStyle = "#1e293b";
  fillBleed(ctx, view, y - 12, 16);
  roundRect(ctx, bleedX(view).x0, y - 18, bleedX(view).w, 8, 2);
  ctx.fillStyle = "#475569";
  ctx.fill();
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 10]);
  const { x0, x1 } = bleedX(view);
  ctx.beginPath();
  ctx.moveTo(x0, y - 6);
  ctx.lineTo(x1, y - 6);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawTrain(ctx, x, y) {
  drawContactShadow(ctx, x, y + 20, 48, 4);
  ctx.save();
  ctx.translate(x, y);
  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-56, 10);
    ctx.lineTo(-40, -16);
    ctx.quadraticCurveTo(8, -24, 50, -10);
    ctx.lineTo(62, 2);
    ctx.lineTo(38, 14);
    ctx.lineTo(-44, 14);
    ctx.closePath();
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#0ea5e9";
  roundRect(ctx, -12, -14, 26, 10, 2);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  for (const wx of [-28, 8]) {
    roundRect(ctx, wx, 12, 22, 5, 1);
    ctx.fill();
  }
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-26, 20);
  ctx.lineTo(30, 20);
  ctx.stroke();
  ctx.restore();
}

export function createMaglevScene() {
  const cache = createParallaxCache();
  return {
    id: "maglev",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const snap = frame.snap;
      const hz = fbdHorizonOf(snap.g, snap.planetId);
      const hx = view.boxX;
      const hy = heroY(view);
      paintCachedBackdrop(
        ctx,
        view,
        cache,
        `mag-${hz.family}-${hz.g.toFixed(1)}`,
        hx,
        (bctx, v) => drawSky(bctx, v, snap),
        (bctx, v) => drawMid(bctx, v, snap),
      );
      if (!view.hanging) drawRail(ctx, view, snap);
      drawTrain(ctx, hx, hy);
      const labels = drawSceneForces(ctx, hx, hy, frame.state, frame.live, { halfW: 40, halfH: 14 });
      drawUnmirroredLabels(ctx, view, labels);
      drawGBadge(ctx, view, snap);
    },
  };
}
