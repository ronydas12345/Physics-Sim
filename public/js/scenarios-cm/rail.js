/**
 * Lab Rail — optical / dynamics bench reskin for Simulation 2.1.
 * Decorative only. x_CM and v_CM come from snapshot().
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
  paint,
  paintCachedBackdrop,
  roundRect,
  worldToX,
} from "./draw.js";
import { GRID_PX } from "./worlds.js";

const SKIN = SKINS.rail;

function drawSky(ctx, view, layout) {
  const g = ctx.createLinearGradient(0, 0, 0, layout.backdropBottom);
  g.addColorStop(0, "#cbd5e1");
  g.addColorStop(1, "#e2e8f0");
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, layout.backdropBottom);
  ctx.save();
  ctx.strokeStyle = "rgba(71, 85, 105, 0.14)";
  ctx.lineWidth = 1;
  const { x0, x1 } = bleedX(view);
  const gx0 = Math.floor(x0 / GRID_PX) * GRID_PX;
  for (let x = gx0; x <= x1; x += GRID_PX) {
    ctx.beginPath();
    ctx.moveTo(x, layout.backdropTop);
    ctx.lineTo(x, layout.backdropBottom);
    ctx.stroke();
  }
  for (let y = layout.backdropTop; y <= layout.backdropBottom; y += GRID_PX) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMid(ctx, view, layout) {
  const dadoTop = layout.backdropTop + (layout.backdropBottom - layout.backdropTop) * 0.62;
  ctx.fillStyle = "#d6dde4";
  fillBleed(ctx, view, dadoTop, layout.backdropBottom - dadoTop);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.beginPath();
  ctx.moveTo(x0, layout.backdropBottom);
  ctx.lineTo(x1, layout.backdropBottom);
  ctx.stroke();
  ctx.font = "600 9px IBM Plex Mono, monospace";
  ctx.fillStyle = MID_STROKE;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  eachWorldTick(view, 5, (wx) => {
    const x = worldToX(wx, view);
    ctx.beginPath();
    ctx.moveTo(x, layout.backdropBottom - 6);
    ctx.lineTo(x, layout.backdropBottom);
    ctx.stroke();
    if (wx === 0) ctx.fillText("DATUM 0.0", x, layout.backdropBottom - 8);
  });
  ctx.restore();
}

function drawPedestal(ctx, x, layout) {
  const top = layout.trackBottom;
  const bot = layout.apronTop + 6;
  ctx.beginPath();
  ctx.moveTo(x - 8, top);
  ctx.lineTo(x + 8, top);
  ctx.lineTo(x + 12, bot);
  ctx.lineTo(x - 12, bot);
  ctx.closePath();
  paint(ctx, "#64748b", "#334155", 1.4);
  roundRect(ctx, x - 14, bot - 4, 28, 8, 2);
  paint(ctx, "#94a3b8", "#334155", 1.2);
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.arc(x - 8, bot, 1.6, 0, Math.PI * 2);
  ctx.arc(x + 8, bot, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrack(ctx, view, layout) {
  const { x0, w } = bleedX(view);
  ctx.fillStyle = "#94a3b8";
  fillBleed(ctx, view, layout.apronTop, layout.apronBottom - layout.apronTop);
  ctx.fillStyle = "#475569";
  fillBleed(ctx, view, layout.apronTop + (layout.apronBottom - layout.apronTop) * 0.55, 18);
  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.2)";
  ctx.lineWidth = 1;
  for (let y = layout.apronTop + 8; y < view.cssH; y += 10) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + w, y);
    ctx.stroke();
  }
  ctx.restore();

  eachWorldTick(view, 5, (wx) => drawPedestal(ctx, worldToX(wx, view), layout));

  const railH = layout.trackBottom - layout.trackTop;
  ctx.fillStyle = "#334155";
  fillBleed(ctx, view, layout.trackTop + railH * 0.45, railH * 0.55);
  const g = ctx.createLinearGradient(0, layout.trackTop, 0, layout.trackTop + railH * 0.5);
  g.addColorStop(0, "#cbd5e1");
  g.addColorStop(1, "#94a3b8");
  ctx.fillStyle = g;
  fillBleed(ctx, view, layout.trackTop, railH * 0.5);
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, layout.trackTop);
  ctx.lineTo(x0 + w, layout.trackTop);
  ctx.stroke();

  drawCoordinateRuler(ctx, view, layout, { ink: "#0f172a" });
}

export function createRailScene() {
  const cache = createParallaxCache();
  return {
    id: "rail",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const layout = view.layout;
      paintCachedBackdrop(ctx, view, cache, frame.snap, "rail", drawSky, drawMid);
      drawTrack(ctx, view, layout);
      drawActors(ctx, view, layout, frame, SKIN, "puck");
      drawHud(ctx, view, layout, frame, SKIN);
      void OVERSCAN_PX;
    },
  };
}
