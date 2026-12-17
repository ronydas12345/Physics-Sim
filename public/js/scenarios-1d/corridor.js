/**
 * Facility corridor for Simulation 1.1 Story visual.
 * The Corridor Baseline: meters marked outside the testing bay.
 * Decorative only — physics stays in lib/vectors1d.js.
 */

import { playMotionSound } from "./audio.js";
import { CORRIDOR_PLACES, consumeArrival, facingScale, nearestPlace, walkPhase } from "./math.js";
import {
  INK,
  drawHud,
  drawLabOverlays,
  drawPlaceLabel,
  paint,
  roundRect,
  worldToX,
} from "./motion.js";
import { KIN_LAYER, bleedX, fillBleed, frameTime, hazeScenery, strokeHeroRim, withHeroIsolation, withLayer } from "../scenarios/layers.js";

function limb(ctx, x, y, ang, len, skin) {
  const x2 = x + Math.cos(ang) * len;
  const y2 = y + Math.sin(ang) * len;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x2, y2, 3.2, 0, Math.PI * 2);
  paint(ctx, skin, INK, 1);
  return { x: x2, y: y2 };
}

function drawAnalyst(ctx, x, floorY, motion) {
  const s = 52;
  const gait = walkPhase(motion);
  const bounce = motion.moving || motion.dragging ? Math.abs(gait) * 2.4 : Math.sin(motion.gait * 0.4) * 0.7;
  const face = facingScale(motion);
  const sx = Math.max(0.18, Math.abs(face)) * Math.sign(face || 1);
  const y = floorY - bounce;
  const skin = "#e4b894";
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(sx, 1);
  ctx.translate(-x, 0);

  const hipY = y - s * 0.42;
  const shoulderY = hipY - s * 0.36;
  const headY = shoulderY - s * 0.28;
  const step = (motion.moving || motion.dragging ? gait : 0) * 0.55;

  limb(ctx, x - 6, hipY, 1.45 + step, s * 0.38, skin);
  limb(ctx, x + 6, hipY, 1.45 - step, s * 0.38, skin);
  roundRect(ctx, x - 11, y - 7, 10, 7, 2);
  paint(ctx, "#3d4c5c", INK, 1.1);
  roundRect(ctx, x + 2, y - 7, 11, 7, 2);
  paint(ctx, "#3d4c5c", INK, 1.1);
  limb(ctx, x + 10, shoulderY + 4, 1.15 - step * 0.7, s * 0.28, skin);
  limb(ctx, x - 10, shoulderY + 4, 1.15 + step * 0.7, s * 0.28, skin);
  roundRect(ctx, x - 11, hipY - 2, 22, s * 0.22, 6);
  paint(ctx, "#3d4c5c", INK, 1.5);
  roundRect(ctx, x - 13, shoulderY - 2, 26, hipY - shoulderY + 8, 7);
  paint(ctx, "#f4f1ea", INK, 1.7);
  ctx.beginPath();
  ctx.arc(x, headY, s * 0.145, 0, Math.PI * 2);
  paint(ctx, skin, INK, 1.4);
  ctx.beginPath();
  ctx.arc(x, headY, s * 0.145, Math.PI * 1.15, Math.PI * 1.85);
  strokeHeroRim(ctx);
  ctx.beginPath();
  ctx.ellipse(x, headY - 6, s * 0.15, s * 0.1, 0, Math.PI, Math.PI * 2);
  paint(ctx, "#2b241c", INK, 1.2);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + 8, headY - 1, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 9, headY + 6, 3.2, 0.15, Math.PI - 0.15);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.restore();
}

function drawBayDoor(ctx, x, floorY, label) {
  roundRect(ctx, x - 22, floorY - 92, 44, 90, 4);
  paint(ctx, "#3d4a58", "#475569", 1.25);
  ctx.fillStyle = "#12c4d4";
  ctx.fillRect(x - 20, floorY - 88, 4, 82);
  ctx.fillRect(x + 16, floorY - 88, 4, 82);
  roundRect(ctx, x - 26, floorY - 108, 52, 14, 2);
  paint(ctx, "#f4efe6", INK, 1);
  ctx.fillStyle = INK;
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x, floorY - 98);
  hazeScenery(ctx, x - 26, floorY - 108, 52, 108);
}

function drawCrate(ctx, x, floorY) {
  roundRect(ctx, x - 12, floorY - 22, 24, 22, 3);
  paint(ctx, "#6d5344", INK, 1.2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 12, floorY - 11);
  ctx.lineTo(x + 12, floorY - 11);
  ctx.stroke();
}

function drawCorridor(ctx, view) {
  const { cssH, floorY } = view;
  const { x0, x1, w } = bleedX(view);
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, "#1b2430");
  wall.addColorStop(0.35, "#2a3348");
  wall.addColorStop(1, "#3d4c5c");
  ctx.fillStyle = wall;
  ctx.fillRect(x0, 0, w, cssH);

  ctx.fillStyle = "#141820";
  ctx.fillRect(x0, 0, w, 26);
  ctx.fillStyle = "rgba(18, 196, 212, 0.18)";
  ctx.fillRect(x0, 22, w, 4);

  ctx.fillStyle = "#5a4634";
  fillBleed(ctx, view, floorY, cssH - floorY);
  ctx.strokeStyle = "rgba(244, 239, 230, 0.22)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.moveTo(x0, floorY + 10);
  ctx.lineTo(x1, floorY + 10);
  ctx.stroke();
  ctx.setLineDash([]);

  const tile = Math.max(18, view.scale);
  ctx.strokeStyle = "rgba(36, 48, 68, 0.18)";
  for (let x = x0; x < x1; x += tile) {
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x, cssH);
    ctx.stroke();
  }
}

export function createCorridorScene() {
  let lastPlace = "origin";
  return {
    id: "corridor",
    reset() {
      lastPlace = "origin";
    },
    notifyMove() {},
    draw(ctx, view, frame) {
      const { state, motion, showVectors } = frame;
      const entityX = worldToX(motion.displayX, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const time = frameTime(frame);
      drawCorridor(ctx, view);
      withLayer(ctx, view, { entityX, centerX, factor: KIN_LAYER.FAR, time, amp: 0 }, () => {
        ctx.save();
        ctx.globalAlpha = 0.38;
        ctx.fillStyle = "#0b1018";
        const { x0, x1 } = bleedX(view);
        for (let x = x0 + 40; x < x1; x += 120) {
          ctx.fillRect(x, 40, 28, 36);
        }
        ctx.restore();
      });
      drawLabOverlays(ctx, view, state, showVectors);

      for (const place of CORRIDOR_PLACES) {
        const px = worldToX(place.x, view);
        if (place.id === "bay") drawBayDoor(ctx, px, view.floorY, "BAY");
        else if (place.id === "control") drawBayDoor(ctx, px, view.floorY, "CTRL");
        else if (place.id === "alcove") {
          drawCrate(ctx, px - 10, view.floorY);
          drawCrate(ctx, px + 12, view.floorY);
        } else if (place.id === "junction") {
          roundRect(ctx, px - 8, view.floorY - 64, 16, 64, 2);
          paint(ctx, "#12c4d4", INK, 1.1);
        }
        drawPlaceLabel(ctx, view, state, place, view.floorY, { above: 126 });
      }

      const px = worldToX(motion.displayX, view);
      const here = nearestPlace(CORRIDOR_PLACES, motion.displayX, 0.55);
      withHeroIsolation(ctx, () => drawAnalyst(ctx, px, view.floorY, motion));

      if (consumeArrival(motion) && here) {
        playMotionSound("arrive");
        if (here.id === "bay" || here.id === "control") playMotionSound("door");
        lastPlace = here.id;
      }

      drawHud(ctx, view, state, [
        here ? `Location  ${here.label}` : lastPlace ? "" : "",
        motion.moving ? "Walking" : "Idle",
      ]);
    },
  };
}
