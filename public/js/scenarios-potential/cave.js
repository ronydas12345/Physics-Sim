/**
 * Cave scenario: gravitational PE on four cavern ledges.
 * Physics stays in lib/potential.js.
 */

import { CAVE_HEIGHTS, CAVE_MASS, gravitationalPE } from "../../../lib/potential.js";
import {
  HERO_INK,
  HERO_STROKE,
  HUD_SAFE_X,
  SCENERY,
  SCENERY_STROKE,
  createParallaxCache,
  drawBandTint,
  drawDimLine,
  drawFeedback,
  drawHrefLine,
  drawObjectiveCard,
  drawPill,
  drawTelemetryCard,
  formatEnergy,
  formatSigned,
  formatUnsigned,
  hitRect,
  isolateHero,
  withCachedLayer,
} from "./draw.js";
import { caveExplain, snapCaveHeight } from "./sync.js";

export const CAVE_PLATFORMS = Object.freeze([
  { h: 0, x0: 0.18, x1: 0.32, label: "Sump 0 m" },
  { h: 4, x0: 0.36, x1: 0.50, label: "Ledge 4 m" },
  { h: 8, x0: 0.54, x1: 0.68, label: "Ridge 8 m" },
  { h: 12, x0: 0.72, x1: 0.86, label: "Shelf 12 m" },
]);

export function yOfCaveH(h, view) {
  return view.cssH * (0.84 - (h / 12) * 0.54);
}

function platformAt(h) {
  return CAVE_PLATFORMS.find((p) => p.h === h) || CAVE_PLATFORMS[2];
}

function crateSize(mass) {
  const t = Math.min(1, Math.max(0, (mass - CAVE_MASS.min) / (CAVE_MASS.max - CAVE_MASS.min)));
  return { w: 32 + t * 10, h: 24 + t * 8 };
}

export function createCaveScene() {
  const cache = createParallaxCache();
  const local = {
    hoist: 1,
    fromX: 0,
    fromY: 0,
    compare: false,
    hA: 4,
    hrefHit: null,
    feedback: "",
    ok: false,
  };

  function cratePose(view, h) {
    const plat = platformAt(h);
    const x = view.cssW * (plat.x0 + plat.x1) / 2;
    const y = yOfCaveH(h, view);
    return { x, y };
  }

  function drawFar(ctx, view) {
    const { cssW, cssH } = view;
    const sky = ctx.createLinearGradient(0, 0, 0, cssH);
    sky.addColorStop(0, "#0b111e");
    sky.addColorStop(1, "#162033");
    ctx.fillStyle = sky;
    ctx.fillRect(-40, 0, cssW + 80, cssH);
    const shaft = ctx.createLinearGradient(cssW * 0.62, 0, cssW * 0.48, cssH * 0.7);
    shaft.addColorStop(0, "rgba(186, 230, 253, 0.06)");
    shaft.addColorStop(1, "rgba(186, 230, 253, 0)");
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(cssW * 0.56, 0);
    ctx.lineTo(cssW * 0.72, 0);
    ctx.lineTo(cssW * 0.5, cssH);
    ctx.lineTo(cssW * 0.34, cssH);
    ctx.fill();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    for (let i = 0; i < 14; i += 1) {
      const x = (i / 13) * (cssW + 40) - 20;
      ctx.lineTo(x, 18 + (i % 3) * 22 + (i % 2) * 10);
    }
    ctx.lineTo(cssW + 20, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-20, cssH);
    for (let i = 0; i < 12; i += 1) {
      const x = (i / 11) * (cssW + 40) - 20;
      ctx.lineTo(x, cssH - 28 - (i % 4) * 16);
    }
    ctx.lineTo(cssW + 20, cssH);
    ctx.fill();
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i += 1) {
      ctx.strokeStyle = i % 2 === 0 ? "#38bdf8" : "#818cf8";
      ctx.beginPath();
      ctx.moveTo(40 + i * 120, cssH * 0.2);
      ctx.quadraticCurveTo(80 + i * 120, cssH * 0.45, 50 + i * 120, cssH * 0.78);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawMid(ctx, view) {
    const { cssW, cssH } = view;
    ctx.strokeStyle = SCENERY;
    ctx.lineWidth = SCENERY_STROKE;
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cssW * 0.08, 0);
    ctx.lineTo(cssW * 0.04, cssH);
    ctx.lineTo(0, cssH);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(cssW, 0);
    ctx.lineTo(cssW * 0.9, 0);
    ctx.lineTo(cssW * 0.96, cssH);
    ctx.lineTo(cssW, cssH);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cssW, 0);
    ctx.lineTo(cssW, cssH * 0.1);
    ctx.quadraticCurveTo(cssW * 0.5, cssH * 0.18, 0, cssH * 0.1);
    ctx.fill();
    for (let i = 0; i < 4; i += 1) {
      const x = cssW * (0.18 + i * 0.2);
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = SCENERY_STROKE;
      ctx.beginPath();
      ctx.moveTo(x - 70, cssH * 0.88);
      ctx.quadraticCurveTo(x, cssH * 0.22, x + 70, cssH * 0.88);
      ctx.stroke();
      ctx.strokeStyle = "#334155";
      ctx.beginPath();
      ctx.moveTo(x - 62, cssH * 0.88);
      ctx.quadraticCurveTo(x, cssH * 0.28, x + 62, cssH * 0.88);
      ctx.stroke();
      const bulb = ctx.createRadialGradient(x, cssH * 0.34, 1, x, cssH * 0.34, 36);
      bulb.addColorStop(0, "rgba(254, 240, 138, 0.9)");
      bulb.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = bulb;
      ctx.beginPath();
      ctx.arc(x, cssH * 0.34, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(x, cssH * 0.34, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const gx = view.cssW * 0.14;
    const gy = view.cssH * 0.84;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(gx - 18, gy - 16, 36, 10);
    ctx.strokeStyle = SCENERY;
    ctx.strokeRect(gx - 18, gy - 16, 36, 10);
    ctx.fillStyle = "#f97316";
    ctx.fillRect(gx - 6, gy - 38, 12, 22);
    ctx.fillStyle = "#eab308";
    ctx.beginPath();
    ctx.arc(gx, gy - 44, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(gx + 5, gy - 44, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlatforms(ctx, view) {
    const floorY = view.cssH * 0.88;
    CAVE_PLATFORMS.forEach((plat, i) => {
      const x0 = view.cssW * plat.x0;
      const x1 = view.cssW * plat.x1;
      const y = yOfCaveH(plat.h, view);
      ctx.strokeStyle = SCENERY;
      ctx.lineWidth = SCENERY_STROKE;
      if (plat.h > 0) {
        ctx.fillStyle = "#475569";
        ctx.fillRect(x0 + 10, y + 8, 5, floorY - y - 8);
        ctx.fillRect(x1 - 16, y + 8, 5, floorY - y - 8);
        ctx.strokeRect(x0 + 10, y + 8, 5, floorY - y - 8);
        ctx.strokeRect(x1 - 16, y + 8, 5, floorY - y - 8);
      }
      if (i === 0) ctx.fillStyle = "#64748b";
      else if (i === 1) ctx.fillStyle = "#475569";
      else if (i === 2) ctx.fillStyle = "#57534e";
      else ctx.fillStyle = "#334155";
      ctx.fillRect(x0, y, x1 - x0, 10);
      ctx.strokeRect(x0, y, x1 - x0, 10);
      if (i === 1) {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        for (let x = x0 + 6; x < x1; x += 8) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 10);
          ctx.stroke();
        }
      }
      if (i === 2) {
        ctx.fillStyle = "#eab308";
        ctx.fillRect(x0, y - 3, x1 - x0, 3);
      }
      if (i === 3) {
        ctx.fillStyle = "#94a3b8";
        ctx.beginPath();
        ctx.moveTo((x0 + x1) / 2, y - 18);
        ctx.lineTo((x0 + x1) / 2 - 8, y - 4);
        ctx.lineTo((x0 + x1) / 2 + 8, y - 4);
        ctx.fill();
      }
      drawPill(ctx, (x0 + x1) / 2, y + 22, plat.label, { dark: true, align: "center" });
    });
    const staffX = view.cssW * 0.9;
    ctx.strokeStyle = "#f1f5f9";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(staffX, yOfCaveH(14, view));
    ctx.lineTo(staffX, yOfCaveH(0, view));
    ctx.stroke();
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "700 10px IBM Plex Mono, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let h = 0; h <= 14; h += 2) {
      const y = yOfCaveH(h, view);
      ctx.beginPath();
      ctx.moveTo(staffX - 5, y);
      ctx.lineTo(staffX + 6, y);
      ctx.stroke();
      ctx.fillText(`${h}`, staffX + 8, y);
    }
  }

  function drawCrate(ctx, x, y, mass, ghost = false) {
    const { w, h } = crateSize(mass);
    ctx.save();
    if (ghost) ctx.globalAlpha = 0.4;
    isolateHero(ctx, () => {
      ctx.fillStyle = "#f97316";
      ctx.strokeStyle = HERO_INK;
      ctx.lineWidth = HERO_STROKE;
      ctx.fillRect(x - w / 2, y - h, w, h);
      ctx.strokeRect(x - w / 2, y - h, w, h);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x - w / 2, y - h, 6, 6);
      ctx.fillRect(x + w / 2 - 6, y - h, 6, 6);
      ctx.fillRect(x - w / 2, y - 6, 6, 6);
      ctx.fillRect(x + w / 2 - 6, y - 6, 6, 6);
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + 7, y - h + 3);
      ctx.lineTo(x + w / 2 - 7, y - h + 3);
      ctx.stroke();
    });
    ctx.fillStyle = ghost ? "#e2e8f0" : "#fff7ed";
    ctx.font = "700 10px IBM Plex Mono, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`m = ${Math.round(mass)} kg`, x, y - h / 2);
    ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
    ctx.beginPath();
    ctx.ellipse(x, y + 3, w * 0.42, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHoist(ctx, view, crateX) {
    const yRail = view.cssH * 0.07;
    ctx.fillStyle = "#334155";
    ctx.fillRect(HUD_SAFE_X, yRail, view.cssW - HUD_SAFE_X - 8, 6);
    ctx.strokeStyle = SCENERY;
    ctx.strokeRect(HUD_SAFE_X, yRail, view.cssW - HUD_SAFE_X - 8, 6);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(crateX - 10, yRail - 4, 20, 14);
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(crateX - 10, yRail - 4, 20, 14);
    ctx.beginPath();
    ctx.moveTo(crateX, yRail + 10);
    ctx.lineTo(crateX, yOfCaveH(local.displayH ?? 8, view) - crateSize(25).h - 4);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  return {
    id: "cave",
    local,
    resetHoist(view, h) {
      const pose = cratePose(view, h);
      local.fromX = pose.x;
      local.fromY = pose.y;
      local.hoist = 1;
    },
    hitTest(view, px, py, live) {
      const hrefY = yOfCaveH(live.href, view);
      const tabX = Math.max(HUD_SAFE_X + 12, view.cssW * 0.42);
      if (hitRect(px, py, { x: tabX, y: hrefY - 11, w: 132, h: 22 })) return { type: "href" };
      for (const plat of CAVE_PLATFORMS) {
        const x0 = view.cssW * plat.x0;
        const x1 = view.cssW * plat.x1;
        const y = yOfCaveH(plat.h, view);
        if (hitRect(px, py, { x: x0, y: y - 18, w: x1 - x0, h: 36 })) return { type: "platform", h: plat.h };
      }
      return null;
    },
    hrefFromY(view, py) {
      const h = (0.84 - py / view.cssH) / 0.045;
      return Math.max(0, Math.min(14, h));
    },
    draw(ctx, view, frame) {
      const live = frame.live;
      const h = snapCaveHeight(live.displayHeight);
      local.displayH = h;
      const target = cratePose(view, h);
      if (local.hoist < 1) local.hoist = Math.min(1, local.hoist + (frame.dt || 0.016) * 2.4);
      const crateX = local.fromX + (target.x - local.fromX) * local.hoist;
      const crateY = local.fromY + (target.y - local.fromY) * local.hoist;
      const yH = yOfCaveH(h, view);
      const y0 = yOfCaveH(live.href, view);
      const ug = gravitationalPE(live.mass, live.g, h, live.href);

      withCachedLayer(ctx, view, cache, "far", { blur: 1.1, opacity: 1, key: "cave-far" }, (bctx) => {
        drawFar(bctx, view);
      });
      withCachedLayer(ctx, view, cache, "mid", { blur: 0.4, saturate: 0.8, opacity: 1, key: "cave-mid" }, (bctx) => {
        drawMid(bctx, view);
      });
      if (live.g < 4) {
        ctx.fillStyle = "rgba(15, 23, 80, 0.14)";
        ctx.fillRect(0, 0, view.cssW, view.cssH);
      } else if (live.g > 15) {
        ctx.fillStyle = "rgba(251, 146, 60, 0.1)";
        ctx.fillRect(0, 0, view.cssW, view.cssH);
      }
      drawPlatforms(ctx, view);
      drawBandTint(ctx, view, yH, y0, ug);
      local.hrefHit = drawHrefLine(ctx, view, y0, `h₀ = ${live.href.toFixed(1)} m  (U_g = 0)`);
      drawHoist(ctx, view, crateX);
      if (local.compare) {
        const ghost = cratePose(view, local.hA);
        drawCrate(ctx, ghost.x, ghost.y, live.mass, true);
        const ugA = gravitationalPE(live.mass, live.g, local.hA, live.href);
        const ugB = ug;
        drawPill(ctx, ghost.x, ghost.y - 36, `A  U_g = ${formatEnergy(ugA)}`, { dark: true, align: "center" });
        drawPill(ctx, crateX, crateY - crateSize(live.mass).h - 16, `B  U_g = ${formatEnergy(ugB)}`, { dark: true, align: "center" });
        drawPill(ctx, HUD_SAFE_X + 12, HUD_SAFE_Y + 8, `ΔU_g = ${formatEnergy(ugB - ugA)}`, { dark: false });
      }
      drawCrate(ctx, crateX, crateY, live.mass);
      const dimX = Math.min(view.cssW * 0.88, crateX + 48);
      drawDimLine(ctx, dimX, y0, yH, `h − h₀ = ${formatSigned(h - live.href, "m")}`);
      drawPill(ctx, dimX + 8, (y0 + yH) / 2 + 18, `U_g = ${formatEnergy(ug)}`, { dark: ug >= 0 });

      drawTelemetryCard(ctx, "Live physics · Cave", [
        { text: `U_g = mg(h − h₀)` },
        { text: `m = ${formatUnsigned(live.mass, "kg")}` },
        { text: `h = ${formatUnsigned(h, "m")}` },
        { text: `h₀ = ${formatUnsigned(live.href, "m")}` },
        { text: `g = ${formatUnsigned(live.g, "m/s²")}` },
        { text: `U_g = ${formatEnergy(ug)}`, color: ug >= 0 ? "#047857" : "#be123c" },
        { text: caveExplain({ ...live, displayHeight: h, Ug: ug }) },
      ]);
      drawObjectiveCard(
        ctx,
        view,
        "Objective · Expedition hoist",
        "Place the crate on a ledge and drag h₀. U_g changes with the datum; ΔU_g between two ledges does not.",
        frame.challengeText || "Set the crate on the 8 m ridge so U_g = +1,960 J (try h₀ = 0, m = 25 kg).",
      );
      drawFeedback(ctx, view, local.feedback || frame.feedback, local.ok || frame.ok);
    },
  };
}
