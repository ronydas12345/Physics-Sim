/**
 * Dam scenario: gravitational PE of a highlighted water parcel.
 * Physics stays in lib/potential.js. No turbines or fluid dynamics.
 */

import { DAM_MASS, gravitationalPE } from "../../../lib/potential.js";
import {
  HERO_INK,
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
import { damExplain } from "./sync.js";

function yOfDamH(h, view) {
  const top = view.cssH * 0.22;
  const bot = view.cssH * 0.84;
  return bot - (h / 30) * (bot - top);
}

function parcelSize(mass) {
  const t = Math.min(1, Math.max(0, (mass - DAM_MASS.min) / (DAM_MASS.max - DAM_MASS.min)));
  return { w: 64 + t * 48, h: 32 + t * 28 };
}

export function createDamScene() {
  const cache = createParallaxCache();
  const local = {
    wave: 0,
    pin: null,
    feedback: "",
    ok: false,
  };

  function drawFar(ctx, view) {
    const { cssW, cssH } = view;
    const sky = ctx.createLinearGradient(0, 0, 0, cssH * 0.5);
    sky.addColorStop(0, "#7eb6e2");
    sky.addColorStop(1, "#cfe4f5");
    ctx.fillStyle = sky;
    ctx.fillRect(-40, 0, cssW + 80, cssH);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.ellipse(cssW * 0.22, cssH * 0.12, 50, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cssW * 0.7, cssH * 0.1, 40, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#93a8ba";
    ctx.beginPath();
    ctx.moveTo(-20, cssH * 0.46);
    ctx.lineTo(cssW * 0.18, cssH * 0.18);
    ctx.lineTo(cssW * 0.34, cssH * 0.4);
    ctx.lineTo(cssW * 0.52, cssH * 0.16);
    ctx.lineTo(cssW * 0.7, cssH * 0.38);
    ctx.lineTo(cssW + 20, cssH * 0.22);
    ctx.lineTo(cssW + 20, cssH);
    ctx.lineTo(-20, cssH);
    ctx.fill();
    ctx.fillStyle = "#6c8772";
    ctx.beginPath();
    ctx.moveTo(-20, cssH * 0.58);
    ctx.quadraticCurveTo(cssW * 0.3, cssH * 0.42, cssW * 0.55, cssH * 0.5);
    ctx.quadraticCurveTo(cssW * 0.8, cssH * 0.4, cssW + 20, cssH * 0.48);
    ctx.lineTo(cssW + 20, cssH);
    ctx.lineTo(-20, cssH);
    ctx.fill();
  }

  function drawMid(ctx, view) {
    const { cssW, cssH } = view;
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.moveTo(0, cssH * 0.5);
    ctx.lineTo(cssW * 0.18, cssH * 0.32);
    ctx.lineTo(cssW * 0.22, cssH * 0.84);
    ctx.lineTo(0, cssH * 0.84);
    ctx.fill();
    ctx.strokeStyle = SCENERY;
    ctx.lineWidth = SCENERY_STROKE;
    ctx.stroke();
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(cssW * 0.72, cssH * 0.4);
    ctx.lineTo(cssW, cssH * 0.34);
    ctx.lineTo(cssW, cssH * 0.84);
    ctx.lineTo(cssW * 0.68, cssH * 0.84);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2f4f32";
    for (let i = 0; i < 8; i += 1) {
      const x = 16 + i * 22;
      ctx.beginPath();
      ctx.moveTo(x, cssH * 0.5);
      ctx.lineTo(x - 6, cssH * 0.4);
      ctx.lineTo(x + 6, cssH * 0.4);
      ctx.fill();
    }
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(cssW * 0.08, cssH * 0.46, 22, 18);
    ctx.strokeRect(cssW * 0.08, cssH * 0.46, 22, 18);
  }

  function drawDam(ctx, view) {
    const x0 = view.cssW * 0.54;
    const x1 = view.cssW * 0.68;
    const yTop = view.cssH * 0.22;
    const yBot = view.cssH * 0.84;
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.moveTo(x0, yTop);
    ctx.lineTo(x0, yBot);
    ctx.lineTo(x1, yBot);
    ctx.lineTo(x1 - 18, yTop);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(x0 + 8, yTop);
    ctx.lineTo(x1 - 18, yTop);
    ctx.lineTo(x1, yBot);
    ctx.lineTo(x0 + 28, yBot);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1e242b";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "rgba(30, 36, 43, 0.25)";
    ctx.lineWidth = 1;
    for (let y = yTop + 18; y < yBot; y += 18) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1 - 8, y);
      ctx.stroke();
    }
    ctx.fillStyle = "#64748b";
    ctx.fillRect(x0 - 6, yTop - 8, x1 - x0 + 4, 8);
    ctx.strokeStyle = "#1e242b";
    ctx.strokeRect(x0 - 6, yTop - 8, x1 - x0 + 4, 8);
    ctx.fillStyle = "#eab308";
    ctx.fillRect(x0 + 8, yTop - 16, 3, 8);
    ctx.fillRect(x1 - 28, yTop - 16, 3, 8);
    ctx.fillStyle = "#334155";
    ctx.fillRect(x0 + 4, yBot - 16, 18, 16);
    ctx.strokeRect(x0 + 4, yBot - 16, 18, 16);
    ctx.fillStyle = "#5c4938";
    ctx.fillRect(x1, yBot, view.cssW - x1, view.cssH - yBot);
    ctx.fillStyle = "#0369a1";
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x1, yBot - 8, view.cssW - x1, 8);
    ctx.globalAlpha = 1;
    const gaugeX = view.cssW * 0.53;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(gaugeX, yOfDamH(30, view));
    ctx.lineTo(gaugeX, yOfDamH(0, view));
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 10px IBM Plex Mono, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let h = 0; h <= 30; h += 5) {
      const y = yOfDamH(h, view);
      ctx.beginPath();
      ctx.moveTo(gaugeX - 5, y);
      ctx.lineTo(gaugeX + 4, y);
      ctx.stroke();
      ctx.fillText(`${h}`, gaugeX - 8, y);
    }
  }

  return {
    id: "dam",
    local,
    yOfDamH,
    hitTest(view, px, py, live) {
      const hrefY = yOfDamH(live.href, view);
      const tabX = Math.max(HUD_SAFE_X + 12, view.cssW * 0.3);
      if (hitRect(px, py, { x: tabX, y: hrefY - 11, w: 132, h: 22 })) return { type: "href" };
      const size = parcelSize(live.mass);
      const cx = view.cssW * 0.28;
      const cy = yOfDamH(live.displayHeight, view);
      if (hitRect(px, py, { x: cx - size.w / 2, y: cy - size.h / 2, w: size.w, h: size.h })) return { type: "parcel" };
      return null;
    },
    hrefFromY(view, py) {
      const top = view.cssH * 0.22;
      const bot = view.cssH * 0.84;
      const h = ((bot - py) / (bot - top)) * 30;
      return Math.max(0, Math.min(30, h));
    },
    heightFromY(view, py) {
      return this.hrefFromY(view, py);
    },
    tick(dt) {
      local.wave += dt;
    },
    pinConfig(live) {
      local.pin = { mass: live.mass, h: live.displayHeight, href: live.href };
    },
    draw(ctx, view, frame) {
      const live = frame.live;
      const h = live.displayHeight;
      const ug = gravitationalPE(live.mass, live.g, h, live.href);
      const yH = yOfDamH(h, view);
      const y0 = yOfDamH(live.href, view);
      const surface = Math.min(30, h + 4);
      const ySurf = yOfDamH(surface, view);
      const damX = view.cssW * 0.54;

      withCachedLayer(ctx, view, cache, "far", { blur: 1.2, key: "dam-far" }, (bctx) => drawFar(bctx, view));
      withCachedLayer(ctx, view, cache, "mid", { blur: 0.4, saturate: 0.8, key: "dam-mid" }, (bctx) => drawMid(bctx, view));
      drawDam(ctx, view);

      const water = ctx.createLinearGradient(0, ySurf, 0, view.cssH * 0.84);
      water.addColorStop(0, "#0284c7");
      water.addColorStop(1, "#1e3a8a");
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = water;
      ctx.beginPath();
      ctx.moveTo(view.cssW * 0.04, view.cssH * 0.84);
      ctx.lineTo(view.cssW * 0.04, ySurf);
      const amp = 2;
      for (let x = view.cssW * 0.04; x <= damX; x += 8) {
        ctx.lineTo(x, ySurf + Math.sin(x * 0.08 + local.wave * 2) * amp);
      }
      ctx.lineTo(damX, view.cssH * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = view.cssW * 0.04; x <= damX; x += 8) {
        const y = ySurf + Math.sin(x * 0.08 + local.wave * 2) * amp;
        if (x === view.cssW * 0.04) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      drawBandTint(ctx, view, yH, y0, ug);
      drawHrefLine(ctx, view, y0, `h₀ = ${live.href.toFixed(1)} m  (U_g = 0)`);

      const size = parcelSize(live.mass);
      const cx = view.cssW * 0.28;
      isolateHero(ctx, () => {
        ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(cx - size.w / 2, yH - size.h / 2, size.w, size.h);
        ctx.strokeRect(cx - size.w / 2, yH - size.h / 2, size.w, size.h);
        ctx.setLineDash([]);
        const tick = 6;
        [
          [cx - size.w / 2, yH - size.h / 2],
          [cx + size.w / 2, yH - size.h / 2],
          [cx - size.w / 2, yH + size.h / 2],
          [cx + size.w / 2, yH + size.h / 2],
        ].forEach(([x, y]) => {
          ctx.beginPath();
          ctx.moveTo(x - tick, y);
          ctx.lineTo(x + tick, y);
          ctx.moveTo(x, y - tick);
          ctx.lineTo(x, y + tick);
          ctx.stroke();
        });
      });
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(cx, yH, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 11px Figtree, sans-serif";
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.fillText("⊕", cx, yH - 10);
      drawPill(ctx, cx, yH + size.h / 2 + 14, `m = ${Math.round(live.mass).toLocaleString()} kg, h = ${h.toFixed(1)} m`, {
        dark: true,
        align: "center",
      });

      if (local.pin) {
        const py = yOfDamH(local.pin.h, view);
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = "#e2e8f0";
        ctx.setLineDash([4, 3]);
        const ps = parcelSize(local.pin.mass);
        ctx.strokeRect(cx - ps.w / 2, py - ps.h / 2, ps.w, ps.h);
        ctx.restore();
        const ugA = gravitationalPE(local.pin.mass, live.g, local.pin.h, live.href);
        drawPill(ctx, cx, py - 28, `A  ${formatEnergy(ugA)}`, { dark: true, align: "center" });
        drawPill(ctx, HUD_SAFE_X + 12, HUD_SAFE_Y + 8, `ΔU_g = ${formatEnergy(ug - ugA)}`, { dark: false });
      }

      const dimX = Math.min(damX - 40, cx + size.w / 2 + 30);
      drawDimLine(ctx, dimX, y0, yH, `h − h₀ = ${formatSigned(h - live.href, "m")}`);
      drawPill(ctx, dimX + 8, (y0 + yH) / 2 + 20, `U_g = ${formatEnergy(ug)}`, { dark: true });

      drawTelemetryCard(ctx, "Live physics · Dam", [
        { text: `U_g = mg(h − h₀)` },
        { text: `m = ${Math.round(live.mass).toLocaleString()} kg` },
        { text: `h = ${formatUnsigned(h, "m")}` },
        { text: `h₀ = ${formatUnsigned(live.href, "m")}` },
        { text: `g = ${formatUnsigned(live.g, "m/s²")}` },
        { text: `U_g = ${formatEnergy(ug)}`, color: "#0369a1" },
        { text: damExplain({ ...live, Ug: ug }) },
      ]);
      drawObjectiveCard(
        ctx,
        view,
        "Objective · Reservoir parcel",
        "U_g of the highlighted water mass depends on m and (h − h₀) relative to the river datum. No turbines — stored gravitational energy only.",
        frame.challengeText || "Configure the parcel to store 2.45 MJ relative to the river base.",
      );
      drawFeedback(ctx, view, local.feedback || frame.feedback, local.ok || frame.ok);
    },
  };
}
