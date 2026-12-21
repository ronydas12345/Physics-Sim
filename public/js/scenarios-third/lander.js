/**
 * Orbital Mass & Lander Pair — gravitational pair reskin for Simulation 2.3.
 * Fg pair is educational G mA mB / r² from lib/thirdlaw.js, not a surface-g force.
 */

import {
  COLOR_A,
  COLOR_B,
  bleedX,
  createParallaxCache,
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
import { HERO_INK, massRadius } from "./worlds.js";
import { formatUnsigned } from "../../../lib/forces.js";

function drawLimb(ctx, view, snap) {
  const hz = thirdHorizonOf(snap.g, snap.planetId);
  const r = Math.min(view.cssH * 0.9, 200);
  const cx = Math.max(56, Math.min(view.cssW * 0.2, 110));
  const cy = view.cssH + r * 0.48;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  if (hz.family === "mars") {
    g.addColorStop(0, "#9a3412");
    g.addColorStop(1, "#7c2d12");
  } else if (hz.family === "jupiter") {
    g.addColorStop(0, "#78350f");
    g.addColorStop(0.5, "#cbd5e1");
    g.addColorStop(1, "#92400e");
  } else if (hz.family === "airless") {
    g.addColorStop(0, "#cbd5e1");
    g.addColorStop(1, "#64748b");
  } else {
    g.addColorStop(0, "#0284c7");
    g.addColorStop(0.55, "#166534");
    g.addColorStop(1, "#1d4ed8");
  }
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.82, r * 0.42, r * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.82, r * 0.38, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSky(ctx, view, snap) {
  paintThirdSky(ctx, view, snap, "lander");
  drawLimb(ctx, view, snap);
}

function drawMid(ctx, view) {
  const { x0, x1 } = bleedX(view);
  const cx = view.cssW / 2;
  const cy = view.cssH * 0.48;
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 6]);
  for (const rad of [40, 70, 100]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -0.4, Math.PI + 0.4);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x0, cy);
  ctx.lineTo(x1, cy);
  ctx.stroke();
  ctx.restore();
  void hash01(1);
}

function drawPlanetNode(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = "#334155";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#0284c7";
  ctx.beginPath();
  ctx.arc(-r * 0.2, -r * 0.15, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProbe(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  withHeroIsolation(ctx, () => {
    roundRect(ctx, -r * 0.7, -r * 0.45, r * 1.4, r * 0.9, 3);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#d97706";
  roundRect(ctx, -r * 0.7, r * 0.2, r * 1.4, r * 0.22, 1);
  ctx.fill();
  ctx.fillStyle = "#0ea5e9";
  roundRect(ctx, -r * 0.2, -r * 0.3, r * 0.45, r * 0.28, 2);
  ctx.fill();
  ctx.restore();
}

function drawFieldLine(ctx, ax, ay, bx, by) {
  ctx.save();
  ctx.strokeStyle = "rgba(14, 165, 233, 0.7)";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

export function createLanderScene() {
  const cache = createParallaxCache();
  return {
    id: "lander",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const { live, state, snap, scoreboard } = frame;
      const hz = thirdHorizonOf(snap.g, snap.planetId);
      const ax = view.xOf(live.A.x);
      const bx = view.xOf(live.B.x);
      const ay = view.vertical ? view.yOf(live.A.y) : view.cssH * 0.52;
      const by = view.vertical ? view.yOf(live.B.y) : view.cssH * 0.52;
      const mid = (ax + bx) / 2;
      paintCachedBackdrop(
        ctx,
        view,
        cache,
        `lnd-${hz.family}-${hz.g.toFixed(1)}`,
        mid,
        (bctx, v) => drawSky(bctx, v, snap),
        drawMid,
      );
      if (state.visual?.floor) {
        fillBleed(ctx, view, view.cssH * 0.78, view.cssH * 0.22);
      }
      const rA = Math.min(28, massRadius(live.A.mass, 18, 28));
      const rB = massRadius(live.B.mass, 12, 20);
      drawFieldLine(ctx, ax, ay, bx, by);
      drawPlanetNode(ctx, ax, ay, rA);
      drawProbe(ctx, bx, by, rB);
      const labels = drawPairForces(ctx, ax, ay, bx, by, live, state, { radius: rA }, { radius: rB });
      labels.push({
        x: mid,
        y: Math.min(ay, by) - rA - 10,
        text: `Different Targets · r ${formatUnsigned(snap.r, "m")}`,
        align: "center",
        stroke: "#38bdf8",
      });
      drawUnmirroredLabels(ctx, view, labels);
      drawHudTitle(ctx, view, "Orbital Mass & Lander Pair");
      drawGBadge(ctx, view, snap);
      drawScorebug(ctx, view, scoreboard);
      void paint;
    },
  };
}
