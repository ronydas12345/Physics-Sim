/**
 * Gym Mats — conditioning sled reskin for Simulation 2.2.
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
import { HERO_INK, HUD_SAFE_X, MID_STROKE, MID_STROKE_W } from "./worlds.js";

const DECK = 0.7;

function palette(family) {
  if (family === "airless") {
    return { wall: "#1e293b", pad: "#334155", trim: "#94a3b8" };
  }
  if (family === "mars") {
    return { wall: "#7c2d12", pad: "#9a3412", trim: "#fdba74" };
  }
  if (family === "jupiter") {
    return { wall: "#44403c", pad: "#78350f", trim: "#cbd5e1" };
  }
  return { wall: "#334155", pad: "#1e3a5f", trim: "#94a3b8" };
}

function deckY(view) {
  return view.cssH * DECK;
}

function heroY(view) {
  return view.hanging ? view.boxY : deckY(view) - 22;
}

function glassFill(family) {
  if (family === "airless") return "rgba(15, 23, 42, 0.4)";
  if (family === "mars") return "rgba(194, 65, 12, 0.32)";
  if (family === "jupiter") return "rgba(120, 53, 15, 0.3)";
  return "rgba(148, 163, 184, 0.28)";
}

function drawSky(ctx, view, snap) {
  const hz = paintFbdSky(ctx, view, snap, "gym");
  const pal = palette(hz.family);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.fillStyle = pal.wall;
  fillBleed(ctx, view, 0, view.cssH * 0.7);
  for (let x = Math.max(HUD_SAFE_X, x0 + 40); x < x1 - 40; x += 150) {
    roundRect(ctx, x, view.cssH * 0.1, 72, 38, 3);
    paint(ctx, glassFill(hz.family), pal.trim, MID_STROKE_W);
  }
  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = MID_STROKE_W;
  ctx.beginPath();
  ctx.moveTo(x0, view.cssH * 0.08);
  ctx.lineTo(x1, view.cssH * 0.08);
  ctx.stroke();
  ctx.restore();
  void hash01(hz.g);
}

function drawMid(ctx, view, snap) {
  const hz = fbdHorizonOf(snap.g, snap.planetId);
  const pal = palette(hz.family);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.fillStyle = pal.pad;
  fillBleed(ctx, view, view.cssH * 0.22, 16);
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.beginPath();
  ctx.moveTo(x0, view.cssH * 0.18);
  ctx.lineTo(x1, view.cssH * 0.18);
  ctx.stroke();
  for (let x = x0 + 48; x < x1; x += 130) {
    ctx.beginPath();
    ctx.moveTo(x, view.cssH * 0.1);
    ctx.lineTo(x, view.cssH * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 40, view.cssH * 0.18);
    ctx.lineTo(x + 40, view.cssH * 0.18);
    ctx.stroke();
  }
  ctx.fillStyle = "#1e293b";
  for (let i = 0; i < 7; i += 1) {
    roundRect(ctx, x0 + 60 + i * 128, view.cssH * 0.42, 34, 52, 2);
    paint(ctx, "#1e293b", MID_STROKE, MID_STROKE_W);
  }
  ctx.fillStyle = pal.trim;
  ctx.font = "700 11px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let i = 0; i < 8; i += 1) {
    const x = x0 + 80 + i * 90;
    if (x < HUD_SAFE_X) continue;
    ctx.fillText(`${i * 5} yd`, x, view.cssH * 0.58);
  }
  ctx.restore();
}

function drawMats(ctx, view, snap) {
  const y = deckY(view);
  const hz = fbdHorizonOf(snap.g, snap.planetId);
  const g = ctx.createLinearGradient(0, y, 0, view.cssH);
  g.addColorStop(0, hz.family === "mars" ? "#9a3412" : "#166534");
  g.addColorStop(0.35, hz.family === "mars" ? "#7c2d12" : "#14532d");
  g.addColorStop(1, "#3f3126");
  ctx.fillStyle = g;
  fillBleed(ctx, view, y, view.cssH - y);
  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.28)";
  ctx.lineWidth = 1.2;
  const { x0, x1 } = bleedX(view);
  for (let x = x0; x < x1; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, view.cssH);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x0, y + 22);
  ctx.lineTo(x1, y + 22);
  ctx.stroke();
  ctx.restore();
}

function drawSled(ctx, x, y) {
  drawContactShadow(ctx, x, y + 20, 40, 4);
  ctx.save();
  ctx.translate(x, y);
  withHeroIsolation(ctx, () => {
    roundRect(ctx, -38, -6, 72, 20, 3);
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.5;
  for (const wx of [-26, -6, 14]) {
    ctx.beginPath();
    ctx.arc(wx, -14, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(34, 4);
  ctx.lineTo(56, -14);
  ctx.stroke();
  ctx.restore();
}

export function createGymScene() {
  const cache = createParallaxCache();
  return {
    id: "gym",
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
        `gym-${hz.family}-${hz.g.toFixed(1)}`,
        hx,
        (bctx, v) => drawSky(bctx, v, snap),
        (bctx, v) => drawMid(bctx, v, snap),
      );
      if (!view.hanging) drawMats(ctx, view, snap);
      drawSled(ctx, hx, hy);
      const labels = drawSceneForces(ctx, hx, hy, frame.state, frame.live, { halfW: 36, halfH: 14 });
      drawUnmirroredLabels(ctx, view, labels);
      drawGBadge(ctx, view, snap);
    },
  };
}
