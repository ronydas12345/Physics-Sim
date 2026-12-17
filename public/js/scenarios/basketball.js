/**
 * Basketball scenario for simulation 1.5.
 * Physics stays in lib/projectile.js. This file only draws and times the scene.
 */

import { createView } from "../render.js";
import { playScenarioSound, stopCrowdCheer } from "./audio.js";
import {
  bleedX,
  createParallaxCache,
  drawPlanetBadge,
  fillBleed,
  withCachedLayer,
  withLayer,
} from "./layers.js";
import { drawPlanetHorizon, horizonFamily } from "./planet-horizon.js";
import {
  FLOOR_Y,
  audienceMoodFor,
  createBasketballMachine,
  hoopXFrom,
  lerp,
  playerMood,
  playerPoseFor,
} from "./basketball-machine.js";

const INK = "#1e242b";
const HERO_INK = "#0f172a";
/** Court-locked: stadium never tracks the ball. */
const STADIUM_PARALLAX = 0;
const CIRRUS_DRIFT_PX_S = 0.15;
const STADIUM_BLEED = 20;
const FASCIA_H = 18;
const OFF_EARTH_STADIUM_ALPHA = 0.92;

function labPack(frame) {
  const scene = frame.scene;
  return scene?.id === "custom" || !scene?.name;
}

function spaceSuits(frame) {
  if (labPack(frame)) return false;
  return frame.planetId && frame.planetId !== "earth";
}

function sound(frame, court, lab) {
  playScenarioSound(labPack(frame) ? lab || `lab-${court}` : court);
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function paint(ctx, fill, stroke = INK, width = 1.5) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fill();
  ctx.stroke();
}

function limbPoints(sx, sy, lift, bend, upper, forearm) {
  const ex = sx + Math.cos(lift) * upper;
  const ey = sy + Math.sin(lift) * upper;
  return {
    sx,
    sy,
    ex,
    ey,
    hx: ex + Math.cos(lift + bend) * forearm,
    hy: ey + Math.sin(lift + bend) * forearm,
  };
}

function drawLimb(ctx, limb, s, skin) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(4.4, s * 0.15);
  ctx.beginPath();
  ctx.moveTo(limb.sx, limb.sy);
  ctx.lineTo(limb.ex, limb.ey);
  ctx.lineTo(limb.hx, limb.hy);
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = Math.max(3.1, s * 0.11);
  ctx.beginPath();
  ctx.moveTo(limb.sx, limb.sy);
  ctx.lineTo(limb.ex, limb.ey);
  ctx.lineTo(limb.hx, limb.hy);
  ctx.stroke();
}

function drawBall(ctx, x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.beginPath();
  ctx.arc(0, 0, r + 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 248, 232, 0.7)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  paint(ctx, "#f07828", "#3d1c08", 2.4);
  ctx.strokeStyle = "#5c2e10";
  ctx.lineWidth = Math.max(1.1, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.92, 0);
  ctx.lineTo(r * 0.92, 0);
  ctx.moveTo(0, -r * 0.92);
  ctx.lineTo(0, r * 0.92);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.42, r * 0.92, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.32, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFace(ctx, x, y, s, mood) {
  ctx.beginPath();
  ctx.arc(x, y, s, 0, Math.PI * 2);
  paint(ctx, "#e4b894", "#6a4a36", 1.3);
  ctx.fillStyle = "#2a241c";
  const eyeY = y - s * 0.12;
  if (mood === "dazed") {
    ctx.font = `${Math.max(7, s)}px Figtree, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("×", x - s * 0.32, eyeY + 3);
    ctx.fillText("×", x + s * 0.32, eyeY + 3);
  } else {
    ctx.beginPath();
    ctx.arc(x - s * 0.32, eyeY, s * 0.09, 0, Math.PI * 2);
    ctx.arc(x + s * 0.32, eyeY, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#6a4a36";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (mood === "glad") ctx.arc(x, y + s * 0.18, s * 0.32, 0.15, Math.PI - 0.15);
  else if (mood === "sad") ctx.arc(x, y + s * 0.42, s * 0.28, Math.PI + 0.2, -0.2);
  else if (mood === "dazed") ctx.arc(x, y + s * 0.28, s * 0.16, 0.2, Math.PI - 0.2);
  else ctx.arc(x, y + s * 0.22, s * 0.22, 0.25, Math.PI - 0.25);
  ctx.stroke();
}

function drawHair(ctx, x, y, s, color = "#2a241c") {
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.45, s * 0.92, s * 0.55, 0, Math.PI, 0, true);
  paint(ctx, color, INK, 1.2);
}

function drawPerson(ctx, opts) {
  const {
    x,
    y,
    scale,
    pose,
    mood,
    jersey,
    shorts,
    shoes,
    skin = "#e4b894",
    hair,
    helmet,
    coat,
    seated,
    number,
  } = opts;
  const s = scale;
  const crouch = pose?.crouch ?? 0.1;
  const lean = pose?.lean ?? 0;
  const hipY = y - s * (0.42 - crouch * 0.18);
  const shoulderY = hipY - s * (0.38 - crouch * 0.08);
  const headY = shoulderY - s * 0.28;
  const headX = x + lean * s * 0.22;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean * 0.08);
  ctx.translate(-x, -y);

  if (!seated) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(3.2, s * 0.11);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.12, hipY);
    ctx.lineTo(x - s * 0.16, y - s * 0.04);
    ctx.moveTo(x + s * 0.12, hipY);
    ctx.lineTo(x + s * 0.2, y - s * 0.04);
    ctx.stroke();
    roundRect(ctx, x - s * 0.22, y - s * 0.08, s * 0.18, s * 0.1, 3);
    paint(ctx, shoes || "#c45c26", INK, 1.1);
    roundRect(ctx, x + s * 0.08, y - s * 0.08, s * 0.2, s * 0.1, 3);
    paint(ctx, shoes || "#c45c26", INK, 1.1);
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(3, s * 0.1);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.05, hipY);
    ctx.lineTo(x + s * 0.28, hipY + s * 0.08);
    ctx.lineTo(x + s * 0.42, hipY + s * 0.04);
    ctx.stroke();
  }

  const upper = s * 0.23;
  const forearm = s * 0.23;
  const shoot = limbPoints(
    x + s * 0.18,
    shoulderY + s * 0.06,
    pose?.lift ?? -0.9,
    pose?.bend ?? 1.1,
    upper,
    forearm,
  );
  const off = limbPoints(
    x - s * 0.18,
    shoulderY + s * 0.06,
    pose?.offLift ?? -3.55,
    pose?.offBend ?? 0.85,
    upper,
    forearm,
  );
  drawLimb(ctx, off, s, skin);
  ctx.beginPath();
  ctx.arc(off.hx, off.hy, s * 0.065, 0, Math.PI * 2);
  paint(ctx, skin, INK, 1);

  roundRect(ctx, x - s * 0.2, hipY - s * 0.02, s * 0.4, s * 0.2, 6);
  paint(ctx, shorts || "#1b2430", INK, 1.6);
  roundRect(ctx, x - s * 0.22, shoulderY, s * 0.44, hipY - shoulderY + s * 0.06, 8);
  paint(ctx, coat || jersey || "#3d5a80", INK, 2);
  if (number) {
    ctx.fillStyle = "#fff8ee";
    ctx.font = `800 ${Math.max(9, s * 0.24)}px Figtree, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(number), x, shoulderY + (hipY - shoulderY) * 0.45);
  }

  drawLimb(ctx, shoot, s, skin);
  ctx.beginPath();
  ctx.arc(shoot.hx, shoot.hy, s * 0.07, 0, Math.PI * 2);
  paint(ctx, skin, INK, 1);
  const handX = shoot.hx;
  const handY = shoot.hy;

  if (helmet) {
    ctx.beginPath();
    ctx.arc(headX, headY, s * 0.24, 0, Math.PI * 2);
    paint(ctx, "#f1f5f9", HERO_INK, 2);
    ctx.beginPath();
    ctx.ellipse(headX + s * 0.04, headY, s * 0.16, s * 0.14, 0, 0, Math.PI * 2);
    paint(ctx, "#d4a017", HERO_INK, 1.2);
    roundRect(ctx, x - s * 0.16, shoulderY + s * 0.02, s * 0.14, s * 0.2, 4);
    paint(ctx, "#e2e8f0", HERO_INK, 1);
  } else {
    drawHair(ctx, headX, headY, s * 0.22, hair);
    drawFace(ctx, headX, headY, s * 0.2, mood);
  }
  ctx.restore();
  return { handX, handY, headX, headY, headR: s * 0.2 };
}

function drawStars(ctx, x, y, t) {
  const n = 5;
  for (let i = 0; i < n; i += 1) {
    const a = t * 3.2 + (i * Math.PI * 2) / n;
    const px = x + Math.cos(a) * 22;
    const py = y + Math.sin(a) * 14 - 6;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.fillStyle = `rgba(240, 196, 64, ${0.85 - (t % 1) * 0.2})`;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(1.8, -1.8);
    ctx.lineTo(6, 0);
    ctx.lineTo(1.8, 1.8);
    ctx.lineTo(0, 6);
    ctx.lineTo(-1.8, 1.8);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-1.8, -1.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function audiencePalette(i, frame) {
  if (labPack(frame)) {
    return { jersey: "#f4f1ea", shorts: "#3d4a5c", hair: ["#2a241c", "#6a4a36", "#c4a574"][i % 3], coat: "#f4f1ea" };
  }
  if (spaceSuits(frame)) {
    return {
      jersey: ["#f8fafc", "#e2e8f0", "#f1f5f9", "#d6d3d1"][i % 4],
      shorts: "#334155",
      hair: "#2a241c",
    };
  }
  const shirts = ["#3a4a5c", "#5a3a36", "#355044", "#4a3a4c", "#2a4a52", "#5a4840", "#6a5e52", "#3a4248", "#5a383c", "#2a3038"];
  return {
    jersey: shirts[i % shirts.length],
    shorts: "#1b2430",
    hair: ["#2a241c", "#4a3728", "#c4a574", "#1b2430", "#6a4a36"][i % 5],
  };
}

function drawSpectator(ctx, x, y, s, palette, { standing, helmet, mood, t, i }) {
  const quietGlad = mood === "glad" ? Math.sin(t * 9 + i) * s * 0.14 : mood === "sad" ? s * 0.08 : Math.sin(t * 1.2 + i) * s * 0.03;
  const py = y + quietGlad;
  const torsoH = standing ? s * 1.05 : s * 0.72;
  const torsoW = s * 0.62;
  const torsoY = py - (standing ? s * 0.55 : s * 0.38);
  roundRect(ctx, x - torsoW / 2, torsoY, torsoW, torsoH, 2);
  paint(ctx, palette.coat || palette.jersey, INK, 0.8);
  if (standing && mood === "glad") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.1, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(x - torsoW * 0.4, torsoY + s * 0.12);
    ctx.lineTo(x - torsoW * 0.85, torsoY - s * 0.45 - Math.sin(t * 10 + i) * 2);
    ctx.moveTo(x + torsoW * 0.4, torsoY + s * 0.12);
    ctx.lineTo(x + torsoW * 0.8, torsoY - s * 0.5 - Math.cos(t * 9 + i) * 2);
    ctx.stroke();
  }
  const headR = s * 0.28;
  const headY = torsoY - headR * 0.55;
  ctx.beginPath();
  ctx.arc(x, headY, headR, 0, Math.PI * 2);
  if (helmet) {
    paint(ctx, "#f1f5f9", HERO_INK, 1.1);
    ctx.beginPath();
    ctx.ellipse(x + headR * 0.15, headY, headR * 0.62, headR * 0.5, 0, 0, Math.PI * 2);
    paint(ctx, "#d4a017", HERO_INK, 0.8);
  } else {
    paint(ctx, "#e4b894", "#6a4a36", 0.8);
    ctx.beginPath();
    ctx.ellipse(x, headY - headR * 0.45, headR * 0.9, headR * 0.5, 0, Math.PI, 0, true);
    paint(ctx, palette.hair || "#2a241c", INK, 0.7);
  }
}

function standColors(frame, scene) {
  if (labPack(frame)) {
    return {
      wall: "#b7c0c8",
      brick: "#9aa3ad",
      mortar: "rgba(80, 90, 100, 0.18)",
      seat: "#8a939c",
      seatAlt: "#7a838d",
      rail: "#5c636c",
      fascia: "#6d7782",
      board: "#4a5564",
      roof: "#8d97a1",
    };
  }
  if (frame.planetId && frame.planetId !== "earth") {
    return {
      wall: "#6e5646",
      brick: "#7a6050",
      mortar: "#4a392e",
      seat: "#5b4036",
      seatAlt: "#4a342c",
      rail: "#d6cbb8",
      fascia: "#0f172a",
      board: "#0f172a",
      roof: "#3a3238",
    };
  }
  return {
    wall: "#6e5646",
    brick: "#7a6050",
    mortar: "#4a392e",
    seat: "#6b3a44",
    seatAlt: "#5a3038",
    rail: "#d7ccb8",
    fascia: "#0f172a",
    board: "#0f172a",
    roof: "#3a3238",
  };
}

function courtDepth(view) {
  const front = Math.max(36, view.cssH - 6 - view.originY);
  const room = Math.max(36, view.originY - 130);
  return Math.min(front * 0.72, room, 72);
}

function stadiumBleed(view) {
  const { cssW } = view;
  return { x0: -STADIUM_BLEED, x1: cssW + STADIUM_BLEED, w: cssW + STADIUM_BLEED * 2 };
}

function stadiumAlpha(frame) {
  if (labPack(frame) || !frame.planetId || frame.planetId === "earth") return 1;
  return OFF_EARTH_STADIUM_ALPHA;
}

function stadiumLayout(view, frame) {
  const floorY = view.originY - courtDepth(view);
  const lab = labPack(frame);
  const standH = Math.min(lab ? 88 : 118, Math.max(60, floorY * 0.42));
  const wallTop = Math.max(24, floorY - standH);
  const barrierWallTopY = floorY - FASCIA_H;
  const seatsTop = wallTop + 46;
  const crowdMaxY = barrierWallTopY - 2;
  const { x0, x1, w } = stadiumBleed(view);
  return {
    floorY,
    wallTop,
    standH,
    lab,
    barrierWallTopY,
    seatsTop,
    crowdMaxY,
    x0,
    x1,
    w,
  };
}

function drawStadiumBack(ctx, view, frame, scene) {
  const { cssW } = view;
  const colors = standColors(frame, scene);
  const { floorY, wallTop, lab, barrierWallTopY, seatsTop, x0, x1, w } = stadiumLayout(view, frame);
  const wallH = floorY - wallTop;

  ctx.fillStyle = colors.wall;
  ctx.fillRect(x0, wallTop, w, wallH);

  const brickH = 11;
  const brickW = 24;
  ctx.strokeStyle = colors.mortar;
  ctx.lineWidth = 1;
  for (let row = 0; row < Math.ceil(wallH / brickH); row += 1) {
    const oy = wallTop + row * brickH;
    const ox = row % 2 ? brickW / 2 : 0;
    ctx.fillStyle = row % 3 === 0 ? colors.brick : colors.wall;
    for (let x = x0 + ox - brickW; x < x1; x += brickW) {
      ctx.fillRect(x + 1, oy + 1, brickW - 2, brickH - 2);
      ctx.strokeRect(x + 0.5, oy + 0.5, brickW - 1, brickH - 1);
    }
  }

  ctx.fillStyle = colors.roof;
  ctx.beginPath();
  ctx.moveTo(x0, wallTop);
  ctx.lineTo(x1, wallTop);
  ctx.lineTo(x1 - 10, wallTop - 16);
  ctx.lineTo(x0 + 10, wallTop - 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = colors.fascia;
  ctx.fillRect(x0, wallTop, w, 8);

  const winY = wallTop + 10;
  const winH = Math.min(22, Math.max(14, (46 - 12) * 0.7));
  for (let i = 0; i < 6; i += 1) {
    const wx = 36 + (i * (cssW - 72)) / 5;
    if (Math.abs(wx - cssW / 2) < 70) continue;
    roundRect(ctx, wx - 14, winY, 28, winH, 3);
    paint(ctx, lab ? "#d5e4ee" : "#7aa0b8", HERO_INK, 2);
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(wx, winY);
    ctx.lineTo(wx, winY + winH);
    ctx.moveTo(wx - 14, winY + winH / 2);
    ctx.lineTo(wx + 14, winY + winH / 2);
    ctx.stroke();
  }

  roundRect(ctx, cssW * 0.5 - 72, wallTop + 6, 144, 42, 4);
  paint(ctx, "#0f172a", HERO_INK, 2);
  const board = frame.scoreboard || { home: 0, away: 0 };
  const flash = frame.scoreFlash;
  ctx.fillStyle = flash?.ok === true ? "#dc2626" : "#991b1b";
  ctx.fillRect(cssW * 0.5 - 68, wallTop + 10, 66, 34);
  ctx.fillStyle = flash?.ok === false ? "#1d4ed8" : "#1e3a8a";
  ctx.fillRect(cssW * 0.5 + 2, wallTop + 10, 66, 34);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 11px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`HOME ${board.home ?? 0}`, cssW * 0.5 - 35, wallTop + 27);
  ctx.fillText(`AWAY ${board.away ?? 0}`, cssW * 0.5 + 35, wallTop + 27);

  const pennants = [
    [cssW * 0.18, "#dc2626"],
    [cssW * 0.38, "#1d4ed8"],
    [cssW * 0.62, "#f59e0b"],
    [cssW * 0.82, "#dc2626"],
  ];
  pennants.forEach(([px, fill], i) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(px, wallTop - 16);
    ctx.lineTo(px + 16, wallTop - 16);
    ctx.lineTo(px + 8, wallTop - 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px + 8, wallTop - 16);
    ctx.lineTo(px + 8, wallTop - 28 - (i % 2) * 4);
    ctx.stroke();
  });
  drawFloodlights(ctx, view, wallTop);

  const rows = lab ? 3 : 5;
  const seatsH = Math.max(24, barrierWallTopY - seatsTop);
  for (let r = 0; r < rows; r += 1) {
    const t0 = r / rows;
    const t1 = (r + 1) / rows;
    const y0 = seatsTop + t0 * seatsH;
    const y1 = seatsTop + t1 * seatsH;
    const inset0 = 22 + (1 - t0) * 28;
    const inset1 = 22 + (1 - t1) * 28;
    ctx.beginPath();
    ctx.moveTo(x0 + inset0, y0);
    ctx.lineTo(x1 - inset0, y0);
    ctx.lineTo(x1 - inset1, y1);
    ctx.lineTo(x0 + inset1, y1);
    ctx.closePath();
    ctx.fillStyle = r % 2 ? colors.seatAlt : colors.seat;
    ctx.fill();
    ctx.strokeStyle = colors.rail;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x0 + inset0, y0 + 2);
    ctx.lineTo(x1 - inset0, y0 + 2);
    ctx.stroke();
  }

  const aisleW = 22;
  ctx.fillStyle = colors.rail;
  ctx.beginPath();
  ctx.moveTo(cssW * 0.5 - aisleW / 2 - 6, seatsTop);
  ctx.lineTo(cssW * 0.5 + aisleW / 2 + 6, seatsTop);
  ctx.lineTo(cssW * 0.5 + aisleW / 2, barrierWallTopY);
  ctx.lineTo(cssW * 0.5 - aisleW / 2, barrierWallTopY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawStadiumFascia(ctx, view, frame, scene) {
  const { cssW } = view;
  const colors = standColors(frame, scene);
  const { lab, barrierWallTopY, x0, w } = stadiumLayout(view, frame);

  ctx.fillStyle = colors.fascia;
  ctx.fillRect(x0, barrierWallTopY, w, FASCIA_H);
  ctx.fillStyle = lab ? "#d7ccb8" : "#f4efe6";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const ads = lab ? ["LAB", "AP1", "RANGE"] : ["PHYSICS", "RANGE", "SWISH", "LAB 1.5"];
  ads.forEach((label, i) => {
    const ax = ((i + 0.5) / ads.length) * cssW;
    roundRect(ctx, ax - 36, barrierWallTopY + 2, 72, 14, 2);
    paint(ctx, i % 2 ? "#c45c26" : "#2c4a6e", INK, 0.8);
    ctx.fillStyle = "#f4efe6";
    ctx.fillText(label, ax, barrierWallTopY + 9);
  });
}

function crowdRowsFor(view, frame) {
  const { lab, seatsTop, crowdMaxY, x0, x1 } = stadiumLayout(view, frame);
  const seatsH = Math.max(24, crowdMaxY - seatsTop);
  const specs = lab
    ? [
        { count: 22, scale: 9 },
        { count: 18, scale: 11 },
        { count: 14, scale: 14 },
      ]
    : [
        { count: 54, scale: 8 },
        { count: 48, scale: 9 },
        { count: 42, scale: 11 },
        { count: 34, scale: 13 },
        { count: 24, scale: 16 },
      ];
  return specs.map((row, i) => {
    const t = (i + 0.55) / specs.length;
    const inset = 26 + (1 - t) * 26;
    return {
      ...row,
      y: Math.min(seatsTop + t * seatsH, crowdMaxY),
      inset,
      usable: x1 - x0 - 2 * inset,
      x0,
    };
  });
}

function drawCrowd(ctx, view, frame, mood, t) {
  const { cssW } = view;
  const helmet = spaceSuits(frame);
  const rows = crowdRowsFor(view, frame);
  const aisle = cssW * 0.5;
  rows.forEach((row, rowIndex) => {
    const stagger = rowIndex % 2 ? 0.5 : 0;
    const aisleClear = 14 + row.scale * 0.35;
    for (let i = 0; i < row.count; i += 1) {
      const x = row.x0 + row.inset + ((i + stagger + 0.5) / (row.count + stagger)) * row.usable;
      if (Math.abs(x - aisle) < aisleClear) continue;
      const standing = mood === "glad" ? i % 4 !== 2 : i % 7 === 1 && rowIndex === rows.length - 1;
      drawSpectator(ctx, x, row.y, row.scale, audiencePalette(i + rowIndex * 17, frame), {
        standing,
        helmet,
        mood,
        t,
        i: i + rowIndex * 11,
      });
    }
  });
}

function drawSubjectGlow(ctx, x, y, rx, ry) {
  const g = ctx.createRadialGradient(x, y - ry * 0.22, 4, x, y - ry * 0.1, Math.max(rx, ry));
  g.addColorStop(0, "rgba(255, 252, 244, 0.4)");
  g.addColorStop(0.55, "rgba(255, 244, 220, 0.12)");
  g.addColorStop(1, "rgba(255, 244, 220, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y - ry * 0.16, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHoop(ctx, view, worldX, netKick, wheelAngle) {
  if (!Number.isFinite(worldX)) return;
  const rim = view.toScreen(worldX, FLOOR_Y);
  const poleX = rim.x + 26;
  drawSubjectGlow(ctx, rim.x + 8, rim.y - 16, 40, 54);
  ctx.strokeStyle = "#1b2430";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(poleX, rim.y);
  ctx.lineTo(poleX, rim.y - 58);
  ctx.stroke();
  ctx.strokeStyle = "#5a6570";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(poleX, rim.y);
  ctx.lineTo(poleX, rim.y - 58);
  ctx.stroke();

  roundRect(ctx, poleX - 8, rim.y - 70, 36, 52, 3);
  paint(ctx, "#f7fbff", INK, 2.2);
  ctx.fillStyle = "#e24a10";
  ctx.fillRect(poleX - 2, rim.y - 42, 6, 16);
  ctx.strokeStyle = "#e24a10";
  ctx.lineWidth = 3;
  ctx.strokeRect(poleX - 4, rim.y - 66, 28, 22);

  ctx.save();
  ctx.translate(poleX, rim.y - 8);
  roundRect(ctx, -26, -10, 52, 18, 5);
  paint(ctx, "#5c6570", INK, 1.2);
  for (const wx of [-16, 16]) {
    ctx.save();
    ctx.translate(wx, 10);
    ctx.rotate(wheelAngle);
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    paint(ctx, "#2a3038", INK, 1.2);
    ctx.strokeStyle = "#d7ccb8";
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(255, 248, 232, 0.95)";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.ellipse(rim.x, rim.y, 21, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#e24a10";
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(rim.x, rim.y, 21, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#ffd19a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(rim.x, rim.y, 21, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#f4ece0";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i += 1) {
    const u = (i / 9) * Math.PI * 2;
    const sx = rim.x + Math.cos(u) * 17;
    const kick = Math.sin(netKick * 14 + i) * netKick * 7;
    ctx.beginPath();
    ctx.moveTo(sx, rim.y + 2);
    ctx.quadraticCurveTo(sx + kick, rim.y + 18, rim.x + Math.cos(u) * 8 + kick * 0.3, rim.y + 30);
    ctx.stroke();
  }
}

function drawCrew(ctx, view, hoopWorldNow, crewT, frame) {
  if (!Number.isFinite(hoopWorldNow)) return;
  const rim = view.toScreen(hoopWorldNow, FLOOR_Y);
  const cartX = rim.x + 26;
  const y = rim.y;
  const leave = crewT > 1.65 ? Math.min(1, (crewT - 1.65) / 0.55) : 0;
  const walk = leave * 120;
  const pose = { crouch: 0.14, lean: 0.16, lift: 0.22, bend: 0.85, offLift: -3.35, offBend: 0.72, follow: 0 };
  const lab = labPack(frame);
  drawPerson(ctx, {
    x: cartX - 24 + walk,
    y,
    scale: 34,
    pose,
    mood: "aim",
    jersey: lab ? "#f4f1ea" : "#ffb15c",
    shorts: "#243044",
    shoes: "#1b2430",
    coat: lab ? "#f4f1ea" : null,
  });
  drawPerson(ctx, {
    x: cartX + 26 + walk,
    y,
    scale: 32,
    pose,
    mood: "aim",
    jersey: lab ? "#e8eaed" : "#12c4d4",
    shorts: "#243044",
    shoes: "#1b2430",
    hair: "#6a4a36",
    coat: lab ? "#f4f1ea" : null,
  });
}

function drawFloodlights(ctx, view, roofTopY) {
  const xs = [0.14, 0.36, 0.64, 0.86].map((u) => view.cssW * u);
  xs.forEach((x) => {
    const top = roofTopY - 68;
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 7, roofTopY);
    ctx.lineTo(x - 3, top + 10);
    ctx.lineTo(x + 3, top + 10);
    ctx.lineTo(x + 7, roofTopY);
    ctx.moveTo(x, roofTopY);
    ctx.lineTo(x, top + 10);
    ctx.stroke();
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        ctx.beginPath();
        ctx.arc(x - 8 + col * 8, top + 2 + row * 7, 2.1, 0, Math.PI * 2);
        paint(ctx, "#fef08a", HERO_INK, 0.7);
      }
    }
  });
}

function drawCumulus(ctx, view, time, roofTopY) {
  ctx.save();
  const span = view.cssW + 240;
  for (let i = 0; i < 4; i += 1) {
    const x = ((time * CIRRUS_DRIFT_PX_S + i * 210) % span) - 80;
    const y = 18 + i * 10;
    if (y > roofTopY - 18) continue;
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 8, 38, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 36, y + 10, 28, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 22, y - 6, 22, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 44, y, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCampusSkyline(ctx, view, roofTopY, planetId) {
  if (horizonFamily(planetId) !== "earth") {
    drawPlanetHorizon(ctx, view, { planetId, horizonY: roofTopY, extraPx: STADIUM_BLEED });
    return;
  }
  const { x0, x1, w } = bleedX(view, STADIUM_BLEED);
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = "#8ca2b5";
  let x = x0 + 8;
  let i = 0;
  while (x < x1) {
    const bw = 12 + (i % 5) * 6;
    const bh = 18 + ((i * 17) % 28);
    ctx.fillRect(x, roofTopY - bh, bw, bh);
    x += bw + 5;
    i += 1;
  }
  const clockX = view.cssW * 0.26;
  ctx.fillRect(clockX, roofTopY - 52, 16, 52);
  ctx.fillRect(clockX - 4, roofTopY - 64, 24, 14);
  ctx.beginPath();
  ctx.moveTo(clockX - 6, roofTopY - 64);
  ctx.lineTo(clockX + 8, roofTopY - 78);
  ctx.lineTo(clockX + 22, roofTopY - 64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#4f7349";
  for (let t = 0; t < 9; t += 1) {
    const tx = view.cssW * (0.08 + t * 0.1);
    ctx.beginPath();
    ctx.arc(tx, roofTopY - 8, 10 + (t % 3) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(203, 218, 230, 0.35)";
  ctx.fillRect(x0, 0, w, roofTopY);
  ctx.restore();
}

function drawDomeRibs(ctx, view, roofTopY) {
  ctx.save();
  ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
  ctx.lineWidth = 1.6;
  const cx = view.cssW / 2;
  const r = Math.max(view.cssW * 0.62, 220);
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(cx + i * 40, roofTopY + 40, r * 0.55, r * 0.42, 0, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrescent(ctx, view, fill = "#93c5fd") {
  const cx = view.cssW * 0.82;
  const cy = 28;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#090d16";
  ctx.beginPath();
  ctx.arc(cx + 5, cy - 2, 12, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlanetDecor(ctx, view, frame, scene) {
  const id = frame.planetId;
  if (labPack(frame) || !id || id === "earth") return;
  const roofTopY = stadiumLayout(view, frame).wallTop - 16;
  if (id === "moon" || id === "mercury") {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 28; i += 1) {
      const x = 18 + ((i * 97) % (view.cssW - 36));
      const y = 12 + ((i * 53) % Math.max(24, roofTopY - 20));
      if (y > roofTopY - 4) continue;
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? 1.6 : 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (id === "mars") {
    const haze = ctx.createLinearGradient(0, 0, 0, roofTopY);
    haze.addColorStop(0, "rgba(196, 92, 38, 0.1)");
    haze.addColorStop(1, "rgba(196, 92, 38, 0.22)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, view.cssW, Math.max(8, roofTopY));
    drawCrescent(ctx, view, "#e8b298");
  }
  if (id === "jupiter" || id === "saturn") {
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i % 2 ? scene.groundDark : scene.ground;
      ctx.fillRect(0, 8 + i * 12, view.cssW, 10);
    }
    ctx.globalAlpha = 1;
  }
}

function courtLayout(view) {
  const { cssW, cssH, originY } = view;
  const player = view.toScreen(0, FLOOR_Y);
  const farY = originY - courtDepth(view);
  return {
    farL: Math.min(player.x - 24, cssW * 0.12),
    farR: cssW * 0.88,
    nearL: 8,
    nearR: cssW - 8,
    farY,
    nearY: cssH - 6,
  };
}

function courtMap(layout, u, v) {
  const left = lerp(layout.nearL, layout.farL, v);
  const right = lerp(layout.nearR, layout.farR, v);
  return { x: lerp(left, right, u), y: lerp(layout.nearY, layout.farY, v) };
}

function courtPath(ctx, layout, pts) {
  ctx.beginPath();
  pts.forEach(([u, v], i) => {
    const p = courtMap(layout, u, v);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
}

function courtEllipse(ctx, layout, cu, cv, ru, rv, a0 = 0, a1 = Math.PI * 2, closed = true) {
  ctx.beginPath();
  const n = 40;
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / n;
    const p = courtMap(layout, cu + Math.cos(a) * ru, cv + Math.sin(a) * rv);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  if (closed) ctx.closePath();
}

function strokeCourt(ctx, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.stroke();
}

function drawCourtMarkings(ctx, layout, line) {
  courtPath(ctx, layout, [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0],
  ]);
  strokeCourt(ctx, line, 2);

  courtPath(ctx, layout, [
    [0.5, 0],
    [0.5, 1],
  ]);
  strokeCourt(ctx, line, 1.7);

  courtEllipse(ctx, layout, 0.5, 0.5, 0.064, 0.12);
  strokeCourt(ctx, line, 1.6);

  const keys = [
    [0, 0.19, 0.34, 0.66],
    [0.81, 1, 0.34, 0.66],
  ];
  keys.forEach(([u0, u1, v0, v1]) => {
    courtPath(ctx, layout, [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
      [u0, v0],
    ]);
    strokeCourt(ctx, line, 1.6);
  });

  courtEllipse(ctx, layout, 0.19, 0.5, 0.064, 0.12, -Math.PI / 2, Math.PI / 2, false);
  strokeCourt(ctx, line, 1.5);
  courtEllipse(ctx, layout, 0.19, 0.5, 0.064, 0.12, Math.PI / 2, (3 * Math.PI) / 2, false);
  ctx.setLineDash([5, 4]);
  strokeCourt(ctx, line, 1.3);
  ctx.setLineDash([]);
  courtEllipse(ctx, layout, 0.81, 0.5, 0.064, 0.12, Math.PI / 2, (3 * Math.PI) / 2, false);
  strokeCourt(ctx, line, 1.5);
  courtEllipse(ctx, layout, 0.81, 0.5, 0.064, 0.12, -Math.PI / 2, Math.PI / 2, false);
  ctx.setLineDash([5, 4]);
  strokeCourt(ctx, line, 1.3);
  ctx.setLineDash([]);

  courtEllipse(ctx, layout, 0.055, 0.5, 0.252, 0.46, -Math.PI * 0.57, Math.PI * 0.57, false);
  strokeCourt(ctx, line, 1.8);

  courtEllipse(ctx, layout, 0.945, 0.5, 0.252, 0.46, Math.PI - Math.PI * 0.57, Math.PI + Math.PI * 0.57, false);
  strokeCourt(ctx, line, 1.8);

  courtEllipse(ctx, layout, 0.055, 0.5, 0.042, 0.08, Math.PI * 0.35, Math.PI * 1.65, false);
  strokeCourt(ctx, line, 1.2);
  courtEllipse(ctx, layout, 0.945, 0.5, 0.042, 0.08, -Math.PI * 0.65, Math.PI * 0.65, false);
  strokeCourt(ctx, line, 1.2);

  [0.12, 0.28, 0.38, 0.62, 0.72, 0.88].forEach((u) => {
    courtPath(ctx, layout, [
      [u, 0],
      [u, 0.035],
    ]);
    strokeCourt(ctx, line, 1.2);
    courtPath(ctx, layout, [
      [u, 1],
      [u, 0.965],
    ]);
    strokeCourt(ctx, line, 1.2);
  });
}

function drawSky(ctx, view, scene, frame, time = 0) {
  const { cssW, cssH, pad } = view;
  const layout = courtLayout(view);
  const earth = !labPack(frame) && (!frame.planetId || frame.planetId === "earth");
  const airless = !labPack(frame) && (frame.planetId === "moon" || frame.planetId === "mercury");
  const sky = ctx.createLinearGradient(0, 0, 0, layout.farY);
  if (earth) {
    sky.addColorStop(0, "#6eaee0");
    sky.addColorStop(1, "#c4e0f5");
  } else if (airless) {
    sky.addColorStop(0, "#090d16");
    sky.addColorStop(1, "#1e293b");
  } else if (frame.planetId === "mars") {
    sky.addColorStop(0, "#c97a4b");
    sky.addColorStop(1, "#8f4726");
  } else {
    sky.addColorStop(0, scene.skyTop);
    sky.addColorStop(1, scene.skyBottom);
  }
  ctx.fillStyle = sky;
  fillBleed(ctx, view, 0, cssH, STADIUM_BLEED);
  ctx.fillRect(0, 0, cssW, cssH);
  drawPlanetDecor(ctx, view, frame, scene);
  const roofTopY = stadiumLayout(view, frame).wallTop - 16;
  if (earth) drawCumulus(ctx, view, time, roofTopY);
  if (labPack(frame)) {
    ctx.strokeStyle = scene.grid;
    ctx.lineWidth = 1;
    for (let x = pad.l; x < cssW; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, layout.farY);
      ctx.stroke();
    }
  }
}

function drawCourt(ctx, view, scene, frame) {
  const { cssW, cssH } = view;
  const layout = courtLayout(view);

  const earthCourt = !labPack(frame) && (!frame.planetId || frame.planetId === "earth");
  const apron = ctx.createLinearGradient(0, layout.farY, 0, cssH);
  if (labPack(frame)) {
    apron.addColorStop(0, scene.ground);
    apron.addColorStop(1, scene.groundDark);
  } else if (earthCourt) {
    apron.addColorStop(0, "#9a7a52");
    apron.addColorStop(1, "#6e5336");
  } else {
    apron.addColorStop(0, scene.ground);
    apron.addColorStop(1, scene.groundDark);
  }
  ctx.fillStyle = apron;
  ctx.fillRect(0, layout.farY, cssW, cssH - layout.farY);

  const nw = courtMap(layout, 0, 0);
  const ne = courtMap(layout, 1, 0);
  const se = courtMap(layout, 1, 1);
  const sw = courtMap(layout, 0, 1);
  ctx.beginPath();
  ctx.moveTo(nw.x, nw.y);
  ctx.lineTo(ne.x, ne.y);
  ctx.lineTo(se.x, se.y);
  ctx.lineTo(sw.x, sw.y);
  ctx.closePath();
  if (labPack(frame)) {
    ctx.fillStyle = "#c5ccd4";
    ctx.fill();
  } else {
    const wood = ctx.createLinearGradient(0, layout.farY, 0, cssH);
    wood.addColorStop(0, earthCourt ? "#c69763" : scene.ground);
    wood.addColorStop(0.55, earthCourt ? "#b88752" : scene.ground);
    wood.addColorStop(1, earthCourt ? "#a07a4c" : scene.groundDark);
    ctx.fillStyle = wood;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = earthCourt ? "rgba(90, 60, 30, 0.16)" : "rgba(20, 16, 12, 0.18)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i += 1) {
      const v = i / 10;
      const a = courtMap(layout, 0, v);
      const b = courtMap(layout, 1, v);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  const paintFill = labPack(frame)
    ? "rgba(90, 100, 112, 0.18)"
    : earthCourt
      ? "rgba(196, 92, 38, 0.16)"
      : "rgba(20, 16, 12, 0.12)";
  [
    [
      [0, 0.34],
      [0.19, 0.34],
      [0.19, 0.66],
      [0, 0.66],
    ],
    [
      [0.81, 0.34],
      [1, 0.34],
      [1, 0.66],
      [0.81, 0.66],
    ],
  ].forEach((pts) => {
    courtPath(ctx, layout, pts);
    ctx.closePath();
    ctx.fillStyle = paintFill;
    ctx.fill();
  });

  const line = labPack(frame)
    ? "rgba(255,255,255,0.55)"
    : earthCourt
      ? "rgba(248, 244, 236, 0.92)"
      : "rgba(255, 236, 210, 0.55)";
  drawCourtMarkings(ctx, layout, line);

  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, layout.farY);
  ctx.lineTo(cssW, layout.farY);
  ctx.stroke();
}

function drawTrajectory(ctx, view, points, color, dash, width = 5.5) {
  if (!points || points.length < 2) return;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  points.forEach((pt, i) => {
    const p = view.toScreen(pt.x, Math.max(FLOOR_Y, pt.y));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.setLineDash(dash || []);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawVectors(ctx, view, sim, pending, options) {
  if (!options.showVelocity && !options.showForces && !options.showAccel) return;
  const proj = view.toScreen(sim.x, Math.max(FLOOR_Y, sim.y));
  const vScale = Math.min(0.34, (view.worldH * 0.36) / Math.max(pending.v0, 1));
  const idle = !sim.isRunning && sim.t === 0 && !sim.landed;
  if (idle && options.showVelocity) {
    const theta = (pending.angleDeg * Math.PI) / 180;
    const ox = view.toScreen(0, FLOOR_Y);
    const tip = view.toScreen(pending.v0 * Math.cos(theta) * vScale, pending.v0 * Math.sin(theta) * vScale);
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ox.x, ox.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
  } else if (sim.isRunning && options.showVelocity) {
    const tip = view.toScreen(sim.x + sim.vx * vScale, sim.y + sim.vy * vScale);
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(proj.x, proj.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
  }
  if (sim.isRunning && !sim.landed && sim.y > 0.02 && options.showForces) {
    ctx.strokeStyle = "#b42318";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(proj.x, proj.y);
    ctx.lineTo(proj.x, proj.y + 32);
    ctx.stroke();
  }
}

export function createBasketballScene() {
  const machine = createBasketballMachine({ playSound: sound });
  const state = machine.state;
  const cache = createParallaxCache();

  function render(canvas, frame) {
    const pending = frame.pending;
    const sim = frame.sim;
    const hoop = hoopXFrom(frame);
    const view = createView(canvas, pending.v0, pending.g, {
      targetRange: Math.max(
        hoop || 0,
        sim.x,
        frame.challenge?.spec?.goalKey === "range" ? frame.challenge.spec.goalValue : 0,
      ),
      targetHeight: Math.max(sim.y, sim.maxHeight, 4),
      x: sim.x,
      y: Math.max(FLOOR_Y, sim.y),
      cameraMode: frame.cameraMode,
      lockLo: frame.cameraLock?.lo,
      lockHi: frame.cameraLock?.hi,
      lockYLo: frame.cameraLock?.yLo,
      lockYHi: frame.cameraLock?.yHi,
      padT: 44,
      padB: 108,
    });
    const ctx = canvas.getContext("2d");
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.cssW, view.cssH);

    const scene = frame.scene ?? {
      skyTop: "#7fb7dc",
      skyBottom: "#eaf4fb",
      ground: "#6f8f63",
      groundDark: "#4f6a46",
      soil: "#5c4634",
      ink: "#1b2430",
    };
    const painted = { ...frame, scoreFlash: state.scoreFlash };
    const time = state.clock;
    const roofTopY = stadiumLayout(view, painted).wallTop - 16;
    drawSky(ctx, view, scene, painted, time);
    const cacheKey = [frame.planetId || "earth", Math.round(view.cssW), Math.round(roofTopY)].join("|");
    withCachedLayer(
      ctx,
      view,
      cache,
      "far",
      {
        entityX: view.originX,
        factor: STADIUM_PARALLAX,
        amp: 0,
        time: 0,
        blur: 1.2,
        opacity: 0.55,
        key: cacheKey,
      },
      (bctx) => {
        if (!labPack(frame)) drawCampusSkyline(bctx, view, roofTopY, frame.planetId);
      },
    );
    const wallAlpha = stadiumAlpha(frame);
    withLayer(ctx, view, { entityX: view.originX, factor: STADIUM_PARALLAX, amp: 0, time: 0 }, () => {
      ctx.save();
      ctx.globalAlpha = wallAlpha;
      drawStadiumBack(ctx, view, painted, scene);
      ctx.restore();
      drawCrowd(ctx, view, frame, audienceMoodFor(state), state.clock);
      drawStadiumFascia(ctx, view, painted, scene);
    });
    if (spaceSuits(frame)) drawDomeRibs(ctx, view, roofTopY);
    drawCourt(ctx, view, scene, painted);
    drawPlanetBadge(ctx, scene.name, { x: 24, y: 16 });

    const origin = view.toScreen(0, FLOOR_Y);
    const playerScale = Math.max(54, Math.min(84, view.m(2.0)));
    drawSubjectGlow(ctx, origin.x - 8, origin.y - playerScale * 0.22, playerScale * 0.58, playerScale * 0.82);
    const pose = playerPoseFor(state);
    const held =
      state.phase === "crew" ||
      state.phase === "windup" ||
      (state.phase === "idle" && !sim.isRunning && !(sim.landed && sim.trajectory.length > 1));
    const shootHand = drawPerson(ctx, {
      x: origin.x - 16,
      y: origin.y + 5,
      scale: playerScale,
      pose,
      mood: playerMood(state),
      jersey: labPack(frame) ? "#3d4c5c" : spaceSuits(frame) ? "#eef3f8" : "#1a4f8c",
      shorts: "#1b2430",
      shoes: "#c45c26",
      helmet: spaceSuits(frame),
      coat: labPack(frame) ? "#f4f1ea" : null,
      number: labPack(frame) ? null : "7",
    });

    const showHoop = Number.isFinite(hoop) && (state.phase === "idle" ? !frame.challenge?.active : state.hoopSlide > 0.02);
    const hoopDrawX = Number.isFinite(hoop) ? hoop : 0;
    if (showHoop) {
      const slide = frame.challenge?.active && state.phase !== "idle" ? state.hoopSlide : 1;
      const fromX = view.xHi + 4;
      const xWorld = lerp(fromX, hoopDrawX, slide);
      const wheel = (1 - slide) * 14 + state.clock * (state.phase === "crew" ? 8 : 0);
      drawHoop(ctx, view, xWorld, state.netKick, wheel);
      if (state.phase === "crew") drawCrew(ctx, view, xWorld, state.crewT, frame);
    }

    if (sim.trajectory.length <= 1 && frame.predicted?.length > 1 && !frame.challenge?.active) {
      drawTrajectory(ctx, view, frame.predicted, "rgba(226, 74, 16, 0.95)", [10, 7], 5);
    }
    if (frame.ghost?.length > 1) drawTrajectory(ctx, view, frame.ghost, "rgba(18, 130, 140, 0.88)", [8, 6], 4.2);
    if (sim.trajectory.length > 1) drawTrajectory(ctx, view, sim.trajectory, "#e24a10", [], 6);

    drawVectors(ctx, view, sim, pending, frame);

    let ballX = origin.x;
    let ballY = origin.y;
    let spin = 0.2;
    if (held) {
      ballX = shootHand.handX;
      ballY = shootHand.handY;
    } else if (state.bounce && (state.phase === "bounce" || state.phase === "headhit" || state.phase === "settle")) {
      const p = view.toScreen(state.bounce.x, state.bounce.y);
      ballX = p.x;
      ballY = p.y;
      spin = state.spin;
    } else {
      const p = view.toScreen(sim.x, Math.max(FLOOR_Y, sim.y));
      ballX = p.x;
      ballY = p.y;
      spin = state.spin;
    }
    const ballR = Math.max(9, Math.min(13, view.m(0.28)));
    drawBall(ctx, ballX, ballY, ballR, spin);

    if (state.phase === "headhit" || (state.outcome === "vertical" && state.t < 1.4)) {
      drawStars(ctx, shootHand.headX, shootHand.headY, state.clock);
    }
  }

  return {
    reset() {
      stopCrowdCheer();
      machine.reset();
    },
    cueLaunch(opts) {
      stopCrowdCheer();
      machine.cueLaunch(opts);
    },
    skipToPhysics: machine.skipToPhysics,
    togglePause: machine.togglePause,
    isPaused: machine.isPaused,
    isCinematic: machine.isCinematic,
    tick: machine.tick,
    notifyLanded: machine.notifyLanded,
    notifyGrade(ok) {
      state.scoreFlash = { ok: Boolean(ok), at: state.clock };
      state.outcome = ok ? "hit" : "miss";
      state.reactionAt = state.clock;
      playScenarioSound(ok ? "cheer" : "miss");
    },
    render,
    phase: machine.phase,
  };
}
