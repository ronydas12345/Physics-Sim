/**
 * Indoor hockey-rink scenario for Simulation 1.2.
 * Player motion is one-dimensional; the arena is illustration only.
 */

import { playMotionSceneSound } from "./audio.js";
import {
  ACC,
  DISP,
  INK,
  drawAxisStrip,
  drawMotionVectors,
  drawOriginMark,
  drawSky,
  drawStars,
  drawTelemetry,
  drawVectorLegend,
  hash01,
  paint,
  roundRect,
  speedingState,
  telemetryLines,
  worldToX,
} from "./draw.js";
import { LAYER, OVERSCAN_PX, fillBleed, frameTime, withLayer } from "../scenarios/layers.js";
import { motionWorld } from "./worlds.js";

export const SEAT_ROWS = 5;
export const SEAT_ROW_H = 15;
export const JERSEY_NUMBER = "17";
export const GOAL_LEFT_M = -14.5;
export const GOAL_RIGHT_M = 16.5;
export const AISLE_M = Object.freeze([-11, 1, 18]);

const OUTLINE = "#0f172a";
const FAN_INK = "#1e242b";
const DEG = Math.PI / 180;
const SKINS = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524"];
const HAIR = ["#1e293b", "#78350f", "#44403c", "#a16207", "#0f172a", "#991b1b"];
const JERSEYS = ["#991b1b", "#1d4ed8", "#f8fafc", "#d97706"];

function rinkLayout(view) {
  const skateY = view.floorY + 2;
  const iceTopY = skateY - 70;
  const iceBottomY = skateY + 32;
  const dasherH = 14;
  const dasherTopY = iceTopY - dasherH;
  const glassH = 26;
  const glassTopY = dasherTopY - glassH;
  const roofH = 28;
  const brickH = 34;
  const brickTop = roofH;
  const brickBottom = roofH + brickH;
  const seatsTop = brickBottom;
  const seatsBottom = glassTopY;
  return {
    skateY,
    iceTopY,
    iceBottomY,
    dasherTopY,
    glassTopY,
    roofH,
    brickTop,
    brickBottom,
    seatsTop,
    seatsBottom,
  };
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function formatClock(t) {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

function aisleXs(view) {
  return AISLE_M.map((wx) => worldToX(wx, view));
}

function nearAisle(x, aisles, pad = 12) {
  return aisles.some((ax) => Math.abs(x - ax) < pad);
}

function drawRoof(ctx, view, layout) {
  const { cssW } = view;
  const h = layout.roofH;
  ctx.save();
  ctx.fillStyle = "#262f38";
  fillBleed(ctx, view, 0, h);
  ctx.strokeStyle = "#1b2430";
  ctx.lineWidth = 2;
  for (let x = 12; x < cssW + 20; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 22, 6);
    ctx.lineTo(x + 44, h);
    ctx.stroke();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(x + 22, 11, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    ctx.beginPath();
    ctx.moveTo(x + 18, 14);
    ctx.lineTo(x + 4, layout.iceTopY);
    ctx.lineTo(x + 40, layout.iceTopY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(203,213,225,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(cssW, 8);
  ctx.stroke();
  ctx.restore();
}

function drawBrickWall(ctx, view, layout, world) {
  const { cssW } = view;
  const y0 = layout.brickTop;
  const h = layout.brickBottom - layout.brickTop;
  const wall = world.earth ? "#6e5849" : world.groundDark;
  const brick = world.earth ? "#7a6354" : world.ground;
  ctx.save();
  ctx.fillStyle = wall;
  fillBleed(ctx, view, y0, h);
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 1;
  const bw = 18;
  const bh = 8;
  for (let row = 0; row < Math.ceil(h / bh); row += 1) {
    const oy = y0 + row * bh;
    const ox = row % 2 ? bw / 2 : 0;
    ctx.fillStyle = row % 3 === 0 ? brick : wall;
    for (let x = -OVERSCAN_PX + ox; x < cssW + OVERSCAN_PX; x += bw) {
      ctx.fillRect(x + 1, oy + 1, bw - 2, bh - 2);
      ctx.strokeRect(x + 0.5, oy + 0.5, bw - 1, bh - 1);
    }
  }
  const winY = y0 + 8;
  for (let i = 0; i < 6; i += 1) {
    const wx = 28 + (i * (cssW - 56)) / 5;
    if (Math.abs(wx - cssW / 2) < 92) continue;
    roundRect(ctx, wx - 11, winY, 22, 18, 2);
    paint(ctx, "#93c5fd", "#5b7387", 1.1);
    ctx.strokeStyle = "#5b7387";
    ctx.beginPath();
    ctx.moveTo(wx, winY);
    ctx.lineTo(wx, winY + 18);
    ctx.moveTo(wx - 11, winY + 9);
    ctx.lineTo(wx + 11, winY + 9);
    ctx.stroke();
  }
  ctx.restore();
}

function drawScoreboard(ctx, view, layout, frame, flash) {
  const w = 156;
  const h = 42;
  const x = view.cssW / 2 - w / 2;
  const y = layout.brickTop + 2;
  roundRect(ctx, x, y, w, h, 4);
  paint(ctx, "#1e293b", OUTLINE, 1.4);
  const homeOn = flash?.ok === true;
  const awayOn = flash?.ok === false;
  ctx.fillStyle = homeOn ? "#ef4444" : "#7f1d1d";
  ctx.fillRect(x + 6, y + 5, 66, 18);
  ctx.fillStyle = awayOn ? "#3b82f6" : "#1e3a8a";
  ctx.fillRect(x + 84, y + 5, 66, 18);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const board = frame.scoreboard || { home: 0, away: 0 };
  ctx.fillText(`HOME  ${board.home}`, x + 39, y + 14);
  ctx.fillText(`AWAY  ${board.away}`, x + 117, y + 14);
  ctx.fillStyle = "#4ade80";
  ctx.font = "700 10px IBM Plex Mono, monospace";
  const period = frame.challenge?.active ? "CH" : "P1";
  ctx.fillText(`${period}  ${formatClock(frame.state?.time || 0)}`, view.cssW / 2, y + 32);
}

function drawSeats(ctx, view, layout, world) {
  const { cssW } = view;
  const y0 = layout.seatsTop;
  const y1 = layout.seatsBottom;
  const rows = SEAT_ROWS;
  const colors = world.earth
    ? ["#6b2121", "#1e3a5f", "#2c3540", "#6b2121", "#1e3a5f"]
    : [world.groundDark, world.ground, world.soil, world.groundDark, world.ground];
  ctx.save();
  for (let r = 0; r < rows; r += 1) {
    const ry = y0 + r * SEAT_ROW_H;
    const h = r === rows - 1 ? Math.max(SEAT_ROW_H, y1 - ry) : SEAT_ROW_H;
    ctx.fillStyle = colors[r % colors.length];
    fillBleed(ctx, view, ry, h);
    ctx.strokeStyle = "#1e242b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-OVERSCAN_PX, ry + h);
    ctx.lineTo(cssW + OVERSCAN_PX, ry + h);
    ctx.stroke();
  }
  const aisles = [...aisleXs(view), worldToX(-13, view), worldToX(22, view)];
  aisles.forEach((ax) => {
    if (ax < -30 || ax > cssW + 30) return;
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(ax - 9, y0, 18, y1 - y0);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1;
    for (let y = y0 + 4; y < y1; y += 5) {
      ctx.beginPath();
      ctx.moveTo(ax - 8, y);
      ctx.lineTo(ax + 8, y);
      ctx.stroke();
    }
  });
  ctx.restore();
}

function fanPalette(i, world) {
  if (world.suits) {
    return { jersey: "#e2e8f0", skin: "#d7e0e6", hair: "#94a3b8", helmet: true };
  }
  return {
    jersey: JERSEYS[i % JERSEYS.length],
    skin: SKINS[i % SKINS.length],
    hair: HAIR[i % HAIR.length],
    helmet: false,
  };
}

function drawFan(ctx, x, y, pal, { standing, mood, t, i }) {
  const bob = mood === "glad"
    ? Math.sin(t * 9 + i) * 1.1
    : mood === "sad"
      ? 0.6
      : Math.sin(t * 1.2 + i) * 0.8;
  const py = y + bob;
  const tw = 8;
  const th = standing ? 12 : 8;
  const ty = py - th;
  ctx.save();
  ctx.lineWidth = 1;
  roundRect(ctx, x - tw / 2, ty, tw, th, 1);
  paint(ctx, pal.jersey, FAN_INK, 1);
  if (standing && mood === "glad") {
    ctx.strokeStyle = FAN_INK;
    ctx.beginPath();
    ctx.moveTo(x - 2, ty + 2);
    ctx.lineTo(x - 5, ty - 4);
    ctx.moveTo(x + 2, ty + 2);
    ctx.lineTo(x + 5, ty - 3);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, ty - 2.2, 2.2, 0, Math.PI * 2);
  if (pal.helmet) {
    paint(ctx, "#d9dde4", FAN_INK, 0.8);
    ctx.beginPath();
    ctx.ellipse(x + 0.6, ty - 2.2, 1.4, 1.1, 0, 0, Math.PI * 2);
    paint(ctx, "#7aa0b8", "#355060", 0.6);
  } else {
    paint(ctx, pal.skin, FAN_INK, 0.8);
    ctx.beginPath();
    ctx.ellipse(x, ty - 3.2, 2.1, 1.2, 0, Math.PI, 0, true);
    paint(ctx, pal.hair, FAN_INK, 0.6);
  }
  ctx.restore();
}

function drawCrowd(ctx, view, layout, world, mood, t, cheer) {
  const aisles = aisleXs(view);
  const y0 = layout.seatsTop;
  const crowdMood = cheer ? "glad" : mood;
  for (let r = 0; r < SEAT_ROWS; r += 1) {
    const y = y0 + (r + 0.85) * SEAT_ROW_H;
    const per = 36 + r * 3;
    const stagger = r % 2 ? 0.45 : 0;
    for (let i = 0; i < per; i += 1) {
      const x = 10 + ((i + stagger + 0.5) / (per + stagger)) * (view.cssW - 20);
      if (nearAisle(x, aisles, 11)) continue;
      const pal = fanPalette(i + r * 41, world);
      const standing = crowdMood === "glad" ? i % 5 !== 3 : i % 11 === 2 && r === SEAT_ROWS - 1;
      drawFan(ctx, x, y, pal, { standing, mood: crowdMood, t, i: i + r * 17 });
    }
  }
}

function drawIce(ctx, view, layout) {
  const { iceTopY, iceBottomY, skateY } = layout;
  ctx.save();
  const ice = ctx.createLinearGradient(0, iceTopY, 0, iceBottomY);
  ice.addColorStop(0, "#e6f0f7");
  ice.addColorStop(1, "#d5e5f0");
  ctx.fillStyle = ice;
  ctx.fillRect(0, iceTopY, view.cssW, iceBottomY - iceTopY);
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 0.75;
  for (let i = 0; i < 7; i += 1) {
    const x = 40 + i * (view.cssW / 7);
    ctx.beginPath();
    ctx.moveTo(x, iceTopY + 10);
    ctx.quadraticCurveTo(x + 30, skateY - 8, x + 8, iceBottomY - 8);
    ctx.stroke();
  }

  const red = (wx, width) => {
    const px = worldToX(wx, view);
    ctx.strokeStyle = wx === 0 ? "#c2410c" : "#dc2626";
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(px, iceTopY);
    ctx.lineTo(px, iceBottomY);
    ctx.stroke();
  };
  red(0, 3);
  ctx.strokeStyle = "rgba(248,250,252,0.85)";
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(worldToX(0, view), iceTopY);
  ctx.lineTo(worldToX(0, view), iceBottomY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#1d4ed8";
  ctx.lineWidth = 2.5;
  [-7.5, 7.5].forEach((wx) => {
    const px = worldToX(wx, view);
    ctx.beginPath();
    ctx.moveTo(px, iceTopY);
    ctx.lineTo(px, iceBottomY);
    ctx.stroke();
  });
  red(GOAL_LEFT_M, 1.5);
  red(GOAL_RIGHT_M, 1.5);

  const cx = worldToX(0, view);
  ctx.strokeStyle = "#c2410c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, skateY - 10, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(cx, skateY - 10, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoal(ctx, px, layout, face) {
  const { skateY, iceTopY } = layout;
  const h = 32;
  const half = 14;
  const depth = 14;
  ctx.save();
  ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
  ctx.beginPath();
  ctx.ellipse(px + face * 10, skateY - 2, 16, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (face > 0) ctx.arc(px, skateY - 2, 14, -0.15, Math.PI + 0.15, true);
  else ctx.arc(px, skateY - 2, 14, Math.PI - 0.15, 0.15, true);
  ctx.stroke();

  const backX = px - face * depth;
  const topY = skateY - h;
  const backTop = topY + 5;
  ctx.beginPath();
  ctx.moveTo(px - half, skateY);
  ctx.lineTo(px + half, skateY);
  ctx.lineTo(backX + half * 0.55, skateY - 6);
  ctx.lineTo(backX + half * 0.55, backTop);
  ctx.lineTo(backX - half * 0.55, backTop);
  ctx.lineTo(backX - half * 0.55, skateY - 6);
  ctx.closePath();
  ctx.fillStyle = "rgba(248,250,252,0.72)";
  ctx.fill();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(px + i * 2.2, skateY);
    ctx.lineTo(backX + i * 1.1, backTop);
    ctx.stroke();
  }
  for (let j = 0; j < 5; j += 1) {
    const t = j / 4;
    ctx.beginPath();
    ctx.moveTo(px - half + t * 2, skateY - t * h);
    ctx.lineTo(px + half - t * 2, skateY - t * h);
    ctx.stroke();
  }
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(px - half, skateY);
  ctx.lineTo(px - half, topY);
  ctx.lineTo(px + half, topY);
  ctx.lineTo(px + half, skateY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px - half, topY);
  ctx.lineTo(backX - half * 0.55, backTop);
  ctx.lineTo(backX + half * 0.55, backTop);
  ctx.lineTo(px + half, topY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(backX - half * 0.55, backTop);
  ctx.lineTo(backX - half * 0.55, skateY - 6);
  ctx.moveTo(backX + half * 0.55, backTop);
  ctx.lineTo(backX + half * 0.55, skateY - 6);
  ctx.stroke();
  ctx.restore();
  void iceTopY;
}

function drawDashersAndGlass(ctx, view, layout) {
  const { dasherTopY, iceTopY, glassTopY } = layout;
  const { cssW } = view;
  ctx.save();
  ctx.fillStyle = "#e7e2d8";
  ctx.fillRect(0, dasherTopY, cssW, iceTopY - dasherTopY);
  ctx.fillStyle = "#1e40af";
  ctx.fillRect(0, dasherTopY, cssW, 2);
  ctx.fillStyle = "#eab308";
  ctx.fillRect(0, iceTopY - 2, cssW, 2);
  const ads = ["AP LAB", "VECTORS", "Δx / Δt", "NORTH END", "KINE LAB"];
  ads.forEach((ad, i) => {
    const ax = 36 + i * ((cssW - 72) / ads.length);
    roundRect(ctx, ax, dasherTopY + 3, 70, 8, 1);
    paint(ctx, i % 2 ? "#1e3a8a" : "#0f766e", OUTLINE, 0.7);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 7px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ad, ax + 35, dasherTopY + 7);
  });
  ctx.fillStyle = "rgba(219, 234, 254, 0.22)";
  ctx.fillRect(0, glassTopY, cssW, dasherTopY - glassTopY);
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(20, glassTopY + 4);
  ctx.lineTo(cssW * 0.35, dasherTopY - 4);
  ctx.stroke();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.5;
  for (let x = 18; x < cssW; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, glassTopY);
    ctx.lineTo(x, dasherTopY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBenchPlayer(ctx, x, y, home, world, t, i) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(15,23,42,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 6, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, -5, -11, 10, 8, 2);
  paint(ctx, world.suits ? "#e2e8f0" : home ? "#1e3a8a" : "#7f1d1d", OUTLINE, 1);
  ctx.beginPath();
  ctx.arc(0, -14, 3.4, 0, Math.PI * 2);
  paint(ctx, world.suits ? "#d7e0e6" : "#334155", OUTLINE, 1);
  ctx.fillStyle = "rgba(56,189,248,0.45)";
  ctx.beginPath();
  ctx.ellipse(1, -14, 2, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(6, -6);
  ctx.lineTo(11, 2 + Math.sin(t + i) * 0.4);
  ctx.stroke();
  ctx.restore();
}

function drawBenches(ctx, view, layout, world, t) {
  const y = layout.dasherTopY - 2;
  const drawBench = (wx, home) => {
    const x = worldToX(wx, view);
    roundRect(ctx, x - 38, y - 12, 76, 14, 2);
    paint(ctx, home ? "#1e3a8a" : "#7f1d1d", OUTLINE, 1.1);
    for (let i = 0; i < 4; i += 1) {
      drawBenchPlayer(ctx, x - 24 + i * 16, y + 2, home, world, t, i);
    }
  };
  drawBench(-12, true);
  drawBench(12, false);
}

function drawTrails(ctx, trails, now) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  trails.forEach((seg) => {
    const age = now - seg.at;
    if (age > 2.5) return;
    ctx.globalAlpha = 0.75 * (1 - age / 2.5);
    ctx.beginPath();
    ctx.moveTo(seg.x - 2, seg.y);
    ctx.lineTo(seg.x - 2 - seg.face * 10, seg.y);
    ctx.moveTo(seg.x + 2, seg.y);
    ctx.lineTo(seg.x + 2 - seg.face * 10, seg.y);
    ctx.stroke();
  });
  ctx.restore();
}

function drawParticles(ctx, particles) {
  particles.forEach((p) => {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a * (p.kind === "mist" ? 0.35 : p.kind === "frost" ? 0.85 : 1);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ang || 0);
    if (p.kind === "mist") {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "frost") {
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, -p.r);
      ctx.lineTo(p.r * 0.7, p.r * 0.4);
      ctx.lineTo(-p.r * 0.6, p.r * 0.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  });
}

function emitSpray(local, x, skateY, state, dt) {
  const v = state.velocity;
  const a = state.acceleration;
  const speed = Math.abs(v);
  const accel = Math.abs(a);
  const braking = Math.sign(a) !== Math.sign(v) && accel > 1.5 && speed > 0.12 && Math.sign(v) !== 0;
  const frames = dt * 60;
  let n = 0;
  if (speed < 0.15) n = 0;
  else if (speed < 2.5) n = rand(1, 2);
  else if (speed < 6) n = rand(4, 6);
  else n = rand(10, 15);
  if (braking || speed >= 6) n = Math.max(n, rand(10, 15));
  const count = Math.round(n * frames);
  const emitX = x - Math.sign(v || 1) * 4;
  const emitY = skateY;
  for (let i = 0; i < count; i += 1) {
    if (local.particles.length > 140) local.particles.shift();
    let vx;
    let vy;
    let r;
    let kind = "chip";
    if (speed < 2.5) {
      vx = -v * 0.25 + rand(-12, 12);
      vy = rand(-18, -6);
      r = rand(1.0, 1.6);
    } else if (speed < 6 && !braking) {
      vx = -v * 0.45 + rand(-28, 20);
      vy = rand(-42, -12);
      r = rand(1.2, 2.4);
    } else {
      vx = -v * 0.65 + rand(-55, 35);
      vy = rand(-78, -22);
      r = rand(2, 3.5);
      const pick = Math.random();
      kind = pick > 0.7 ? "mist" : pick > 0.4 ? "frost" : "chip";
      if (kind === "mist") r = rand(5, 9);
    }
    local.particles.push({
      x: emitX + rand(-2, 2),
      y: emitY,
      vx,
      vy,
      r,
      kind,
      ang: rand(0, Math.PI),
      spin: rand(-6, 6),
      life: rand(0.35, 0.75),
      maxLife: 0.75,
      slide: rand(1, 3),
    });
  }
  if (speed >= 2.5) {
    local.trails.push({ x, y: skateY, at: local.idle, face: Math.sign(v || 1) });
    if (local.trails.length > 80) local.trails.shift();
  }
}

function stepParticles(local, skateY, dt) {
  const drag = Math.pow(0.96, dt * 60);
  local.particles = local.particles.filter((p) => {
    p.vy += 165 * dt;
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.ang += p.spin * dt;
    if (p.y >= skateY) {
      p.y = skateY;
      p.vy = 0;
      p.vx *= 0.45;
      p.x += Math.sign(p.vx || 1) * Math.min(p.slide, Math.abs(p.vx) * dt);
    }
    p.life -= dt;
    if (p.kind === "mist") p.r += 8 * dt;
    return p.life > 0;
  });
  local.trails = local.trails.filter((seg) => local.idle - seg.at < 2.5);
}

function drawPlayer(ctx, x, y, state, local) {
  const mode = speedingState(state);
  const face = state.velocity < -0.08 ? -1 : 1;
  const gait = local.gait;
  const stride = mode === "idle" || mode === "poised" ? 0 : Math.sin(gait) * (mode === "brake" ? 0.22 : 0.5);
  const lean = clamp(state.velocity * 1.4 * DEG, -14 * DEG, 14 * DEG);
  ctx.save();
  ctx.fillStyle = "rgba(30, 58, 138, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x, y + 7, 16, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.scale(face, 1);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-5, -8);
  ctx.lineTo(-9 + stride * 7, 6);
  ctx.moveTo(5, -8);
  ctx.lineTo(9 - stride * 7, 6);
  ctx.stroke();
  ctx.fillStyle = "#1d4ed8";
  roundRect(ctx, -7, 0, 6, 7, 1);
  ctx.fill();
  roundRect(ctx, 1, 0, 6, 7, 1);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-7, 2, 6, 1.4);
  ctx.fillRect(1, 2, 6, 1.4);
  roundRect(ctx, -12 + stride * 7, 6, 11, 3, 1);
  paint(ctx, "#cbd5e1", OUTLINE, 1.1);
  roundRect(ctx, 2 - stride * 7, 6, 11, 3, 1);
  paint(ctx, "#cbd5e1", OUTLINE, 1.1);
  roundRect(ctx, -11, -22, 22, 14, 4);
  paint(ctx, "#1e293b", OUTLINE, 2);
  roundRect(ctx, -10, -38, 20, 18, 5);
  paint(ctx, "#1d4ed8", OUTLINE, 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-10, -24, 20, 3);
  ctx.fillRect(-10, -38, 20, 3);
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(-10, -26, 20, 2);
  ctx.beginPath();
  ctx.arc(1, -48, 8, 0, Math.PI * 2);
  paint(ctx, "#1e293b", OUTLINE, 2);
  ctx.beginPath();
  ctx.ellipse(3, -47, 5.2, 4.2, 0.1, 0, Math.PI * 2);
  paint(ctx, "#38bdf8", OUTLINE, 1.1);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(10, -28);
  ctx.quadraticCurveTo(20, -8, 26, 8);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.moveTo(22, 7);
  ctx.quadraticCurveTo(30, 10, 24, 13);
  ctx.quadraticCurveTo(20, 11, 22, 7);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(20, 10, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(JERSEY_NUMBER, 0, -27);
  ctx.restore();
  ctx.restore();
}

function drawIceStart(ctx, view, state, skateY) {
  const x = worldToX(state.initialPosition, view);
  ctx.save();
  ctx.fillStyle = DISP;
  ctx.beginPath();
  ctx.arc(x, skateY + 6, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "700 10px Figtree, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("x₀", x - 8, skateY + 6);
  ctx.restore();
}

function drawCaption(ctx, view, layout, world) {
  const label = world.earth ? "Arena Ice" : `${world.name} habitat rink`;
  const y = Math.min(layout.iceBottomY + 6, view.cssH - 36);
  ctx.save();
  roundRect(ctx, 18, y - 11, 78, 14, 3);
  paint(ctx, "rgba(248,250,252,0.92)", "rgba(36,48,68,0.2)", 1);
  ctx.fillStyle = INK;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 24, y - 4);
  ctx.restore();
}

function flavorPrompt(spec) {
  if (!spec) return "";
  if (spec.type === "stop-time") return "Skate until velocity first hits zero, then check.";
  if (spec.type === "speeding-or-slowing") return "Is the player speeding up or snowplowing to a stop?";
  if (spec.type === "displacement-at-t") return "Read the player's displacement across the ice.";
  return spec.prompt.replace("object", "player");
}

export function createHockeyScene() {
  const local = {
    gait: 0,
    idle: 0,
    lastV: 0,
    lastX: 0,
    flash: null,
    crowdUntil: 0,
    cheerUntil: 0,
    particles: [],
    trails: [],
    emitDt: 0,
  };
  return {
    id: "hockey",
    reset() {
      local.gait = 0;
      local.idle = 0;
      local.flash = null;
      local.particles = [];
      local.trails = [];
      local.emitDt = 0;
    },
    tick(dt, state) {
      local.idle += dt;
      local.emitDt += dt;
      const speed = Math.abs(state.velocity);
      local.gait += dt * (2.2 + speed * 0.6);
      if (local.lastV > 0.3 && state.velocity < 0) playMotionSceneSound("spray");
      if (local.lastX * state.position < 0) local.cheerUntil = local.idle + 0.9;
      local.lastV = state.velocity;
      local.lastX = state.position;
      if (local.flash && local.idle - local.flash.at > 1.4) local.flash = null;
    },
    notifyGrade(ok) {
      local.flash = { ok, at: local.idle };
      local.crowdUntil = local.idle + 1.6;
      playMotionSceneSound(ok ? "cheer" : "boo");
      playMotionSceneSound("board");
    },
    flavorPrompt,
    draw(ctx, view, frame) {
      const world = motionWorld(frame.planetId);
      const state = frame.state;
      const layout = rinkLayout(view);
      const mood =
        local.flash && local.idle < local.crowdUntil ? (local.flash.ok ? "glad" : "sad") : "watch";
      const cheer = local.idle < local.cheerUntil || mood === "glad";
      const entityX = worldToX(state.position, view);
      const time = frameTime(frame);
      const visualDt = Math.min(0.05, Math.max(0.008, local._lastDraw ? (time - local._lastDraw) / 1000 : 1 / 60));
      local._lastDraw = time;
      if (local.emitDt > 0) {
        emitSpray(local, entityX, layout.skateY, state, local.emitDt);
        local.emitDt = 0;
      }
      stepParticles(local, layout.skateY, visualDt);

      drawSky(ctx, view, world);
      withLayer(ctx, view, { entityX, factor: LAYER.SKY, time }, () => {
        drawStars(ctx, view, world, local.idle);
        drawRoof(ctx, view, layout);
      });
      withLayer(ctx, view, { entityX, factor: LAYER.MID, time }, () => {
        drawBrickWall(ctx, view, layout, world);
        drawSeats(ctx, view, layout, world);
        drawCrowd(ctx, view, layout, world, mood, local.idle, cheer);
      });
      drawScoreboard(ctx, view, layout, frame, local.flash);
      drawDashersAndGlass(ctx, view, layout);
      drawIce(ctx, view, layout);
      drawGoal(ctx, worldToX(GOAL_LEFT_M, view), layout, 1);
      drawGoal(ctx, worldToX(GOAL_RIGHT_M, view), layout, -1);
      withLayer(ctx, view, { entityX, factor: LAYER.NEAR, time }, () => {
        drawBenches(ctx, view, layout, world, local.idle);
      });
      drawTrails(ctx, local.trails, local.idle);
      drawParticles(ctx, local.particles);

      const px = entityX;
      const py = layout.skateY - 6;
      drawIceStart(ctx, view, state, layout.skateY);
      drawPlayer(ctx, px, py, state, local);
      drawMotionVectors(ctx, view, state, py, {
        show: frame.showVectors,
        vY: layout.glassTopY - 10,
        aY: layout.skateY + 18,
        dxY: layout.skateY + 8,
        clampToView: true,
      });
      drawOriginMark(ctx, view, layout.skateY, { below: true });
      drawAxisStrip(ctx, view, state, view.cssH - 22);
      drawVectorLegend(ctx, view);
      const lines = telemetryLines(state);
      lines.push({
        text: `dir ${state.velocity > 0.05 ? "right" : state.velocity < -0.05 ? "left" : "none"}`,
      });
      drawTelemetry(ctx, "HOCKEY PLAYER STATUS", lines);
      drawCaption(ctx, view, layout, world);
    },
  };
}

export { flavorPrompt, formatClock };
