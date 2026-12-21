/**
 * Dock-Fender Impact Rig — unequal-mass contact pair for Simulation 2.3.
 * Optional F_ext is an extra on one body; the A↔B pair stays locked.
 */

import {
  COLOR_A,
  COLOR_B,
  bleedX,
  createParallaxCache,
  drawContactShadow,
  drawGBadge,
  drawHudTitle,
  drawPairForces,
  drawScorebug,
  drawUnmirroredLabels,
  fillBleed,
  hash01,
  paint,
  paintCachedBackdrop,
  paintThirdSky,
  roundRect,
  strokeHeroContour,
  thirdHorizonOf,
  withHeroIsolation,
} from "./draw.js";
import { HERO_INK, HUD_SAFE_X, MID_STROKE, MID_STROKE_W, massRadius } from "./worlds.js";

const DECK = 0.7;

function deckY(view) {
  return view.cssH * DECK;
}

function heroY(view, yWorld, vertical) {
  if (vertical) return yWorld;
  return deckY(view) - 16;
}

function drawSky(ctx, view, snap) {
  paintThirdSky(ctx, view, snap, "dock");
}

function drawMid(ctx, view) {
  const { x0, x1 } = bleedX(view);
  const y = deckY(view);
  ctx.save();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  for (let x = x0 + 40; x < x1; x += 96) {
    ctx.fillStyle = "#475569";
    ctx.fillRect(x - 5, y - 52, 10, 52);
    ctx.strokeRect(x - 5, y - 52, 10, 52);
    if (x > HUD_SAFE_X) {
      ctx.beginPath();
      ctx.moveTo(x - 18, y - 52);
      ctx.lineTo(x + 18, y - 52);
      ctx.stroke();
    }
  }
  ctx.restore();
  void hash01(2);
}

function drawDeck(ctx, view, snap) {
  const y = deckY(view);
  const hz = thirdHorizonOf(snap.g, snap.planetId);
  const g = ctx.createLinearGradient(0, y, 0, view.cssH);
  g.addColorStop(0, hz.family === "mars" ? "#9a3412" : "#3f3f46");
  g.addColorStop(1, "#18181b");
  ctx.fillStyle = g;
  fillBleed(ctx, view, y, view.cssH - y);
  ctx.fillStyle = "#27272a";
  fillBleed(ctx, view, y, 7);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(x0, y - 2);
  ctx.lineTo(x1, y - 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawDolly(ctx, x, y, r) {
  drawContactShadow(ctx, x, y + r * 0.65, r + 6, 3.6);
  ctx.save();
  ctx.translate(x, y);
  withHeroIsolation(ctx, () => {
    roundRect(ctx, -r * 0.85, -r * 0.5, r * 1.7, r, 4);
    ctx.fillStyle = "#0f766e";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#38bdf8";
  roundRect(ctx, -r * 0.25, -r * 0.32, r * 0.7, r * 0.4, 2);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.3;
  for (const wx of [-r * 0.45, r * 0.4]) {
    ctx.beginPath();
    ctx.arc(wx, r * 0.52, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawCargo(ctx, x, y, r) {
  drawContactShadow(ctx, x, y + r * 0.7, r + 10, 4);
  ctx.save();
  ctx.translate(x, y);
  withHeroIsolation(ctx, () => {
    roundRect(ctx, -r * 0.7, -r * 0.7, r * 1.6, r * 1.35, 3);
    ctx.fillStyle = "#ea580c";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#9a3412";
  roundRect(ctx, -r * 1.05, -r * 0.55, r * 0.38, r * 1.1, 3);
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = "#fed7aa";
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 4; i += 1) {
    const yy = -r * 0.4 + i * (r * 0.28);
    ctx.beginPath();
    ctx.moveTo(-r * 1.02, yy);
    ctx.lineTo(-r * 0.7, yy);
    ctx.stroke();
  }
  ctx.restore();
}

export function createDockScene() {
  const cache = createParallaxCache();
  return {
    id: "dock",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const { live, state, snap, scoreboard } = frame;
      const hz = thirdHorizonOf(snap.g, snap.planetId);
      const ax = view.xOf(live.A.x);
      const bx = view.xOf(live.B.x);
      const ay = heroY(view, view.yOf(live.A.y), view.vertical);
      const by = heroY(view, view.yOf(live.B.y), view.vertical);
      const mid = (ax + bx) / 2;
      paintCachedBackdrop(
        ctx,
        view,
        cache,
        `dok-${hz.family}-${hz.g.toFixed(1)}`,
        mid,
        (bctx, v) => drawSky(bctx, v, snap),
        drawMid,
      );
      if (!view.vertical) drawDeck(ctx, view, snap);
      const rA = massRadius(live.A.mass, 14, 26);
      const rB = massRadius(live.B.mass, 20, 36);
      drawDolly(ctx, ax, ay, rA);
      drawCargo(ctx, bx, by, rB);
      const labels = drawPairForces(ctx, ax, ay, bx, by, live, state, { radius: rA }, { radius: rB });
      drawUnmirroredLabels(ctx, view, labels);
      drawHudTitle(ctx, view, "Dock-Fender Impact Rig");
      drawGBadge(ctx, view, snap);
      drawScorebug(ctx, view, scoreboard);
      void paint;
      void COLOR_A;
      void COLOR_B;
      void MID_STROKE_W;
    },
  };
}
