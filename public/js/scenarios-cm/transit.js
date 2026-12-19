/**
 * Transit Line — test-yard / ballast reskin for Simulation 2.1.
 * Distant depots only (no Earth skylines). CM trail uses motionDiagramSamples.
 */

import {
  OVERSCAN_PX,
  bleedX,
  eachWorldTick,
  fillBleed,
} from "../scenarios/layers.js";
import {
  MID_STROKE,
  MID_STROKE_W,
  SKINS,
  createParallaxCache,
  drawActors,
  drawCoordinateRuler,
  drawHud,
  hash01,
  paint,
  paintCachedBackdrop,
  roundRect,
  worldToX,
} from "./draw.js";
import { STANCHIONS } from "./worlds.js";

const SKIN = SKINS.transit;

function drawDepotShed(ctx, x, groundY, w, h) {
  ctx.beginPath();
  ctx.rect(x, groundY - h, w, h);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 4, groundY - h);
  ctx.lineTo(x + w * 0.25, groundY - h - 10);
  ctx.lineTo(x + w * 0.5, groundY - h);
  ctx.lineTo(x + w * 0.75, groundY - h - 8);
  ctx.lineTo(x + w + 4, groundY - h);
  ctx.closePath();
  ctx.fill();
}

function drawSky(ctx, view, layout) {
  const g = ctx.createLinearGradient(0, 0, 0, layout.backdropBottom);
  g.addColorStop(0, "#94a3b8");
  g.addColorStop(1, "#cbd5e1");
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, layout.backdropBottom);
  const groundY = layout.backdropBottom - 8;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#64748b";
  const { x0, x1 } = bleedX(view);
  for (let x = x0 + 40; x < x1; x += 220) {
    const n = hash01(x * 0.017);
    const w = 70 + n * 50;
    const h = 22 + n * 18;
    drawDepotShed(ctx, x, groundY, w, h);
    if (n > 0.45) {
      ctx.fillRect(x + w + 12, groundY - 36, 7, 36);
      ctx.fillRect(x + w + 6, groundY - 42, 19, 6);
    }
  }
  ctx.restore();
}

function drawMid(ctx, view, layout) {
  const wallTop = layout.backdropTop + (layout.backdropBottom - layout.backdropTop) * 0.28;
  const h = layout.backdropBottom - wallTop;
  ctx.fillStyle = "#64748b";
  fillBleed(ctx, view, wallTop, h);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  const panel = 28;
  for (let x = x0; x < x1; x += panel) {
    ctx.beginPath();
    ctx.moveTo(x, wallTop);
    ctx.lineTo(x, layout.backdropBottom);
    ctx.stroke();
    roundRect(ctx, x + 4, wallTop + 10, panel - 8, h - 20, 2);
    ctx.fillStyle = "rgba(15, 23, 42, 0.12)";
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.fillStyle = "#475569";
  for (const wx of STANCHIONS) {
    const x = worldToX(wx, view);
    ctx.fillRect(x - 4, wallTop, 8, h);
    ctx.strokeRect(x - 4, wallTop, 8, h);
  }
  eachWorldTick(view, 10, (wx) => {
    if (STANCHIONS.includes(wx)) return;
    const x = worldToX(wx, view);
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x - 3, wallTop + 8, 6, h - 8);
    ctx.globalAlpha = 1;
  });
  ctx.restore();
}

function drawBallast(ctx, view, layout) {
  const { x0, w } = bleedX(view);
  ctx.fillStyle = "#475569";
  fillBleed(ctx, view, layout.trackTop, layout.ballastBottom - layout.trackTop);
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  for (let i = 0; i < 180; i += 1) {
    const x = x0 + hash01(i * 3.1) * w;
    const y = layout.trackTop + hash01(i * 7.7) * (layout.ballastBottom - layout.trackTop);
    ctx.fillRect(x, y, 2.2 + hash01(i) * 2.4, 1.4);
  }
  ctx.restore();
}

function drawSoil(ctx, view, layout) {
  const g = ctx.createLinearGradient(0, layout.apronTop, 0, view.cssH);
  g.addColorStop(0, "#5c4938");
  g.addColorStop(1, "#3f3126");
  ctx.fillStyle = g;
  fillBleed(ctx, view, layout.apronTop, view.cssH - layout.apronTop);
  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.18)";
  ctx.lineWidth = 1;
  const { x0, x1 } = bleedX(view);
  for (let i = 0; i < 6; i += 1) {
    const y = layout.apronTop + 10 + i * 8;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    for (let x = x0; x < x1; x += 18) {
      ctx.lineTo(x + 9, y + Math.sin(x * 0.04 + i) * 2);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrack(ctx, view, layout) {
  drawSoil(ctx, view, layout);
  drawBallast(ctx, view, layout);
  drawCoordinateRuler(ctx, view, layout, {
    ink: "#0f172a",
    strip: "#e2e8f0",
    stripStroke: "#0f172a",
  });
}

export function createTransitScene() {
  const cache = createParallaxCache();
  return {
    id: "transit",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const layout = view.layout;
      paintCachedBackdrop(ctx, view, cache, frame.snap, "transit", drawSky, drawMid);
      drawTrack(ctx, view, layout);
      drawActors(ctx, view, layout, frame, SKIN, "bogie");
      drawHud(ctx, view, layout, frame, SKIN);
      void OVERSCAN_PX;
    },
  };
}
