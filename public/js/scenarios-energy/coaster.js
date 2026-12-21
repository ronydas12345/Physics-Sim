/**
 * Coaster Crest — Ug ↔ KE track reskin for Simulation 3.4.
 * Thermal tint follows live ΔEth. Track geometry follows snapshot curvature.
 */

import { COASTER_SPAN, coasterGeom, coasterHeight, formatSigned, formatUnsigned } from "../../../lib/conservation.js";
import {
  ENERGY_COLOR,
  HERO_INK,
  HERO_STROKE,
  MID_STROKE,
  MID_STROKE_W,
  bleedX,
  coasterToPx,
  createParallaxCache,
  drawArrow,
  drawContactShadow,
  drawEnergyHud,
  drawForceComponents,
  drawHeightGauge,
  drawUnmirroredLabels,
  energyHorizonOf,
  fillBleed,
  hash01,
  TELEMETRY_MAX_Y,
  TELEMETRY_RIGHT,
  inTelemetryBox,
  paint,
  paintCachedBackdrop,
  paintEnergySky,
  rectsOverlap,
  roundRect,
  scorebugRect,
  shiftLabels,
  strokeHeroContour,
  toScreen,
  withHeroIsolation,
  withSceneCamera,
} from "./draw.js";
import { massScale } from "./worlds.js";

function sampleTrack(curvature, steps = 80) {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = -COASTER_SPAN + (2 * COASTER_SPAN * i) / steps;
    pts.push({ x, h: coasterHeight(x, curvature), geom: coasterGeom(x, curvature) });
  }
  return pts;
}

function screenPose(x, view, curvature) {
  const geom = coasterGeom(x, curvature);
  const p = coasterToPx(x, geom.h, view);
  const d = 0.12;
  const g2 = coasterGeom(x + d, curvature);
  const p2 = coasterToPx(x + d, g2.h, view);
  const ang = Math.atan2(p2.y - p.y, p2.x - p.x);
  return { x: p.x, y: p.y, ang, geom };
}

function groundNormal(ang) {
  return { x: -Math.sin(ang), y: Math.cos(ang) };
}

function offsetSamples(samples, view, offsetPx) {
  return samples.map((p, i, arr) => {
    const a = coasterToPx(p.x, p.h, view);
    const nxt = i < arr.length - 1 ? arr[i + 1] : p;
    const prv = i > 0 ? arr[i - 1] : p;
    const b = coasterToPx(nxt.x, nxt.h, view);
    const c = coasterToPx(prv.x, prv.h, view);
    const tx = b.x - c.x;
    const ty = b.y - c.y;
    const mag = Math.hypot(tx, ty) || 1;
    return { x: a.x + (-ty / mag) * offsetPx, y: a.y + (tx / mag) * offsetPx };
  });
}

function strokePoly(ctx, pts, color, width) {
  if (!pts.length) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

function rollingHills(ctx, view, { yBase, fill, seed, amp, minStep, maxStep }) {
  const { x0, x1 } = bleedX(view);
  const yFloor = view.cssH * 0.5;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x0, yFloor);
  ctx.lineTo(x0, yBase);
  let x = x0;
  let y = yBase;
  while (x < x1 + 60) {
    const step = minStep + hash01(x * seed) * (maxStep - minStep);
    const peak = yBase - 3 - hash01(x * seed + 1.7) * amp;
    const land = yBase + (hash01(x * seed + 4.1) - 0.42) * 7;
    ctx.bezierCurveTo(x + step * 0.22, y, x + step * 0.36, peak, x + step * 0.52, peak);
    ctx.bezierCurveTo(x + step * 0.68, peak, x + step * 0.84, land, x + step, land);
    x += step;
    y = land;
  }
  ctx.lineTo(x1, yFloor);
  ctx.closePath();
  ctx.fill();
}

function drawSky(ctx, view, snap) {
  const hz = energyHorizonOf(snap);
  paintEnergySky(ctx, view, snap, "coaster");
  if (hz.family !== "earth") return;
  ctx.save();
  ctx.globalAlpha = 0.7;
  rollingHills(ctx, view, {
    yBase: view.cssH * 0.415,
    fill: "#5b6d82",
    seed: 0.029,
    amp: 22,
    minStep: 70,
    maxStep: 148,
  });
  ctx.globalAlpha = 0.82;
  rollingHills(ctx, view, {
    yBase: view.cssH * 0.445,
    fill: "#475569",
    seed: 0.061,
    amp: 16,
    minStep: 58,
    maxStep: 120,
  });
  ctx.restore();
}

function drawFarRidge(ctx, view, snap) {
  const hz = energyHorizonOf(snap);
  if (hz.family !== "earth") return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  rollingHills(ctx, view, {
    yBase: view.cssH * 0.5,
    fill: "#64748b",
    seed: 0.11,
    amp: 10,
    minStep: 80,
    maxStep: 140,
  });
  ctx.restore();
}

function bentStations(curvature) {
  const out = [];
  for (let wx = -9; wx <= 9; wx += 2) {
    if (Math.abs(wx) < 0.5) continue;
    out.push(wx);
  }
  void curvature;
  return out;
}

function drawBent(ctx, view, wx, curvature) {
  const h = coasterHeight(wx, curvature);
  const top = coasterToPx(wx, h, view);
  const yFoot = view.datumY;
  const yTop = top.y + 8;
  if (yFoot - yTop < 12) return;
  const x = top.x;
  ctx.save();
  ctx.fillStyle = "#64748b";
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    const ox = side * 7.2;
    ctx.beginPath();
    ctx.moveTo(x + ox - 1.5, yTop);
    ctx.lineTo(x + ox + 1.5, yTop);
    ctx.lineTo(x + ox + 2.5, yFoot);
    ctx.lineTo(x + ox - 2.5, yFoot);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - 7.2, yTop + 12);
  ctx.lineTo(x + 7.2, yFoot - 14);
  ctx.moveTo(x + 7.2, yTop + 12);
  ctx.lineTo(x - 7.2, yFoot - 14);
  const midY = yTop + (yFoot - yTop) * 0.48;
  ctx.moveTo(x - 7.2, midY);
  ctx.lineTo(x + 7.2, midY);
  ctx.stroke();
  ctx.restore();
}

function drawBents(ctx, view, curvature) {
  for (const wx of bentStations(curvature)) {
    drawBent(ctx, view, wx, curvature);
  }
}

function drawFootings(ctx, view, curvature) {
  for (const wx of bentStations(curvature)) {
    const h = coasterHeight(wx, curvature);
    const top = coasterToPx(wx, h, view);
    if (view.datumY - (top.y + 8) < 12) continue;
    const p = coasterToPx(wx, 0, view);
    roundRect(ctx, p.x - 11, view.datumY - 8, 22, 9, 1.5);
    paint(ctx, "#94a3b8", MID_STROKE, MID_STROKE_W);
  }
}

function drawGround(ctx, view) {
  const y0 = view.datumY;
  const { x0, x1 } = bleedX(view);
  ctx.fillStyle = "#7a6b58";
  fillBleed(ctx, view, y0 - 3, 6);
  ctx.fillStyle = "#4f5d44";
  fillBleed(ctx, view, y0 - 5, 3.5);
  const soil = ctx.createLinearGradient(0, y0, 0, view.cssH);
  soil.addColorStop(0, "#5c4938");
  soil.addColorStop(0.16, "#5c4938");
  soil.addColorStop(0.28, "#4a3b2e");
  soil.addColorStop(0.52, "#3f3126");
  soil.addColorStop(1, "#3f3126");
  ctx.fillStyle = soil;
  fillBleed(ctx, view, y0, view.cssH - y0);
  ctx.save();
  ctx.strokeStyle = "rgba(24, 18, 14, 0.34)";
  ctx.lineWidth = 1.05;
  ctx.lineJoin = "round";
  for (let i = 0; i < 5; i += 1) {
    const y = y0 + 14 + i * Math.max(11, (view.cssH - y0 - 22) / 5);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    for (let x = x0; x < x1; x += 96) {
      ctx.quadraticCurveTo(x + 40, y + Math.sin((x + i * 51) * 0.018) * 3.6, x + 96, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawRails(ctx, view, snap) {
  const samples = sampleTrack(snap.curvature, 84);
  const spine = offsetSamples(samples, view, 5.4);
  const railA = offsetSamples(samples, view, -4.1);
  const railB = offsetSamples(samples, view, -1.35);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  strokePoly(ctx, spine, HERO_INK, HERO_STROKE + 5.4);
  strokePoly(ctx, spine, "#334155", 6.2);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.45;
  for (let i = 2; i < samples.length - 2; i += 3) {
    ctx.beginPath();
    ctx.moveTo(railA[i].x, railA[i].y);
    ctx.lineTo(spine[i].x, spine[i].y);
    ctx.stroke();
  }
  strokePoly(ctx, railA, HERO_INK, HERO_STROKE);
  strokePoly(ctx, railB, HERO_INK, HERO_STROKE);
  strokePoly(ctx, railA, "#e2e8f0", 2.05);
  strokePoly(ctx, railB, "#e2e8f0", 2.05);
  const heating = snap.mu > 1e-4 && snap.Eth > 0.02;
  if (heating) {
    const heat = Math.min(0.5, snap.E0 > 1e-6 ? snap.Eth / snap.E0 : 0);
    ctx.globalAlpha = 0.2 + heat * 0.55;
    strokePoly(ctx, railA, ENERGY_COLOR.Eth, 2.35);
    strokePoly(ctx, railB, ENERGY_COLOR.Eth, 2.35);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawCar(ctx, snap, view) {
  const pose = screenPose(snap.x, view, snap.curvature);
  const n = groundNormal(pose.ang);
  const s = massScale(snap.mass);
  const cx = pose.x - n.x * 4.1;
  const cy = pose.y - n.y * 4.1;
  const ang = pose.ang;
  drawContactShadow(ctx, cx + n.x * 8 * s, cy + n.y * 8 * s, 15 * s, 2.6);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  if (snap.alongV < -0.08) ctx.scale(-1, 1);
  for (const wx of [-12.5, 11.5]) {
    ctx.beginPath();
    ctx.arc(wx * s, 1.35 * s, 3.35 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx * s, 6.1 * s, 2.15 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#334155";
    ctx.fill();
    ctx.stroke();
  }
  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-21 * s, -1.2 * s);
    ctx.lineTo(-18 * s, -13.2 * s);
    ctx.quadraticCurveTo(-2 * s, -17.4 * s, 12 * s, -12.6 * s);
    ctx.lineTo(22 * s, -4.2 * s);
    ctx.quadraticCurveTo(25.5 * s, 0.6 * s, 19 * s, 3.2 * s);
    ctx.lineTo(-17.5 * s, 3.6 * s);
    ctx.closePath();
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-15 * s, -12.4 * s);
  ctx.quadraticCurveTo(-1 * s, -16.2 * s, 11 * s, -11.6 * s);
  ctx.stroke();
  roundRect(ctx, -9 * s, -12.2 * s, 12 * s, 8.4 * s, 1.7);
  paint(ctx, "#334155", HERO_INK, 1.15);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-6.2 * s, -12.2 * s);
  ctx.lineTo(-6.2 * s, -17.4 * s);
  ctx.lineTo(1.8 * s, -11.6 * s);
  ctx.stroke();
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(16.5 * s, -6.4 * s, 1.7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (snap.showVectors && Math.abs(snap.alongV) > 0.05) {
    const dir = Math.sign(snap.alongV);
    const len = 18 + Math.min(46, Math.abs(snap.alongV) * 4);
    drawArrow(
      ctx,
      cx,
      cy - 22,
      cx + Math.cos(ang) * dir * len,
      cy + Math.sin(ang) * dir * len - 22,
      ENERGY_COLOR.KE,
      2.4,
    );
  }
  const datum = coasterToPx(snap.x, 0, view);
  drawHeightGauge(ctx, cx + 24, cy, datum.y);
  return { x: cx, y: cy, ang };
}

function carTagAnchor(p, view) {
  const upX = Math.sin(p.ang);
  const upY = -Math.cos(p.ang);
  const tags = [
    { x: p.x + upX * 40, y: p.y + upY * 40 },
    { x: p.x + upX * 58, y: p.y + upY * 58 },
  ];
  const blocked = tags.some((t) => inTelemetryBox(t.x, t.y));
  if (!blocked) return { h: tags[0], v: tags[1] };
  const inward = p.x < view.cssW * 0.5 ? 1 : -1;
  const tx = Math.cos(p.ang) * inward;
  const ty = Math.sin(p.ang) * inward;
  let hx = p.x + tx * 52 + upX * 24;
  let hy = p.y + ty * 52 + upY * 24;
  let vx = p.x + tx * 52 + upX * 42;
  let vy = p.y + ty * 52 + upY * 42;
  if (inTelemetryBox(hx, hy) || inTelemetryBox(vx, vy)) {
    hx = Math.max(hx, TELEMETRY_RIGHT + 18);
    vx = Math.max(vx, TELEMETRY_RIGHT + 18);
    hy = Math.max(hy, TELEMETRY_MAX_Y + 14);
    vy = hy - 18;
  }
  return { h: { x: hx, y: hy }, v: { x: vx, y: vy } };
}

function axisPosts(view, boardRect) {
  const y = view.datumY + 16;
  return [-10, -5, 0, 5, 10].flatMap((x) => {
    const tick = coasterToPx(x, 0, view);
    const text = x > 0 ? `+${x} m` : `${x} m`;
    const w = 44;
    const box = { x: tick.x - w / 2, y: y - 8, w, h: 16 };
    if (rectsOverlap(box, boardRect, 8)) return [];
    return [{ x: tick.x, y, text, align: "center", fill: "rgba(15, 23, 42, 0.72)" }];
  });
}

export function createCoasterScene() {
  const cache = createParallaxCache();
  return {
    id: "coaster",
    cache,
    reset() {},
    draw(ctx, view, frame) {
      const snap = frame.snap;
      const hz = energyHorizonOf(snap);
      paintCachedBackdrop(
        ctx,
        view,
        cache,
        `coaster-${hz.family}-${hz.planetId}-${hz.g.toFixed(1)}`,
        coasterToPx(snap.x, snap.h, view).x,
        (bctx, v) => drawSky(bctx, v, snap),
        (bctx, v) => drawFarRidge(bctx, v, snap),
      );
      const forceLabels = [];
      let p;
      withSceneCamera(ctx, view, () => {
        drawGround(ctx, view);
        drawBents(ctx, view, snap.curvature);
        drawFootings(ctx, view, snap.curvature);
        drawRails(ctx, view, snap);
        p = drawCar(ctx, snap, view);
        const s = massScale(snap.mass);
        forceLabels.push(...drawForceComponents(ctx, p.x, p.y, snap, { halfW: 16 * s, halfH: 10 * s }));
      });
      const screen = toScreen(view, p.x, p.y);
      const tags = carTagAnchor({ ...p, x: screen.x, y: screen.y }, view);
      const board = scorebugRect(view);
      drawUnmirroredLabels(ctx, view, [
        { x: tags.h.x, y: tags.h.y, text: `h ${formatUnsigned(snap.h, "m")}`, align: "center" },
        {
          x: tags.v.x,
          y: tags.v.y,
          text: `v ${formatSigned(snap.alongV, "m/s")}`,
          align: "center",
          stroke: ENERGY_COLOR.KE,
        },
        ...shiftLabels(view, forceLabels),
        ...shiftLabels(view, axisPosts(view, board)),
      ]);
      drawEnergyHud(ctx, view, snap, "Coaster Crest", frame.scoreboard);
    },
  };
}
