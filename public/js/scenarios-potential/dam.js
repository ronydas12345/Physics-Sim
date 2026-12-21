/**
 * Dam scenario: gravitational PE of a highlighted water parcel.
 * Physics stays in lib/potential.js. No turbines or fluid dynamics.
 */

import { DAM_MASS, gravitationalPE } from "../../../lib/potential.js";
import { OVERSCAN_PX, bleedX, fillBleed } from "../scenarios/layers.js";
import { drawPlanetHorizon } from "../scenarios/planet-horizon.js";
import {
  AMBER,
  HERO_INK,
  HERO_STROKE,
  HUD_SAFE_X,
  HUD_SAFE_Y,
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
  paint,
  peHorizonOf,
  peLayerOpts,
  roundRect,
  supportsLiquidWater,
  waterPalette,
  withCachedLayer,
} from "./draw.js";
import { damExplain } from "./sync.js";

export const DAM_LAYER = Object.freeze({
  SKY: 0.15,
  MID: 0.38,
});

const HREF_TAB_W = 132;
const LEFT_CONTACT = Object.freeze([
  Object.freeze({ yf: 0.2, xf: 0.1 }),
  Object.freeze({ yf: 0.3, xf: 0.168 }),
  Object.freeze({ yf: 0.42, xf: 0.152 }),
  Object.freeze({ yf: 0.62, xf: 0.118 }),
  Object.freeze({ yf: 0.84, xf: 0.06 }),
]);

function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function yOfDamH(h, view) {
  const top = view.cssH * 0.22;
  const bot = view.cssH * 0.84;
  return bot - (h / 30) * (bot - top);
}

function parcelSize(mass) {
  const t = Math.min(1, Math.max(0, (mass - DAM_MASS.min) / (DAM_MASS.max - DAM_MASS.min)));
  return { w: 64 + t * 48, h: 32 + t * 28 };
}

function damGeom(view) {
  const { cssW, cssH } = view;
  const yCrest = cssH * 0.22;
  const yBedrock = cssH * 0.84;
  const crestL = cssW * 0.538;
  const crestR = cssW * 0.628;
  const baseL = cssW * 0.505;
  const baseR = cssW * 0.762;
  return {
    cssW,
    cssH,
    yCrest,
    yBedrock,
    crestL,
    crestR,
    baseL,
    baseR,
    xDamLeft: crestL,
    gaugeX: crestL - 16,
  };
}

function lerpFace(geom, y, a, b) {
  const t = (y - geom.yCrest) / (geom.yBedrock - geom.yCrest);
  const u = Math.max(0, Math.min(1, t));
  return a + (b - a) * u;
}

function upstreamX(geom, y) {
  return lerpFace(geom, y, geom.crestL, geom.baseL);
}

function downstreamX(geom, y) {
  return lerpFace(geom, y, geom.crestR, geom.baseR);
}

function leftFaceX(view, y) {
  const yf = y / view.cssH;
  const pts = LEFT_CONTACT;
  if (yf <= pts[0].yf) return pts[0].xf * view.cssW;
  for (let i = 1; i < pts.length; i += 1) {
    if (yf <= pts[i].yf) {
      const a = pts[i - 1];
      const b = pts[i];
      const t = (yf - a.yf) / Math.max(1e-6, b.yf - a.yf);
      return (a.xf + (b.xf - a.xf) * t) * view.cssW;
    }
  }
  return pts[pts.length - 1].xf * view.cssW;
}

function hrefTabX(view, geom) {
  return Math.max(HUD_SAFE_X + 12, Math.min(geom.baseL - HREF_TAB_W - 14, view.cssW * 0.24));
}

function surfaceYAt(x, ySurf, wave) {
  return ySurf + Math.sin(x * 0.07 + wave * 2.1) * 2.2 + Math.sin(x * 0.191 + wave * 1.15) * 0.65;
}

function reservoirPath(ctx, view, geom, ySurf, wave) {
  const y0 = geom.yBedrock;
  const xL0 = leftFaceX(view, y0);
  const xR0 = upstreamX(geom, y0);
  ctx.beginPath();
  ctx.moveTo(xL0, y0);
  const steps = 10;
  for (let i = 1; i <= steps; i += 1) {
    const y = y0 - ((y0 - ySurf) * i) / steps;
    ctx.lineTo(leftFaceX(view, y), y);
  }
  const xLeftSurf = leftFaceX(view, ySurf);
  const xRightSurf = upstreamX(geom, ySurf);
  for (let x = xLeftSurf; x <= xRightSurf; x += 7) {
    ctx.lineTo(x, surfaceYAt(x, ySurf, wave));
  }
  ctx.lineTo(xRightSurf, surfaceYAt(xRightSurf, ySurf, wave));
  for (let i = 1; i <= steps; i += 1) {
    const y = ySurf + ((y0 - ySurf) * i) / steps;
    ctx.lineTo(upstreamX(geom, y), y);
  }
  ctx.lineTo(xR0, y0);
  ctx.closePath();
}

function drawCumulus(ctx, x, y, s) {
  ctx.save();
  ctx.fillStyle = "rgba(241, 245, 249, 0.55)";
  ctx.beginPath();
  ctx.ellipse(x, y, s * 1.15, s * 0.42, -0.08, 0, Math.PI * 2);
  ctx.ellipse(x - s * 0.7, y + s * 0.06, s * 0.7, s * 0.32, 0.12, 0, Math.PI * 2);
  ctx.ellipse(x + s * 0.65, y + s * 0.08, s * 0.62, s * 0.28, -0.16, 0, Math.PI * 2);
  ctx.ellipse(x - s * 0.15, y - s * 0.18, s * 0.48, s * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = "rgba(248, 250, 252, 0.9)";
  ctx.beginPath();
  ctx.ellipse(x - s * 0.2, y - s * 0.12, s * 0.55, s * 0.18, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRidge(ctx, view, baseY, peaks, fill) {
  const { x0, x1 } = bleedX(view);
  ctx.beginPath();
  ctx.moveTo(x0, baseY);
  for (const [xf, yf] of peaks) ctx.lineTo(view.cssW * xf, view.cssH * yf);
  ctx.lineTo(x1, baseY);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = fill === "#64748b" ? "#64748b" : "#475569";
  ctx.lineWidth = SCENERY_STROKE;
  ctx.stroke();
}

function drawFar(ctx, view, hz) {
  const { cssH } = view;
  const sky = ctx.createLinearGradient(0, 0, 0, cssH * 0.5);
  if (hz.family === "airless") {
    sky.addColorStop(0, "#060913");
    sky.addColorStop(1, "#111827");
  } else if (hz.family === "mars") {
    sky.addColorStop(0, "#7c2d12");
    sky.addColorStop(0.55, "#c2410c");
    sky.addColorStop(1, "#9a3412");
  } else if (hz.family === "jupiter") {
    sky.addColorStop(0, "#1e293b");
    sky.addColorStop(0.4, "#78350f");
    sky.addColorStop(1, "#cbd5e1");
  } else {
    sky.addColorStop(0, "#7eb6e2");
    sky.addColorStop(1, "#cfe4f5");
  }
  ctx.fillStyle = sky;
  fillBleed(ctx, view, 0, cssH);
  if (hz.family === "airless") {
    ctx.save();
    ctx.fillStyle = "#f8fafc";
    const { x0, x1 } = bleedX(view);
    for (let i = 0; i < 48; i += 1) {
      const x = x0 + hash01(i * 8.2) * (x1 - x0);
      const y = 6 + hash01(i * 3.1) * cssH * 0.32;
      ctx.globalAlpha = 0.2 + hash01(i * 2.4) * 0.55;
      ctx.beginPath();
      ctx.arc(x, y, 0.45 + hash01(i) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (hz.family === "earth") {
    drawCumulus(ctx, view.cssW * 0.2, cssH * 0.11, 38);
    drawCumulus(ctx, view.cssW * 0.48, cssH * 0.08, 28);
    drawCumulus(ctx, view.cssW * 0.74, cssH * 0.13, 34);
  }
  if (hz.family !== "earth") {
    drawPlanetHorizon(ctx, view, { planetId: hz.planetId, horizonY: cssH * 0.32, extraPx: OVERSCAN_PX });
  }
  const ridgeFill = hz.family === "mars" ? "#9a3412" : hz.family === "airless" ? "#64748b" : hz.family === "jupiter" ? "#64748b" : "#64748b";
  drawRidge(
    ctx,
    view,
    cssH * 0.44,
    [
      [0.02, 0.36],
      [0.14, 0.24],
      [0.28, 0.4],
      [0.46, 0.22],
      [0.62, 0.37],
      [0.8, 0.2],
      [0.96, 0.34],
    ],
    ridgeFill,
  );
  drawRidge(
    ctx,
    view,
    cssH * 0.48,
    [
      [0.0, 0.42],
      [0.18, 0.33],
      [0.34, 0.45],
      [0.55, 0.31],
      [0.72, 0.43],
      [1.0, 0.36],
    ],
    hz.family === "mars" ? "#7c2d12" : hz.family === "jupiter" ? "#7dd3fc" : "#475569",
  );
}

function drawFir(ctx, x, baseY, h, fill) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.2)";
  ctx.beginPath();
  ctx.ellipse(x, baseY + 1.4, h * 0.22, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fill;
  const layers = 3 + (hash01(x * 0.13) > 0.55 ? 1 : 0);
  for (let i = 0; i < layers; i += 1) {
    const top = baseY - h + i * (h * 0.2);
    const hw = h * (0.16 + i * 0.09);
    const hh = h * (0.42 - i * 0.02);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - hw, top + hh);
    ctx.lineTo(x + hw, top + hh);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#24352a";
  ctx.fillRect(x - 1.15, baseY - h * 0.1, 2.3, h * 0.1);
  ctx.restore();
}

function drawMid(ctx, view, hz) {
  const { cssW, cssH } = view;
  if (hz.family !== "earth") {
    ctx.fillStyle = hz.family === "mars" ? "#9a3412" : hz.family === "jupiter" ? "#475569" : "#334155";
    ctx.beginPath();
    ctx.moveTo(bleedX(view).x0, cssH * 0.4);
    ctx.lineTo(cssW * 0.16, cssH * 0.3);
    ctx.lineTo(cssW * 0.2, cssH * 0.38);
    ctx.lineTo(cssW * 0.08, cssH * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cssW * 0.78, cssH * 0.38);
    ctx.lineTo(cssW, cssH * 0.3);
    ctx.lineTo(bleedX(view).x1, cssH * 0.4);
    ctx.lineTo(cssW * 0.74, cssH * 0.4);
    ctx.closePath();
    ctx.fill();
    return;
  }
  ctx.fillStyle = "#3f4c3d";
  ctx.beginPath();
  ctx.moveTo(bleedX(view).x0, cssH * 0.4);
  ctx.lineTo(cssW * 0.16, cssH * 0.3);
  ctx.lineTo(cssW * 0.2, cssH * 0.38);
  ctx.lineTo(cssW * 0.08, cssH * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cssW * 0.78, cssH * 0.38);
  ctx.lineTo(cssW, cssH * 0.3);
  ctx.lineTo(bleedX(view).x1, cssH * 0.4);
  ctx.lineTo(cssW * 0.74, cssH * 0.4);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 11; i += 1) {
    const x = cssW * 0.02 + i * 18 + hash01(i + 3) * 8;
    const h = 22 + hash01(i * 1.7) * 18;
    const fill = i % 2 === 0 ? "#2f4838" : "#3f5e4a";
    drawFir(ctx, x, cssH * 0.335 + hash01(i * 0.4) * 10, h, fill);
  }
  for (let i = 0; i < 7; i += 1) {
    const x = cssW * 0.78 + i * 22 + hash01(i + 11) * 7;
    const h = 20 + hash01(i * 2.1) * 16;
    drawFir(ctx, x, cssH * 0.345 + hash01(i) * 8, h, i % 2 ? "#2f4838" : "#3f5e4a");
  }
}

function earthWater() {
  return { top: "#0284c7", mid: "#0369a1", deep: "#0f294a", lip: "#bae6fd", poolTop: "#38bdf8", poolBot: "#0f766e" };
}

function waterFor(hz) {
  return hz.family === "earth" ? earthWater() : waterPalette(hz);
}

function drawGround(ctx, view, geom, hz) {
  const { x0, x1 } = bleedX(view);
  const y0 = geom.yBedrock;
  const h = view.cssH - y0;
  const soil = hz.family === "mars" ? "#9a3412" : hz.family === "jupiter" ? "#78350f" : hz.family === "airless" ? "#475569" : "#5c6b54";
  ctx.fillStyle = soil;
  ctx.fillRect(x0, y0, geom.baseR - x0, h);
  const dirt = ctx.createLinearGradient(geom.baseR - 28, 0, x1, 0);
  dirt.addColorStop(0, soil);
  dirt.addColorStop(0.14, hz.family === "earth" ? "#5c4938" : hz.family === "mars" ? "#7c2d12" : "#334155");
  dirt.addColorStop(1, hz.family === "earth" ? "#3f3126" : "#1e293b");
  ctx.fillStyle = dirt;
  ctx.fillRect(geom.baseR - 28, y0, x1 - (geom.baseR - 28), h);
  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.28)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(geom.baseR, y0);
  ctx.lineTo(geom.baseR + 10, y0 + h);
  ctx.stroke();
  ctx.restore();
}

function drawLeftAbutment(ctx, view, geom, hz) {
  const { x0 } = bleedX(view);
  ctx.beginPath();
  ctx.moveTo(x0, view.cssH * 0.28);
  for (const p of LEFT_CONTACT) ctx.lineTo(view.cssW * p.xf, view.cssH * p.yf);
  ctx.lineTo(x0, geom.yBedrock);
  ctx.closePath();
  ctx.fillStyle = hz.family === "mars" ? "#a34828" : hz.family === "jupiter" ? "#92400e" : hz.family === "airless" ? "#64748b" : "#5b6a78";
  ctx.fill();
  ctx.strokeStyle = SCENERY;
  ctx.lineWidth = SCENERY_STROKE;
  ctx.stroke();
  ctx.fillStyle = hz.family === "mars" ? "#7c2d12" : "#475569";
  ctx.beginPath();
  ctx.moveTo(x0, view.cssH * 0.34);
  ctx.lineTo(view.cssW * 0.09, view.cssH * 0.32);
  ctx.lineTo(view.cssW * 0.06, geom.yBedrock);
  ctx.lineTo(x0, geom.yBedrock);
  ctx.fill();
}

function drawRightValley(ctx, view, geom, hz) {
  const { x1 } = bleedX(view);
  ctx.beginPath();
  ctx.moveTo(geom.baseR - 6, geom.yBedrock);
  ctx.lineTo(geom.crestR + 36, view.cssH * 0.4);
  ctx.lineTo(view.cssW * 0.92, view.cssH * 0.34);
  ctx.lineTo(x1, view.cssH * 0.38);
  ctx.lineTo(x1, geom.yBedrock);
  ctx.closePath();
  ctx.fillStyle = hz.family === "mars" ? "#9a3412" : hz.family === "jupiter" ? "#78350f" : hz.family === "airless" ? "#334155" : "#6b5a48";
  ctx.fill();
  ctx.strokeStyle = SCENERY;
  ctx.lineWidth = SCENERY_STROKE;
  ctx.stroke();
}

function damBodyPath(ctx, geom) {
  ctx.beginPath();
  ctx.moveTo(geom.crestL, geom.yCrest);
  ctx.lineTo(geom.baseL, geom.yBedrock);
  ctx.lineTo(geom.baseR, geom.yBedrock);
  ctx.lineTo(geom.crestR, geom.yCrest);
  ctx.closePath();
}

function drawDam(ctx, geom) {
  damBodyPath(ctx, geom);
  ctx.fillStyle = "#94a3b8";
  ctx.fill();

  ctx.save();
  damBodyPath(ctx, geom);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo((geom.crestL + geom.crestR) / 2, geom.yCrest);
  ctx.lineTo(geom.crestR, geom.yCrest);
  ctx.lineTo(geom.baseR, geom.yBedrock);
  ctx.lineTo((geom.baseL + geom.baseR) * 0.42, geom.yBedrock);
  ctx.closePath();
  ctx.fillStyle = "#64748b";
  ctx.fill();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.22)";
  ctx.lineWidth = 1;
  for (let y = geom.yCrest + 16; y < geom.yBedrock - 8; y += 17) {
    ctx.beginPath();
    ctx.moveTo(upstreamX(geom, y) + 1, y);
    ctx.lineTo(downstreamX(geom, y) - 6, y);
    ctx.stroke();
  }
  ctx.restore();

  damBodyPath(ctx, geom);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = HERO_STROKE;
  ctx.lineJoin = "round";
  ctx.stroke();

  const deckL = geom.crestL - 12;
  const deckR = geom.crestR + 16;
  const deckY = geom.yCrest - 11;
  roundRect(ctx, deckL, deckY, deckR - deckL, 12, 2);
  paint(ctx, "#334155", HERO_INK, HERO_STROKE);
  ctx.fillStyle = "#475569";
  ctx.fillRect(deckL + 3, deckY - 7, deckR - deckL - 6, 7);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(deckL + 3, deckY - 7, deckR - deckL - 6, 7);

  ctx.save();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(deckL + 6, deckY - 7);
  ctx.lineTo(deckR - 6, deckY - 7);
  ctx.stroke();
  for (let x = deckL + 10; x < deckR - 8; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, deckY - 1);
    ctx.lineTo(x, deckY - 7);
    ctx.stroke();
  }
  ctx.restore();

  const pierW = 5;
  const span = (deckR - deckL - 28) / 3;
  for (let i = 0; i < 2; i += 1) {
    const x = deckL + 18 + (i + 1) * span;
    ctx.fillStyle = "#475569";
    ctx.fillRect(x, deckY - 5, pierW, 16);
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, deckY - 5, pierW, 16);
  }

  function beacon(x) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - 2.2, deckY - 18, 4.4, 12);
    ctx.beginPath();
    ctx.arc(x, deckY - 20, 3.1, 0, Math.PI * 2);
    ctx.fillStyle = AMBER;
    ctx.fill();
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  beacon(deckL + 14);
  beacon(deckR - 14);

  const intakeY = geom.yBedrock - 34;
  const intakeX = upstreamX(geom, intakeY) + 14;
  ctx.save();
  ctx.fillStyle = "#0f172a";
  roundRect(ctx, intakeX, intakeY, 22, 18, 4);
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(intakeX + 11, intakeY + 9, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTailrace(ctx, view, geom, pal) {
  const x0 = geom.baseR - 4;
  const x1 = Math.min(view.cssW - 8, geom.baseR + view.cssW * 0.16);
  const yTop = geom.yBedrock - 11;
  const yBot = geom.yBedrock + 3;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, geom.yBedrock);
  ctx.lineTo(x0 + 8, yTop);
  ctx.quadraticCurveTo((x0 + x1) / 2, yTop - 3, x1, yTop + 2);
  ctx.lineTo(x1, yBot);
  ctx.lineTo(x0, yBot);
  ctx.closePath();
  const pool = ctx.createLinearGradient(0, yTop, 0, yBot);
  pool.addColorStop(0, pal.poolTop);
  pool.addColorStop(1, pal.poolBot);
  ctx.fillStyle = pool;
  ctx.fill();
  ctx.strokeStyle = pal.lip;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(248, 250, 252, 0.55)";
  for (let i = 0; i < 7; i += 1) {
    const x = x0 + 10 + i * ((x1 - x0 - 18) / 6);
    ctx.beginPath();
    ctx.ellipse(x, yTop + 3 + (i % 3), 2.4, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function basinWallPath(ctx, view, geom, yTop, yBot) {
  const steps = 12;
  ctx.beginPath();
  ctx.moveTo(leftFaceX(view, yTop), yTop);
  for (let i = 1; i <= steps; i += 1) {
    const y = yTop + ((yBot - yTop) * i) / steps;
    ctx.lineTo(leftFaceX(view, y), y);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const y = yTop + ((yBot - yTop) * i) / steps;
    ctx.lineTo(upstreamX(geom, y), y);
  }
  ctx.closePath();
}

function drawHazardStripes(ctx, y, bandH) {
  if (bandH < 5) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-4000, y, 8000, bandH);
  ctx.clip();
  ctx.fillStyle = "#111827";
  ctx.fill();
  ctx.fillStyle = "#facc15";
  const pitch = bandH;
  for (let x = -480; x < 1600; x += pitch * 2) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + pitch, y);
    ctx.lineTo(x + pitch + bandH, y + bandH);
    ctx.lineTo(x + bandH, y + bandH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4000, y);
  ctx.lineTo(4000, y);
  ctx.moveTo(-4000, y + bandH);
  ctx.lineTo(4000, y + bandH);
  ctx.stroke();
  ctx.restore();
}

function drawExposedBasin(ctx, view, geom, ySurf) {
  const yTop = geom.yCrest + 1;
  const yBot = Math.min(geom.yBedrock - 2, ySurf + 3);
  if (yBot - yTop < 3) return;
  ctx.save();
  basinWallPath(ctx, view, geom, yTop, yBot);
  ctx.clip();
  const slab = ctx.createLinearGradient(0, yTop, 0, yBot);
  slab.addColorStop(0, "#cbd5e1");
  slab.addColorStop(0.35, "#94a3b8");
  slab.addColorStop(1, "#64748b");
  ctx.fillStyle = slab;
  ctx.fillRect(0, yTop - 2, view.cssW, yBot - yTop + 4);

  ctx.strokeStyle = "rgba(15, 23, 42, 0.22)";
  ctx.lineWidth = 1;
  for (let y = yTop + 14; y < yBot - 4; y += 17) {
    ctx.beginPath();
    ctx.moveTo(leftFaceX(view, y), y);
    ctx.lineTo(upstreamX(geom, y), y);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(15, 23, 42, 0.32)";
  for (let y = yTop + 22; y < yBot - 10; y += 18) {
    const xL = leftFaceX(view, y) + 12;
    const xR = upstreamX(geom, y) - 10;
    for (let x = xL; x < xR; x += 15) {
      if (hash01(x * 0.17 + y * 0.09) < 0.14) continue;
      ctx.beginPath();
      ctx.arc(x, y, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = "rgba(51, 65, 85, 0.18)";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i += 1) {
    const x = view.cssW * (0.18 + i * 0.045);
    ctx.beginPath();
    ctx.moveTo(x, yTop + 8);
    ctx.lineTo(x + hash01(i + 2) * 10 - 4, yBot);
    ctx.stroke();
  }

  const wet = ctx.createLinearGradient(0, yBot - 36, 0, yBot);
  wet.addColorStop(0, "rgba(51, 65, 85, 0)");
  wet.addColorStop(1, "rgba(15, 23, 42, 0.28)");
  ctx.fillStyle = wet;
  ctx.fillRect(0, yBot - 36, view.cssW, 36);

  drawHazardStripes(ctx, yTop + 6, 16 / 3);
  ctx.restore();

  ctx.save();
  basinWallPath(ctx, view, geom, yTop, yBot);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function drawSteelCrossBeam(ctx, x0, x1, y) {
  const flange = 7;
  const web = 4;
  ctx.fillStyle = "#e2e5e9";
  ctx.fillRect(x0, y - flange, x1 - x0, flange);
  ctx.fillRect(x0, y + web, x1 - x0, flange);
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(x0, y, x1 - x0, web);
  ctx.strokeStyle = "#181c22";
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y - flange, x1 - x0, flange * 2 + web);
}

function drawHabitatDome(ctx, view, geom) {
  const xLeft = Math.min(leftFaceX(view, geom.yCrest + 6), view.cssW * 0.07);
  const xRight = geom.crestL + 8;
  const cx = (xLeft + xRight) / 2;
  const rx = (xRight - xLeft) / 2 + 20;
  const yBase = geom.yBedrock + 2;
  const apex = Math.max(view.cssH * 0.168, 58);
  const ry = Math.max(86, yBase - apex);
  const cy = yBase;
  ctx.save();
  ctx.beginPath();
  ctx.rect(bleedX(view).x0, 0, xRight - bleedX(view).x0 + 10, view.cssH);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, false);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  const glass = ctx.createLinearGradient(cx - rx * 0.15, cy - ry, cx + rx * 0.35, cy);
  glass.addColorStop(0, "rgba(226, 232, 240, 0.3)");
  glass.addColorStop(0.4, "rgba(148, 163, 184, 0.12)");
  glass.addColorStop(1, "rgba(148, 163, 184, 0.05)");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "#4b5563";
  ctx.lineWidth = 2;
  for (let i = 1; i < 9; i += 1) {
    const t = i / 9;
    const x = cx - rx + t * rx * 2;
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.quadraticCurveTo(x + (cx - x) * 0.12, cy - ry * 0.94, cx, cy - ry);
    ctx.stroke();
  }
  for (const frac of [0.32, 0.58, 0.82]) {
    const yy = cy - ry * frac;
    const half = rx * Math.sqrt(Math.max(0, 1 - frac * frac));
    ctx.beginPath();
    ctx.ellipse(cx, yy, half, Math.max(3, 6 * (1 - frac)), 0, Math.PI, 0, false);
    ctx.stroke();
  }
  const beamY = cy - ry * 0.52;
  const beamHalf = rx * Math.sqrt(Math.max(0.12, 1 - 0.52 * 0.52));
  // Large steel cross-beam spanning the glass dome.
  drawSteelCrossBeam(ctx, cx - beamHalf, cx + beamHalf, beamY);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, false);
  ctx.strokeStyle = "#e2e5e9";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = "#181c22";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(cx - rx - 8, yBase - 10, rx * 2 + 16, 12);
  ctx.strokeStyle = "#181c22";
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - rx - 8, yBase - 10, rx * 2 + 16, 12);
  ctx.restore();
}

function drawReservoir(ctx, view, geom, ySurf, wave, pal) {
  const y0 = geom.yBedrock;
  ctx.save();
  reservoirPath(ctx, view, geom, ySurf, wave);
  ctx.clip();
  const water = ctx.createLinearGradient(0, ySurf, 0, y0);
  water.addColorStop(0, pal.top);
  water.addColorStop(0.42, pal.mid);
  water.addColorStop(1, pal.deep);
  ctx.fillStyle = water;
  ctx.fillRect(0, ySurf - 6, view.cssW, y0 - ySurf + 8);
  ctx.strokeStyle = pal.lip;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1;
  const span = y0 - ySurf;
  for (let i = 0; i < 6; i += 1) {
    const y = ySurf + span * (0.12 + i * 0.13);
    const fade = 0.2 * (1 - i / 6);
    ctx.globalAlpha = fade;
    ctx.beginPath();
    const xL = leftFaceX(view, y) + 4;
    const xR = upstreamX(geom, y) - 4;
    for (let x = xL; x <= xR; x += 10) {
      const yy = y + Math.sin(x * 0.09 + wave * 1.6 + i) * (1.4 - i * 0.12);
      if (x === xL) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ySurf - 8, view.cssW, y0 - ySurf + 10);
  ctx.clip();
  reservoirPath(ctx, view, geom, ySurf, wave);
  ctx.clip();
  ctx.beginPath();
  const xLeft = leftFaceX(view, ySurf);
  const xRight = upstreamX(geom, ySurf);
  for (let x = xLeft; x <= xRight; x += 6) {
    const y = surfaceYAt(x, ySurf, wave);
    if (x === xLeft) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = pal.lip;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

function drawHaloLabel(ctx, text, x, y) {
  ctx.save();
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = "rgba(15, 23, 42, 0.78)";
  ctx.lineJoin = "round";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawElevationScale(ctx, view, geom) {
  const x = geom.gaugeX;
  ctx.save();
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, yOfDamH(30, view));
  ctx.lineTo(x, yOfDamH(0, view));
  ctx.stroke();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.35;
  ctx.stroke();
  ctx.globalAlpha = 1;
  for (let h = 0; h <= 30; h += 5) {
    const y = yOfDamH(h, view);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 4, y);
    ctx.stroke();
    if (h === 0) continue;
    drawHaloLabel(ctx, `${h}`, x - 8, y);
  }
  ctx.restore();
}

function drawParcelPill(ctx, cx, y, text) {
  ctx.save();
  ctx.font = "700 11px IBM Plex Mono, monospace";
  const w = ctx.measureText(text).width + 16;
  const px = cx - w / 2;
  roundRect(ctx, px, y - 10, w, 20, 8);
  paint(ctx, "rgba(15, 23, 42, 0.85)", "rgba(186, 230, 253, 0.35)", 1.2);
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, px + 8, y);
  ctx.restore();
}

export function createDamScene() {
  const cache = createParallaxCache();
  const local = {
    wave: 0,
    pin: null,
    feedback: "",
    ok: false,
  };

  return {
    id: "dam",
    local,
    yOfDamH,
    hitTest(view, px, py, live) {
      const geom = damGeom(view);
      const hrefY = yOfDamH(live.href, view);
      const tabX = hrefTabX(view, geom);
      if (hitRect(px, py, { x: tabX, y: hrefY - 11, w: HREF_TAB_W, h: 22 })) return { type: "href" };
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
      const yHref = yOfDamH(live.href, view);
      const surface = Math.min(30, h + 4);
      const ySurf = yOfDamH(surface, view);
      const geom = damGeom(view);
      const hz = peHorizonOf(live.g);
      const pal = waterFor(hz);
      const skyOpts = peLayerOpts(view, view.cssW * 0.28, DAM_LAYER.SKY);
      const midOpts = peLayerOpts(view, view.cssW * 0.28, DAM_LAYER.MID);

      withCachedLayer(
        ctx,
        view,
        cache,
        "far",
        { ...skyOpts, extraPx: OVERSCAN_PX, key: `dam-far-${hz.family}` },
        (bctx) => drawFar(bctx, view, hz),
      );
      withCachedLayer(
        ctx,
        view,
        cache,
        "mid",
        { ...midOpts, extraPx: OVERSCAN_PX, saturate: 0.8, key: `dam-mid-${hz.family}` },
        (bctx) => drawMid(bctx, view, hz),
      );

      drawGround(ctx, view, geom, hz);
      drawExposedBasin(ctx, view, geom, ySurf);
      drawReservoir(ctx, view, geom, ySurf, local.wave, pal);
      ctx.save();
      reservoirPath(ctx, view, geom, ySurf, local.wave);
      ctx.clip();
      drawBandTint(ctx, view, yH, yHref, ug);
      ctx.restore();
      drawLeftAbutment(ctx, view, geom, hz);
      drawRightValley(ctx, view, geom, hz);
      drawDam(ctx, geom);
      drawTailrace(ctx, view, geom, pal);
      if (!supportsLiquidWater(live.g)) drawHabitatDome(ctx, view, geom);
      drawElevationScale(ctx, view, geom);

      drawHrefLine(ctx, view, yHref, `h₀ = ${live.href.toFixed(1)} m  (U_g = 0)`, {
        tabX: hrefTabX(view, geom),
      });

      const size = parcelSize(live.mass);
      const cx = view.cssW * 0.28;
      isolateHero(ctx, () => {
        ctx.fillStyle = hz.family === "earth" ? "rgba(56, 189, 248, 0.28)" : `${pal.lip}48`;
        ctx.strokeStyle = AMBER;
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
      ctx.fillStyle = HERO_INK;
      ctx.beginPath();
      ctx.arc(cx, yH, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 11px Figtree, sans-serif";
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.fillText("⊕", cx, yH - 10);
      const pillY = Math.min(yH + size.h / 2 + 16, geom.yBedrock - 16);
      drawParcelPill(ctx, cx, pillY, `m = ${Math.round(live.mass).toLocaleString()} kg, h = ${h.toFixed(1)} m`);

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

      const dimX = Math.min(upstreamX(geom, yH) - 36, cx + size.w / 2 + 30);
      drawDimLine(ctx, dimX, yHref, yH, `h − h₀ = ${formatSigned(h - live.href, "m")}`);
      drawPill(ctx, dimX + 8, (yHref + yH) / 2 + 20, `U_g = ${formatEnergy(ug)}`, { dark: true });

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
