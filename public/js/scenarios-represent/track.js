/**
 * Championship athletics stadium for Simulation 1.3.
 * Horizontal motion only; gravity stays off. No planetary artwork.
 */

import { formatSigned, formatUnsigned } from "../../../lib/kinematics1d.js";
import { OVERSCAN_PX, fillBleed, frameTime, strokeHeroRim, withHeroIsolation, withLayer } from "../scenarios/layers.js";
import { playRepresentSceneSound } from "./audio.js";
import {
  DOT_A,
  DOT_B,
  RLAYER,
  VEL,
  drawArrow,
  drawCirrus,
  drawContactShadow,
  drawDirectionCue,
  drawGhostTrail,
  drawMotionVectors,
  drawOriginPin,
  drawRuler,
  drawStationPill,
  drawTelemetryCard,
  hash01,
  paint,
  roundRect,
  speedingState,
  telemetryLines,
  worldToX,
} from "./draw.js";
import { TRACK_DOMAIN } from "./worlds.js";

export const BIB = "104";
export const FINISH_M = 50;
const OUTLINE = "#0f172a";
const SKINS = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#f3d1b0"];
const HAIR = ["#1e293b", "#78350f", "#44403c", "#a16207", "#0f172a"];
const SHIRTS = ["#1d4ed8", "#8c2d2d", "#f8fafc", "#f59e0b", "#1e3a5f"];
const BANNERS = ["KINEMATICS", "DELTA-X", "VELOCITY", "AP PHYSICS 1"];
const SPRINTER_H = 42;

function layout(view) {
  const { cssH } = view;
  const roofTopY = Math.max(52, Math.round(cssH * 0.14));
  const fasciaH = 16;
  const brickH = 22;
  const standsBottomY = Math.round(cssH * 0.46);
  const wallH = 18;
  const wallTopY = standsBottomY;
  const wallBottomY = wallTopY + wallH;
  const rulerY = cssH - 18;
  const trackTopY = Math.round(cssH * 0.68);
  const trackBottomY = Math.min(rulerY - 12, Math.max(Math.round(cssH * 0.83), trackTopY + 70));
  const seatsTopY = roofTopY + fasciaH + brickH;
  const seatsH = Math.max(48, wallTopY - seatsTopY);
  const laneH = (trackBottomY - trackTopY) / 4;
  const contactY = trackTopY + laneH * 3.62;
  return {
    roofTopY,
    fasciaH,
    brickH,
    seatsTopY,
    seatsH,
    standsBottomY,
    wallTopY,
    wallBottomY,
    wallH,
    curbH: 8,
    trackTopY,
    trackBottomY,
    laneH,
    contactY,
    sprinterTopY: contactY - SPRINTER_H,
    propY: trackTopY - 4,
    rulerY,
  };
}

function drawTrackSky(ctx, view, lay) {
  const g = ctx.createLinearGradient(0, 0, 0, lay.roofTopY);
  g.addColorStop(0, "#7eb6e2");
  g.addColorStop(1, "#9ec9ea");
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, lay.roofTopY);
}

function drawFloodlights(ctx, view, lay) {
  const xs = [0.15, 0.38, 0.62, 0.85].map((p) => view.cssW * p);
  const y1 = lay.roofTopY;
  const mast = Math.min(44, y1 - 6);
  const y0 = y1 - mast;
  ctx.save();
  for (const x of xs) {
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(x - 7, y1);
    ctx.lineTo(x - 3, y0 + 10);
    ctx.moveTo(x + 7, y1);
    ctx.lineTo(x + 3, y0 + 10);
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y0 + 10);
    for (let i = 0; i < 4; i += 1) {
      const yy = y0 + 12 + i * Math.max(6, (mast - 16) / 4);
      ctx.moveTo(x - 7, yy);
      ctx.lineTo(x + 7, yy);
    }
    ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.fillRect(x - 11, y0, 22, 10);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-OVERSCAN_PX, 0, view.cssW + OVERSCAN_PX * 2, y1);
    ctx.clip();
    ctx.fillStyle = "rgba(254, 240, 138, 0.28)";
    ctx.beginPath();
    ctx.moveTo(x - 12, y0 + 10);
    ctx.lineTo(x + 12, y0 + 10);
    ctx.lineTo(x + 22, y1);
    ctx.lineTo(x - 22, y1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fde047";
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.arc(x + k * 6, y0 + 5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRoof(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "#262f38";
  fillBleed(ctx, view, lay.roofTopY, lay.fasciaH);
  ctx.strokeStyle = "#1b2430";
  ctx.lineWidth = 2;
  for (let x = -OVERSCAN_PX + 20; x < view.cssW + OVERSCAN_PX; x += 70) {
    ctx.beginPath();
    ctx.moveTo(x, lay.roofTopY + lay.fasciaH);
    ctx.lineTo(x + 24, lay.roofTopY + 4);
    ctx.lineTo(x + 48, lay.roofTopY + lay.fasciaH);
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(x + 18, lay.roofTopY + 6, 12, 6);
  }
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 9px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("REGIONAL FINALS", view.cssW * 0.32, lay.roofTopY + lay.fasciaH * 0.58);
  ctx.fillText("KINEMATICS INVITATIONAL", view.cssW * 0.68, lay.roofTopY + lay.fasciaH * 0.58);
  ctx.restore();
}

function drawBrick(ctx, view, lay) {
  const y0 = lay.roofTopY + lay.fasciaH;
  ctx.save();
  ctx.fillStyle = "#785c4a";
  fillBleed(ctx, view, y0, lay.brickH);
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  const rows = Math.max(2, Math.floor(lay.brickH / 7));
  for (let row = 0; row < rows; row += 1) {
    const oy = y0 + row * 7;
    const ox = row % 2 ? 9 : 0;
    for (let x = -OVERSCAN_PX + ox; x < view.cssW + OVERSCAN_PX; x += 18) {
      ctx.strokeRect(x + 0.5, oy + 0.5, 16, 6);
    }
  }
  ctx.restore();
}

function drawFan(ctx, x, y, pal, { cheer = false, t = 0, i = 0 } = {}) {
  const wave = cheer ? Math.sin(t * 0.01 + i) * 6 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = pal.shirt;
  roundRect(ctx, -4, -10, 8, 9, 2);
  ctx.fill();
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(0, -13, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.arc(-0.4, -14.4, 3.1, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal.skin;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.lineTo(-6, -14 + wave);
  ctx.moveTo(4, -8);
  ctx.lineTo(6, -16 + wave);
  ctx.stroke();
  ctx.restore();
}

function drawStands(ctx, view, lay, cheer, t) {
  const y0 = lay.seatsTopY;
  const rowH = lay.seatsH / 5;
  ctx.save();
  for (let r = 0; r < 5; r += 1) {
    ctx.fillStyle = r % 2 ? "#8c2d2d" : "#1e3a5f";
    fillBleed(ctx, view, y0 + r * rowH, rowH);
    ctx.fillStyle = "#cbd5e1";
    for (let x = -OVERSCAN_PX + 40; x < view.cssW + OVERSCAN_PX; x += 92) {
      ctx.fillRect(x, y0 + r * rowH, 8, rowH);
    }
  }
  let n = 0;
  for (let r = 0; r < 5; r += 1) {
    const y = y0 + (r + 0.82) * rowH;
    const per = 28 + r * 2;
    for (let i = 0; i < per; i += 1) {
      const x = -OVERSCAN_PX + 16 + ((i + (r % 2) * 0.4) / per) * (view.cssW + OVERSCAN_PX * 2);
      if (Math.abs((x + 40) % 92) < 10) continue;
      n += 1;
      drawFan(
        ctx,
        x,
        y,
        {
          skin: SKINS[Math.floor(hash01(i + r * 17) * SKINS.length)],
          hair: HAIR[Math.floor(hash01(i + 9) * HAIR.length)],
          shirt: SHIRTS[Math.floor(hash01(i + 3) * SHIRTS.length)],
        },
        { cheer, t, i: i + r * 13 },
      );
    }
  }
  ctx.restore();
  return n;
}

function drawRetainingWall(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "#94a3b8";
  fillBleed(ctx, view, lay.wallTopY, lay.wallH);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  for (let x = -OVERSCAN_PX; x < view.cssW + OVERSCAN_PX; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, lay.wallTopY);
    ctx.lineTo(x + 0.5, lay.wallTopY + lay.wallH);
    ctx.stroke();
  }
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const bannerW = 118;
  let i = 0;
  for (let x = -OVERSCAN_PX + 36; x < view.cssW + OVERSCAN_PX; x += bannerW + 30, i += 1) {
    roundRect(ctx, x, lay.wallTopY + 3, bannerW, lay.wallH - 6, 2);
    paint(ctx, "#1e3a5f", "#334155", 1);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(BANNERS[i % BANNERS.length], x + bannerW / 2, lay.wallTopY + lay.wallH / 2);
  }
  ctx.restore();
}

function drawInfield(ctx, view, lay) {
  const h = Math.max(4, lay.trackTopY - lay.curbH - lay.wallBottomY);
  const g = ctx.createLinearGradient(0, lay.wallBottomY, 0, lay.trackTopY);
  g.addColorStop(0, "#567d46");
  g.addColorStop(1, "#496b3b");
  ctx.fillStyle = g;
  fillBleed(ctx, view, lay.wallBottomY, h + lay.curbH);
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  for (let y = lay.wallBottomY + 2; y < lay.trackTopY - lay.curbH; y += 7) {
    fillBleed(ctx, view, y, 3);
  }
}

function drawCurb(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "#e2e8f0";
  fillBleed(ctx, view, lay.trackTopY - lay.curbH, lay.curbH);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-OVERSCAN_PX, lay.trackTopY - lay.curbH + 0.75, view.cssW + OVERSCAN_PX * 2, lay.curbH - 1.5);
  ctx.restore();
}

function drawApron(ctx, view, lay) {
  const h = view.cssH - lay.trackBottomY;
  const g = ctx.createLinearGradient(0, lay.trackBottomY, 0, view.cssH);
  g.addColorStop(0, "#334155");
  g.addColorStop(0.22, "#262f38");
  g.addColorStop(1, "#1e293b");
  ctx.fillStyle = g;
  fillBleed(ctx, view, lay.trackBottomY, h);
}

function drawScoreboard(ctx, view, state) {
  const x = view.cssW * 0.56;
  const y = view.cssH * 0.31;
  ctx.save();
  roundRect(ctx, x - 86, y, 172, 48, 4);
  paint(ctx, "#0f172a", "#475569", 2);
  ctx.font = "700 11px IBM Plex Mono, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f59e0b";
  ctx.fillText(`RACE CLOCK: ${formatUnsigned(state.time, "s")}`, x - 78, y + 13);
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(`LANE 4  |  BIB ${BIB}`, x - 78, y + 27);
  ctx.fillStyle = "#38bdf8";
  ctx.fillText(`SPEED: ${formatSigned(state.velocity, "m/s")}`, x - 78, y + 41);
  ctx.restore();
}

function drawTrackSurface(ctx, view, lay) {
  const h = lay.trackBottomY - lay.trackTopY;
  ctx.save();
  ctx.fillStyle = "#b84a39";
  fillBleed(ctx, view, lay.trackTopY, h);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i += 1) {
    const y = lay.trackTopY + i * lay.laneH;
    ctx.beginPath();
    ctx.moveTo(-OVERSCAN_PX, y);
    ctx.lineTo(view.cssW + OVERSCAN_PX, y);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(80, 20, 16, 0.18)";
  for (let i = 0; i < 80; i += 1) {
    const x = -OVERSCAN_PX + hash01(i) * (view.cssW + OVERSCAN_PX * 2);
    const y = lay.trackTopY + hash01(i + 4) * h;
    ctx.fillRect(x, y, 1.2, 1.2);
  }
  ctx.restore();
}

function drawLaneHighlight(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "rgba(254, 240, 138, 0.12)";
  fillBleed(ctx, view, lay.trackTopY + lay.laneH * 3, lay.laneH);
  ctx.restore();
}

function drawStartFinish(ctx, view, lay, state, local) {
  const x0 = worldToX(0, view);
  const xf = worldToX(FINISH_M, view);
  ctx.save();
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 ? "#0f172a" : "#f8fafc";
    ctx.fillRect(x0 - 4, lay.trackTopY + i * ((lay.trackBottomY - lay.trackTopY) / 8), 8, (lay.trackBottomY - lay.trackTopY) / 8);
  }
  roundRect(ctx, x0 - 10, lay.contactY - 2, 14, 6, 1);
  paint(ctx, "#1d4ed8", OUTLINE, 1.2);
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(x0 - 12, lay.contactY + 2, 4, 8);
  ctx.fillRect(x0 + 4, lay.contactY + 2, 4, 8);

  ctx.fillStyle = "#dc2626";
  ctx.fillRect(xf - 3, lay.trackTopY - 18, 6, lay.trackBottomY - lay.trackTopY + 18);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(xf - 3, lay.trackTopY - 18, 6, 8);
  ctx.font = "700 9px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("50 m", xf + 10, lay.trackTopY - 14);
  const snapped = state.position >= FINISH_M - 0.15;
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (snapped && local.tapeBroken) {
    ctx.moveTo(xf - 18, lay.trackTopY + 8);
    ctx.quadraticCurveTo(xf - 8, lay.trackTopY + 22, xf - 4, lay.trackTopY + 28);
    ctx.moveTo(xf + 18, lay.trackTopY + 8);
    ctx.quadraticCurveTo(xf + 8, lay.trackTopY + 16, xf + 4, lay.trackTopY + 26);
  } else {
    ctx.moveTo(xf - 18, lay.trackTopY + 6);
    ctx.lineTo(xf + 18, lay.trackTopY + 6);
  }
  ctx.stroke();
  ctx.restore();
}

function drawOfficial(ctx, view, lay, flash) {
  const x = worldToX(-1.2, view);
  const y = lay.propY;
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y + 1.5, 9, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-5, -12, 10, 12);
  ctx.fillStyle = "#dc2626";
  roundRect(ctx, -6, -22, 12, 12, 3);
  ctx.fill();
  ctx.fillStyle = "#e0ac69";
  ctx.beginPath();
  ctx.arc(0, -24, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-5, -28, 10, 3);
  ctx.fillStyle = flash ? "#facc15" : "#334155";
  ctx.fillRect(7, -20, 7, 5);
  if (flash) {
    ctx.fillStyle = "rgba(250, 204, 21, 0.55)";
    ctx.beginPath();
    ctx.arc(11, -17, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTripod(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y + 1.4, 9, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - 22);
  ctx.lineTo(x - 8, y);
  ctx.moveTo(x, y - 22);
  ctx.lineTo(x + 8, y);
  ctx.moveTo(x, y - 22);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 5, y - 28, 10, 7);
  ctx.restore();
}

function drawTimingBeams(ctx, view, lay) {
  ctx.save();
  ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
  ctx.lineWidth = 1.6;
  for (const m of [0, 25, 50]) {
    const x = worldToX(m, view);
    ctx.beginPath();
    ctx.moveTo(x, lay.trackTopY);
    ctx.lineTo(x, lay.trackBottomY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTent(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y + 1.6, 22, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 14);
  ctx.lineTo(x - 20, y);
  ctx.moveTo(x + 18, y - 14);
  ctx.lineTo(x + 20, y);
  ctx.moveTo(x - 14, y - 14);
  ctx.lineTo(x - 16, y);
  ctx.moveTo(x + 14, y - 14);
  ctx.lineTo(x + 16, y);
  ctx.stroke();
  ctx.fillStyle = "#1e3a5f";
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 16);
  ctx.lineTo(x, y - 32);
  ctx.lineTo(x + 22, y - 16);
  ctx.lineTo(x + 18, y - 12);
  ctx.lineTo(x - 18, y - 12);
  ctx.closePath();
  paint(ctx, "#1e3a5f", OUTLINE, 1.2);
  ctx.fillStyle = "#78716c";
  ctx.fillRect(x - 12, y - 8, 16, 3);
  ctx.fillRect(x - 11, y - 5, 2, 5);
  ctx.fillRect(x + 1, y - 5, 2, 5);
  ctx.fillStyle = "#2563eb";
  ctx.fillRect(x + 8, y - 10, 8, 10);
  ctx.fillStyle = "#93c5fd";
  ctx.fillRect(x + 8, y - 10, 8, 2);
  ctx.restore();
}

function drawHurdles(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.beginPath();
  ctx.ellipse(x + 8, y + 1.2, 12, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f8fafc";
  ctx.fillStyle = "#1e293b";
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(x + i * 8, y - 12, 6, 12);
    ctx.strokeRect(x + i * 8, y - 12, 6, 12);
  }
  ctx.restore();
}

function drawDistanceMarkers(ctx, view, lay) {
  const curbTop = lay.trackTopY - lay.curbH;
  ctx.save();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  for (const m of [0, 10, 20, 30, 40]) {
    const x = worldToX(m, view);
    const pillY = lay.trackTopY - 26;
    ctx.beginPath();
    ctx.moveTo(x, pillY);
    ctx.lineTo(x, curbTop);
    ctx.stroke();
    drawStationPill(ctx, x, pillY, [`${m} m`]);
  }
  ctx.restore();
}

function drawOriginGuide(ctx, view, lay) {
  const x = worldToX(0, view);
  ctx.save();
  ctx.strokeStyle = "#eab308";
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x, lay.trackTopY);
  ctx.lineTo(x, lay.rulerY - 6);
  ctx.stroke();
  ctx.restore();
}

function drawSprinterVelocity(ctx, view, state, x, sprinterTopY) {
  if (Math.abs(state.velocity) < 0.08) return;
  const y = sprinterTopY - 12;
  const vPx = Math.max(-80, Math.min(80, state.velocity * 6));
  const clampX = (px) => Math.max(12, Math.min(view.cssW - 12, px));
  const x1 = clampX(x);
  const x2 = clampX(x + vPx);
  drawArrow(ctx, x1, y, x2, y, VEL, 2.6);
  const label = formatSigned(state.velocity, "m/s");
  ctx.save();
  ctx.font = "700 10px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lx = clampX(x2);
  const ly = y - 14;
  const tw = ctx.measureText(label).width + 10;
  roundRect(ctx, lx - tw / 2, ly - 8, tw, 16, 4);
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.strokeText(label, lx, ly);
  ctx.fillStyle = VEL;
  ctx.fillText(label, lx, ly);
  ctx.restore();
}

function drawSprinter(ctx, x, y, state, local) {
  const mode = speedingState(state);
  const face = state.velocity < -0.08 ? -1 : 1;
  const speed = Math.abs(state.velocity);
  const stride = mode === "idle" || mode === "poised" ? 0 : Math.sin(local.gait) * (mode === "brake" ? 0.28 : 0.55);
  const lean = mode === "poised" ? 18 : mode === "accel" ? 19 : mode === "brake" ? 6 : 10;
  ctx.save();
  drawContactShadow(ctx, x, y + 2, 14, 3.2);
  ctx.translate(x, y);
  ctx.rotate((face * lean * Math.PI) / 180);
  ctx.save();
  ctx.scale(face, 1);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.lineTo(-8 + stride * 9, 8);
  ctx.moveTo(4, -10);
  ctx.lineTo(8 - stride * 9, 8);
  ctx.moveTo(-3, -20);
  ctx.lineTo(-10 - stride * 6, -6);
  ctx.moveTo(3, -20);
  ctx.lineTo(10 + stride * 6, -8);
  ctx.stroke();
  ctx.fillStyle = "#f97316";
  roundRect(ctx, -12 + stride * 9, 7, 9, 4, 1);
  ctx.fill();
  roundRect(ctx, 4 - stride * 9, 7, 9, 4, 1);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-12 + stride * 9, 10, 9, 1.2);
  ctx.fillRect(4 - stride * 9, 10, 9, 1.2);
  ctx.fillStyle = "#1e293b";
  roundRect(ctx, -7, -12, 14, 14, 3);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, -8, -28, 16, 16, 4);
  paint(ctx, "#1d4ed8", OUTLINE, 2.2);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(-8, -16, 16, 3);
  ctx.beginPath();
  ctx.arc(0, -36, 6.2, 0, Math.PI * 2);
  paint(ctx, "#e0ac69", OUTLINE, 1.6);
  ctx.beginPath();
  ctx.arc(0, -36, 6.2, Math.PI * 1.1, Math.PI * 1.9);
  strokeHeroRim(ctx);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-6.5, -42, 13, 3);
  ctx.restore();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(BIB, 0, -20);
  ctx.restore();
  if (mode === "accel" && speed > 2) {
    ctx.save();
    ctx.fillStyle = "rgba(185, 28, 28, 0.45)";
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(x - face * (10 + i * 3), y + 1 - (i % 2), 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function flavorPrompt(spec) {
  if (!spec) return "";
  if (spec.type === "stop-time") return "Find when the sprinter’s velocity first hits zero — the plant-foot turn.";
  if (spec.type === "area-vt") return "Signed area under v(t) is how far Lane 4 has displaced, not how far the legs have run.";
  if (spec.type === "motion-kind") return spec.prompt.replace("object", "sprinter");
  return spec.prompt.replace("object", "sprinter");
}

export function createTrackScene() {
  const local = {
    gait: 0,
    lastX: 0,
    tapeBroken: false,
    flashUntil: 0,
    pistolPlayed: false,
    crowd: 0,
  };
  return {
    id: "track",
    domain: TRACK_DOMAIN,
    reset() {
      local.gait = 0;
      local.tapeBroken = false;
      local.flashUntil = 0;
      local.pistolPlayed = false;
    },
    tick(dt, state) {
      const strideLen = 1.35;
      local.gait += (Math.abs(state.velocity) > 0.15 ? (state.position - local.lastX) / strideLen : 0) * Math.PI * 2;
      local.lastX = state.position;
      if (state.time < 0.12 && state.time > 0 && !local.pistolPlayed) {
        local.pistolPlayed = true;
        local.flashUntil = state.time + 0.18;
        playRepresentSceneSound("pistol");
      }
      if (state.position >= FINISH_M - 0.1 && !local.tapeBroken) {
        local.tapeBroken = true;
        playRepresentSceneSound("tape");
      }
    },
    flavorPrompt,
    draw(ctx, view, frame) {
      const state = frame.state;
      const lay = layout(view);
      const t = frameTime(frame);
      const entityX = worldToX(state.position, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const cheer = state.position > 40;
      const layerOpts = { entityX, centerX, time: t, amp: 0 };
      drawTrackSky(ctx, view, lay);
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.SKY, blur: 0.55, opacity: 0.85 }, () => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-OVERSCAN_PX, 0, view.cssW + OVERSCAN_PX * 2, lay.roofTopY);
        ctx.clip();
        drawCirrus(ctx, view, t);
        ctx.restore();
      });
      drawFloodlights(ctx, view, lay);
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.MID, blur: 0.55, saturate: 0.82 }, () => {
        drawRoof(ctx, view, lay);
        drawBrick(ctx, view, lay);
        local.crowd = drawStands(ctx, view, lay, cheer, t);
        drawRetainingWall(ctx, view, lay);
      });
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.NEAR }, () => {
        drawInfield(ctx, view, lay);
        drawCurb(ctx, view, lay);
      });
      ctx.filter = "none";
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.FORE }, () => {
        drawApron(ctx, view, lay);
        drawTrackSurface(ctx, view, lay);
        drawLaneHighlight(ctx, view, lay);
        drawStartFinish(ctx, view, lay, state, local);
        drawHurdles(ctx, worldToX(56, view), lay.propY);
        drawDistanceMarkers(ctx, view, lay);
        drawTent(ctx, worldToX(-4.5, view), lay.propY);
        drawOfficial(ctx, view, lay, state.time < 0.18);
        drawTripod(ctx, worldToX(0, view), lay.propY);
        drawTripod(ctx, worldToX(25, view), lay.propY);
        drawTripod(ctx, worldToX(50, view), lay.propY);
        drawTimingBeams(ctx, view, lay);
        drawOriginGuide(ctx, view, lay);
        if (frame.showTrail !== false) drawGhostTrail(ctx, view, state, lay.contactY + 10, { color: DOT_A });
        if (frame.stateB) drawGhostTrail(ctx, view, frame.stateB, lay.contactY - 8, { color: DOT_B });
        withHeroIsolation(ctx, () => drawSprinter(ctx, entityX, lay.contactY, state, local));
        if (frame.stateB) {
          withHeroIsolation(ctx, () => {
            drawSprinter(ctx, worldToX(frame.stateB.position, view), lay.contactY - 14, frame.stateB, local);
          });
        }
        if (frame.showVectors) drawSprinterVelocity(ctx, view, state, entityX, lay.sprinterTopY);
        drawMotionVectors(ctx, view, state, lay.contactY, { show: frame.showVectors, skipVelocity: true });
        drawRuler(ctx, view, lay.rulerY, { dark: true, edgeToEdge: true, font: "700 11px IBM Plex Mono, monospace", width: 1.5 });
        drawOriginPin(ctx, view, lay.rulerY, { lift: 6 });
      });
      drawScoreboard(ctx, view, state);
      drawTelemetryCard(ctx, "Lane 4 · BIB 104", telemetryLines(state));
      drawDirectionCue(ctx, 28, { pill: true });
    },
  };
}
