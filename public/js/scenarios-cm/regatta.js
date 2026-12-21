/**
 * Crew Regatta — coxswain hull + support tender reskin for Simulation 2.1.
 * Decorative only. ◆ CM is locked to snapshot().xCM and never scaled by mass.
 */

import { OVERSCAN_PX, bleedX, fillBleed, withHeroIsolation, withLayer } from "../scenarios/layers.js";
import {
  CM_LAYER,
  MID_STROKE,
  MID_STROKE_W,
  SKINS,
  createParallaxCache,
  drawActors,
  drawContactShadow,
  drawCoordinateRuler,
  drawHud,
  hash01,
  layerOpts,
  paint,
  paintCachedBackdrop,
  roundRect,
  strokeHeroContour,
  worldToX,
} from "./draw.js";
import { HERO_INK, STANCHIONS, massScale } from "./worlds.js";

const SKIN = SKINS.regatta;
const TOWERS = Object.freeze([-15, -5, 5, 15]);
const FINISH_X = 20;
const WAVE_COUNT = 12;
const WAVE_OMEGA = 1.18;
const WAVE_STEP = 12;
const BUOY_WARM = "#f97316";
const BUOY_COOL = "#f8fafc";
const CREST = "rgba(56, 189, 248, 0.22)";

const WAVE_BANDS = Object.freeze(
  Array.from({ length: WAVE_COUNT }, (_, i) => {
    const u = (i + 0.55) / (WAVE_COUNT + 0.2);
    return Object.freeze({
      t: u,
      amp: 1.5 + hash01(i * 1.7 + 2.1) * 2,
      k: 0.0155 + hash01(i * 2.4 + 5.2) * 0.013,
      phaseOffset: i * 0.37,
      jitterAmp: 0.18 + hash01(i * 3.1 + 8.4) * 0.6,
      k2: 0.036 + hash01(i * 4.9 + 1.6) * 0.02,
      omega2: 0.4 + hash01(i * 6.1 + 4.3) * 0.38,
      seed: hash01(i * 8.8 + 9.2) * Math.PI * 2,
    });
  }),
);

/** Snapshot time while the lab has a t; idle rest stays frozen so scrubbing is 1:1. */
function waveClock(snap) {
  const t = Number(snap?.time);
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(t, 1e6));
}

function drawShoreTree(ctx, x, groundY, h) {
  ctx.beginPath();
  ctx.rect(x - 1.1, groundY - h * 0.32, 2.2, h * 0.32);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, groundY - h * 0.58, h * 0.26, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoathouse(ctx, x, groundY, w) {
  const h = 16 + (w % 9);
  ctx.beginPath();
  ctx.rect(x, groundY - h, w, h);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 3, groundY - h);
  ctx.lineTo(x + w * 0.5, groundY - h - 10);
  ctx.lineTo(x + w + 3, groundY - h);
  ctx.closePath();
  ctx.fill();
}

function drawRegattaTent(ctx, x, groundY) {
  ctx.beginPath();
  ctx.moveTo(x - 15, groundY);
  ctx.lineTo(x, groundY - 18);
  ctx.lineTo(x + 15, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.rect(x - 1, groundY - 18, 2, 18);
  ctx.fill();
}

function drawSky(ctx, view, layout) {
  const g = ctx.createLinearGradient(0, 0, 0, layout.backdropBottom);
  g.addColorStop(0, "#cbd5e1");
  g.addColorStop(1, "#e2e8f0");
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, layout.backdropBottom);
  const { x0, x1 } = bleedX(view);
  const shore = layout.backdropBottom;
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = "#64748b";
  ctx.beginPath();
  ctx.moveTo(x0, shore);
  for (let x = x0; x <= x1; x += 22) {
    const hump = 10 + hash01(x * 0.04) * 16;
    ctx.lineTo(x, shore - hump);
  }
  ctx.lineTo(x1, shore);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#475569";
  ctx.globalAlpha = 0.22;
  for (let x = x0 + 18; x < x1; x += 68) {
    drawShoreTree(ctx, x, shore - 18, 14 + hash01(x * 0.07) * 10);
  }
  ctx.globalAlpha = 0.30;
  for (let x = x0 + 36; x < x1; x += 52) {
    const h = 16 + hash01(x * 0.09) * 12;
    drawShoreTree(ctx, x, shore - 6, h);
  }
  ctx.globalAlpha = 0.28;
  for (let x = x0 + 90; x < x1; x += 210) {
    if (hash01(x * 0.013) > 0.45) drawBoathouse(ctx, x, shore - 8, 28 + hash01(x * 0.02) * 14);
    else drawRegattaTent(ctx, x + 22, shore - 8);
  }
  ctx.restore();
}

function drawTimingTower(ctx, x, groundY) {
  const h = 54;
  const top = groundY - h;
  ctx.save();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.25;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeRect(x - 7.2, top + 2, 3.2, h - 2);
  ctx.strokeRect(x + 4, top + 2, 3.2, h - 2);
  for (let i = 0; i < 5; i += 1) {
    const y = top + 10 + i * 8.4;
    ctx.beginPath();
    ctx.moveTo(x - 7.2, y);
    ctx.lineTo(x + 7.2, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - 5.6, top + 10);
  ctx.lineTo(x + 7.2, top + 27);
  ctx.moveTo(x + 7.2, top + 10);
  ctx.lineTo(x - 5.6, top + 27);
  ctx.moveTo(x - 5.6, top + 28);
  ctx.lineTo(x + 7.2, top + 45);
  ctx.moveTo(x + 7.2, top + 28);
  ctx.lineTo(x - 5.6, top + 45);
  ctx.stroke();
  roundRect(ctx, x - 16, top - 15, 32, 16, 2);
  paint(ctx, "#475569", "#475569", 1.25);
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(x - 12, top - 11, 8, 7);
  ctx.fillRect(x + 4, top - 11, 8, 7);
  ctx.beginPath();
  ctx.moveTo(x, top - 15);
  ctx.lineTo(x, top - 30);
  ctx.lineTo(x + 6, top - 25);
  ctx.stroke();
  ctx.restore();
}

function drawTowerReflection(ctx, x, waterY) {
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(x - 5.4, waterY);
  ctx.lineTo(x - 5.4, waterY + 16);
  ctx.moveTo(x + 5.4, waterY);
  ctx.lineTo(x + 5.4, waterY + 16);
  ctx.stroke();
  ctx.restore();
}

function drawFinishGantry(ctx, x, groundY) {
  const h = 62;
  const top = groundY - h;
  const half = 16;
  ctx.save();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  ctx.strokeRect(x - half - 2, top + 4, 3.2, h - 4);
  ctx.strokeRect(x + half - 1.2, top + 4, 3.2, h - 4);
  ctx.beginPath();
  ctx.moveTo(x - half, top + 18);
  ctx.lineTo(x + half, top + 36);
  ctx.moveTo(x + half, top + 18);
  ctx.lineTo(x - half, top + 36);
  ctx.stroke();
  roundRect(ctx, x - half - 6, top, half * 2 + 12, 10, 2);
  paint(ctx, "#475569", "#475569", 1.25);
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, top - 14);
  ctx.stroke();
  ctx.restore();
}

function drawBuoy(ctx, x, y, warm) {
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.ellipse(x, y + 7, 3.6, 1.7, 0, 0, Math.PI * 2);
  ctx.fillStyle = warm ? BUOY_WARM : BUOY_COOL;
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 4.4, 0, Math.PI * 2);
  ctx.fillStyle = warm ? BUOY_WARM : BUOY_COOL;
  ctx.fill();
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.stroke();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 0.7, y - 9, 1.4, 5);
  ctx.restore();
}

function drawMid(ctx, view, layout) {
  const { x0, x1 } = bleedX(view);
  const shoreY = layout.backdropBottom - 6;
  ctx.save();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = MID_STROKE_W;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(x0, shoreY);
  ctx.lineTo(x1, shoreY);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = "#94a3b8";
  ctx.globalAlpha = 0.35;
  fillBleed(ctx, view, shoreY - 2, 4);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.25;
  ctx.globalAlpha = 0.38;
  for (let x = x0 + 28; x < x1; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, shoreY - 11);
    ctx.lineTo(x, shoreY + 3);
    ctx.stroke();
  }
  ctx.restore();
}

function waveY(baseY, b, x, t) {
  return (
    baseY +
    b.amp * Math.sin(b.k * x - WAVE_OMEGA * t + b.phaseOffset) +
    b.jitterAmp * Math.sin(b.k2 * x + b.omega2 * t + b.seed)
  );
}

function appendWave(path, x0, x1, baseY, b, t) {
  path.moveTo(x0, waveY(baseY, b, x0, t));
  for (let x = x0 + WAVE_STEP; x < x1; x += WAVE_STEP) {
    path.lineTo(x, waveY(baseY, b, x, t));
  }
  path.lineTo(x1, waveY(baseY, b, x1, t));
}

function strokeWaveGroup(ctx, build, strokeStyle, lineWidth) {
  if (typeof Path2D === "function") {
    const path = new Path2D();
    build(path);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke(path);
    return;
  }
  ctx.beginPath();
  build(ctx);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawWaveField(ctx, view, layout, t) {
  const { x0, x1 } = bleedX(view);
  const waterTop = layout.systemTop;
  const waterBot = view.cssH * 0.74;
  const span = waterBot - waterTop;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, waterTop, x1 - x0, span);
  ctx.clip();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  strokeWaveGroup(
    ctx,
    (path) => {
      for (let i = 0; i < WAVE_BANDS.length; i += 1) {
        if (i % 3 === 2) continue;
        const b = WAVE_BANDS[i];
        appendWave(path, x0, x1, waterTop + b.t * span, b, t);
      }
    },
    "rgba(226, 232, 240, 0.18)",
    1.05,
  );
  strokeWaveGroup(
    ctx,
    (path) => {
      for (let i = 2; i < WAVE_BANDS.length; i += 3) {
        const b = WAVE_BANDS[i];
        appendWave(path, x0, x1, waterTop + b.t * span, b, t);
      }
    },
    "rgba(226, 232, 240, 0.3)",
    1.45,
  );
  strokeWaveGroup(
    ctx,
    (path) => {
      for (let i = 1; i < WAVE_BANDS.length; i += 4) {
        const b = WAVE_BANDS[i];
        appendWave(path, x0, x1, waterTop + b.t * span, b, t);
      }
    },
    CREST,
    1.2,
  );
  ctx.restore();
}

function drawTrack(ctx, view, layout, t) {
  const { x0, x1 } = bleedX(view);
  const waterTop = layout.systemTop;
  const waterBot = view.cssH * 0.74;

  const water = ctx.createLinearGradient(0, waterTop, 0, waterBot);
  water.addColorStop(0, "#2b6cb0");
  water.addColorStop(0.16, "#0f766e");
  water.addColorStop(0.55, "#0d5c63");
  water.addColorStop(1, "#134e4a");
  ctx.fillStyle = water;
  fillBleed(ctx, view, waterTop, waterBot - waterTop);

  drawWaveField(ctx, view, layout, t);

  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(x0, waterTop + 7);
  ctx.lineTo(x1, waterTop + 7);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  for (let i = 0; i < STANCHIONS.length; i += 1) {
    drawBuoy(ctx, worldToX(STANCHIONS[i], view), waterTop + 9, i % 2 === 0);
  }

  const deck = ctx.createLinearGradient(0, waterBot, 0, view.cssH);
  deck.addColorStop(0, "#2c3645");
  deck.addColorStop(1, "#1e293b");
  ctx.fillStyle = deck;
  fillBleed(ctx, view, waterBot, view.cssH - waterBot);

  ctx.fillStyle = "#94a3b8";
  fillBleed(ctx, view, waterBot - 3.5, 7);
  ctx.save();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0, waterBot);
  ctx.lineTo(x1, waterBot);
  ctx.stroke();
  ctx.restore();

  drawCoordinateRuler(ctx, view, layout, {
    ink: "#0f172a",
    tick: "#0f172a",
    strip: "#e2e8f0",
    stripStroke: "#334155",
    stripTop: view.cssH * 0.76,
    stripBottom: view.cssH * 0.84,
  });
}

function drawCourseHardware(ctx, view, layout) {
  const shore = layout.backdropBottom - 8;
  const waterTop = layout.systemTop;
  for (const wx of TOWERS) {
    const x = worldToX(wx, view);
    drawTimingTower(ctx, x, shore);
    drawTowerReflection(ctx, x, waterTop);
  }
  drawFinishGantry(ctx, worldToX(FINISH_X, view), shore);
}

function oarStroke(v, t) {
  const speed = Math.abs(Number(v) || 0);
  const dir = speed > 0.05 ? Math.sign(v) : 1;
  const rate = 1.85 + Math.min(3.4, speed * 0.42);
  const phase = (Number(t) || 0) * rate;
  const swing = Math.sin(phase);
  const pulling = Math.cos(phase) * dir > 0;
  return {
    dir,
    swing,
    pulling,
    feather: pulling ? 1 : 0.32,
    lean: swing * 0.14,
  };
}

function drawOar(ctx, hx, hy, tx, ty, s, feather) {
  const ang = Math.atan2(ty - hy, tx - hx);
  ctx.save();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.55;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.translate(tx, ty);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.ellipse(4.2 * s, 0, 6.4 * s, (1.15 + 1.7 * feather) * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.restore();
}

function drawScull(ctx, x, contactY, mass, v = 0, t = 0) {
  const s = massScale(mass);
  const L = 82 * s;
  const H = 9.4 * s;
  const pose = oarStroke(v, t);
  const face = pose.dir;
  const speed = Math.abs(Number(v) || 0);
  drawContactShadow(ctx, x, contactY + 3, L * 0.36, 3);

  ctx.save();
  ctx.translate(x, contactY);
  ctx.scale(face, 1);

  if (speed > 0.08) {
    ctx.save();
    ctx.strokeStyle = "rgba(226, 232, 240, 0.38)";
    ctx.lineWidth = 1;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-L * 0.38, 2);
    ctx.quadraticCurveTo(-L * 0.56, 8, -L * 0.78, 6);
    ctx.moveTo(-L * 0.34, 3);
    ctx.quadraticCurveTo(-L * 0.52, 12, -L * 0.7, 11);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6 * s, -H + 1);
  ctx.lineTo(-18 * s, -H - 3 * s);
  ctx.moveTo(8 * s, -H + 1);
  ctx.lineTo(20 * s, -H - 3 * s);
  ctx.stroke();
  ctx.restore();

  const swing = pose.swing;
  const tipY = 5.6 * s;
  drawOar(ctx, -7 * s, -H + 1.2 * s, (-16 - swing * 10) * s, tipY, s, pose.feather);
  drawOar(ctx, 9 * s, -H + 1.2 * s, (16 - swing * 10) * s, tipY, s, pose.feather);

  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-L / 2, -1);
    ctx.quadraticCurveTo(-L * 0.42, -H * 0.2, -L * 0.28, -H + 0.4);
    ctx.quadraticCurveTo(0, -H - 1.6, L * 0.3, -H);
    ctx.quadraticCurveTo(L * 0.44, -H * 0.35, L / 2, -1.4);
    ctx.quadraticCurveTo(L * 0.22, 3.4, 0, 2.8);
    ctx.quadraticCurveTo(-L * 0.22, 3.4, -L / 2, -1);
    ctx.closePath();
    ctx.fillStyle = SKIN.a;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  ctx.save();
  ctx.strokeStyle = "#93c5fd";
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, -3.2 * s);
  ctx.quadraticCurveTo(0, -H + 1.1, L * 0.4, -3.4 * s);
  ctx.stroke();
  ctx.restore();

  roundRect(ctx, -4 * s, -H + 1.4, 12 * s, 3.4 * s, 1.3);
  paint(ctx, "#1e3a8a", HERO_INK, 1.1);

  ctx.save();
  ctx.translate(4 * s, -H - 1.2 * s);
  ctx.rotate(pose.lean * face);
  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.arc(2.4 * s, -5.6 * s, 2.45 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  roundRect(ctx, -2.2 * s, -3.2 * s, 8 * s, 6 * s, 1.8);
  paint(ctx, "#1e3a8a", HERO_INK, 1.2);
  ctx.restore();
  ctx.restore();
}

function drawTender(ctx, x, contactY, mass, v = 0, t = 0) {
  const s = massScale(mass);
  const w = 50 * s;
  const h = 11.5 * s;
  const face = Math.abs(Number(v) || 0) > 0.05 ? Math.sign(v) : 1;
  const beat = ((Number(t) || 0) * 1.15) % 1;
  drawContactShadow(ctx, x, contactY + 3, w * 0.4, 3);

  ctx.save();
  ctx.translate(x, contactY);
  ctx.scale(face, 1);

  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.32)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    const u = (beat + i / 3) % 1;
    ctx.beginPath();
    ctx.ellipse(w * 0.42, 4 + u * 3, (10 + u * 10) * s, (2.4 + u * 2.4) * s, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.5 * (1 - u);
    ctx.stroke();
  }
  ctx.restore();

  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 3, 0);
    ctx.lineTo(-w / 2, -4);
    ctx.lineTo(-w * 0.22, -h);
    ctx.lineTo(w * 0.28, -h);
    ctx.lineTo(w / 2, -3.5);
    ctx.lineTo(w / 2 - 2, 1.2);
    ctx.closePath();
    ctx.fillStyle = SKIN.b;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  ctx.save();
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 1.55;
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, -4.6 * s);
  ctx.lineTo(w * 0.42, -4.2 * s);
  ctx.stroke();
  ctx.restore();

  withHeroIsolation(ctx, () => {
    roundRect(ctx, -5 * s, -h - 7.8 * s, 18 * s, 8.2 * s, 2);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.fillStyle = "#7dd3fc";
  ctx.fillRect(1 * s, -h - 5.4 * s, 7 * s, 4 * s);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(1 * s, -h - 5.4 * s, 7 * s, 4 * s);

  roundRect(ctx, -w * 0.44, -6.2 * s, 7.2 * s, 5.2 * s, 1.2);
  paint(ctx, "#334155", HERO_INK, 1.2);

  ctx.save();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10 * s, -h);
  ctx.lineTo(-10 * s, -h - 12 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-10 * s, -h - 13.2 * s, 2.15 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#fde047";
  ctx.globalAlpha = 0.7 + 0.3 * Math.sin((Number(t) || 0) * 6.2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

export function createRegattaScene() {
  const cache = createParallaxCache();
  return {
    id: "regatta",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const layout = view.layout;
      const snap = frame.snap;
      const t = waveClock(snap);
      paintCachedBackdrop(ctx, view, cache, snap, "regatta", drawSky, drawMid);
      drawTrack(ctx, view, layout, t);
      withLayer(ctx, view, { ...layerOpts(view, snap), factor: CM_LAYER.MID }, () => {
        drawCourseHardware(ctx, view, layout);
      });
      drawActors(ctx, view, layout, frame, SKIN, (c, slots) => {
        drawScull(c, slots.xA, slots.y, slots.snap.A.mass, slots.snap.A.v, t);
        drawTender(c, slots.xB, slots.y, slots.snap.B.mass, slots.snap.B.v, t);
      });
      drawHud(ctx, view, layout, frame, SKIN);
      void OVERSCAN_PX;
    },
  };
}
