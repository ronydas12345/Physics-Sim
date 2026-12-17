/**
 * Slingshot scenario: elastic PE U_s = ½kx² on a bidirectional test stand.
 * Physics stays in lib/potential.js.
 */

import { SLING_K_MIN, SLING_X_MAX, SLING_X_MIN, elasticPE } from "../../../lib/potential.js";
import {
  CYAN,
  HERO_INK,
  HERO_STROKE,
  HUD_SAFE_X,
  ORANGE,
  SCENERY,
  SCENERY_STROKE,
  createParallaxCache,
  drawDisplacementArrow,
  drawFeedback,
  drawObjectiveCard,
  drawPill,
  drawTelemetryCard,
  formatEnergy,
  formatUnsigned,
  hitRect,
  isolateHero,
  withCachedLayer,
} from "./draw.js";
import { slingExplain } from "./sync.js";

const EQ_FRAC = 0.34;
const GROUND_FRAC = 0.78;

function bandWidth(k) {
  return 2.5 + ((k - SLING_K_MIN) / (500 - SLING_K_MIN)) * 4;
}

function bandColor(k, mag) {
  const t = Math.min(1, (k * mag) / 120);
  return t < 0.5 ? "#f59e0b" : "#ea580c";
}

function xToPx(x, view) {
  const eq = view.cssW * EQ_FRAC;
  const span = view.cssW * 0.28;
  return eq + (x / SLING_X_MAX) * span;
}

function pxToX(px, view) {
  const eq = view.cssW * EQ_FRAC;
  const span = view.cssW * 0.28;
  const x = ((px - eq) / span) * SLING_X_MAX;
  return Math.max(SLING_X_MIN, Math.min(SLING_X_MAX, x));
}

export function createSlingshotScene() {
  const cache = createParallaxCache();
  const local = {
    release: 0,
    fly: 0,
    sphereX: 0,
    feedback: "",
    ok: false,
  };

  function drawFar(ctx, view) {
    const { cssW, cssH } = view;
    const sky = ctx.createLinearGradient(0, 0, 0, cssH * GROUND_FRAC);
    sky.addColorStop(0, "#7eb6e2");
    sky.addColorStop(1, "#cfe4f5");
    ctx.fillStyle = sky;
    ctx.fillRect(-40, 0, cssW + 80, cssH);
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    [[0.18, 0.16], [0.48, 0.12], [0.78, 0.18]].forEach(([fx, fy], i) => {
      const x = cssW * fx;
      const y = cssH * fy;
      ctx.beginPath();
      ctx.ellipse(x, y, 48 + i * 8, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 28, y + 4, 36, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = "#6b8a68";
    ctx.beginPath();
    ctx.moveTo(-20, cssH * 0.58);
    ctx.quadraticCurveTo(cssW * 0.3, cssH * 0.4, cssW * 0.55, cssH * 0.52);
    ctx.quadraticCurveTo(cssW * 0.8, cssH * 0.38, cssW + 20, cssH * 0.5);
    ctx.lineTo(cssW + 20, cssH);
    ctx.lineTo(-20, cssH);
    ctx.fill();
    ctx.fillStyle = "#567549";
    ctx.beginPath();
    ctx.moveTo(-20, cssH * 0.66);
    ctx.quadraticCurveTo(cssW * 0.4, cssH * 0.52, cssW + 20, cssH * 0.62);
    ctx.lineTo(cssW + 20, cssH);
    ctx.lineTo(-20, cssH);
    ctx.fill();
    ctx.fillStyle = "#3b5e3c";
    for (let i = 0; i < 18; i += 1) {
      const x = 20 + i * (cssW / 16);
      ctx.beginPath();
      ctx.moveTo(x, cssH * 0.66);
      ctx.lineTo(x - 7, cssH * 0.58);
      ctx.lineTo(x + 7, cssH * 0.58);
      ctx.fill();
    }
  }

  function drawMid(ctx, view) {
    const gy = view.cssH * GROUND_FRAC;
    ctx.fillStyle = "#5c4938";
    ctx.fillRect(-20, gy, view.cssW + 40, view.cssH - gy);
    ctx.fillStyle = "#4d7c3f";
    ctx.fillRect(-20, gy, view.cssW + 40, 16);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(view.cssW * 0.62, gy - 28, view.cssW * 0.4, 28);
    ctx.strokeStyle = SCENERY;
    ctx.lineWidth = SCENERY_STROKE;
    ctx.strokeRect(view.cssW * 0.62, gy - 28, view.cssW * 0.4, 28);
    const shed = view.cssW * 0.14;
    ctx.fillStyle = "#78716c";
    ctx.fillRect(shed - 28, gy - 36, 56, 36);
    ctx.strokeRect(shed - 28, gy - 36, 56, 36);
    ctx.fillStyle = "#44403c";
    ctx.beginPath();
    ctx.moveTo(shed - 32, gy - 36);
    ctx.lineTo(shed, gy - 52);
    ctx.lineTo(shed + 32, gy - 36);
    ctx.fill();
    [5, 10, 15, 20].forEach((d, i) => {
      const x = view.cssW * (0.5 + i * 0.1);
      ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#dc2626";
      ctx.fillRect(x, gy - 22, 6, 22);
      ctx.strokeStyle = SCENERY;
      ctx.strokeRect(x, gy - 22, 6, 22);
      drawPill(ctx, x + 3, gy + 14, `${d} m`, { dark: false, align: "center" });
    });
  }

  return {
    id: "slingshot",
    local,
    xToPx,
    pxToX,
    hitTest(view, px, py, live) {
      if (local.release > 0 || local.fly > 0) return null;
      const pouchY = view.cssH * GROUND_FRAC - 48;
      const pouchX = xToPx(live.displayX, view);
      if (hitRect(px, py, { x: pouchX - 18, y: pouchY - 16, w: 36, h: 32 })) return { type: "pouch" };
      return null;
    },
    tick(dt) {
      if (local.release > 0) {
        local.release = Math.max(0, local.release - dt * 3.2);
        if (local.release === 0) {
          local.fly = 0.02;
          return { x: 0, snapped: true };
        }
        return { x: local.startX * local.release };
      }
      if (local.fly > 0) local.fly = Math.min(1, local.fly + dt * 1.1);
      return null;
    },
    startRelease(live) {
      local.release = 1;
      local.fly = 0;
      local.startX = live.displayX;
    },
    draw(ctx, view, frame) {
      const live = frame.live;
      const gy = view.cssH * GROUND_FRAC;
      const eq = view.cssW * EQ_FRAC;
      const pouchY = gy - 48;
      const xNow = local.release > 0 ? local.startX * local.release : live.displayX;
      const pouchX = xToPx(xNow, view);
      const k = live.k;
      const mag = Math.abs(xNow);
      const us = elasticPE(k, xNow);
      const forkH = 86;
      const topY = pouchY - forkH / 2;
      const botY = pouchY + forkH / 2;

      withCachedLayer(ctx, view, cache, "far", { blur: 1.2, key: "sling-far" }, (bctx) => drawFar(bctx, view));
      withCachedLayer(ctx, view, cache, "mid", { blur: 0.35, saturate: 0.8, key: "sling-mid" }, (bctx) => drawMid(bctx, view));

      ctx.fillStyle = "#334155";
      ctx.strokeStyle = HERO_INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(eq - 28, gy - 8, 56, 10);
      ctx.strokeRect(eq - 28, gy - 8, 56, 10);
      ctx.fillRect(eq - 6, gy - forkH - 8, 12, forkH);
      ctx.strokeRect(eq - 6, gy - forkH - 8, 12, forkH);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(eq - 22, topY - 6, 16, 12);
      ctx.fillRect(eq - 22, botY - 6, 16, 12);

      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(eq, gy - forkH - 24);
      ctx.lineTo(eq, gy);
      ctx.stroke();
      ctx.setLineDash([]);
      drawPill(ctx, eq + 8, gy - forkH - 18, "x = 0, U_s = 0", { dark: false });

      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(eq - view.cssW * 0.28, pouchY + 14, view.cssW * 0.56, 6);
      ctx.strokeStyle = SCENERY;
      ctx.lineWidth = SCENERY_STROKE;
      ctx.strokeRect(eq - view.cssW * 0.28, pouchY + 14, view.cssW * 0.56, 6);
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 9px IBM Plex Mono, monospace";
      ctx.textAlign = "center";
      [-0.5, -0.4, -0.2, 0, 0.2, 0.4, 0.5].forEach((tick) => {
        const tx = xToPx(tick, view);
        ctx.fillRect(tx, pouchY + 12, 1, 10);
        ctx.fillText(`${tick.toFixed(1)} m`, tx, pouchY + 32);
      });

      const targetX = view.cssW * 0.76;
      isolateHero(ctx, () => {
        ctx.strokeStyle = HERO_INK;
        ctx.lineWidth = HERO_STROKE;
        ctx.beginPath();
        ctx.arc(targetX, gy - 28, 26, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(targetX, gy - 28, 16, 0, Math.PI * 2);
        ctx.fillStyle = "#dc2626";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(targetX, gy - 28, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      });
      const reached = us >= (frame.targetUs ?? 50) - 0.08;
      drawPill(ctx, targetX, gy - 64, reached ? "TARGET ENERGY REACHED" : `Target: ${(frame.targetUs ?? 50).toFixed(1)} J`, {
        dark: reached,
        align: "center",
      });

      ctx.strokeStyle = bandColor(k, mag);
      ctx.lineWidth = bandWidth(k);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(eq - 14, topY);
      ctx.quadraticCurveTo((eq + pouchX) / 2, pouchY - 18, pouchX, pouchY - 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(eq - 14, botY);
      ctx.quadraticCurveTo((eq + pouchX) / 2, pouchY + 18, pouchX, pouchY + 6);
      ctx.stroke();
      if (xNow > 0.02) {
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(eq, pouchY);
        ctx.lineTo(pouchX, pouchY);
        ctx.stroke();
      }

      isolateHero(ctx, () => {
        ctx.fillStyle = "#78350f";
        ctx.strokeStyle = HERO_INK;
        ctx.lineWidth = HERO_STROKE;
        ctx.beginPath();
        ctx.ellipse(pouchX, pouchY, 12, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.arc(pouchX, pouchY - 1, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pouchX - 3, pouchY - 4, 3, 0.2, 1.4);
        ctx.stroke();
      });

      const color = xNow < 0 ? CYAN : xNow > 0 ? ORANGE : "#64748b";
      if (Math.abs(xNow) > 0.01) {
        drawDisplacementArrow(ctx, eq, pouchX, pouchY - 28, color, `|x| = ${mag.toFixed(2)} m`);
        const mirror = xToPx(-xNow, view);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(15,23,42,0.45)";
        ctx.beginPath();
        ctx.arc(mirror, pouchY, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawPill(ctx, mirror, pouchY - 22, `Equal |x| → same U_s = ${us.toFixed(2)} J`, { dark: false, align: "center" });
      }
      drawPill(ctx, pouchX, pouchY + 44, `U_s = ${us.toFixed(2)} J`, { dark: false, align: "center" });

      if (local.fly > 0) {
        const start = xToPx(0, view);
        const sx = start + local.fly * (targetX - start);
        ctx.fillStyle = "#cbd5e1";
        ctx.strokeStyle = HERO_INK;
        ctx.lineWidth = HERO_STROKE;
        ctx.beginPath();
        ctx.arc(sx, pouchY - 1, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawPill(ctx, view.cssW * 0.5, 210, "Stored U_s transfers into kinetic energy of motion — U_s is configuration energy, not force.", {
          dark: true,
          align: "center",
        });
      }

      drawTelemetryCard(ctx, "Live physics · Slingshot", [
        { text: `U_s = ½ k x²` },
        { text: `k = ${formatUnsigned(k, "N/m")}` },
        { text: `x = ${xNow.toFixed(2)} m` },
        { text: `|x| = ${mag.toFixed(2)} m` },
        { text: `U_s = ${us.toFixed(2)} J`, color: "#9a3412" },
        { text: slingExplain({ ...live, displayX: xNow, Us: us }) },
      ]);
      drawObjectiveCard(
        ctx,
        view,
        "Objective · Test range",
        "Pull or compress the pouch. Equal |x| stores equal U_s. Stiffer bands (larger k) store more energy at the same x.",
        frame.challengeText || "Double the stored energy without changing k.",
      );
      drawFeedback(ctx, view, local.feedback || frame.feedback, local.ok || frame.ok);
    },
  };
}
