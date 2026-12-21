/**
 * Spacesuit Swing — Ug ↔ KE swing reskin for Simulation 3.4.
 * Rider and cable follow live θ from snapshot(); damping only raises Eth in the solver.
 */

import { formatSigned, formatUnsigned } from "../../../lib/conservation.js";
import {
  ENERGY_COLOR,
  HERO_INK,
  bleedX,
  createParallaxCache,
  drawApron,
  drawArrow,
  drawContactShadow,
  drawEnergyHud,
  drawForceComponents,
  drawUnmirroredLabels,
  energyHorizonOf,
  fillBleed,
  paint,
  paintCachedBackdrop,
  paintEnergySky,
  pendulumPivot,
  pendulumToPx,
  roundRect,
  shiftLabels,
  strokeHeroContour,
  withHeroIsolation,
  withSceneCamera,
} from "./draw.js";
import { massScale } from "./worlds.js";

const BRACE_YELLOW = "#eab308";
const BRACE_SHADE = "#ca8a04";

function drawSky(ctx, view, snap) {
  paintEnergySky(ctx, view, snap, "pendulum");
}

function drawPadFar(ctx, view, snap) {
  const hz = energyHorizonOf(snap);
  const { x0, x1 } = bleedX(view);
  const y = view.cssH * 0.82;
  if (hz.family === "earth") {
    ctx.fillStyle = "#4b5563";
    fillBleed(ctx, view, y, 8);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.25;
    for (let x = x0 + 20; x < x1; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, y - 18);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(view.cssW * 0.16, y);
    ctx.lineTo(view.cssW * 0.16, y - 64);
    ctx.lineTo(view.cssW * 0.16 + 18, y - 48);
    ctx.stroke();
    ctx.fillStyle = "#eab308";
    ctx.beginPath();
    ctx.arc(view.cssW * 0.16, y - 68, 5, 0, Math.PI * 2);
    ctx.fill();
    roundRect(ctx, view.cssW * 0.78, y - 18, 46, 14, 2);
    paint(ctx, "#94a3b8", "#475569", 1.25);
    roundRect(ctx, view.cssW * 0.78 + 8, y - 26, 18, 10, 2);
    paint(ctx, "#64748b", "#475569", 1);
    return;
  }
  if (hz.family === "chamber") {
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.4;
    for (let x = x0 + 64; x < x1; x += 110) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, view.cssH);
      ctx.moveTo(x - 18, 48);
      ctx.lineTo(x + 18, 48);
      ctx.stroke();
    }
  }
}

function drawPad(ctx, view) {
  drawApron(ctx, view, view.cssH * 0.86, "#334155", "#1e293b");
  const pivot = pendulumPivot(view);
  roundRect(ctx, pivot.x - 70, view.cssH * 0.86, 140, 12, 3);
  paint(ctx, "#64748b", HERO_INK, 1.6);
}

function drawAFrame(ctx, view) {
  const pivot = pendulumPivot(view);
  const footY = view.cssH * 0.86;
  const span = Math.min(148, view.cssW * 0.22);
  const left = { x: pivot.x - span, y: footY };
  const right = { x: pivot.x + span, y: footY };
  const apex = { x: pivot.x, y: pivot.y - 22 };

  function post(a, b) {
    ctx.beginPath();
    ctx.moveTo(a.x - 7, a.y);
    ctx.lineTo(a.x + 7, a.y);
    ctx.lineTo(b.x + 5, b.y);
    ctx.lineTo(b.x - 5, b.y);
    ctx.closePath();
    paint(ctx, "#64748b", HERO_INK, 2.2);
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  post(left, apex);
  post(right, apex);

  ctx.beginPath();
  ctx.moveTo(apex.x - 36, pivot.y);
  ctx.lineTo(apex.x + 36, pivot.y);
  ctx.lineTo(apex.x + 36, pivot.y + 10);
  ctx.lineTo(apex.x - 36, pivot.y + 10);
  ctx.closePath();
  paint(ctx, "#94a3b8", HERO_INK, 2.2);

  function brace(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineCap = "round";
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 6.4;
    ctx.stroke();
    ctx.strokeStyle = BRACE_SHADE;
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = BRACE_YELLOW;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  const midY = (apex.y + footY) * 0.52;
  const lowY = (apex.y + footY) * 0.74;
  const lxMid = pivot.x - span * 0.42;
  const rxMid = pivot.x + span * 0.42;
  const lxLow = pivot.x - span * 0.68;
  const rxLow = pivot.x + span * 0.68;
  brace(lxMid, midY, rxLow, lowY);
  brace(rxMid, midY, lxLow, lowY);

  function gusset(x, y) {
    roundRect(ctx, x - 7, y - 6, 14, 12, 2);
    paint(ctx, "#475569", HERO_INK, 1.6);
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(x - 3, y, 1.3, 0, Math.PI * 2);
    ctx.arc(x + 3, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  gusset(lxMid, midY);
  gusset(rxMid, midY);
  gusset(lxLow, lowY);
  gusset(rxLow, lowY);
  gusset(pivot.x, pivot.y + 4);

  roundRect(ctx, pivot.x - 16, pivot.y - 12, 32, 22, 4);
  paint(ctx, "#64748b", HERO_INK, 2);
}

function drawSpacesuit(ctx, snap, view) {
  const pose = pendulumToPx(snap.theta, snap.length, view);
  const s = massScale(snap.mass);
  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = "rgba(226, 232, 240, 0.38)";
  ctx.beginPath();
  ctx.arc(pose.pivot.x, pose.pivot.y, pose.L, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const seatW = 15 * s;
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pose.pivot.x - 7, pose.pivot.y + 10);
  ctx.lineTo(pose.bobX - seatW * 0.42, pose.bobY);
  ctx.moveTo(pose.pivot.x + 7, pose.pivot.y + 10);
  ctx.lineTo(pose.bobX + seatW * 0.42, pose.bobY);
  ctx.stroke();

  drawContactShadow(ctx, pose.bobX, pose.bobY + 18 * s, 16 * s, 3.2);

  ctx.save();
  ctx.translate(pose.bobX, pose.bobY);
  ctx.rotate(snap.theta);
  roundRect(ctx, -seatW / 2, -3, seatW, 7, 2);
  paint(ctx, "#334155", HERO_INK, 1.8);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 4.1 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5 * s, 3);
  ctx.quadraticCurveTo(-8 * s, 14 * s, -5 * s, 21 * s);
  ctx.moveTo(5 * s, 3);
  ctx.quadraticCurveTo(9 * s, 14 * s, 6 * s, 21 * s);
  ctx.stroke();
  ctx.fillStyle = "#475569";
  roundRect(ctx, -9 * s, 19 * s, 8 * s, 4 * s, 1.2);
  roundRect(ctx, 2 * s, 19 * s, 8 * s, 4 * s, 1.2);
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  withHeroIsolation(ctx, () => {
    roundRect(ctx, -9 * s, -20 * s, 18 * s, 18 * s, 5);
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.strokeStyle = BRACE_YELLOW;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6 * s, -18 * s);
  ctx.lineTo(-4 * s, 0);
  ctx.moveTo(6 * s, -18 * s);
  ctx.lineTo(4 * s, 0);
  ctx.stroke();
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(-8 * s, -8 * s, 16 * s, 4 * s);

  ctx.beginPath();
  ctx.arc(0, -27 * s, 8.4 * s, 0, Math.PI * 2);
  paint(ctx, "#e2e8f0", HERO_INK, 2.2);
  ctx.beginPath();
  ctx.ellipse(1.6 * s, -26.5 * s, 5.3 * s, 4.5 * s, 0.05, 0, Math.PI * 2);
  paint(ctx, "#0ea5e9", HERO_INK, 1.2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(-1.4 * s, -28.4 * s, 3.1 * s, -0.3, 1.05);
  ctx.stroke();
  ctx.restore();

  if (snap.showVectors && Math.abs(snap.v) > 0.05) {
    const tx = Math.cos(snap.theta);
    const ty = -Math.sin(snap.theta);
    const dir = Math.sign(snap.omega || snap.v);
    const len = 16 + Math.min(48, Math.abs(snap.v) * 5);
    drawArrow(ctx, pose.bobX, pose.bobY, pose.bobX + tx * dir * len, pose.bobY + ty * dir * len, ENERGY_COLOR.KE, 2.4);
  }
  return pose;
}

export function createPendulumScene() {
  const cache = createParallaxCache();
  return {
    id: "pendulum",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const snap = frame.snap;
      const hz = energyHorizonOf(snap);
      const pose = pendulumToPx(snap.theta, snap.length, view);
      paintCachedBackdrop(
        ctx,
        view,
        cache,
        `swing-${hz.family}-${hz.planetId}-${hz.g.toFixed(1)}`,
        pose.bobX,
        (bctx, v) => drawSky(bctx, v, snap),
        (bctx, v) => drawPadFar(bctx, v, snap),
      );
      withSceneCamera(ctx, view, () => {
        drawPad(ctx, view);
        drawAFrame(ctx, view);
        drawSpacesuit(ctx, snap, view);
      });
      const nadirY = view.cssH * 0.86 - 22;
      const forceLabels = [];
      withSceneCamera(ctx, view, () => {
        forceLabels.push(
          ...drawForceComponents(ctx, pose.bobX, pose.bobY, snap, {
            radius: 11 * massScale(snap.mass),
          }),
        );
      });
      drawUnmirroredLabels(
        ctx,
        view,
        shiftLabels(view, [
          { x: pose.bobX + 34, y: pose.bobY - 22, text: `θ ${formatSigned(snap.thetaDeg, "°")}`, align: "left" },
          { x: pose.bobX + 34, y: pose.bobY - 40, text: `h ${formatUnsigned(snap.h, "m")}`, align: "left" },
          { x: pose.pivot.x, y: nadirY, text: "0°", align: "center", fill: "rgba(15, 23, 42, 0.88)" },
          ...forceLabels,
        ]),
      );
      drawEnergyHud(ctx, view, snap, "Spacesuit Swing", frame.scoreboard);
    },
  };
}
