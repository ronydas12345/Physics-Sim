/**
 * Dark Telemetry — midnight instrumentation reskin for Simulation 2.1.
 * ◆ CM tracks snapshot() v_CM / p so the sidebar panels stay in lockstep.
 */

import { bleedX, fillBleed } from "../scenarios/layers.js";
import {
  SKINS,
  createParallaxCache,
  drawActors,
  drawCoordinateRuler,
  drawHud,
  paintCachedBackdrop,
} from "./draw.js";

const SKIN = SKINS.telemetry;

function drawSky(ctx, view, layout) {
  const g = ctx.createLinearGradient(0, 0, 0, layout.backdropBottom);
  g.addColorStop(0, "#060913");
  g.addColorStop(1, "#0f172a");
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, layout.backdropBottom);
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.10)";
  ctx.lineWidth = 1;
  const { x0, x1 } = bleedX(view);
  for (let x = x0; x <= x1; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, layout.backdropTop);
    ctx.lineTo(x, layout.backdropBottom);
    ctx.stroke();
  }
  for (let y = layout.backdropTop; y <= layout.backdropBottom; y += 40) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMid(ctx, view, layout) {
  const planeTop = layout.backdropTop + (layout.backdropBottom - layout.backdropTop) * 0.42;
  ctx.fillStyle = "#111827";
  fillBleed(ctx, view, planeTop, layout.backdropBottom - planeTop);
  ctx.save();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
  ctx.lineWidth = 1;
  const { x0, x1 } = bleedX(view);
  for (let x = x0; x <= x1; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, planeTop);
    ctx.lineTo(x, layout.backdropBottom);
    ctx.stroke();
  }
  for (let y = planeTop + 16; y < layout.backdropBottom; y += 22) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrack(ctx, view, layout) {
  ctx.fillStyle = "#0b1120";
  fillBleed(ctx, view, layout.apronTop, view.cssH - layout.apronTop);
  const railH = layout.trackBottom - layout.trackTop;
  ctx.fillStyle = "#1e293b";
  fillBleed(ctx, view, layout.trackTop, railH);
  const g = ctx.createLinearGradient(0, layout.trackTop, 0, layout.trackBottom);
  g.addColorStop(0, "#64748b");
  g.addColorStop(0.45, "#475569");
  g.addColorStop(1, "#1e293b");
  ctx.fillStyle = g;
  fillBleed(ctx, view, layout.trackTop, railH * 0.55);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, layout.trackTop);
  ctx.lineTo(x1, layout.trackTop);
  ctx.stroke();
  ctx.restore();
  drawCoordinateRuler(ctx, view, layout, {
    ink: "#cbd5e1",
    strip: "rgba(15, 23, 42, 0.65)",
  });
}

export function createTelemetryScene() {
  const cache = createParallaxCache();
  return {
    id: "telemetry",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const layout = view.layout;
      paintCachedBackdrop(ctx, view, cache, frame.snap, "telemetry", drawSky, drawMid);
      drawTrack(ctx, view, layout);
      drawActors(ctx, view, layout, frame, SKIN, "node");
      drawHud(ctx, view, layout, frame, SKIN);
    },
  };
}
