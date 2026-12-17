/**
 * River ferry crossing for Simulation 1.4. Decorative only.
 */

import {
  RIVER_WIDTH,
  boatVelocityWater,
  landingY,
  screenShift,
  snapshot,
} from "../../../lib/relative-motion.js";
import {
  blitCachedLayer,
  createParallaxCache,
  ensureCachedLayer,
  fillBleed,
  OVERSCAN_PX,
} from "../scenarios/layers.js";
import {
  AMBER,
  CRIMSON,
  HUD_SAFE_X,
  INK,
  TEAL,
  attachGalileanView,
  createPlanView,
  drawArrow,
  drawTelemetryCard,
  drawUnmirroredLabel,
  drawVectorBadge,
  hash01,
  isolateHero,
  paint,
  roundRect,
  telemetryFerry,
  worldToX,
  worldToY,
} from "./draw.js";

export const FERRY_ID = "FERRY-02";
export const FERRY_VIEW_Y_MIN = -35;
export const FERRY_VIEW_Y_MAX = 35;
export const FERRY_VIEW_PAD = 18;

export function projectionShoreY(ferryX, ferryY, eastX, vBSx, vBSy, scaleX, scaleY) {
  if (!Number.isFinite(vBSx) || Math.abs(vBSx) < 1e-9) return null;
  const sx = Math.max(Math.abs(scaleX) || 0, 1e-9);
  const sy = Number.isFinite(scaleY) ? scaleY : sx;
  return ferryY + (eastX - ferryX) * ((vBSy * sy) / (vBSx * sx));
}

function bankX(view, side) {
  const west = Math.max(HUD_SAFE_X + 72, view.cssW * 0.34);
  const east = view.cssW * 0.8;
  return side === "west" ? west : east;
}

function drawPine(ctx, x, y, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + h * 0.34, y);
  ctx.lineTo(x - h * 0.34, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#5a3d28";
  ctx.fillRect(x - 1.7, y, 3.4, 5);
}

function drawDeciduous(ctx, x, y, r, fill) {
  ctx.fillStyle = "#5a3d28";
  ctx.fillRect(x - 2, y - r * 0.35, 4, r * 0.45);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y - r * 0.62, r * 0.48, 0, Math.PI * 2);
  ctx.arc(x - r * 0.3, y - r * 0.34, r * 0.34, 0, Math.PI * 2);
  ctx.arc(x + r * 0.28, y - r * 0.3, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
}

function drawBench(ctx, x, y) {
  ctx.fillStyle = "#9a6b4c";
  ctx.fillRect(x, y, 18, 3.2);
  ctx.fillRect(x, y - 6, 18, 2.2);
  ctx.fillStyle = "#78350f";
  ctx.fillRect(x + 1.5, y + 3, 2.2, 5);
  ctx.fillRect(x + 14, y + 3, 2.2, 5);
}

function drawCar(ctx, x, y, color, heading = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  roundRect(ctx, -12, -6, 24, 12, 3);
  paint(ctx, color, "#0f172a", 1.5);
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.moveTo(3.5, -4.4);
  ctx.lineTo(9.2, -3.2);
  ctx.lineTo(9.2, 3.2);
  ctx.lineTo(3.5, 4.4);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, -9, -3.6, 5, 7.2, 1);
  ctx.fill();
  roundRect(ctx, -3.5, -4.2, 8, 8.4, 1.5);
  paint(ctx, "#334155", "#0f172a", 0.8);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(1.5, -8, 3.2, 2);
  ctx.fillRect(1.5, 6, 3.2, 2);
  ctx.fillStyle = "#fef9c3";
  ctx.fillRect(10.2, -4.6, 2.2, 3.2);
  ctx.fillRect(10.2, 1.4, 2.2, 3.2);
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(-12, -4.6, 2.1, 3.2);
  ctx.fillRect(-12, 1.4, 2.1, 3.2);
  ctx.restore();
}

function drawTerminal(ctx, x, y, title) {
  roundRect(ctx, x - 7, y + 16, 66, 28, 3);
  paint(ctx, "#9a6b4c", "#78350f", 1);
  ctx.strokeStyle = "rgba(120, 53, 15, 0.45)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - 5 + i * 13, y + 16);
    ctx.lineTo(x - 5 + i * 13, y + 44);
    ctx.stroke();
  }
  roundRect(ctx, x, y, 52, 38, 3);
  paint(ctx, "#f1e6d4", "#78716c", 1.2);
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 5);
  ctx.lineTo(x + 26, y - 16);
  ctx.lineTo(x + 57, y + 5);
  ctx.closePath();
  paint(ctx, "#b84a39", "#7f1d1d", 1.1);
  ctx.beginPath();
  ctx.moveTo(x + 20, y - 8);
  ctx.lineTo(x + 26, y - 20);
  ctx.lineTo(x + 32, y - 8);
  ctx.closePath();
  paint(ctx, "#a33b2c", "#7f1d1d", 1);
  roundRect(ctx, x + 22, y - 8, 8, 10, 1);
  paint(ctx, "#bae6fd", "#334155", 0.9);
  const windows = [
    [x + 6, y + 10],
    [x + 20, y + 10],
    [x + 34, y + 10],
    [x + 6, y + 22],
  ];
  windows.forEach(([wx, wy]) => {
    roundRect(ctx, wx, wy, 9, 8, 1);
    paint(ctx, "#bae6fd", "#334155", 0.9);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
    ctx.beginPath();
    ctx.moveTo(wx + 4.5, wy);
    ctx.lineTo(wx + 4.5, wy + 8);
    ctx.moveTo(wx, wy + 4);
    ctx.lineTo(wx + 9, wy + 4);
    ctx.stroke();
  });
  roundRect(ctx, x + 32, y + 20, 10, 16, 1);
  paint(ctx, "#78350f", "#0f172a", 1);
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(x + 40, y + 28, 1.1, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x + 4, y - 4, 44, 11, 2);
  paint(ctx, "#1e293b", "#0f172a", 1);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 7px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, x + 26, y + 2);
}

function drawWestShore(ctx, view, west) {
  const { cssH } = view;
  ctx.fillStyle = "#4d7c47";
  ctx.fillRect(-OVERSCAN_PX, 0, west + OVERSCAN_PX, cssH);
  ctx.fillStyle = "#3f6b3e";
  ctx.fillRect(-OVERSCAN_PX, 0, west + OVERSCAN_PX, 10);
  const roadTop = cssH * 0.42;
  const roadH = cssH * 0.2;
  ctx.fillStyle = "#47525d";
  ctx.fillRect(-OVERSCAN_PX, roadTop, west + OVERSCAN_PX - 8, roadH);
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, roadTop + roadH / 2);
  ctx.lineTo(west - 52, roadTop + roadH / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const apronX = west - 58;
  const apronY = cssH * 0.42;
  const apronW = 54;
  const apronH = cssH * 0.2;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(apronX, apronY, apronW, apronH);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([7, 6]);
  for (let i = 1; i < 3; i += 1) {
    const ly = apronY + (apronH * i) / 3;
    ctx.beginPath();
    ctx.moveTo(apronX + 4, ly);
    ctx.lineTo(apronX + apronW - 8, ly);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(west - 10, apronY + 6, 5, apronH - 12);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(west - 12, apronY + 6, 2, apronH - 12);

  const cars = ["#dc2626", "#1d4ed8", "#f59e0b", "#0f766e"];
  cars.forEach((color, i) => {
    const lane = i % 2;
    const cx = Math.max(28, west - 150) + i * 26;
    const cy = roadTop + 14 + lane * (roadH - 28);
    if (cx < west - 22) drawCar(ctx, cx, cy, color, 0);
  });

  const termX = Math.max(HUD_SAFE_X + 10, view.cssW * 0.26);
  drawTerminal(ctx, Math.min(termX, west - 62), cssH * 0.18, "FERRY TERMINAL");

  ctx.strokeStyle = "#d6d3d1";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(west - 88, cssH * 0.16);
  ctx.quadraticCurveTo(west - 40, cssH * 0.28, west - 22, cssH * 0.4);
  ctx.lineTo(west - 18, cssH * 0.7);
  ctx.stroke();
  drawBench(ctx, west - 48, cssH * 0.33);
  drawBench(ctx, west - 70, cssH * 0.72);

  const palettes = ["#2f4f32", "#3f6b3e", "#567d46"];
  for (let i = 0; i < 9; i += 1) {
    const tx = 12 + hash01(i) * Math.max(40, west - 90);
    const ty = 28 + hash01(i + 4) * (cssH - 70);
    if (ty > roadTop - 8 && ty < roadTop + roadH + 16 && tx > west - 100) continue;
    const fill = palettes[i % palettes.length];
    if (i % 2 === 0) drawPine(ctx, tx, ty, 22 + hash01(i + 1) * 14, fill);
    else drawDeciduous(ctx, tx, ty, 16 + hash01(i + 2) * 8, fill);
  }
  for (let i = 0; i < 5; i += 1) {
    drawPine(ctx, west - 26 - (i % 2) * 14, 22 + i * (cssH * 0.18), 20 + (i % 3) * 6, palettes[i % 3]);
  }

  const slipY = view.originY;
  ctx.fillStyle = "#9a6b4c";
  ctx.fillRect(west - 16, slipY - 26, 28, 52);
  ctx.fillStyle = "#78350f";
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(west - 14, slipY - 24 + i * 10, 24, 2);
  }
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(west - 14, slipY - 3, 26, 5);
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(west - 14, slipY - 3, 26, 2);
}

function drawEastShore(ctx, view, east) {
  const { cssH } = view;
  ctx.fillStyle = "#4d7c47";
  ctx.fillRect(east, 0, view.cssW + OVERSCAN_PX - east, cssH);
  ctx.fillStyle = "#64748b";
  ctx.beginPath();
  ctx.moveTo(east, 0);
  for (let i = 0; i <= 28; i += 1) {
    const y = (cssH * i) / 28;
    const j = 4 + hash01(i + 9) * 7;
    ctx.lineTo(east + (i % 2 ? j : j * 0.55), y);
  }
  ctx.lineTo(east, cssH);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#475569";
  ctx.stroke();

  const slipY = view.originY;
  ctx.fillStyle = "#9a6b4c";
  ctx.fillRect(east - 10, slipY - 26, 32, 52);
  ctx.fillStyle = "#78350f";
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(east - 8, slipY - 24 + i * 10, 28, 2);
  }
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(east - 8, slipY - 3, 28, 5);
  ctx.fillStyle = "#16a34a";
  ctx.fillRect(east - 8, slipY - 3, 28, 2);

  const hwyX = east + 54;
  ctx.fillStyle = "#47525d";
  ctx.fillRect(hwyX, 0, 22, cssH);
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 1.3;
  ctx.setLineDash([9, 8]);
  ctx.beginPath();
  ctx.moveTo(hwyX + 11, 0);
  ctx.lineTo(hwyX + 11, cssH);
  ctx.stroke();
  ctx.setLineDash([]);
  drawCar(ctx, hwyX + 11, cssH * 0.22, "#f8fafc", Math.PI / 2);
  drawCar(ctx, hwyX + 11, cssH * 0.78, "#1d4ed8", -Math.PI / 2);

  drawTerminal(ctx, east + 80, slipY - 48, "ARRIVAL");
  drawBench(ctx, east + 28, slipY + 28);
  drawBench(ctx, east + 28, slipY - 38);

  const palettes = ["#2f4f32", "#3f6b3e", "#567d46"];
  for (let i = 0; i < 8; i += 1) {
    const tx = east + 78 + hash01(i + 11) * 48;
    const ty = 24 + hash01(i + 19) * (cssH - 50);
    if (Math.abs(ty - slipY) < 40 && tx < east + 110) continue;
    const fill = palettes[i % palettes.length];
    if (i % 2 === 0) drawPine(ctx, tx, ty, 20 + hash01(i) * 12, fill);
    else drawDeciduous(ctx, tx, ty, 14 + hash01(i + 3) * 8, fill);
  }
}

function drawRiver(ctx, view, state, snap, west, east) {
  const g = ctx.createLinearGradient(west, 0, east, 0);
  g.addColorStop(0, "#0369a1");
  g.addColorStop(0.5, "#0284c7");
  g.addColorStop(1, "#0369a1");
  ctx.fillStyle = g;
  ctx.fillRect(west, 0, east - west, view.cssH);
  const vApp = snap.world.vWSy - snap.observer.vy;
  const dir = vApp < 0 ? -1 : 1;
  const phase = ((vApp * state.time * 12) % 28 + 28) % 28;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.38)";
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < 24; i += 1) {
    const x = west + 16 + (i % 8) * ((east - west - 32) / 7);
    const y = ((i * 37 + phase) % (view.cssH + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x, y + 9 * dir);
    ctx.lineTo(x + 6, y);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i += 1) {
    const x = west + 18 + hash01(i * 3.1) * (east - west - 36);
    const y0 = hash01(i * 7.7) * view.cssH;
    const y = (y0 + vApp * state.time * view.scaleY + view.cssH * 8) % view.cssH;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    paint(ctx, i % 2 ? "#f97316" : "#ffffff", "#0f172a", 1.2);
  }
}

function drawDriftGauge(ctx, view, state, snap, east) {
  const pierRight = east + 22;
  const x = pierRight + 12;
  const labelX = x + 10;
  ctx.save();
  ctx.strokeStyle = "#f1f5f9";
  ctx.fillStyle = "#f1f5f9";
  ctx.lineWidth = 1.5;
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const yTop = FERRY_VIEW_PAD;
  const yBot = view.cssH - FERRY_VIEW_PAD;
  ctx.beginPath();
  ctx.moveTo(x, yTop);
  ctx.lineTo(x, yBot);
  ctx.stroke();
  for (let y = FERRY_VIEW_Y_MIN; y <= FERRY_VIEW_Y_MAX; y += 5) {
    const py = worldToY(y, view, 1);
    if (py < yTop - 2 || py > yBot + 2) continue;
    ctx.strokeStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + (y % 10 === 0 ? 8 : 4), py);
    ctx.stroke();
    if (y % 10 !== 0) continue;
    if (y === 0) {
      roundRect(ctx, labelX - 4, py - 8, 20, 16, 8);
      paint(ctx, "#0f172a", "#1e293b", 1);
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.fillText("0", labelX + 6, py + 0.5);
      ctx.textAlign = "left";
      ctx.fillStyle = "#f1f5f9";
    } else {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillText(y > 0 ? `+${y}` : `\u2212${Math.abs(y)}`, labelX, py);
    }
  }
  const land = landingY(state);
  if (land != null) {
    const py = worldToY(land, view, 1);
    ctx.fillStyle = CRIMSON;
    ctx.beginPath();
    ctx.moveTo(x - 10, py);
    ctx.lineTo(x, py - 6);
    ctx.lineTo(x, py + 6);
    ctx.closePath();
    ctx.fill();
    ctx.font = "700 9px Figtree, sans-serif";
    const badge = "y_land";
    const bw = ctx.measureText(badge).width + 12;
    const bx = east - 18 - bw;
    roundRect(ctx, bx, py - 8, bw, 16, 8);
    paint(ctx, "rgba(15, 23, 42, 0.88)", CRIMSON, 1.2);
    ctx.fillStyle = "#fecaca";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badge, bx + bw / 2, py + 0.5);
  }
  ctx.restore();
  void snap;
}

function drawFerryIdBadge(ctx, x, y) {
  ctx.save();
  ctx.font = "700 9px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(FERRY_ID).width + 12;
  roundRect(ctx, x - w / 2, y - 8, w, 16, 8);
  paint(ctx, "rgba(15, 23, 42, 0.82)", "rgba(248, 250, 252, 0.35)", 1);
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(FERRY_ID, x, y + 0.5);
  ctx.restore();
}

function drawFerry(ctx, view, state, snap, west, east) {
  void west;
  const x = worldToX(snap.world.xF, view, 1);
  const y = worldToY(snap.world.yF, view, 1);
  const th = (-state.headingDeg * Math.PI) / 180;
  isolateHero(ctx, () => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(th);
    ctx.fillStyle = "rgba(248,250,252,0.55)";
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-8, 10);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-8, -10);
    ctx.closePath();
    ctx.fill();
    roundRect(ctx, -28, -12, 56, 24, 8);
    paint(ctx, "#1e3a5f", INK, 2.2);
    ctx.fillStyle = "#f97316";
    ctx.fillRect(-26, -12, 52, 3);
    ctx.fillRect(-26, 9, 52, 3);
    roundRect(ctx, -10, -8, 22, 16, 3);
    paint(ctx, "#f8fafc", INK, 1.4);
    roundRect(ctx, -4, -6, 12, 8, 2);
    paint(ctx, "#bae6fd", INK, 1);
    ctx.fillStyle = "#f97316";
    roundRect(ctx, 8, -10, 7, 4, 1);
    ctx.fill();
    roundRect(ctx, 8, 6, 7, 4, 1);
    ctx.fill();
    ctx.fillStyle = "#64748b";
    for (let i = 0; i < 3; i += 1) {
      roundRect(ctx, -18 + i * 8, -3, 6, 4, 1);
      ctx.fill();
    }
    ctx.restore();
  });
  drawFerryIdBadge(ctx, x - 10, y + 32);

  const land = landingY(state);
  if (land != null && snap.world.vBSx > 1e-6) {
    const landPy = worldToY(land, view, 1);
    ctx.save();
    ctx.strokeStyle = CRIMSON;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(east, landPy);
    ctx.stroke();
    ctx.restore();
  }

  const bw = boatVelocityWater(state.vBW, state.headingDeg);
  const px = 14;
  const py = 14 * (Math.abs(view.scaleY) / Math.max(view.scale, 1e-6)) * Math.sign(view.scaleY || 1);
  const x2 = x + bw.vx * px;
  const y2 = y + bw.vy * py;
  const x3 = x2;
  const y3 = y2 + state.vWS * py;
  const x4 = x + snap.world.vBSx * px;
  const y4 = y + snap.world.vBSy * py;
  drawArrow(ctx, x, y, x2, y2, TEAL, 2.5);
  drawVectorBadge(ctx, (x + x2) / 2, (y + y2) / 2 - 12, "v_BW", TEAL, { fill: "#f8fafc" });
  drawArrow(ctx, x2, y2, x3, y3, AMBER, 2.5);
  drawVectorBadge(ctx, (x2 + x3) / 2 + 14, (y2 + y3) / 2, "v_WS", AMBER, { fill: "#f8fafc" });
  drawArrow(ctx, x, y, x4, y4, CRIMSON, 3);
  drawVectorBadge(ctx, (x + x4) / 2, (y + y4) / 2 + 14, "v_BS", CRIMSON, { fill: "#f8fafc" });
  if (Math.abs(bw.vx) > 0.2 && Math.abs(state.vWS) > 0.2 && Math.abs(state.headingDeg) < 4) {
    ctx.save();
    ctx.strokeStyle = "rgba(15,23,42,0.45)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x2, y);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x, y2);
    ctx.stroke();
    ctx.restore();
  }
}

export function createFerryScene() {
  const cache = createParallaxCache();
  return {
    id: "ferry",
    reset() {},
    draw(ctx, view, state) {
      const snap = snapshot(state);
      const west = bankX(view, "west");
      const east = bankX(view, "east");
      fillBleed(ctx, view, 0, view.cssH);
      ctx.fillStyle = "#4d7c47";
      ctx.fillRect(-OVERSCAN_PX, 0, view.cssW + OVERSCAN_PX * 2, view.cssH);
      const westBuf = ensureCachedLayer(cache, "ferry-west", view, { extraPx: OVERSCAN_PX, key: `w${Math.round(west)}-v2` }, (bctx) => {
        drawWestShore(bctx, view, west);
      });
      const eastBuf = ensureCachedLayer(cache, "ferry-east", view, { extraPx: OVERSCAN_PX, key: `e${Math.round(east)}` }, (bctx) => {
        drawEastShore(bctx, view, east);
      });
      drawRiver(ctx, view, state, snap, west, east);
      if (westBuf) blitCachedLayer(ctx, westBuf, 0, 1);
      else drawWestShore(ctx, view, west);
      if (eastBuf) blitCachedLayer(ctx, eastBuf, 0, 1);
      else drawEastShore(ctx, view, east);
      drawDriftGauge(ctx, view, state, snap, east);
      drawFerry(ctx, view, state, snap, west, east);
      drawTelemetryCard(ctx, "Channel · FERRY-02", telemetryFerry(state, snap));
    },
  };
}

export function ferryView(canvas, state) {
  const shift = screenShift(state);
  const view = createPlanView(canvas, {
    xMin: 0,
    xMax: RIVER_WIDTH,
    yMin: FERRY_VIEW_Y_MIN,
    yMax: FERRY_VIEW_Y_MAX,
    shiftX: shift.x,
    shiftY: shift.y,
    ySign: 1,
    pad: { l: 0, r: 0, t: FERRY_VIEW_PAD, b: FERRY_VIEW_PAD },
  });
  const west = Math.max(HUD_SAFE_X + 72, view.cssW * 0.34);
  const east = view.cssW * 0.8;
  view.scale = (east - west) / RIVER_WIDTH;
  view.originX = west;
  return attachGalileanView(view, shift.x, shift.y);
}
