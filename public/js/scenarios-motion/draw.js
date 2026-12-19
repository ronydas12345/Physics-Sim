/**
 * Shared 1.2 scenario drawing: camera, vectors, HUD, clock, small figures.
 * Physics state stays in lib/kinematics1d.js.
 */

import { CAMERA, cameraRange } from "../../../lib/camera.js";
import { formatSigned, formatUnsigned, signedForDisplay } from "../../../lib/kinematics1d.js";
import { isSceneHudOpen } from "../platform/scene-hud.js";
import { OVERSCAN_PX, fillBleed } from "../scenarios/layers.js";
import { drawEarthFromMoon } from "../scenarios/lunar-earth.js";

export const INK = "#243044";
export const DISP = "#c45c26";
export const VEL = "#1c6b73";
export const ACC = "#7a3e08";
export const ORIGIN = "#b0892e";

export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  const x0 = w < 0 ? x + w : x;
  const y0 = h < 0 ? y + h : y;
  const bw = Math.abs(w);
  const bh = Math.abs(h);
  ctx.beginPath();
  ctx.moveTo(x0 + rad, y0);
  ctx.arcTo(x0 + bw, y0, x0 + bw, y0 + bh, rad);
  ctx.arcTo(x0 + bw, y0 + bh, x0, y0 + bh, rad);
  ctx.arcTo(x0, y0 + bh, x0, y0, rad);
  ctx.arcTo(x0, y0, x0 + bw, y0, rad);
  ctx.closePath();
}

export function paint(ctx, fill, stroke = INK, width = 1.5) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fill();
  ctx.stroke();
}

export function worldToX(world, view) {
  return view.originX + world * view.scale;
}

export function xToWorld(px, view) {
  return (px - view.originX) / view.scale;
}

export function createScenarioView(canvas, followX, cameraOpts = {}) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const { viewPad, ...rangeOpts } = cameraOpts;
  const pad = { l: 24, r: 24, t: 12, b: 28, ...viewPad };
  const range = cameraRange([followX], {
    mode: CAMERA.ORIGIN,
    pad: 2,
    minSpan: 40,
    followSpan: 28,
    followEdge: 4,
    ...rangeOpts,
  });
  const min = range.lo;
  const max = range.hi;
  const plotW = cssW - pad.l - pad.r;
  const scale = plotW / Math.max(max - min, 1);
  const originX = pad.l + (0 - min) * scale;
  const floorY = cssH * 0.78;
  return { cssW, cssH, dpr, pad, scale, originX, floorY, min, max };
}

export function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function clockHandsFromDate(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const h = d.getHours() % 12;
  const m = d.getMinutes();
  const s = d.getSeconds();
  const ms = d.getMilliseconds();
  const hourT = (h + m / 60 + s / 3600) / 12;
  const minT = (m + s / 60 + ms / 60000) / 60;
  const secT = (s + ms / 1000) / 60;
  return {
    hour: hourT * Math.PI * 2 - Math.PI / 2,
    minute: minT * Math.PI * 2 - Math.PI / 2,
    second: secT * Math.PI * 2 - Math.PI / 2,
    hours: d.getHours(),
    minutes: m,
    seconds: s,
  };
}

export function digitalClockText(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function drawArrow(ctx, x1, y1, x2, y2, color, width = 3) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const head = 9;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.4), y2 - head * Math.sin(ang - 0.4));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.4), y2 - head * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

export function drawOpenArrow(ctx, x1, y1, x2, y2, color, width = 2.6) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2 - 10 * Math.cos(ang - 0.45), y2 - 10 * Math.sin(ang - 0.45));
  ctx.lineTo(x2, y2);
  ctx.lineTo(x2 - 10 * Math.cos(ang + 0.45), y2 - 10 * Math.sin(ang + 0.45));
  ctx.stroke();
}

export function drawSky(ctx, view, world) {
  const g = ctx.createLinearGradient(0, 0, 0, view.cssH);
  g.addColorStop(0, world.skyTop);
  g.addColorStop(1, world.skyBottom);
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, view.cssH);
}

export function drawStars(ctx, view, world, t = 0) {
  if (world.earth && !world.gas) return;
  ctx.save();
  ctx.fillStyle = world.gas ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.7)";
  for (let i = 0; i < 48; i += 1) {
    const u = hash01(i + 3);
    const v = hash01(i + 19);
    const x = u * (view.cssW + OVERSCAN_PX * 2) - OVERSCAN_PX;
    const y = v * view.floorY * 0.45;
    ctx.globalAlpha = 0.35 + 0.5 * hash01(i + t * 0.0001);
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + hash01(i + 7) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawEarthInSky(ctx, view, world) {
  if (!world.moon) return;
  drawEarthFromMoon(ctx, view);
}

export function drawCraters(ctx, y, x0, x1, world) {
  if (!world.craters) return;
  ctx.save();
  for (let x = x0; x < x1; x += 38) {
    const r = 6 + hash01(x) * 10;
    ctx.beginPath();
    ctx.ellipse(x + hash01(x + 2) * 20, y - 8 - hash01(x + 5) * 10, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = world.moon ? "rgba(60,64,72,0.35)" : "rgba(90,40,20,0.28)";
    ctx.fill();
  }
  ctx.restore();
}

export function drawFog(ctx, view, world) {
  if (!world.fog) return;
  const g = ctx.createLinearGradient(0, view.floorY - 80, 0, view.floorY);
  g.addColorStop(0, "rgba(220,230,240,0)");
  g.addColorStop(1, "rgba(180,200,220,0.35)");
  ctx.fillStyle = g;
  ctx.fillRect(0, view.floorY - 90, view.cssW, 90);
}

export function drawAxisStrip(ctx, view, state, y, {
  ink = "rgba(36, 48, 68, 0.72)",
  stroke = "rgba(36, 48, 68, 0.4)",
  shadow = false,
} = {}) {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(view.pad.l, y);
  ctx.lineTo(view.cssW - view.pad.r, y);
  ctx.stroke();
  ctx.font = "600 10px IBM Plex Mono, monospace";
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  if (shadow) {
    ctx.shadowColor = "rgba(15, 23, 42, 0.85)";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
  }
  const step = view.max - view.min > 50 ? 10 : 5;
  for (let x = Math.ceil(view.min); x <= Math.floor(view.max); x += 1) {
    const px = worldToX(x, view);
    const major = x % step === 0;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + (major ? 7 : 3));
    ctx.stroke();
    if (major) {
      const shown = state.positiveRight ? x : -x;
      ctx.fillText(String(shown), px, y + 8);
    }
  }
  ctx.restore();
}

export function drawOriginMark(ctx, view, floorY, { below = false } = {}) {
  const x = worldToX(0, view);
  const rulerY = view.cssH - 22;
  ctx.save();
  ctx.strokeStyle = ORIGIN;
  ctx.setLineDash([3, 4]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, floorY - 16);
  ctx.lineTo(x, rulerY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ORIGIN;
  ctx.font = "700 10px Figtree, sans-serif";
  if (below) {
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("origin", x + 6, rulerY + 10);
  } else {
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("origin", x, rulerY - 12);
  }
  ctx.restore();
}

export function drawStartMark(ctx, view, state, y) {
  const x = worldToX(state.initialPosition, view);
  ctx.save();
  ctx.fillStyle = DISP;
  ctx.beginPath();
  ctx.arc(x, y, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("x₀", x, y - 8);
  ctx.restore();
}

export function motionVectors(state) {
  const flip = state.positiveRight === false ? -1 : 1;
  return {
    x0: state.initialPosition,
    x: state.position,
    dx: state.position - state.initialPosition,
    v: state.velocity,
    a: state.acceleration,
    dxShown: signedForDisplay(state.position - state.initialPosition, state.positiveRight),
    vShown: signedForDisplay(state.velocity, state.positiveRight),
    aShown: signedForDisplay(state.acceleration, state.positiveRight),
    flip,
  };
}

export function drawVectorBadge(ctx, text, x, y, {
  fill = "rgba(255,255,255,0.94)",
  stroke = "rgba(15, 23, 42, 0.4)",
  ink = "#0f172a",
} = {}) {
  ctx.save();
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = Math.max(42, (ctx.measureText(text).width || 12) + 12);
  roundRect(ctx, x - width / 2, y - 7, width, 14, 3);
  paint(ctx, fill, stroke, 0.9);
  ctx.fillStyle = ink;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawMotionVectors(ctx, view, state, objectY, {
  show = true,
  vY,
  aY,
  dxY,
  clampToView = false,
  vBadge = false,
  aBadge = false,
  aLabelAbove = false,
  dxBadge = false,
  aBadgeStyle = null,
} = {}) {
  if (!show) return;
  const x0 = worldToX(state.initialPosition, view);
  const x = worldToX(state.position, view);
  const vPx = Math.max(-90, Math.min(90, state.velocity * 7));
  const aPx = Math.max(-70, Math.min(70, state.acceleration * 14));
  const vy = vY ?? objectY - 28;
  const ay = aY ?? objectY + 22;
  const dy = dxY ?? objectY - 52;
  const edge = 12;
  const clampX = (px) => (clampToView ? Math.max(edge, Math.min(view.cssW - edge, px)) : px);
  const labelAlign = (px) => {
    if (!clampToView) return "center";
    if (px > view.cssW - 78) return "right";
    if (px < 78) return "left";
    return "center";
  };
  const vText = Math.abs(vPx) > 5
    ? `v ${formatSigned(signedForDisplay(state.velocity, state.positiveRight), "m/s")}`
    : "v = 0";
  const aText = Math.abs(aPx) > 5
    ? `a ${formatSigned(signedForDisplay(state.acceleration, state.positiveRight), "m/s²")}`
    : "a = 0";
  const dxText = Math.abs(state.position - state.initialPosition) > 0.08
    ? `Δx ${formatSigned(signedForDisplay(state.position - state.initialPosition, state.positiveRight), "m")}`
    : "Δx = 0";
  const aStyle = aBadgeStyle || {
    fill: "rgba(15, 23, 42, 0.85)",
    stroke: "#fb923c",
    ink: "#fb923c",
  };
  ctx.save();
  ctx.font = "700 11px Figtree, sans-serif";
  if (Math.abs(state.position - state.initialPosition) > 0.08) {
    drawArrow(ctx, clampX(x0), dy, clampX(x), dy, DISP, 3.1);
    const mid = clampX((x0 + x) / 2);
    if (dxBadge) {
      drawVectorBadge(ctx, dxText, mid, dy - 11, {
        fill: "rgba(248, 250, 252, 0.92)",
        stroke: "#ea580c",
        ink: "#c2410c",
      });
    } else {
      ctx.fillStyle = DISP;
      ctx.textAlign = labelAlign(mid);
      ctx.fillText(dxText, mid, dy - 10);
    }
  } else if (dxBadge) {
    drawVectorBadge(ctx, dxText, clampX(x), dy - 8, {
      fill: "rgba(248, 250, 252, 0.92)",
      stroke: "#ea580c",
      ink: "#c2410c",
    });
  } else {
    ctx.fillStyle = DISP;
    ctx.textAlign = labelAlign(x);
    ctx.fillText(dxText, clampX(x), dy - 6);
  }
  if (Math.abs(vPx) > 5) {
    const vEnd = clampX(x + vPx);
    const vStart = clampX(x);
    drawArrow(ctx, vStart, vy, vEnd, vy, VEL, 3.2);
    const vMid = clampX((vStart + vEnd) / 2);
    if (vBadge) {
      drawVectorBadge(ctx, vText, vMid, vy - 11, { ink: VEL });
    } else {
      ctx.fillStyle = VEL;
      ctx.textAlign = labelAlign(vMid);
      ctx.fillText(vText, vMid, vy - 10);
    }
  } else if (vBadge) {
    drawVectorBadge(ctx, vText, clampX(x), vy - 8, { ink: VEL });
  } else {
    ctx.fillStyle = VEL;
    ctx.textAlign = labelAlign(x);
    ctx.fillText(vText, clampX(x), vy - 6);
  }
  const aLabelY = aLabelAbove ? ay - 11 : ay + 14;
  if (Math.abs(aPx) > 5) {
    const aEnd = clampX(x + aPx);
    const aStart = clampX(x);
    drawOpenArrow(ctx, aStart, ay, aEnd, ay, ACC, 2.8);
    const aMid = clampX((aStart + aEnd) / 2);
    if (aBadge) {
      drawVectorBadge(ctx, aText, aMid, aLabelY, aStyle);
    } else {
      ctx.fillStyle = ACC;
      ctx.textAlign = labelAlign(aMid);
      ctx.fillText(aText, aMid, aLabelAbove ? ay - 10 : ay + 14);
    }
  } else if (aBadge) {
    drawVectorBadge(ctx, aText, clampX(x), aLabelY, aStyle);
  } else {
    ctx.fillStyle = ACC;
    ctx.textAlign = labelAlign(x);
    ctx.fillText(aText, clampX(x), aLabelAbove ? ay - 8 : ay + 10);
  }
  ctx.restore();
}

export function drawVectorLegend(ctx, view) {
  if (!isSceneHudOpen()) return;
  const x = view.cssW - 168;
  const y = 10;
  ctx.save();
  roundRect(ctx, x, y, 156, 58, 8);
  paint(ctx, "rgba(250,247,240,0.9)", "rgba(36,48,68,0.2)", 1);
  const rows = [
    [DISP, "Displacement Δx"],
    [VEL, "Velocity v"],
    [ACC, "Acceleration a"],
  ];
  rows.forEach((row, i) => {
    ctx.strokeStyle = row[0];
    ctx.fillStyle = row[0];
    ctx.lineWidth = i === 2 ? 2 : 3;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 14 + i * 16);
    ctx.lineTo(x + 36, y + 14 + i * 16);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "650 11px Figtree, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(row[1], x + 42, y + 14 + i * 16);
  });
  ctx.restore();
}

export function drawTelemetry(ctx, title, lines) {
  if (!isSceneHudOpen()) return;
  const w = 228;
  const h = 18 + lines.length * 16;
  ctx.save();
  roundRect(ctx, 10, 10, w, h, 10);
  paint(ctx, "rgba(250,247,240,0.9)", "rgba(36,48,68,0.22)", 1);
  ctx.fillStyle = INK;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(title, 20, 16);
  ctx.font = "650 11px IBM Plex Mono, monospace";
  lines.forEach((line, i) => {
    ctx.fillStyle = line.color || INK;
    ctx.fillText(line.text, 20, 34 + i * 16);
  });
  ctx.restore();
}

export function telemetryLines(state) {
  const dx = state.position - state.initialPosition;
  const pr = state.positiveRight !== false;
  return [
    { text: `t   ${formatUnsigned(state.time, "s")}` },
    { text: `x   ${formatSigned(signedForDisplay(state.position, pr), "m")}` },
    { text: `Δx  ${formatSigned(signedForDisplay(dx, pr), "m")}`, color: DISP },
    { text: `D   ${formatUnsigned(state.distance, "m")}` },
    { text: `v   ${formatSigned(signedForDisplay(state.velocity, pr), "m/s")}`, color: VEL },
    { text: `a   ${formatSigned(signedForDisplay(state.acceleration, pr), "m/s²")}`, color: ACC },
  ];
}

export function drawFigure(ctx, x, y, { scale = 28, suit = false, vest = "#c45c26", pants = "#2c3a4a", skin = "#e4b894", idle = 0 } = {}) {
  const s = scale;
  const bob = Math.sin(idle) * 1.1;
  ctx.save();
  ctx.translate(x, y + bob);
  if (suit) {
    roundRect(ctx, -s * 0.18, -s * 0.92, s * 0.36, s * 0.55, 6);
    paint(ctx, "#eef3f8", INK, 1.2);
    ctx.beginPath();
    ctx.arc(0, -s * 1.02, s * 0.16, 0, Math.PI * 2);
    paint(ctx, "#d7e0e6", INK, 1.2);
    ctx.fillStyle = "rgba(120,180,210,0.35)";
    ctx.beginPath();
    ctx.arc(s * 0.04, -s * 1.02, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, -s * 0.16, -s * 0.72, s * 0.32, s * 0.38, 5);
    paint(ctx, vest, INK, 1.2);
    roundRect(ctx, -s * 0.16, -s * 0.38, s * 0.32, s * 0.28, 4);
    paint(ctx, pants, INK, 1.1);
    ctx.beginPath();
    ctx.arc(0, -s * 0.86, s * 0.13, 0, Math.PI * 2);
    paint(ctx, skin, INK, 1.2);
  }
  ctx.restore();
}

export function speedingState(state) {
  const product = state.velocity * state.acceleration;
  if (Math.abs(state.velocity) < 0.05 && Math.abs(state.acceleration) > 0.05) return "poised";
  if (product > 0.05) return "accel";
  if (product < -0.05) return "brake";
  if (Math.abs(state.velocity) < 0.05) return "idle";
  return "cruise";
}
