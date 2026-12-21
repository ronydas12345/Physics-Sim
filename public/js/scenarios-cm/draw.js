/**
 * Shared 2.1 scenery: bands, ruler, SYSTEM frame, hero markers.
 * Object A, Object B, and ◆ CM read strictly from snapshot() / liveObjects().
 */

import { AXIS_PAD, SYSTEMS, formatUnsigned } from "../../../lib/systems1d.js";
import { CAMERA, cameraRange } from "../../../lib/camera.js";
import { isSceneHudOpen } from "../platform/scene-hud.js";
import {
  OVERSCAN_PX,
  bleedX,
  createParallaxCache,
  fillBleed,
  withCachedLayer,
  withHeroIsolation,
} from "../scenarios/layers.js";
import {
  BASE_BOGIE_H,
  BASE_BOGIE_W,
  BASE_NODE_R,
  BASE_PUCK_R,
  CM_LAYER,
  CM_RADIUS,
  CONTACT_SHADOW,
  HERO_INK,
  HERO_STROKE,
  HUD_SAFE_X,
  MID_SATURATE,
  MID_STROKE,
  MID_STROKE_W,
  RULER,
  SKINS,
  SPECULAR,
  TELEMETRY,
  TELEMETRY_RIGHT,
  cmMarkerFromSnap,
  massScale,
  scaledSize,
  sceneLayout,
} from "./worlds.js";

export {
  CM_LAYER,
  CM_RADIUS,
  OVERSCAN_PX,
  SKINS,
  TELEMETRY,
  TELEMETRY_RIGHT,
  cmMarkerFromSnap,
  createParallaxCache,
  massScale,
  scaledSize,
  sceneLayout,
  withCachedLayer,
};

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

export function paint(ctx, fill, stroke = HERO_INK, width = MID_STROKE_W) {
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

export function createCmView(canvas, live, xCM, cameraOpts = {}) {
  const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
  const cssW = Math.max(1, canvas.clientWidth || canvas.width || 1);
  const cssH = Math.max(1, canvas.clientHeight || canvas.height || 1);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const pad = { l: 36, r: 36, t: 44, b: 36 };
  const range = cameraRange([...live.map((o) => o.x), xCM], {
    mode: CAMERA.FIT,
    pad: AXIS_PAD,
    minSpan: 40,
    followSpan: 28,
    followEdge: AXIS_PAD,
    ...cameraOpts,
  });
  const min = range.lo;
  const max = range.hi;
  const plotW = cssW - pad.l - pad.r;
  const scale = plotW / Math.max(max - min, 1);
  const originX = pad.l + (0 - min) * scale;
  const layout = sceneLayout({ cssH });
  return { cssW, cssH, dpr, pad, scale, originX, min, max, layout };
}

export function strokeHeroContour(ctx) {
  ctx.save();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = HERO_STROKE;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.strokeStyle = SPECULAR;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function drawContactShadow(ctx, x, y, rx = 16, ry = 3.2) {
  ctx.save();
  ctx.fillStyle = CONTACT_SHADOW;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function velocityDelta(v, scale = 8, cap = 70, minShaft = 20) {
  const mag = Math.abs(v) * scale;
  return Math.sign(v) * Math.max(minShaft, Math.min(cap, mag));
}

export function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.6) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(9, Math.max(6, len * 0.2));
  ctx.save();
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
  ctx.restore();
}

export function diamondPath(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
}

function pillPath(ctx, x, y, w, h) {
  roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2);
}

/**
 * Labels are a separate non-flipped pass (identity CSS transform).
 */
export function drawUnmirroredLabels(ctx, view, labels) {
  ctx.save();
  ctx.setTransform(view.dpr || 1, 0, 0, view.dpr || 1, 0, 0);
  ctx.shadowColor = "transparent";
  for (const item of labels) {
    if (item.x >= TELEMETRY.x && item.x <= TELEMETRY_RIGHT && item.y >= TELEMETRY.y && item.y <= TELEMETRY.maxY) {
      continue;
    }
    ctx.font = item.font || "700 11px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = item.text;
    const w = Math.max(item.minW || 36, ctx.measureText(text).width + 14);
    const h = item.h || 16;
    pillPath(ctx, item.x, item.y, w, h);
    paint(ctx, item.fill || "rgba(248, 250, 252, 0.94)", item.stroke || HERO_INK, 1.4);
    ctx.fillStyle = item.color || HERO_INK;
    ctx.fillText(text, item.x, item.y + 0.5);
  }
  ctx.restore();
}

export function drawCoordinateRuler(ctx, view, layout, {
  ink = HERO_INK,
  strip,
  stripStroke,
  font = "600 11px IBM Plex Mono, monospace",
  tick,
  stripTop = layout.rulerTop,
  stripBottom = layout.rulerBottom,
} = {}) {
  const y = layout.rulerY;
  const { x0, x1 } = bleedX(view);
  ctx.save();
  if (strip) {
    ctx.fillStyle = strip;
    ctx.fillRect(x0, stripTop, x1 - x0, stripBottom - stripTop);
    if (stripStroke) {
      ctx.strokeStyle = stripStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, stripTop + 0.5);
      ctx.lineTo(x1, stripTop + 0.5);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = tick || ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = ink;
  const lo = Math.floor(view.min);
  const hi = Math.ceil(view.max);
  for (let world = lo; world <= hi; world += RULER.minor) {
    const x = worldToX(world, view);
    const major = world % RULER.major === 0;
    ctx.strokeStyle = tick || ink;
    ctx.lineWidth = major ? 1.4 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y - (major ? 8 : 4));
    ctx.lineTo(x, y + (major ? 8 : 4));
    ctx.stroke();
    if (major) ctx.fillText(String(world), x, y + 10);
  }
  ctx.restore();
}

export function systemBox(view, layout, snap, members) {
  const xs = [worldToX(snap.xCM, view)];
  if (members.has("A")) xs.push(worldToX(snap.A.x, view));
  if (members.has("B")) xs.push(worldToX(snap.B.x, view));
  const pad = 36;
  return {
    x: Math.min(...xs) - pad,
    y: layout.systemTop,
    w: Math.max(72, Math.max(...xs) - Math.min(...xs) + pad * 2),
    h: layout.systemBottom - layout.systemTop,
  };
}

export function drawSystemBoundary(ctx, box, style, tagFill = HERO_INK) {
  ctx.save();
  ctx.fillStyle = style.fill;
  if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, 10);
  else ctx.rect(box.x, box.y, box.w, box.h);
  ctx.fill();
  if (style.kind === "dash") {
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (style.kind === "caps") {
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(box.x + 10, box.y);
    ctx.lineTo(box.x + box.w - 10, box.y);
    ctx.moveTo(box.x + 10, box.y + box.h);
    ctx.lineTo(box.x + box.w - 10, box.y + box.h);
    ctx.stroke();
    ctx.strokeStyle = style.cap;
    ctx.beginPath();
    ctx.moveTo(box.x, box.y + 8);
    ctx.lineTo(box.x, box.y + box.h - 8);
    ctx.moveTo(box.x + box.w, box.y + 8);
    ctx.lineTo(box.x + box.w, box.y + box.h - 8);
    ctx.stroke();
  } else {
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
  const tagX = box.x + 8;
  const tagY = box.y + 12;
  if (!(tagX <= TELEMETRY_RIGHT && tagY <= TELEMETRY.maxY && tagX >= TELEMETRY.x)) {
    ctx.save();
    ctx.font = "700 10px Figtree, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const tag = style.tag;
    if (tag?.kind === "pill") {
      const tw = ctx.measureText("SYSTEM").width + 12;
      const th = 16;
      const py = box.y;
      roundRect(ctx, tagX - 4, py - th / 2, tw, th, 8);
      ctx.fillStyle = tag.fill;
      ctx.fill();
      ctx.strokeStyle = tag.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = tag.color;
      ctx.fillText("SYSTEM", tagX + 2, py);
    } else {
      ctx.fillStyle = tagFill;
      ctx.fillText("SYSTEM", tagX, tagY);
    }
    ctx.restore();
  }
}

export function drawPuck(ctx, x, contactY, fill, mass) {
  const r = scaledSize(BASE_PUCK_R, mass);
  drawContactShadow(ctx, x, contactY + 3, r * 0.95, 3.4);
  withHeroIsolation(ctx, () => {
    ctx.beginPath();
    ctx.arc(x, contactY - r, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    strokeHeroContour(ctx);
  });
  return r;
}

export function drawBogie(ctx, x, contactY, fill, mass) {
  const s = massScale(mass);
  const w = BASE_BOGIE_W * s;
  const h = BASE_BOGIE_H * s;
  const y = contactY - h;
  drawContactShadow(ctx, x, contactY + 2, w * 0.48, 3.2);
  withHeroIsolation(ctx, () => {
    roundRect(ctx, x - w / 2, y, w, h, 4);
    ctx.fillStyle = fill;
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.save();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.4;
  const wheelY = contactY - 3;
  for (const side of [-1, 1]) {
    const wx = x + side * w * 0.28;
    ctx.beginPath();
    ctx.arc(wx, wheelY, 4.2 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx, wheelY - 4.2 * s);
    ctx.lineTo(wx, wheelY + 4.2 * s);
    ctx.moveTo(wx - 4.2 * s, wheelY);
    ctx.lineTo(wx + 4.2 * s, wheelY);
    ctx.stroke();
  }
  ctx.restore();
  return { w, h };
}

export function drawNode(ctx, x, contactY, fill, mass) {
  const r = scaledSize(BASE_NODE_R, mass);
  const cy = contactY - r;
  drawContactShadow(ctx, x, contactY + 2, r * 0.9, 3);
  withHeroIsolation(ctx, () => {
    roundRect(ctx, x - r, cy - r, r * 2, r * 2, 5);
    ctx.fillStyle = fill;
    ctx.fill();
    strokeHeroContour(ctx);
  });
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, cy, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
  ctx.fill();
  ctx.restore();
  return r;
}

export function drawCmDiamond(ctx, x, y, skin) {
  const marker = { r: CM_RADIUS };
  void marker;
  drawContactShadow(ctx, x, y + CM_RADIUS + 1, 10, 2.6);
  withHeroIsolation(ctx, () => {
    diamondPath(ctx, x, y, CM_RADIUS);
    ctx.fillStyle = skin.cm;
    ctx.fill();
    ctx.strokeStyle = skin.cmStroke;
    ctx.lineWidth = skin.cmStrokeW;
    ctx.stroke();
    if (skin.cmInk !== false && skin.cmStroke !== HERO_INK) {
      ctx.strokeStyle = HERO_INK;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });
}

export function drawCmTrail(ctx, view, layout, samples, color) {
  if (!samples?.length) return;
  ctx.save();
  ctx.fillStyle = color;
  for (const sample of samples) {
    const x = worldToX(sample.xCM, view);
    ctx.beginPath();
    ctx.arc(x, layout.railMid, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDropTick(ctx, x, fromY, toY, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(x, fromY);
  ctx.lineTo(x, toY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

export function drawHud(ctx, view, layout, frame, skin) {
  if (!isSceneHudOpen()) return;
  const snap = frame.snap;
  const sysLabel = SYSTEMS.find((s) => s.id === snap.system)?.label ?? "A + B";
  const title = `System ${sysLabel} · t = ${snap.time.toFixed(2)} s`;
  ctx.save();
  ctx.setTransform(view.dpr || 1, 0, 0, view.dpr || 1, 0, 0);
  ctx.font = "700 14px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const midY = (layout.hudTop + layout.hudBottom) / 2;
  const w = ctx.measureText(title).width + 22;
  let x = view.cssW / 2;
  if (x - w / 2 < HUD_SAFE_X && midY <= TELEMETRY.maxY) x = HUD_SAFE_X + 12 + w / 2;
  if (x + w / 2 > view.cssW - 16) x = Math.max(HUD_SAFE_X + w / 2, view.cssW - 16 - w / 2);
  roundRect(ctx, x - w / 2, midY - 12, w, 24, 10);
  paint(
    ctx,
    skin.dark ? "rgba(15, 23, 42, 0.82)" : "rgba(248, 250, 252, 0.9)",
    skin.dark ? "rgba(148, 163, 184, 0.35)" : "rgba(15, 23, 42, 0.18)",
    1,
  );
  ctx.fillStyle = skin.dark ? "#e2e8f0" : HERO_INK;
  ctx.fillText(title, x, midY);
  ctx.restore();
}

export function drawForceHints(ctx, view, layout, frame, skin) {
  const snap = frame.snap;
  const xA = worldToX(snap.A.x, view);
  const xB = worldToX(snap.B.x, view);
  const xCM = worldToX(snap.xCM, view);
  const y = layout.contactY - (skin.velArrowLift || 36);
  if (Math.abs(snap.A.v) > 0.05) {
    drawArrow(ctx, xA, y, xA + velocityDelta(snap.A.v), y, skin.a);
  }
  if (Math.abs(snap.B.v) > 0.05) {
    drawArrow(ctx, xB, y + 14, xB + velocityDelta(snap.B.v), y + 14, skin.b);
  }
  if (Math.abs(snap.vCM) > 0.05) {
    drawArrow(ctx, xCM, layout.railMid - 22, xCM + velocityDelta(snap.vCM), layout.railMid - 22, skin.cmHint || skin.cm);
  }
  if (Math.abs(snap.internalForce) > 0.05) {
    const mid = (xA + xB) / 2;
    const dir = snap.internalForce > 0 ? 1 : -1;
    drawArrow(ctx, mid - 16 * dir, layout.systemTop + 28, mid + 22 * dir, layout.systemTop + 28, "#64748b");
  }
  if (Math.abs(snap.externalForce) > 0.05) {
    drawArrow(
      ctx,
      xCM,
      layout.systemBottom - 18,
      xCM + Math.max(-80, Math.min(80, snap.externalForce * 4)),
      layout.systemBottom - 18,
      "#2c6e49",
    );
  }
}

export function drawActors(ctx, view, layout, frame, skin, bodies = "puck") {
  const snap = frame.snap;
  const marker = cmMarkerFromSnap(snap);
  const xA = worldToX(snap.A.x, view);
  const xB = worldToX(snap.B.x, view);
  const xCM = worldToX(marker.x, view);
  const members = new Set((SYSTEMS.find((s) => s.id === snap.system) || SYSTEMS[0]).members);
  const box = systemBox(view, layout, snap, members);
  drawSystemBoundary(ctx, box, skin.system, skin.dark ? "#e2e8f0" : HERO_INK);
  if (skin.trail && frame.samples?.length) drawCmTrail(ctx, view, layout, frame.samples, skin.trail);
  const slots = { xA, xB, y: layout.contactY, snap, layout, view, skin };
  if (typeof bodies === "function") {
    bodies(ctx, slots);
  } else if (bodies === "bogie") {
    drawBogie(ctx, xA, layout.contactY, skin.a, snap.A.mass);
    drawBogie(ctx, xB, layout.contactY, skin.b, snap.B.mass);
  } else if (bodies === "node") {
    drawNode(ctx, xA, layout.contactY, skin.a, snap.A.mass);
    drawNode(ctx, xB, layout.contactY, skin.b, snap.B.mass);
  } else {
    drawPuck(ctx, xA, layout.contactY, skin.a, snap.A.mass);
    drawPuck(ctx, xB, layout.contactY, skin.b, snap.B.mass);
  }
  if (skin.dropTick) {
    drawDropTick(
      ctx,
      xCM,
      layout.railMid + CM_RADIUS,
      layout.rulerY,
      skin.cmStroke === HERO_INK ? skin.cm : skin.cmStroke,
    );
  }
  drawCmDiamond(ctx, xCM, layout.railMid, skin);
  drawForceHints(ctx, view, layout, frame, skin);
  const dark = skin.dark;
  const pillFill = dark ? "rgba(15, 23, 42, 0.88)" : "rgba(248, 250, 252, 0.94)";
  const pillColor = dark ? "#f8fafc" : HERO_INK;
  const pillY = Number.isFinite(skin.labelFromContact)
    ? layout.contactY - skin.labelFromContact
    : layout.systemTop + 22;
  drawUnmirroredLabels(ctx, view, [
    {
      x: xA,
      y: pillY,
      text: `A  ${formatUnsigned(snap.A.mass, "kg")}`,
      fill: pillFill,
      color: pillColor,
      stroke: skin.a,
    },
    {
      x: xB,
      y: pillY,
      text: `B  ${formatUnsigned(snap.B.mass, "kg")}`,
      fill: pillFill,
      color: pillColor,
      stroke: skin.b,
    },
    {
      x: xCM,
      y: layout.railMid + CM_RADIUS + 16,
      text: "CM",
      fill: pillFill,
      color: pillColor,
      stroke: skin.cmStroke,
      minW: 32,
    },
  ]);
}

export function layerOpts(view, snap) {
  return {
    entityX: worldToX(snap.xCM, view),
    centerX: worldToX(0, view),
    extraPx: OVERSCAN_PX,
    factor: CM_LAYER.SKY,
  };
}

export function paintCachedBackdrop(ctx, view, cache, snap, key, drawSky, drawMid) {
  const layout = view.layout || sceneLayout(view);
  const opts = layerOpts(view, snap);
  withCachedLayer(
    ctx,
    view,
    cache,
    "sky",
    { ...opts, factor: CM_LAYER.SKY, extraPx: OVERSCAN_PX, key: `${key}-sky` },
    (bctx) => drawSky(bctx, view, layout),
  );
  withCachedLayer(
    ctx,
    view,
    cache,
    "mid",
    {
      ...opts,
      factor: CM_LAYER.MID,
      extraPx: OVERSCAN_PX,
      saturate: MID_SATURATE,
      key: `${key}-mid`,
    },
    (bctx) => drawMid(bctx, view, layout),
  );
}

export function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export { fillBleed, bleedX, MID_STROKE, MID_STROKE_W, RULER };
