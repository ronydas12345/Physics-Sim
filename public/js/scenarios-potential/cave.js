/**
 * Cave scenario: gravitational PE on four cavern ledges.
 * Physics stays in lib/potential.js.
 */

import { CAVE_HEIGHTS, CAVE_MASS, gravitationalPE } from "../../../lib/potential.js";
import { drawPlanetHorizon } from "../scenarios/planet-horizon.js";
import {
  CONTACT_SHADOW,
  HERO_INK,
  HERO_STROKE,
  HUD_SAFE_X,
  HUD_SAFE_Y,
  OVERSCAN_PX,
  PE_LAYER,
  SCENERY,
  SCENERY_STROKE,
  bleedX,
  createParallaxCache,
  drawBandTint,
  drawContactShadow,
  drawDimLine,
  drawFeedback,
  drawHrefLine,
  drawObjectiveCard,
  drawPill,
  drawTelemetryCard,
  fillBleed,
  formatEnergy,
  formatSigned,
  formatUnsigned,
  hash01,
  hitRect,
  isolateHero,
  peHorizonOf,
  peLayerOpts,
  strokeHeroContour,
  withCachedLayer,
} from "./draw.js";
import { caveExplain, snapCaveHeight } from "./sync.js";

export const CAVE_PLATFORMS = Object.freeze([
  { h: 0, x0: 0.18, x1: 0.32, label: "Sump 0 m" },
  { h: 4, x0: 0.36, x1: 0.50, label: "Ledge 4 m" },
  { h: 8, x0: 0.54, x1: 0.68, label: "Ridge 8 m" },
  { h: 12, x0: 0.72, x1: 0.86, label: "Shelf 12 m" },
]);

const FLOOR = 0.84;
const DUST_MAX = 60;

export function yOfCaveH(h, view) {
  return view.cssH * (FLOOR - (h / 12) * 0.54);
}

function platformAt(h) {
  return CAVE_PLATFORMS.find((p) => p.h === h) || CAVE_PLATFORMS[2];
}

function crateSize(mass) {
  const t = Math.min(1, Math.max(0, (mass - CAVE_MASS.min) / (CAVE_MASS.max - CAVE_MASS.min)));
  return { w: 32 + t * 10, h: 24 + t * 8 };
}

function vaultStops(hz) {
  if (hz.family === "airless") {
    return ["#060913", "#111827", "#1e293b"];
  }
  if (hz.family === "mars") {
    return ["#1c0a06", "#7c2d12", "#9a3412"];
  }
  if (hz.family === "jupiter") {
    return ["#120c06", "#5c3a12", "#a16207"];
  }
  return ["#090d16", "#172033", "#263248"];
}

function drawFar(ctx, view, hz) {
  const { cssH } = view;
  const { x0, x1 } = bleedX(view);
  const [top, mid, bot] = vaultStops(hz);
  const sky = ctx.createLinearGradient(0, 0, 0, cssH);
  sky.addColorStop(0, top);
  sky.addColorStop(0.46, mid);
  sky.addColorStop(1, bot);
  ctx.fillStyle = sky;
  fillBleed(ctx, view, 0, cssH);

  if (hz.family === "airless") {
    ctx.save();
    ctx.fillStyle = "#e2e8f0";
    for (let i = 0; i < 36; i += 1) {
      const x = x0 + hash01(i * 9.1) * (x1 - x0);
      const y = 8 + hash01(i * 4.4) * cssH * 0.28;
      ctx.globalAlpha = 0.18 + hash01(i * 2.2) * 0.45;
      ctx.beginPath();
      ctx.arc(x, y, 0.5 + hash01(i * 3.3) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = hz.family === "mars" ? 0.22 : 0.12;
  const cone = ctx.createLinearGradient(view.cssW * 0.58, 0, view.cssW * 0.46, cssH * 0.62);
  cone.addColorStop(0, hz.family === "jupiter" ? "rgba(253, 230, 138, 0.55)" : "rgba(226, 232, 240, 0.55)");
  cone.addColorStop(1, "rgba(226, 232, 240, 0)");
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(view.cssW * 0.54, 0);
  ctx.lineTo(view.cssW * 0.66, 0);
  ctx.lineTo(view.cssW * 0.5, cssH * 0.72);
  ctx.lineTo(view.cssW * 0.38, cssH * 0.72);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(view.cssW * 0.28, 0);
  ctx.lineTo(view.cssW * 0.34, 0);
  ctx.lineTo(view.cssW * 0.3, cssH * 0.45);
  ctx.lineTo(view.cssW * 0.22, cssH * 0.45);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = SCENERY;
  ctx.lineWidth = SCENERY_STROKE;
  ctx.globalAlpha = 0.3;
  for (let i = 0; i < 18; i += 1) {
    const x = x0 + 18 + i * 78 + hash01(i * 1.7) * 24;
    const h = 28 + hash01(i * 2.9) * 56;
    ctx.globalAlpha = 0.28 + hash01(i) * 0.08;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 7 - hash01(i * 3) * 6, h);
    ctx.lineTo(x + 8, h * 0.82);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  if (hz.family !== "earth") {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, x1 - x0, cssH * 0.26);
    ctx.clip();
    drawPlanetHorizon(ctx, view, {
      planetId: hz.planetId,
      horizonY: cssH * 0.18,
      extraPx: OVERSCAN_PX,
      lander: false,
    });
    ctx.restore();
  }
}

function drawMid(ctx, view, hz) {
  const { cssW, cssH } = view;
  const sunlit = hz.family === "mars" ? "#9a3412" : hz.family === "jupiter" ? "#92400e" : "#475569";
  const face = hz.family === "mars" ? "#7c2d12" : hz.family === "airless" ? "#334155" : "#334155";
  const shade = "#1e293b";
  const { x0, x1 } = bleedX(view);

  function rib(x, top, bot, lean) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + 18 + lean, top + 16);
    ctx.lineTo(x + 14 + lean, bot);
    ctx.lineTo(x - 10, bot);
    ctx.lineTo(x - 6, top + 22);
    ctx.closePath();
    ctx.fillStyle = face;
    ctx.fill();
    ctx.strokeStyle = SCENERY;
    ctx.lineWidth = SCENERY_STROKE;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + 18 + lean, top + 16);
    ctx.lineTo(x + 14 + lean, bot);
    ctx.lineTo(x + 4, bot);
    ctx.closePath();
    ctx.fillStyle = sunlit;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 6, top + 22);
    ctx.lineTo(x - 10, bot);
    ctx.lineTo(x + 4, bot);
    ctx.closePath();
    ctx.fillStyle = shade;
    ctx.fill();
  }

  for (let i = 0; i < 5; i += 1) {
    rib(cssW * 0.015 + i * 9, cssH * (0.12 + i * 0.02), cssH * 0.86, i * 3);
    rib(cssW * 0.93 + i * 10, cssH * (0.1 + (4 - i) * 0.015), cssH * 0.86, -8);
  }

  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  ctx.lineTo(cssW * 0.2, 0);
  ctx.lineTo(cssW * 0.11, cssH * 0.12);
  ctx.lineTo(x0, cssH * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cssW * 0.8, 0);
  ctx.lineTo(x1, 0);
  ctx.lineTo(x1, cssH * 0.08);
  ctx.lineTo(cssW * 0.89, cssH * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = SCENERY;
  ctx.lineWidth = SCENERY_STROKE;
  ctx.stroke();

  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(cssW * 0.06, cssH * 0.22);
  ctx.lineTo(cssW * 0.14, cssH * 0.2);
  ctx.lineTo(cssW * 0.13, cssH * 0.36);
  ctx.lineTo(cssW * 0.05, cssH * 0.34);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
  ctx.lineWidth = 1;
  const boltX = cssW * 0.12;
  for (const h of CAVE_HEIGHTS) {
    const y = yOfCaveH(h, view);
    ctx.beginPath();
    ctx.moveTo(boltX - 10, y);
    ctx.lineTo(boltX + 16, y);
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.arc(boltX, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 1;
  }
  ctx.restore();
}

function drawFloor(ctx, view, hz) {
  const y = view.cssH * FLOOR;
  const { x0, x1 } = bleedX(view);
  const lip = hz.family === "mars" ? "#9a3412" : hz.family === "jupiter" ? "#a16207" : "#57534e";
  const g = ctx.createLinearGradient(0, y, 0, view.cssH);
  g.addColorStop(0, lip);
  g.addColorStop(0.18, "#3f3f46");
  g.addColorStop(0.55, "#27272a");
  g.addColorStop(1, "#18181b");
  ctx.fillStyle = g;
  fillBleed(ctx, view, y, view.cssH - y);
  ctx.fillStyle = "#a8a29e";
  fillBleed(ctx, view, y, 3);
  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 7; i += 1) {
    const x = x0 + 40 + i * 110;
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x + 28 + hash01(i) * 18, view.cssH);
    ctx.stroke();
  }
  ctx.fillStyle = "#44403c";
  for (let i = 0; i < 22; i += 1) {
    const x = x0 + 12 + i * 42 + hash01(i * 2.1) * 16;
    const py = y + 8 + hash01(i * 3.3) * (view.cssH - y - 14);
    ctx.beginPath();
    ctx.ellipse(x, py, 2.2 + hash01(i) * 2.4, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlatforms(ctx, view) {
  const floorY = view.cssH * FLOOR;
  CAVE_PLATFORMS.forEach((plat, i) => {
    const x0 = view.cssW * plat.x0;
    const x1 = view.cssW * plat.x1;
    const y = yOfCaveH(plat.h, view);
    ctx.strokeStyle = SCENERY;
    ctx.lineWidth = SCENERY_STROKE;
    if (plat.h > 0) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x0 + 10, y + 8, 6, floorY - y - 8);
      ctx.fillRect(x1 - 16, y + 8, 6, floorY - y - 8);
      ctx.fillStyle = "#475569";
      ctx.fillRect(x0 + 10, y + 8, 6, 10);
      ctx.fillRect(x1 - 16, y + 8, 6, 10);
      ctx.strokeRect(x0 + 10, y + 8, 6, floorY - y - 8);
      ctx.strokeRect(x1 - 16, y + 8, 6, floorY - y - 8);
    }
    ctx.fillStyle = i === 0 ? "#64748b" : i === 1 ? "#475569" : i === 2 ? "#57534e" : "#334155";
    ctx.fillRect(x0, y, x1 - x0, 12);
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x0, y, x1 - x0, 12);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + 2, y + 1.5);
    ctx.lineTo(x1 - 2, y + 1.5);
    ctx.stroke();
    if (i === 1) {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      for (let x = x0 + 6; x < x1; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 12);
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
    const labelX = (x0 + x1) / 2;
    const labelY = plat.h === 0 ? y + 26 : y + 24;
    if (labelX > HUD_SAFE_X - 20) drawPill(ctx, labelX, labelY, plat.label, { dark: true, align: "center" });
  });
  const staffX = Math.min(view.cssW * 0.9, view.cssW - 48);
  ctx.save();
  ctx.strokeStyle = "rgba(241, 245, 249, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(staffX, yOfCaveH(14, view));
  ctx.lineTo(staffX, yOfCaveH(0, view));
  ctx.stroke();
  ctx.fillStyle = "rgba(241, 245, 249, 0.8)";
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let h = 0; h <= 12; h += 4) {
    const y = yOfCaveH(h, view);
    ctx.beginPath();
    ctx.moveTo(staffX - 4, y);
    ctx.lineTo(staffX + 5, y);
    ctx.stroke();
    ctx.fillText(`h ${h}`, staffX + 7, y);
  }
  ctx.restore();
}

function drawCrate(ctx, x, y, mass, ghost = false) {
  const { w, h } = crateSize(mass);
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.4;
  drawContactShadow(ctx, x, y + 3, w * 0.42, 3.4);
  isolateHero(ctx, () => {
    ctx.beginPath();
    ctx.rect(x - w / 2, y - h, w, h);
    ctx.fillStyle = "#f97316";
    ctx.fill();
    strokeHeroContour(ctx);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - w / 2, y - h, 6, 6);
    ctx.fillRect(x + w / 2 - 6, y - h, 6, 6);
    ctx.fillRect(x - w / 2, y - 6, 6, 6);
    ctx.fillRect(x + w / 2 - 6, y - 6, 6, 6);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 8, y - h + 8);
    ctx.lineTo(x + w / 2 - 8, y - 8);
    ctx.moveTo(x + w / 2 - 8, y - h + 8);
    ctx.lineTo(x - w / 2 + 8, y - 8);
    ctx.stroke();
  });
  ctx.fillStyle = ghost ? "#e2e8f0" : "#fff7ed";
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`m = ${Math.round(mass)} kg`, x, y - h / 2);
  ctx.restore();
}

function drawHoist(ctx, view, crateX, crateTop) {
  const yRail = Math.max(view.cssH * 0.175, 62);
  ctx.fillStyle = "#334155";
  ctx.fillRect(HUD_SAFE_X, yRail, view.cssW - HUD_SAFE_X - 8, 6);
  ctx.strokeStyle = SCENERY;
  ctx.lineWidth = SCENERY_STROKE;
  ctx.strokeRect(HUD_SAFE_X, yRail, view.cssW - HUD_SAFE_X - 8, 6);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(crateX - 10, yRail - 4, 20, 14);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = HERO_STROKE;
  ctx.strokeRect(crateX - 10, yRail - 4, 20, 14);
  ctx.beginPath();
  ctx.moveTo(crateX, yRail + 10);
  ctx.lineTo(crateX, crateTop - 2);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function spawnDust(local, x, y) {
  local.dust = [];
  const n = 28;
  for (let i = 0; i < n; i += 1) {
    local.dust.push({
      x: x + (hash01(i + y) - 0.5) * 46,
      y: y - hash01(i * 2.2) * 22,
      vx: (hash01(i * 3.1) - 0.5) * 18,
      vy: -6 - hash01(i * 4.4) * 10,
      life: 0.7 + hash01(i * 5) * 0.5,
    });
  }
}

function stepDust(local, dt) {
  if (!local.dust?.length) return;
  for (const p of local.dust) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 18 * dt;
    p.life -= dt * 1.4;
  }
  local.dust = local.dust.filter((p) => p.life > 0).slice(0, DUST_MAX);
}

function drawDust(ctx, local) {
  if (!local.dust?.length) return;
  ctx.save();
  ctx.fillStyle = "rgba(226, 232, 240, 0.55)";
  for (const p of local.dust) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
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
    dust: [],
  };

  function cratePose(view, h) {
    const plat = platformAt(h);
    const x = (view.cssW * (plat.x0 + plat.x1)) / 2;
    const y = yOfCaveH(h, view);
    return { x, y };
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
      const h = (FLOOR - py / view.cssH) / 0.045;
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
      const hz = peHorizonOf(live.g);
      const size = crateSize(live.mass);

      if (local.hoist < 1) {
        if (!local.dust?.length) spawnDust(local, crateX, crateY);
        stepDust(local, frame.dt || 0.016);
      } else if (local.dust?.length) {
        stepDust(local, frame.dt || 0.016);
      }

      const skyOpts = peLayerOpts(view, crateX, PE_LAYER.SKY);
      const midOpts = peLayerOpts(view, crateX, PE_LAYER.MID);
      withCachedLayer(
        ctx,
        view,
        cache,
        "far",
        { ...skyOpts, extraPx: OVERSCAN_PX, key: `cave-far-${hz.family}` },
        (bctx) => drawFar(bctx, view, hz),
      );
      withCachedLayer(
        ctx,
        view,
        cache,
        "mid",
        { ...midOpts, extraPx: OVERSCAN_PX, saturate: 0.8, key: `cave-mid-${hz.family}` },
        (bctx) => drawMid(bctx, view, hz),
      );
      drawFloor(ctx, view, hz);
      drawPlatforms(ctx, view);
      drawBandTint(ctx, view, yH, y0, ug);
      local.hrefHit = drawHrefLine(ctx, view, y0, `h₀ = ${live.href.toFixed(1)} m  (U_g = 0)`);
      drawHoist(ctx, view, crateX, crateY - size.h);
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = "rgba(226, 232, 240, 0.7)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(crateX, crateY);
      ctx.lineTo(crateX, y0);
      ctx.stroke();
      ctx.restore();
      if (local.compare) {
        const ghost = cratePose(view, local.hA);
        drawCrate(ctx, ghost.x, ghost.y, live.mass, true);
        const ugA = gravitationalPE(live.mass, live.g, local.hA, live.href);
        const ugB = ug;
        drawPill(ctx, ghost.x, ghost.y - 36, `A  U_g = ${formatEnergy(ugA)}`, { dark: true, align: "center" });
        drawPill(ctx, crateX, crateY - size.h - 16, `B  U_g = ${formatEnergy(ugB)}`, { dark: true, align: "center" });
        drawPill(ctx, HUD_SAFE_X + 12, HUD_SAFE_Y + 8, `ΔU_g = ${formatEnergy(ugB - ugA)}`, { dark: false });
      }
      drawCrate(ctx, crateX, crateY, live.mass);
      drawDust(ctx, local);
      const dimX = Math.min(view.cssW * 0.88, crateX + 48);
      drawDimLine(ctx, dimX, y0, yH, `h − h₀ = ${formatSigned(h - live.href, "m")}`);
      drawPill(ctx, dimX + 8, (y0 + yH) / 2 + 18, `U_g = ${formatEnergy(ug)}`, { dark: ug >= 0 });
      drawPill(ctx, crateX, crateY - size.h - 18, `h = ${formatUnsigned(h, "m")}`, { dark: true, align: "center" });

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
      void CONTACT_SHADOW;
    },
  };
}
