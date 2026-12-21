/**
 * VEX Clawbot — CTE classroom reskin for Simulation 2.2.
 * Chassis pose follows live x; arrows read state.forces only.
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

const DECK = 0.72;
const BIN = ["#ef4444", "#22c55e", "#eab308", "#3b82f6", "#f97316", "#a855f7"];

function palette(family) {
  if (family === "airless") {
    return { wall: "#1e293b", dado: "#334155", trim: "#94a3b8", bench: "#475569", light: "rgba(148, 163, 184, 0.18)" };
  }
  if (family === "mars") {
    return { wall: "#9a3412", dado: "#7c2d12", trim: "#fdba74", bench: "#c2410c", light: "rgba(251, 146, 60, 0.22)" };
  }
  if (family === "jupiter") {
    return { wall: "#78350f", dado: "#44403c", trim: "#cbd5e1", bench: "#57534e", light: "rgba(251, 191, 36, 0.2)" };
  }
  return { wall: "#e8e4dc", dado: "#d6d3cd", trim: "#94a3b8", bench: "#cbd5e1", light: "rgba(254, 243, 199, 0.35)" };
}

function deckY(view) {
  return view.cssH * DECK;
}

function heroY(view) {
  return view.hanging ? view.boxY : deckY(view) - 24;
}

function glassFill(family) {
  if (family === "airless") return "rgba(15, 23, 42, 0.35)";
  if (family === "mars") return "rgba(194, 65, 12, 0.28)";
  if (family === "jupiter") return "rgba(120, 53, 15, 0.28)";
  return "rgba(125, 211, 252, 0.28)";
}

function drawWindow(ctx, x, y, w, h, family) {
  roundRect(ctx, x, y, w, h, 2);
  paint(ctx, glassFill(family), "#334155", 1.25);
  if (family === "airless") {
    ctx.fillStyle = "#f8fafc";
    ctx.globalAlpha = 0.7;
    ctx.fillRect(x + 6, y + 5, 1.2, 1.2);
    ctx.fillRect(x + w * 0.6, y + 8, 1.2, 1.2);
    ctx.globalAlpha = 1;
  }
}

function drawPoster(ctx, x, y, kind) {
  roundRect(ctx, x, y, 72, 34, 2);
  paint(ctx, "#f8fafc", MID_STROKE, 1);
  ctx.save();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.15;
  if (kind === "fbd") {
    ctx.beginPath();
    ctx.arc(x + 18, y + 18, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 18);
    ctx.lineTo(x + 18, y + 6);
    ctx.moveTo(x + 18, y + 18);
    ctx.lineTo(x + 36, y + 18);
    ctx.stroke();
  } else if (kind === "add") {
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 24);
    ctx.lineTo(x + 30, y + 10);
    ctx.moveTo(x + 12, y + 24);
    ctx.lineTo(x + 40, y + 24);
    ctx.strokeStyle = "#6d28d9";
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 24);
    ctx.lineTo(x + 34, y + 8);
    ctx.stroke();
  } else {
    // ΣF = ma poster — canvas fonts often lack sigma, so label Fnet = ma.
    ctx.font = "700 10px Figtree, sans-serif";
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Fnet = ma", x + 8, y + 17);
  }
  ctx.restore();
}

function drawMonitor(ctx, x, y, kind) {
  roundRect(ctx, x, y, 88, 54, 2);
  paint(ctx, "#0f172a", MID_STROKE, 1);
  ctx.save();
  ctx.strokeStyle = kind === "code" ? "#2dd4bf" : "#38bdf8";
  ctx.lineWidth = 1;
  if (kind === "cad") {
    ctx.strokeRect(x + 18, y + 14, 28, 16);
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 30);
    ctx.lineTo(x + 32, y + 40);
    ctx.lineTo(x + 58, y + 22);
    ctx.stroke();
  } else if (kind === "wave") {
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 30);
    for (let i = 0; i < 8; i += 1) {
      ctx.lineTo(x + 8 + i * 9, y + 30 + Math.sin(i * 1.2) * 10);
    }
    ctx.stroke();
  } else {
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i % 2 ? "#2dd4bf" : "#38bdf8";
      ctx.globalAlpha = 0.7;
      ctx.fillRect(x + 10, y + 12 + i * 8, 20 + i * 10, 4);
    }
  }
  ctx.restore();
}

function drawSky(ctx, view, snap) {
  const hz = paintFbdSky(ctx, view, snap, "clawbot");
  const pal = palette(hz.family);
  const { x0, x1 } = bleedX(view);
  const posterY = view.cssH * 0.14;
  const screenY = view.cssH * 0.26;
  ctx.save();
  ctx.fillStyle = pal.wall;
  fillBleed(ctx, view, 0, view.cssH * 0.58);
  ctx.fillStyle = pal.light;
  fillBleed(ctx, view, 0, view.cssH * 0.08);
  for (let x = Math.max(HUD_SAFE_X, x0 + 24); x < x1 - 36; x += 156) {
    drawWindow(ctx, x + 86, posterY + 4, 52, view.cssH * 0.09, hz.family);
  }
  ctx.fillStyle = pal.dado;
  fillBleed(ctx, view, view.cssH * 0.5, view.cssH * 0.08);
  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = MID_STROKE_W;
  ctx.beginPath();
  ctx.moveTo(x0, posterY);
  ctx.lineTo(x1, posterY);
  ctx.moveTo(x0, screenY);
  ctx.lineTo(x1, screenY);
  ctx.stroke();
  const kinds = ["fbd", "add", "ma"];
  let pi = 0;
  for (let x = Math.max(HUD_SAFE_X, x0 + 28); x < x1 - 90; x += 156) {
    drawPoster(ctx, x, posterY + 6, kinds[pi % 3]);
    pi += 1;
  }
  const screens = ["cad", "wave", "code"];
  let si = 0;
  for (let x = x0 + 36; x < x1 - 80; x += 128) {
    drawMonitor(ctx, x, screenY + 6, screens[si % 3]);
    si += 1;
  }
  const shelfY = view.cssH * 0.5;
  for (let i = 0; i < 9; i += 1) {
    const x = x0 + 20 + i * 100;
    roundRect(ctx, x, shelfY - 40, 30, 42, 1);
    paint(ctx, "#64748b", MID_STROKE, 1);
    ctx.fillStyle = BIN[i % BIN.length];
    roundRect(ctx, x + 4, shelfY - 34, 22, 12, 1);
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    roundRect(ctx, x + 5, shelfY - 18, 20, 4, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 15, shelfY - 8, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#cbd5e1";
    ctx.fill();
    ctx.strokeStyle = MID_STROKE;
    ctx.stroke();
  }
  ctx.restore();
  void hash01(hz.g);
}

function drawMid(ctx, view, snap) {
  const hz = fbdHorizonOf(snap.g, snap.planetId);
  const pal = palette(hz.family);
  const { x0, x1 } = bleedX(view);
  const y = view.cssH * 0.56;
  ctx.save();
  ctx.fillStyle = pal.bench;
  for (let i = 0; i < 6; i += 1) {
    const x = x0 + 70 + i * 170;
    roundRect(ctx, x, y, 88, 14, 2);
    ctx.fill();
    ctx.fillStyle = "#334155";
    roundRect(ctx, x + 10, y - 22, 14, 22, 1);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 64, y + 18, 8, 3, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.fillStyle = pal.bench;
  }
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.beginPath();
  ctx.moveTo(x0, y - 36);
  ctx.lineTo(x1, y - 36);
  ctx.stroke();
  for (let x = x0 + 40; x < x1; x += 90) {
    ctx.strokeRect(x, y - 58, 28, 22);
    ctx.beginPath();
    ctx.moveTo(x + 6, y - 52);
    ctx.lineTo(x + 22, y - 52);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBench(ctx, view, snap) {
  const y = deckY(view);
  const hz = fbdHorizonOf(snap.g, snap.planetId);
  const g = ctx.createLinearGradient(0, y, 0, view.cssH);
  g.addColorStop(0, hz.family === "jupiter" ? "#57534e" : "#334155");
  g.addColorStop(1, "#1e293b");
  ctx.fillStyle = g;
  fillBleed(ctx, view, y, view.cssH - y);
  ctx.fillStyle = "#1e293b";
  fillBleed(ctx, view, y, 8);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
  ctx.lineWidth = 1;
  for (let x = x0; x < x1; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 6);
    ctx.stroke();
  }
  if (hz.family === "jupiter") {
    ctx.fillStyle = "#fbbf24";
    for (let x = x0 + 24; x < x1; x += 70) {
      ctx.fillRect(x, y + 10, 18, 4);
    }
  }
  ctx.restore();
}

function drawClawbot(ctx, x, y, tether) {
  drawContactShadow(ctx, x, y + 26, 36, 5);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#4b5563";
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.5;
  for (const wx of [-24, -8, 10, 26]) {
    ctx.beginPath();
    ctx.arc(wx, 20, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  withHeroIsolation(ctx, () => {
    roundRect(ctx, -32, -16, 64, 32, 4);
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-20, -16);
  ctx.lineTo(-20, 14);
  ctx.moveTo(20, -16);
  ctx.lineTo(20, 14);
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.stroke();
  ctx.fillStyle = "#ef4444";
  roundRect(ctx, -10, -10, 20, 12, 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(32, -6);
  ctx.lineTo(46, -16);
  ctx.moveTo(46, -16);
  ctx.lineTo(56, -6);
  ctx.moveTo(46, -16);
  ctx.lineTo(56, -24);
  ctx.stroke();
  if (tether) {
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-32, 2);
    ctx.lineTo(-70, -8);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function createClawbotScene() {
  const cache = createParallaxCache();
  return {
    id: "clawbot",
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
        `claw-${hz.family}-${hz.g.toFixed(1)}`,
        hx,
        (bctx, v) => drawSky(bctx, v, snap),
        (bctx, v) => drawMid(bctx, v, snap),
      );
      if (!view.hanging) drawBench(ctx, view, snap);
      const tether = frame.state.forces.some((f) => f.type === "tension" && f.enabled && f.magnitude > 0);
      drawClawbot(ctx, hx, hy, tether);
      const labels = drawSceneForces(ctx, hx, hy, frame.state, frame.live, { halfW: 32, halfH: 18 });
      drawUnmirroredLabels(ctx, view, labels);
      drawGBadge(ctx, view, snap);
    },
  };
}
