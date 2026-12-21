/**
 * Coupler Tow-Bar Test — tension pair reskin for Simulation 2.3.
 * Pair arrows read forcePair(); the drawbar is visual only.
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
import { formatUnsigned } from "../../../lib/forces.js";

const DECK = 0.7;

function deckY(view) {
  return view.cssH * DECK;
}

function heroY(view, yWorld, vertical) {
  if (vertical) return yWorld;
  return deckY(view) - 18;
}

function drawSky(ctx, view, snap) {
  const hz = paintThirdSky(ctx, view, snap, "coupler");
  if (hz.family !== "earth") return;
  const { x0, x1 } = bleedX(view);
  const y = view.cssH * 0.4;
  ctx.save();
  ctx.fillStyle = "#64748b";
  ctx.beginPath();
  ctx.moveTo(x0, y + 40);
  for (let x = x0; x <= x1; x += 56) {
    ctx.lineTo(x, y + 8 - hash01(x * 0.02) * 22);
  }
  ctx.lineTo(x1, y + 40);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMid(ctx, view) {
  const { x0, x1 } = bleedX(view);
  const y = deckY(view);
  ctx.save();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  const xAt = typeof view.xOf === "function" ? (m) => view.xOf(m) : null;
  if (xAt) {
    for (let m = -20; m <= 20; m += 1) {
      const x = xAt(m);
      if (x < x0 - 8 || x > x1 + 8) continue;
      const major = m % 5 === 0;
      ctx.beginPath();
      ctx.moveTo(x, y - (major ? 40 : 18));
      ctx.lineTo(x, y);
      ctx.stroke();
      if (major && x > HUD_SAFE_X) {
        roundRect(ctx, x - 8, y - 52, 16, 10, 1);
        ctx.fillStyle = "#475569";
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    for (let x = x0 + 24; x < x1; x += 70) {
      ctx.beginPath();
      ctx.moveTo(x, y - 36);
      ctx.lineTo(x, y);
      ctx.stroke();
      if (x > HUD_SAFE_X) {
        roundRect(ctx, x - 6, y - 44, 12, 8, 1);
        ctx.fillStyle = "#475569";
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  ctx.beginPath();
  ctx.moveTo(x0, y - 8);
  ctx.lineTo(x1, y - 8);
  ctx.stroke();
  ctx.restore();
}

function drawDeck(ctx, view, snap) {
  const y = deckY(view);
  const hz = thirdHorizonOf(snap.g, snap.planetId);
  const g = ctx.createLinearGradient(0, y, 0, view.cssH);
  g.addColorStop(0, hz.family === "mars" ? "#9a3412" : "#57534e");
  g.addColorStop(0.35, "#3f3f46");
  g.addColorStop(1, "#1c1917");
  ctx.fillStyle = g;
  fillBleed(ctx, view, y, view.cssH - y);
  ctx.fillStyle = "#27272a";
  fillBleed(ctx, view, y, 8);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.28)";
  ctx.lineWidth = 1;
  for (let x = x0; x < x1; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTractor(ctx, x, y, r) {
  drawContactShadow(ctx, x, y + r * 0.7, r + 8, 4);
  ctx.save();
  ctx.translate(x, y);
  withHeroIsolation(ctx, () => {
    roundRect(ctx, -r - 4, -r * 0.55, r * 1.7, r * 1.1, 4);
    ctx.fillStyle = COLOR_A;
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#93c5fd";
  roundRect(ctx, r * 0.05, -r * 0.4, r * 0.55, r * 0.45, 2);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  for (const wx of [-r * 0.55, r * 0.35]) {
    ctx.beginPath();
    ctx.arc(wx, r * 0.55, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrailer(ctx, x, y, r) {
  drawContactShadow(ctx, x, y + r * 0.7, r + 10, 4);
  ctx.save();
  ctx.translate(x, y);
  withHeroIsolation(ctx, () => {
    roundRect(ctx, -r * 0.9, -r * 0.5, r * 1.9, r, 3);
    ctx.fillStyle = COLOR_B;
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  for (const wx of [-r * 0.45, r * 0.5]) {
    ctx.beginPath();
    ctx.arc(wx, r * 0.55, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawTowBar(ctx, ax, ay, bx, by, rA, rB) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const x1 = ax + ux * (rA + 4);
  const y1 = ay + uy * (rA + 4);
  const x2 = bx - ux * (rB + 4);
  const y2 = by - uy * (rB + 4);
  ctx.save();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#cbd5e1";
  for (const [px, py] of [
    [x1, y1],
    [x2, y2],
  ]) {
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  const ticks = 5;
  for (let i = 1; i < ticks; i += 1) {
    const t = i / ticks;
    const mx = x1 + (x2 - x1) * t;
    const my = y1 + (y2 - y1) * t;
    ctx.beginPath();
    ctx.moveTo(mx - uy * 5, my + ux * 5);
    ctx.lineTo(mx + uy * 5, my - ux * 5);
    ctx.stroke();
  }
  ctx.restore();
}

export function createCouplerScene() {
  const cache = createParallaxCache();
  return {
    id: "coupler",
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
        `cpl-${hz.family}-${hz.g.toFixed(1)}`,
        mid,
        (bctx, v) => drawSky(bctx, v, snap),
        drawMid,
      );
      if (!view.vertical) drawDeck(ctx, view, snap);
      const rA = massRadius(live.A.mass, 18, 34);
      const rB = massRadius(live.B.mass, 16, 32);
      drawTowBar(ctx, ax, ay, bx, by, rA, rB);
      drawTractor(ctx, ax, ay, rA);
      drawTrailer(ctx, bx, by, rB);
      const labels = drawPairForces(ctx, ax, ay, bx, by, live, state, { radius: rA }, { radius: rB });
      const diff = live.criteria?.difference ?? 0;
      labels.push({
        x: mid,
        y: Math.min(ay, by) - 36,
        text: `Pair Δ ${formatUnsigned(diff, "N")}`,
        align: "center",
        stroke: "#e2e8f0",
      });
      drawUnmirroredLabels(ctx, view, labels);
      drawHudTitle(ctx, view, "Coupler Tow-Bar Test");
      drawGBadge(ctx, view, snap);
      drawScorebug(ctx, view, scoreboard);
      void paint;
      void MID_STROKE_W;
    },
  };
}
