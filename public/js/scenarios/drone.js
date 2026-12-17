/**
 * Drone delivery scenario for simulation 1.5.
 * Physics stays in lib/projectile.js. This file only draws and times the scene.
 */

import { hasAtmosphere, isGasGiant, planetSurfaceKind, spaceHabitatStyle, treesOnPlanet } from "/lib/planets.js";
import { drawPlanetFloor } from "../planet-surface.js";
import { createView } from "../render.js";
import { playScenarioSound, stopDroneHum } from "./audio.js";
import {
  HAZE,
  OVERSCAN_PX,
  bleedX,
  createParallaxCache,
  drawPlanetBadge,
  fillBleed,
  withCachedLayer,
  withLayer,
} from "./layers.js";
import { drawEarthFromMoon } from "./lunar-earth.js";
import { drawPlanetHorizon, horizonFamily } from "./planet-horizon.js";
import {
  FLOOR_Y,
  createDroneMachine,
  droneScreenLayout,
  droneWorldAnchor,
  lerp,
  padXFrom,
  recipientMood,
} from "./drone-machine.js";

const INK = "#243044";
const HERO_INK = "#0f172a";
const AERO_INK = "#181c22";
const DRONE_FAR = 0;
const DRONE_MID = 0;
const DRONE_NEAR = 0;
const CIRRUS_DRIFT_PX_S = 0.15;
const TRAFFIC_PX_S = 18;
const HOVER_BOB_PX = 2;
const PAD_TOP_PX = 3.5;
const PARCEL_W = 20;
const PARCEL_H = 18;
const DRONE_BODY_W = 48;
const DRONE_BODY_H = 13;

function labPack(frame) {
  const scene = frame.scene;
  return scene?.id === "custom" || !scene?.name;
}

function spaceLook(frame) {
  if (labPack(frame)) return false;
  return frame.planetId && frame.planetId !== "earth";
}

function lookOf(frame) {
  if (labPack(frame)) return "lab";
  if (spaceLook(frame)) return "space";
  return "earth";
}

function worldKind(frame) {
  if (labPack(frame)) return "lab";
  const id = frame.planetId;
  if (!id || id === "earth") return "earth";
  if (id === "moon" || id === "mercury") return "airless";
  if (id === "mars") return "mars";
  if (isGasGiant(id)) return "gas";
  return "rocky";
}

function sound(frame, court, lab) {
  playScenarioSound(labPack(frame) ? lab || `lab-${court}` : court);
}

function roundRect(ctx, x, y, w, h, r) {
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

function polygon(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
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

function kit(look) {
  if (look === "lab") {
    return {
      body: "#9aa3ad",
      bodyDark: "#6d7782",
      accent: "#c9a227",
      window: "#d7e0e6",
      skid: "#5c636c",
      rotor: "#4a5564",
      box: "#c9b36a",
      tape: "#e8dfc8",
      label: "#f4efe6",
      pad: "#8a939c",
      padMark: "#c9a227",
      house: "#b7c0c8",
      roof: "#6d7782",
      ink: "#243044",
    };
  }
  if (look === "space") {
    return {
      body: "#1e293b",
      bodyDark: "#0f172a",
      accent: "#d96b27",
      window: "#f59e0b",
      skid: "#334155",
      rotor: "#4b5563",
      box: "#e2e8f0",
      tape: "#d96b27",
      label: "#f8fafc",
      pad: "#e2e8f0",
      padMark: "#d96b27",
      house: "#e2e8f0",
      roof: "#d97706",
      ink: AERO_INK,
    };
  }
  return {
    body: "#f8fafc",
    bodyDark: "#1e293b",
    accent: "#f97316",
    window: "#1e293b",
    skid: "#1e293b",
    rotor: "#94a3b8",
    box: "#d99b52",
    tape: "#78350f",
    label: "#f8fafc",
    pad: "#f97316",
    padMark: "#f8fafc",
    house: "#ebe4d6",
    roof: "#c25934",
    ink: HERO_INK,
  };
}

function drawPlanetDecor(ctx, view, frame) {
  const id = frame.planetId;
  if (labPack(frame) || !id || id === "earth") return;
  if (id === "moon" || id === "mercury") {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 22; i += 1) {
      const x = 16 + ((i * 97) % (view.cssW - 32));
      const y = 10 + ((i * 53) % Math.max(36, view.originY - 70));
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? 1.6 : 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (id === "mars") {
    const haze = ctx.createLinearGradient(0, 0, 0, view.originY);
    haze.addColorStop(0, "rgba(196, 92, 38, 0.08)");
    haze.addColorStop(1, "rgba(196, 92, 38, 0.28)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, view.cssW, view.originY);
  }
}

function unit(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

const SUBURB_WALLS = ["#f0e4d0", "#e4d4b8", "#dce6d4", "#d5e0ea", "#ead3c8", "#f4efe6", "#cbb89a", "#e8ddc4", "#d8c8b4"];
const SUBURB_ROOFS = ["#c45c26", "#6d5344", "#4a5564", "#7a3e08", "#5c6e58", "#8a4a3a", "#3d4c5c", "#9a5a32"];

function drawTree(ctx, x, y, s, look, canopy = "#4d7349") {
  ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, s * 0.42, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x - s * 0.06, y - s * 0.55, s * 0.12, s * 0.55, 2);
  paint(ctx, look === "space" ? "#2a3344" : "#6a4a36", INK, 1);
  ctx.beginPath();
  ctx.arc(x, y - s * 0.72, s * 0.38, 0, Math.PI * 2);
  paint(ctx, look === "earth" ? canopy : look === "lab" ? "#8a939c" : "#1c6b73", INK, 1.1);
  ctx.beginPath();
  ctx.arc(x - s * 0.14, y - s * 0.58, s * 0.22, 0, Math.PI * 2);
  ctx.arc(x + s * 0.12, y - s * 0.6, s * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = look === "earth" ? "#3b5e3c" : "rgba(0,0,0,0.12)";
  ctx.fill();
}

function drawPine(ctx, x, y, s, look) {
  ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, s * 0.22, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x - 1.5, y - s * 0.2, 3, s * 0.2, 1);
  paint(ctx, look === "space" ? "#2a3344" : "#6a4a36", INK, 0.8);
  const fill = look === "earth" ? "#3b5e3c" : "#1c6b73";
  for (let i = 0; i < 3; i += 1) {
    const top = y - s * (0.92 - i * 0.22);
    const half = s * (0.22 + i * 0.08);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half, y - s * (0.58 - i * 0.2));
    ctx.lineTo(x - half, y - s * (0.58 - i * 0.2));
    ctx.closePath();
    paint(ctx, fill, INK, 0.8);
  }
}

function drawBush(ctx, x, y, s, look) {
  ctx.beginPath();
  ctx.arc(x - s * 0.18, y - s * 0.12, s * 0.2, 0, Math.PI * 2);
  ctx.arc(x + s * 0.16, y - s * 0.1, s * 0.18, 0, Math.PI * 2);
  ctx.arc(x, y - s * 0.2, s * 0.22, 0, Math.PI * 2);
  paint(ctx, look === "space" ? "#1c6b73" : "#4f7a44", INK, 0.9);
}

function drawFence(ctx, x, y, w, look) {
  const h = 20;
  ctx.fillStyle = look === "space" ? "#2a3344" : "#8a6a4a";
  ctx.fillRect(x, y - h + 4, w, 2);
  ctx.fillRect(x, y - h * 0.45, w, 2);
  for (let px = x; px <= x + w; px += 7) {
    ctx.fillStyle = look === "space" ? "#3d4c5c" : "#c4a574";
    ctx.fillRect(px, y - h, 3, h);
    ctx.strokeStyle = look === "space" ? "#1b2430" : "#6a4a36";
    ctx.lineWidth = 1;
    ctx.strokeRect(px, y - h, 3, h);
  }
}

function drawCar(ctx, x, y, s, look, seed) {
  const palette = look === "space" ? ["#4d647a", "#9aa5b1"] : ["#4d647a", "#9aa5b1"];
  const body = palette[Math.floor(unit(seed) * palette.length)];
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = body;
  ctx.fillRect(x, y - s * 0.28, s, s * 0.22);
  ctx.strokeStyle = "#4b5848";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y - s * 0.28, s, s * 0.22);
  ctx.fillStyle = look === "space" ? "#f59e0b" : "#9ec4d8";
  ctx.fillRect(x + s * 0.22, y - s * 0.4, s * 0.52, s * 0.16);
  ctx.strokeRect(x + s * 0.22, y - s * 0.4, s * 0.52, s * 0.16);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + s * 0.22, y - s * 0.04, s * 0.08, 0, Math.PI * 2);
  ctx.arc(x + s * 0.78, y - s * 0.04, s * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLamp(ctx, x, y, s, look) {
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - s);
  ctx.lineTo(x + 8, y - s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 8, y - s + 3, 3.4, 0, Math.PI * 2);
  paint(ctx, look === "space" ? "#f59e0b" : "#fef08a", HERO_INK, 0.8);
}

function drawMailbox(ctx, x, y, s, look) {
  roundRect(ctx, x - s * 0.03, y - s * 0.28, s * 0.06, s * 0.28, 1);
  paint(ctx, look === "space" ? "#2a3344" : "#6d5344", INK, 1);
  roundRect(ctx, x - s * 0.14, y - s * 0.42, s * 0.28, s * 0.16, 2);
  paint(ctx, look === "space" ? "#1c6b73" : "#1a4f8c", INK, 1);
}

function hillHeight(view, x, ridge) {
  const { x0, w } = bleedX(view);
  const t = Math.max(0, Math.min(1, (x - x0) / Math.max(1, w)));
  const amp = ridge === "far" ? 36 : 26;
  return 22 + amp * (0.5 + 0.5 * Math.sin(t * Math.PI * 2.35 + (ridge === "far" ? 0.3 : 1.1))) + Math.sin(t * Math.PI * 7.2) * 6;
}

function strokeFillRect(ctx, x, y, w, h, fill, stroke, width) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.strokeRect(x, y, w, h);
}

function drawWindowRect(ctx, x, y, w, h, glass, ink, mullion, shutter) {
  if (shutter) {
    ctx.fillStyle = "#7c4d32";
    ctx.fillRect(x - 3.5, y, 3.5, h);
    ctx.fillRect(x + w, y, 3.5, h);
  }
  strokeFillRect(ctx, x, y, w, h, glass, ink, 1.5);
  ctx.fillStyle = "#f4efe6";
  ctx.fillRect(x - 1, y + h, w + 2, 2);
  if (mullion) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
  }
}

function drawPitchedRoof(ctx, left, top, bodyW, roofH, eave, hip, fill, ink, strokeW) {
  ctx.beginPath();
  ctx.moveTo(left - eave, top);
  if (hip) {
    ctx.lineTo(left + bodyW * 0.22, top - roofH);
    ctx.lineTo(left + bodyW * 0.78, top - roofH);
  } else {
    ctx.lineTo(left + bodyW / 2, top - roofH);
  }
  ctx.lineTo(left + bodyW + eave, top);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = strokeW;
  ctx.stroke();
}

function drawHouse(ctx, x, y, spec, look) {
  const s = spec.s;
  const stories = spec.stories >= 2 ? 2 : spec.stories > 1 ? 1.5 : 1;
  const bodyW = spec.bodyW || s * (spec.wide ? 1.28 : stories >= 2 ? 0.98 : 1.08);
  const bodyH = spec.bodyH || s * (stories >= 2 ? 0.92 : stories > 1 ? 0.82 : 0.76);
  const left = x - bodyW / 2;
  const wall = spec.wall;
  const roof = spec.roof;
  const muted = Boolean(spec.muted);
  const ink = muted ? spec.ink || "rgba(51, 65, 85, 0.45)" : spec.ink || "#1e242b";
  const strokeW = muted ? 1 : 2.2;
  const window = look === "space" ? "#f59e0b" : spec.window || "#c7dfed";
  const door = look === "space" ? "#7c4d32" : spec.door || "#7c4d32";
  const detail = s >= 20;
  const roofH = spec.roofH || Math.min(16, s * 0.28);
  const eave = detail ? 4 : Math.max(2, s * 0.05);
  const top = y - bodyH;
  const houseBottomY = y;
  const hip = spec.kind === "hip";

  if (spec.lawn) {
    const lawnW = bodyW + (spec.garage ? s * 0.7 : s * 0.18);
    const lawnX = spec.garage === "left" ? left - s * 0.62 : left - s * 0.08;
    ctx.fillStyle = look === "space" ? "rgba(28, 107, 115, 0.28)" : "#7da45e";
    ctx.fillRect(lawnX, y - 2, lawnW, Math.max(6, s * 0.12));
  }

  if (spec.backyard && s >= 16) {
    const lotW = bodyW + s * (spec.garage ? 0.7 : 0.22);
    const lotX = spec.garage === "left" ? left - s * 0.62 : left - s * 0.1;
    if (detail) drawFence(ctx, lotX, y, lotW, look);
  }

  strokeFillRect(ctx, left, top, bodyW, bodyH, wall, ink, strokeW);

  let garageBox = null;
  if (spec.garage) {
    const gw = spec.garageW || s * 0.72;
    const gh = spec.garageH || s * 0.42;
    const gx = spec.garage === "left" ? left - gw + 2 : left + bodyW - 2;
    garageBox = { gx, gw, gh };
    if (spec.driveway) {
      ctx.fillStyle = look === "lab" ? "#c5ccd4" : "#b7b3aa";
      ctx.fillRect(gx + gw * 0.12, y - 2, gw * 0.76, Math.max(8, s * 0.2));
    }
    strokeFillRect(ctx, gx, y - gh, gw, gh, spec.garageWall || wall, ink, strokeW);
    drawPitchedRoof(ctx, gx, y - gh, gw, Math.max(8, s * 0.12), 1, true, roof, ink, strokeW);
    if (detail) {
      const gDoorX = gx + gw * 0.14;
      const gDoorY = y - gh * 0.78;
      const gDoorW = gw * 0.72;
      const gDoorH = gh * 0.62;
      strokeFillRect(ctx, gDoorX, gDoorY, gDoorW, gDoorH, look === "space" ? window : "#dce2e8", ink, 1.2);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gDoorX, gDoorY + (gDoorH * i) / 5);
        ctx.lineTo(gDoorX + gDoorW, gDoorY + (gDoorH * i) / 5);
        ctx.stroke();
      }
    }
  }

  drawPitchedRoof(ctx, left, top, bodyW, roofH, eave, hip, roof, ink, strokeW);

  if (spec.chimney && detail) {
    strokeFillRect(ctx, left + bodyW * 0.72, top - roofH - 2, 8, 16, "#8a7a6a", ink, 1.2);
  }

  const doorW = detail && s >= 60 ? 14 : Math.max(5, s * 0.18);
  const doorH = detail && s >= 60 ? 26 : Math.max(10, Math.min(bodyH * 0.52, s * 0.42));
  const doorX = x - doorW * 0.5;
  if (spec.porch) {
    strokeFillRect(ctx, doorX - 8, houseBottomY - 11, doorW + 16, 11, "#d6cfc2", ink, 1.2);
    strokeFillRect(ctx, doorX - 8, top + bodyH * 0.55, 3, bodyH * 0.45, wall, ink, 1);
    strokeFillRect(ctx, doorX + doorW + 5, top + bodyH * 0.55, 3, bodyH * 0.45, wall, ink, 1);
    ctx.fillStyle = roof;
    ctx.fillRect(doorX - 10, houseBottomY - doorH - 6, doorW + 20, 4);
  }
  strokeFillRect(ctx, doorX, houseBottomY - doorH, doorW, doorH, door, "#2c333a", 1.5);
  ctx.strokeStyle = "#5c3a24";
  ctx.lineWidth = 1;
  ctx.strokeRect(doorX + 2, houseBottomY - doorH + 2, doorW - 4, doorH * 0.4);
  ctx.strokeRect(doorX + 2, houseBottomY - doorH * 0.48, doorW - 4, doorH * 0.38);
  ctx.fillStyle = "#e2b93b";
  ctx.beginPath();
  ctx.arc(doorX + doorW - 3, houseBottomY - doorH / 2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c5ccd4";
  ctx.fillRect(doorX - 2, houseBottomY, doorW + 4, 4);

  if (!detail) return garageBox;
  const winW = s >= 60 ? 14 : Math.max(6, Math.min(9, s * 0.13));
  const winH = s >= 60 ? 14 : Math.max(6, Math.min(9, s * 0.12));
  const cols = stories >= 2 ? 2 : spec.wide ? 3 : 2;
  const rows = stories >= 2 ? 2 : 1;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const wx = left + s * 0.08 + col * ((bodyW - s * 0.16 - winW) / Math.max(1, cols - 1));
      const wy = top + s * 0.08 + row * (bodyH * 0.42);
      if (row === rows - 1 && Math.abs(wx + winW / 2 - (doorX + doorW / 2)) < s * 0.14) continue;
      drawWindowRect(ctx, wx, wy, winW, winH, window, "#2c333a", true, Boolean(spec.shutter));
    }
  }
  return garageBox;
}

function lotSpec(i, s, look, extras = {}) {
  const walls = look === "lab" ? ["#b7c0c8", "#9aa3ad"] : look === "space" ? ["#1a2230", "#161c26"] : SUBURB_WALLS;
  const roofs = look === "lab" ? ["#6d7782"] : look === "space" ? ["#0b0e14"] : SUBURB_ROOFS;
  return {
    s,
    wall: walls[Math.floor(unit(i * 3.1) * walls.length)],
    roof: roofs[Math.floor(unit(i * 5.7) * roofs.length)],
    stories: unit(i * 2.4) > 0.78 ? 2 : unit(i * 1.7) > 0.62 ? 1.5 : 1,
    garage: extras.garage ?? (unit(i * 4.2) > 0.58 ? (unit(i) > 0.5 ? "right" : "left") : false),
    lawn: extras.lawn ?? unit(i * 6.1) > 0.28,
    backyard: extras.backyard ?? unit(i * 8.3) > 0.45,
    driveway: extras.driveway ?? true,
    chimney: unit(i * 9.9) > 0.55,
    wide: unit(i * 1.3) > 0.72,
    kind: unit(i * 11) > 0.55 ? "hip" : "gable",
    ink: INK,
    ...extras,
  };
}

function cubicBez(t, a, b, c, d) {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

function roadTopY(view) {
  return view.originY - 28;
}

function roadBottomY(view) {
  return view.originY - 12;
}

function wrapSpan(offset, span) {
  const width = Math.max(1, span);
  return ((offset % width) + width) % width;
}

function drawCirrus(ctx, view, time) {
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
  const span = view.cssW + OVERSCAN_PX * 2;
  for (let i = 0; i < 4; i += 1) {
    const x = wrapSpan(time * CIRRUS_DRIFT_PX_S + i * 210, span) - OVERSCAN_PX;
    const y = 22 + i * 18;
    ctx.beginPath();
    ctx.ellipse(x, y, 78, 8, -0.08, 0, Math.PI * 2);
    ctx.ellipse(x + 34, y + 4, 44, 6, 0.08, 0, Math.PI * 2);
    ctx.ellipse(x - 28, y + 3, 36, 5, -0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function mountainHeight(view, x, ridge) {
  const { x0, w } = bleedX(view);
  const t = Math.max(0, Math.min(1, (x - x0) / Math.max(1, w)));
  const low = 34;
  const peak = ridge === "far" ? cubicBez(t, 40, 72, 96, 68) : cubicBez(t, 28, 54, 70, 48);
  const wobble = Math.sin(t * Math.PI * 5.2 + ridge.length) * (ridge === "far" ? 7 : 5);
  return low + (peak - low) * 0.85 + wobble;
}

function fillRidge(ctx, view, y, fill, ridge, dip) {
  const { x0, x1 } = bleedX(view);
  ctx.beginPath();
  ctx.moveTo(x0, y + 8);
  ctx.lineTo(x0, y - mountainHeight(view, x0, ridge) + dip);
  for (let x = x0; x <= x1; x += 8) {
    ctx.lineTo(x, y - mountainHeight(view, x, ridge) + dip);
  }
  ctx.lineTo(x1, y + 8);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function fillHillRidge(ctx, view, y, fill, ridge, dip) {
  const { x0, x1 } = bleedX(view);
  ctx.beginPath();
  ctx.moveTo(x0, y + 10);
  ctx.lineTo(x0, y - hillHeight(view, x0, ridge) + dip);
  for (let x = x0; x <= x1; x += 10) {
    ctx.lineTo(x, y - hillHeight(view, x, ridge) + dip);
  }
  ctx.lineTo(x1, y + 10);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawFoothills(ctx, view, kind) {
  const y = view.originY - 28;
  const far = kind === "earth" ? "#68875e" : kind === "mars" ? "#8f4726" : "#6b7280";
  const near = kind === "earth" ? "#55754c" : kind === "mars" ? "#7c361d" : "#4b5563";
  fillHillRidge(ctx, view, y, far, "far", 8);
  fillHillRidge(ctx, view, y, near, "near", 0);
}

function drawFarSkyline(ctx, view, kind, scene) {
  const horizon = view.originY - 56;
  const maxX = view.cssW * 0.35;
  const fill = kind === "earth" ? "#9fb1c1" : scene.groundDark;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = fill;
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 0.6;
  let x = -20;
  let i = 0;
  while (x < maxX) {
    const w = 10 + unit(i * 2.1) * 16;
    const h = cubicBez(Math.max(0, x / Math.max(1, maxX)), 88, 70, 52, 45) * (0.78 + unit(i) * 0.22);
    ctx.fillRect(x, horizon - h, w, h);
    if (h > 50) {
      const pent = 4 + unit(i * 4) * 8;
      ctx.fillRect(x + w * 0.3, horizon - h - pent, w * 0.4, pent);
    }
    for (let wy = horizon - h + 8; wy < horizon - 8; wy += 7) {
      ctx.beginPath();
      ctx.moveTo(x + 2, wy);
      ctx.lineTo(x + w - 2, wy);
      ctx.stroke();
    }
    x += w + 3;
    i += 1;
  }
  ctx.restore();
}

function drawHills(ctx, view, scene, frame) {
  if (labPack(frame)) return;
  const y = view.originY - 56;
  const kind = worldKind(frame);
  if (horizonFamily(frame.planetId) === "earth") {
    fillRidge(ctx, view, y, "#98aec0", "far", 10);
    fillRidge(ctx, view, y, "#7e96a8", "near", 0);
    drawFarSkyline(ctx, view, kind, scene);
  } else {
    drawPlanetHorizon(ctx, view, {
      planetId: frame.planetId,
      horizonY: y,
      skyBody: false,
      lander: false,
    });
  }
  const { x0, w } = bleedX(view);
  const haze = ctx.createLinearGradient(0, y - 70, 0, y + 16);
  haze.addColorStop(0, "rgba(203, 218, 230, 0)");
  haze.addColorStop(1, kind === "earth" ? HAZE : "rgba(15, 23, 42, 0.18)");
  ctx.fillStyle = haze;
  ctx.fillRect(x0, y - 70, w, 86);
}

function drawStreet(ctx, view, kind) {
  const y = view.originY;
  const top = roadTopY(view);
  const bot = roadBottomY(view);
  const { x0, x1, w } = bleedX(view);
  const verge = kind === "airless" ? "rgba(148, 163, 184, 0.18)" : kind === "mars" ? "#6b3a22" : "#8fb36a";
  ctx.fillStyle = verge;
  ctx.fillRect(x0, top - 12, w, 12);
  ctx.fillStyle = kind === "airless" ? "#6b7280" : kind === "mars" ? "#5c3a28" : "#d5cbb8";
  ctx.fillRect(x0, top - 4, w, 4);
  ctx.fillStyle = kind === "airless" ? "#4b5563" : kind === "mars" ? "#3f2a1c" : "#47525d";
  ctx.fillRect(x0, top, w, bot - top);
  ctx.strokeStyle = kind === "airless" ? "rgba(226, 232, 240, 0.35)" : "#e2e8f0";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, top + 2);
  ctx.lineTo(x1, top + 2);
  ctx.moveTo(x0, bot - 2);
  ctx.lineTo(x1, bot - 2);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.moveTo(x0, (top + bot) / 2);
  ctx.lineTo(x1, (top + bot) / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (kind === "airless") {
    ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, top + (bot - top) * 0.32);
    ctx.lineTo(x1, top + (bot - top) * 0.32);
    ctx.moveTo(x0, top + (bot - top) * 0.68);
    ctx.lineTo(x1, top + (bot - top) * 0.68);
    ctx.stroke();
  }
  ctx.fillStyle = kind === "airless" ? "#6b7280" : kind === "mars" ? "#5c3a28" : "#d5cbb8";
  ctx.fillRect(x0, bot, w, 4);
  ctx.fillStyle = kind === "earth" ? "#7da45e" : kind === "mars" ? "#6b3a22" : verge;
  ctx.fillRect(x0, bot + 4, w, Math.max(4, y - bot - 4));
}

function drawSuburbFar(ctx, view, look, skip = {}, time = 0) {
  const y = view.originY;
  const roofs = ["#b55d3d", "#475569", "#526b5c"];
  const walls = ["#f0e4d0", "#e4d4b8", "#dce6d4", "#ead3c8", "#d5e0ea"];
  const start = view.cssW * 0.2;
  const end = view.cssW * 1.2;
  const count = 13;
  const skipX = skip.x;
  const skipR = skip.r ?? 110;
  for (let i = 0; i < count; i += 1) {
    const x = start + (i / (count - 1)) * (end - start) + (unit(i * 13) - 0.5) * 8;
    if (Number.isFinite(skipX) && Math.abs(x - skipX) < skipR) continue;
    const w = 34 + unit(i * 2.2) * 14;
    const h = 24 + unit(i * 4.1) * 10;
    const hy = y - 44 - hillHeight(view, x, "near") * 0.28;
    const spec = lotSpec(i + 40, w, look, {
      garage: false,
      lawn: false,
      backyard: false,
      driveway: false,
      chimney: unit(i) > 0.55,
      stories: unit(i * 1.9) > 0.55 ? 2 : 1,
      muted: true,
      ink: "rgba(51, 65, 85, 0.45)",
      roof: roofs[i % roofs.length],
      wall: walls[i % walls.length],
      window: "#c7dfed",
      kind: unit(i * 11) > 0.5 ? "hip" : "gable",
      bodyW: w,
      bodyH: h,
      roofH: 9,
    });
    spec.s = w;
    drawHouse(ctx, x, hy, spec, look);
    if (look === "earth" && treesOnPlanet(skip.planetId || "earth") && unit(i * 3.3) > 0.28) {
      const tx = x + w * 0.55;
      const ts = 14 + unit(i) * 8;
      if (unit(i * 7) > 0.55) drawPine(ctx, tx, hy + 2, ts, look);
      else if (look === "earth") drawTree(ctx, tx, hy + 2, ts, look, unit(i) > 0.5 ? "#3b5e3c" : "#4d7349");
    }
  }
}

function inLampGap(x, skip) {
  if (!skip) return false;
  if (Number.isFinite(skip.padX) && Math.abs(x - skip.padX) < 50) return true;
  if (Number.isFinite(skip.originX) && Math.abs(x - skip.originX) < 50) return true;
  if (Number.isFinite(skip.x) && Math.abs(x - skip.x) < (skip.r || 80)) return true;
  return x < (skip.minLampX ?? 0);
}

function drawYardFence(ctx, view, look, gaps = []) {
  const y = roadBottomY(view) + 5;
  const { x0, x1 } = bleedX(view);
  const opens = gaps
    .filter((g) => Number.isFinite(g))
    .map((g) => [g - 28, g + 28])
    .sort((a, b) => a[0] - b[0]);
  const segments = [];
  let cursor = x0;
  for (const [a, b] of opens) {
    if (b < cursor) continue;
    if (a > cursor) segments.push([cursor, Math.min(a, x1)]);
    cursor = Math.max(cursor, b);
  }
  if (cursor < x1) segments.push([cursor, x1]);
  ctx.strokeStyle = look === "space" ? "#64748b" : "#78716c";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const [a, b] of segments) {
    ctx.moveTo(a, y - 16);
    ctx.lineTo(b, y - 16);
    ctx.moveTo(a, y - 7);
    ctx.lineTo(b, y - 7);
  }
  ctx.stroke();
  const blocked = (x) => opens.some(([a, b]) => x >= a && x <= b);
  for (let px = x0; px <= x1; px += 14) {
    if (blocked(px)) continue;
    ctx.fillStyle = look === "space" ? "#3d4c5c" : "#c4a574";
    ctx.fillRect(px, y - 20, 3, 20);
    ctx.strokeStyle = look === "space" ? "#1b2430" : "#6a4a36";
    ctx.lineWidth = 1;
    ctx.strokeRect(px, y - 20, 3, 20);
  }
}

function drawDispatchHub(ctx, x, y, kind) {
  const w = 84;
  const h = 46;
  const left = x - w * 0.35;
  const top = y - h;
  const wall = kind === "earth" ? "#e6dfd3" : kind === "mars" ? "#d6b8a6" : "#d9dde4";
  const trim = "#334155";
  strokeFillRect(ctx, left, top, w, h, wall, "#1e242b", 1.5);
  ctx.fillStyle = trim;
  ctx.fillRect(left, top, w, 6);
  ctx.fillRect(left, top + h - 5, w, 5);
  strokeFillRect(ctx, left + 8, top + 14, 28, 26, "#94a3b8", HERO_INK, 1.2);
  for (let i = 1; i < 5; i += 1) {
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + 8, top + 14 + (26 * i) / 5);
    ctx.lineTo(left + 36, top + 14 + (26 * i) / 5);
    ctx.stroke();
  }
  strokeFillRect(ctx, left + 44, top + 16, 28, 16, "#c7dfed", HERO_INK, 1.2);
  ctx.strokeStyle = HERO_INK;
  ctx.beginPath();
  ctx.moveTo(left + 58, top + 16);
  ctx.lineTo(left + 58, top + 32);
  ctx.moveTo(left + 44, top + 24);
  ctx.lineTo(left + 72, top + 24);
  ctx.stroke();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(left + w - 10, top);
  ctx.lineTo(left + w - 10, top - 16);
  ctx.stroke();
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.arc(left + w - 10, top - 18, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(left + 18, top - 10, 52, 10);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 7px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("DISPATCH HUB", left + 44, top - 5);
}

function drawVan(ctx, x, y, look) {
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(x, y - 16, 38, 14);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(x, y - 16, 38, 14);
  ctx.fillStyle = look === "space" ? "#f59e0b" : "#c7dfed";
  ctx.fillRect(x + 22, y - 26, 14, 10);
  ctx.strokeRect(x + 22, y - 26, 14, 10);
  ctx.fillStyle = HERO_INK;
  ctx.beginPath();
  ctx.arc(x + 10, y - 2, 3.2, 0, Math.PI * 2);
  ctx.arc(x + 30, y - 2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSuburbNear(ctx, view, colors, look, skip = {}, time = 0) {
  const y = view.originY;
  const kind = skip.kind || (look === "earth" ? "earth" : "space");
  const skipX = skip.x;
  const skipR = skip.r ?? 130;
  const { x0, w } = bleedX(view);
  drawStreet(ctx, view, kind);

  const minLampX = view.cssW * 0.18;
  const roadY = (roadTopY(view) + roadBottomY(view)) / 2 + 6;
  const span = Math.max(1, w);
  drawCar(ctx, x0 + wrapSpan(90 + time * TRAFFIC_PX_S, span), roadY, 32, look, 2);
  drawVan(ctx, x0 + wrapSpan(w * 0.42 + time * TRAFFIC_PX_S, span), roadY, look);
  drawCar(ctx, x0 + wrapSpan(w - 120 - time * TRAFFIC_PX_S, span), roadY, 30, look, 5);

  for (let i = 0; i < Math.max(5, Math.round(w / 190)); i += 1) {
    const x = x0 + 40 + i * 190 + unit(i * 2) * 10;
    if (x < minLampX || inLampGap(x, { ...skip, minLampX })) continue;
    drawLamp(ctx, x, roadBottomY(view), 30, look);
  }

  drawYardFence(ctx, view, look, [skip.originX, skip.padX, skipX]);
}

function drawLabGrid(ctx, view) {
  ctx.strokeStyle = "rgba(36, 48, 68, 0.12)";
  ctx.lineWidth = 1;
  for (let x = 0; x < view.cssW; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, view.originY);
    ctx.stroke();
  }
  for (let y = 0; y < view.originY; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(view.cssW, y);
    ctx.stroke();
  }
}

function drawGround(ctx, view, scene, frame, colors, look, skip, stage = "all", time = 0) {
  const { cssH, originY } = view;
  const kind = worldKind(frame);
  if (stage === "all" || stage === "sky") {
    const sky = ctx.createLinearGradient(0, 0, 0, originY);
    if (kind === "earth") {
      sky.addColorStop(0, "#87bce4");
      sky.addColorStop(1, "#d5e7f5");
    } else if (kind === "airless") {
      sky.addColorStop(0, "#060913");
      sky.addColorStop(1, "#0c1220");
    } else if (kind === "mars") {
      sky.addColorStop(0, "#c97a4b");
      sky.addColorStop(1, "#8f4726");
    } else {
      sky.addColorStop(0, scene.skyTop);
      sky.addColorStop(1, scene.skyBottom);
    }
    ctx.fillStyle = sky;
    fillBleed(ctx, view, 0, cssH);
    drawPlanetDecor(ctx, view, frame);
    if (kind === "earth") drawCirrus(ctx, view, time);
    if (kind === "airless" && frame.planetId === "moon") drawEarthFromMoon(ctx, view);
    if (labPack(frame)) drawLabGrid(ctx, view);
  }
  if ((stage === "all" || stage === "far") && !labPack(frame)) {
    drawHills(ctx, view, scene, frame);
  }
  if ((stage === "all" || stage === "mid") && !labPack(frame)) {
    drawFoothills(ctx, view, kind);
    if (kind === "earth") drawSuburbFar(ctx, view, look, { ...skip, planetId: frame.planetId }, time);
    else if (kind === "airless" || kind === "mars" || kind === "rocky") drawSettlement(ctx, view, frame, skip);
  }
  if ((stage === "all" || stage === "near") && !labPack(frame)) {
    drawSuburbNear(ctx, view, colors, look, { ...skip, kind }, time);
    if (Number.isFinite(skip.originX) && kind !== "gas") {
      drawDispatchHub(ctx, skip.originX - 8, roadTopY(view), kind);
    }
  }
  if (stage === "all" || stage === "fore") {
    const dirt = ctx.createLinearGradient(0, originY, 0, cssH);
    dirt.addColorStop(0, kind === "earth" ? "#5c7a49" : scene.ground);
    dirt.addColorStop(1, kind === "earth" ? "#6b5b45" : scene.soil || scene.groundDark);
    ctx.fillStyle = dirt;
    fillBleed(ctx, view, originY, cssH - originY);
    drawPlanetFloor(ctx, view, scene, planetSurfaceKind(frame.planetId));
    const { x0, x1 } = bleedX(view);
    ctx.strokeStyle = "rgba(27, 36, 48, 0.18)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x0, originY + i * 7);
      ctx.lineTo(x1, originY + i * 7);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(27, 36, 48, 0.28)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, originY);
    ctx.lineTo(x1, originY);
    ctx.stroke();
    const rulerY = cssH - 16;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.4)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, rulerY);
    ctx.lineTo(x1, rulerY);
    for (let wx = 0; wx <= 80; wx += 5) {
      const p = view.toScreen(wx, FLOOR_Y);
      if (!Number.isFinite(p?.x)) continue;
      ctx.moveTo(p.x, rulerY);
      ctx.lineTo(p.x, rulerY - (wx % 10 === 0 ? 8 : 4));
    }
    ctx.stroke();
  }
}

function drawPad(ctx, x, y, s, colors, look) {
  ctx.fillStyle = "rgba(15, 23, 42, 0.40)";
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 24, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const matFill = look === "lab" ? colors.pad : look === "space" ? "#e2e8f0" : "#f97316";
  strokeFillRect(ctx, x - 23, y - 3.5, 46, 7, matFill, HERO_INK, 2.2);
  ctx.strokeStyle = look === "space" ? "#d96b27" : "#f8fafc";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 2);
  ctx.lineTo(x - 8, y + 2);
  ctx.lineTo(x + 8, y + 2);
  ctx.lineTo(x + 8, y - 2);
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 8, y);
  ctx.stroke();
  const leds = [
    [x - 18, y - 2],
    [x + 18, y - 2],
    [x - 18, y + 2],
    [x + 18, y + 2],
  ];
  ctx.fillStyle = "#f8fafc";
  leds.forEach(([lx, ly]) => {
    ctx.beginPath();
    ctx.arc(lx, ly, 1.7, 0, Math.PI * 2);
    ctx.fill();
  });

  if (look === "lab") {
    roundRect(ctx, x + s * 1.15, y - s * 1.45, s * 1.05, s * 1.45, 4);
    paint(ctx, colors.house, colors.ink, 1.2);
    roundRect(ctx, x + s * 1.48, y - s * 0.72, s * 0.38, s * 0.72, 2);
    paint(ctx, "#d7e0e6", colors.ink, 1);
  }
}

function drawUSFlag(ctx, x, y, s) {
  ctx.strokeStyle = "#c5ccd4";
  ctx.lineWidth = Math.max(1.6, s * 0.04);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - s);
  ctx.stroke();
  const w = s * 0.62;
  const h = s * 0.38;
  const top = y - s;
  roundRect(ctx, x, top, w, h, 1);
  paint(ctx, "#f4efe6", "#243044", 0.8);
  const stripeH = h / 7;
  ctx.fillStyle = "#b42318";
  for (let i = 0; i < 7; i += 2) ctx.fillRect(x, top + i * stripeH, w, stripeH);
  ctx.fillStyle = "#1a4f8c";
  ctx.fillRect(x, top, w * 0.4, h * 0.52);
  ctx.fillStyle = "#f4efe6";
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.arc(x + 3 + (i % 3) * 4.2, top + 3 + Math.floor(i / 3) * 4.2, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpaceHabitat(ctx, x, y, s, planetId) {
  const style = spaceHabitatStyle(planetId);
  const gas = style === "black-blue";
  const hull = gas ? "#161c26" : "#f4efe6";
  const hullDark = gas ? "#0b0e14" : "#c5ccd4";
  const hullLight = gas ? "#2a3344" : "#ffffff";
  const accent = gas ? "#3ee0f0" : "#e24a10";
  const window = gas ? "#7ae7ff" : "#1b2430";
  const ink = gas ? "#0b0e14" : "#243044";
  const float = gas ? s * 0.1 : 0;
  const gy = y - float;
  const w = s * 1.92;
  const h = s * 0.62;
  const left = x + s * 0.08;
  const top = gy - h;

  if (gas) {
    ctx.fillStyle = "rgba(62, 224, 240, 0.22)";
    ctx.beginPath();
    ctx.ellipse(left + w * 0.52, y + 2, w * 0.38, s * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(27, 36, 48, 0.12)";
    ctx.beginPath();
    ctx.ellipse(left + w * 0.5, y + 2, w * 0.42, s * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = hullDark;
  for (let i = 0; i < 3; i += 1) {
    const stepX = left - s * 0.16;
    const stepY = gy - i * s * 0.07;
    roundRect(ctx, stepX, stepY - s * 0.06, s * 0.22, s * 0.06, 1);
    paint(ctx, hullDark, ink, 0.8);
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(left - s * 0.14, gy - s * 0.22);
  ctx.lineTo(left - s * 0.14, gy);
  ctx.stroke();

  polygon(ctx, [
    [left + s * 0.08, gy],
    [left, top + h * 0.42],
    [left + s * 0.18, top + s * 0.06],
    [left + w * 0.62, top],
    [left + w * 0.92, top + s * 0.08],
    [left + w, top + h * 0.38],
    [left + w * 0.96, gy],
  ]);
  paint(ctx, hull, ink, 1.5);
  polygon(ctx, [
    [left + w * 0.62, top],
    [left + w * 0.92, top + s * 0.08],
    [left + w * 0.88, top + h * 0.28],
    [left + w * 0.58, top + h * 0.18],
  ]);
  paint(ctx, hullLight, ink, 1);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(left + s * 0.16, top + h * 0.22);
  ctx.lineTo(left + w * 0.58, top + h * 0.12);
  ctx.moveTo(left + s * 0.12, gy - h * 0.18);
  ctx.lineTo(left + w * 0.9, gy - h * 0.16);
  ctx.stroke();

  polygon(ctx, [
    [left + w * 0.58, top + h * 0.16],
    [left + w * 0.96, top + h * 0.22],
    [left + w * 0.94, gy - h * 0.12],
    [left + w * 0.56, gy - h * 0.18],
  ]);
  paint(ctx, window, accent, 1.3);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(left + w * 0.77, top + h * 0.2);
  ctx.lineTo(left + w * 0.75, gy - h * 0.14);
  ctx.stroke();

  roundRect(ctx, left + w * 0.22, gy - h * 0.52, s * 0.16, h * 0.42, 2);
  paint(ctx, hullDark, ink, 1);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(left + w * 0.34, gy - h * 0.32, 1.6, 0, Math.PI * 2);
  ctx.fill();

  roundRect(ctx, left + w * 0.08, top + h * 0.18, s * 0.14, s * 0.12, 1);
  paint(ctx, window, ink, 0.9);
  roundRect(ctx, left + w * 0.28, top + h * 0.16, s * 0.14, s * 0.12, 1);
  paint(ctx, window, ink, 0.9);

  ctx.strokeStyle = hullLight;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left + w * 0.12, top + h * 0.4);
  ctx.lineTo(left + w * 0.5, top + h * 0.32);
  ctx.lineTo(left + w * 0.5, gy - 2);
  ctx.stroke();

  polygon(ctx, [
    [left + w * 0.7, gy - h * 0.08],
    [left + w * 0.98, gy - h * 0.1],
    [left + w * 0.94, gy + 1],
    [left + w * 0.68, gy + 1],
  ]);
  paint(ctx, gas ? "rgba(122, 231, 255, 0.18)" : "rgba(27, 36, 48, 0.12)", accent, 0.9);

  if (planetId === "moon") drawUSFlag(ctx, left + w + s * 0.08, gy, s * 0.48);
}

function drawGeodesic(ctx, x, y, s, planetId) {
  const r = s * 0.55;
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, r * 0.9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - r * 0.15, r, Math.PI, 0);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  paint(ctx, "#dce2e8", "#1e242b", 1.6);
  ctx.strokeStyle = "#8aa0b0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y - r * 0.15, r * 0.55, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y - r * 0.05);
  ctx.lineTo(x, y - r * 1.05);
  ctx.lineTo(x + r * 0.7, y - r * 0.05);
  ctx.stroke();
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.35, 4, 0, Math.PI * 2);
  ctx.arc(x + r * 0.3, y - r * 0.28, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1e242b";
  ctx.stroke();
  strokeFillRect(ctx, x - 7, y - 22, 14, 22, "#8aa0b0", "#1e242b", 1.5);
  if (planetId === "moon") drawUSFlag(ctx, x + r + 4, y, s * 0.42);
}

function drawMarsModule(ctx, x, y, s) {
  const w = s * 1.4;
  const h = s * 0.55;
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, w * 0.45, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  strokeFillRect(ctx, x - w / 2, y - h, w, h, "#d6b8a6", "#1e242b", 1.6);
  ctx.fillStyle = "#1e2836";
  ctx.fillRect(x - w / 2 + 4, y - h - 6, w - 8, 6);
  ctx.fillStyle = "#38bdf8";
  for (let i = 0; i < 5; i += 1) ctx.fillRect(x - w / 2 + 8 + i * 12, y - h - 5, 8, 4);
  strokeFillRect(ctx, x - 16, y - h + 10, 12, 10, "#f59e0b", "#1e242b", 1.2);
  strokeFillRect(ctx, x + 4, y - h + 10, 12, 10, "#f59e0b", "#1e242b", 1.2);
  strokeFillRect(ctx, x + w / 2 - 16, y - 22, 10, 22, "#8aa0b0", "#1e242b", 1.4);
}

function drawSettlement(ctx, view, frame, skip = {}) {
  const y = view.originY - 36;
  const kind = worldKind(frame);
  const { x0, w } = bleedX(view);
  const count = Math.max(10, Math.round(w / 110));
  for (let i = 0; i < count; i += 1) {
    const x = x0 + 40 + i * ((w - 60) / Math.max(1, count - 1));
    if (Number.isFinite(skip.x) && Math.abs(x - skip.x) < (skip.r || 120)) continue;
    const s = 22 + unit(i) * 10;
    if (kind === "airless") drawGeodesic(ctx, x, y, s, frame.planetId);
    else drawMarsModule(ctx, x, y, s);
  }
}

function drawDeliveryLot(ctx, x, y, houseS, look, colors, frame) {
  if (look === "space") {
    if (frame.planetId === "moon" || frame.planetId === "mercury") {
      drawGeodesic(ctx, x + houseS * 0.7, y, houseS * 0.85, frame.planetId);
    } else if (spaceHabitatStyle(frame.planetId) === "black-blue") {
      drawSpaceHabitat(ctx, x + houseS * 0.2, y, houseS, frame.planetId);
    } else drawMarsModule(ctx, x + houseS * 0.7, y, houseS * 0.9);
    return;
  }
  const spec = lotSpec(21, 78, look, {
    garage: "right",
    lawn: true,
    backyard: false,
    driveway: true,
    chimney: true,
    wide: false,
    stories: 2,
    kind: "gable",
    wall: "#ebe4d6",
    roof: "#c25934",
    window: "#bae6fd",
    door: "#7c4d32",
    muted: false,
    ink: HERO_INK,
    bodyW: 78,
    bodyH: 54,
    roofH: 16,
    porch: true,
    shutter: true,
    garageW: 48,
    garageH: 28,
  });
  spec.s = 78;
  const houseX = x + 48;
  const garage = drawHouse(ctx, houseX, y, spec, look);
  ctx.fillStyle = "#c5ccd4";
  ctx.fillRect(x - 8, y - 3, houseX - x + 10, 5);
  drawBush(ctx, x + 8, y, 14, look);
  if (look === "earth" && treesOnPlanet(frame.planetId)) {
    const treeX = garage ? garage.gx + garage.gw + 12 : houseX + 58;
    if (look === "earth") drawTree(ctx, treeX, y, 28, look, "#4d7349");
  }
  drawMailbox(ctx, x - 12, y, 16, look);
}

function drawRecipient(ctx, x, y, opts) {
  const { scale: s, mood, look, collect, planetId } = opts;
  const lift = mood === "look" ? -1.35 : mood === "glad" ? -2.05 : mood === "sad" ? 0.55 : -0.4;
  const crouch = mood === "sad" ? 0.16 : 0.06;
  const hipY = y - s * (0.42 - crouch * 0.16);
  const shoulderY = hipY - s * 0.36;
  const headY = shoulderY - s * 0.26;
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y + 1, s * 0.34, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.1, hipY);
  ctx.lineTo(x - s * 0.14, y - s * 0.04);
  ctx.moveTo(x + s * 0.1, hipY);
  ctx.lineTo(x + s * 0.16, y - s * 0.04);
  ctx.stroke();
  const mars = planetId === "mars";
  const shoes = look === "lab" ? "#3d4c5c" : look === "space" ? "#9aa3ad" : "#c45c26";
  roundRect(ctx, x - s * 0.2, y - s * 0.08, s * 0.16, s * 0.09, 2);
  paint(ctx, shoes, INK, 1);
  roundRect(ctx, x + s * 0.06, y - s * 0.08, s * 0.18, s * 0.09, 2);
  paint(ctx, shoes, INK, 1);
  roundRect(ctx, x - s * 0.16, hipY - s * 0.04, s * 0.32, s * 0.2, 4);
  paint(ctx, look === "lab" ? "#3d4c5c" : look === "space" ? (mars ? "#f8fafc" : "#eef3f8") : "#1e293b", HERO_INK, 2);
  roundRect(ctx, x - s * 0.2, shoulderY, s * 0.4, s * 0.38, 6);
  paint(ctx, look === "lab" ? "#f4f1ea" : look === "space" ? (mars ? "#ea580c" : "#f8fafc") : "#0d9488", HERO_INK, 2);
  if (look === "space" && mars) {
    strokeFillRect(ctx, x - s * 0.12, shoulderY + s * 0.06, s * 0.24, s * 0.22, "#f8fafc", HERO_INK, 1);
  }
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.18, shoulderY + s * 0.08);
  ctx.lineTo(x - s * 0.28, shoulderY + s * (mood === "look" ? -0.12 : 0.22));
  ctx.moveTo(x + s * 0.18, shoulderY + s * 0.08);
  ctx.lineTo(x + s * 0.32, shoulderY + s * (collect > 0.4 ? 0.08 : lift * -0.12));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, headY, s * 0.19, 0, Math.PI * 2);
  if (look === "space") paint(ctx, "#d7e0e6", INK, 1.2);
  else paint(ctx, "#e4b894", "#6a4a36", 1.2);
  if (look === "space") {
    ctx.beginPath();
    ctx.ellipse(x + s * 0.02, headY, s * 0.12, s * 0.09, 0, 0, Math.PI * 2);
    paint(ctx, mars ? "#f59e0b" : "#d4a017", HERO_INK, 1);
  } else {
    ctx.fillStyle = "#2a241c";
    ctx.beginPath();
    ctx.arc(x - s * 0.05, headY - s * 0.02, s * 0.018, 0, Math.PI * 2);
    ctx.arc(x + s * 0.05, headY - s * 0.02, s * 0.018, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6a4a36";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (mood === "glad") ctx.arc(x, headY + s * 0.03, s * 0.05, 0.2, Math.PI - 0.2);
    else if (mood === "sad") ctx.arc(x, headY + s * 0.07, s * 0.045, Math.PI + 0.2, -0.2);
    else ctx.arc(x, headY + s * 0.04, s * 0.035, 0.25, Math.PI - 0.25);
    ctx.stroke();
    if (look !== "lab") {
      ctx.beginPath();
      ctx.ellipse(x, headY - s * 0.1, s * 0.14, s * 0.08, 0, Math.PI, 0, true);
      paint(ctx, "#2a241c", INK, 0.8);
    }
  }
}

function drawExhaustPlume(ctx, x0, y0, x1, y1, x2, y2, fill, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.fill();
}

function drawHoverPlume(ctx, x, y, s, clock, phase) {
  const pulse = 0.5 + 0.5 * Math.max(0, Math.sin(clock * 16 + phase));
  const len = s * (0.95 + 0.55 * pulse);
  ctx.save();
  ctx.translate(x, y);
  drawExhaustPlume(ctx, -s * 0.2, 0, 0, len, s * 0.2, 0, "#fb923c", 0.28 + 0.42 * pulse);
  drawExhaustPlume(ctx, -s * 0.13, 0, 0, len * 0.82, s * 0.13, 0, "#fbbf24", 0.45 + 0.4 * pulse);
  drawExhaustPlume(ctx, -s * 0.07, 0, 0, len * 0.55, s * 0.07, 0, "#fff7ed", 0.7 + 0.3 * pulse);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawRcsThruster(ctx, x, y, s, clock, colors, phase, outboard) {
  const pulse = 0.42 + 0.58 * Math.max(0, Math.sin(clock * 19 + phase));
  ctx.save();
  ctx.translate(x, y);
  const bw = s * 0.2;
  const bh = s * 0.16;
  roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 1.4);
  paint(ctx, colors.bodyDark, colors.ink, 1);
  ctx.fillStyle = colors.accent;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(-bw * 0.16, -bh * 0.18, bw * 0.32, bh * 0.22);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.2, bh / 2);
  ctx.lineTo(bw * 0.2, bh / 2);
  ctx.lineTo(bw * 0.1, bh / 2 + s * 0.07);
  ctx.lineTo(-bw * 0.1, bh / 2 + s * 0.07);
  ctx.closePath();
  paint(ctx, colors.skid, colors.ink, 0.8);
  const side = outboard < 0 ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(side * (bw / 2), -bh * 0.12);
  ctx.lineTo(side * (bw / 2), bh * 0.12);
  ctx.lineTo(side * (bw / 2 + s * 0.055), bh * 0.06);
  ctx.lineTo(side * (bw / 2 + s * 0.055), -bh * 0.06);
  ctx.closePath();
  paint(ctx, colors.skid, colors.ink, 0.7);
  const nozzle = bh / 2 + s * 0.07;
  const plen = s * (0.72 + 0.58 * pulse);
  drawExhaustPlume(ctx, -bw * 0.22, nozzle, 0, nozzle + plen, bw * 0.22, nozzle, "#fb923c", 0.32 + 0.48 * pulse);
  drawExhaustPlume(ctx, -bw * 0.14, nozzle, 0, nozzle + plen * 0.82, bw * 0.14, nozzle, colors.accent, 0.5 + 0.4 * pulse);
  drawExhaustPlume(ctx, -bw * 0.07, nozzle, 0, nozzle + plen * 0.52, bw * 0.07, nozzle, "#fff7ed", 0.75 + 0.25 * pulse);
  const sideLen = s * (0.28 + 0.22 * pulse);
  const sx = side * (bw / 2 + s * 0.055);
  drawExhaustPlume(
    ctx,
    sx,
    -bh * 0.08,
    sx + side * sideLen,
    0,
    sx,
    bh * 0.08,
    "#fb923c",
    0.35 + 0.45 * pulse,
  );
  drawExhaustPlume(
    ctx,
    sx,
    -bh * 0.04,
    sx + side * sideLen * 0.62,
    0,
    sx,
    bh * 0.04,
    "#fff7ed",
    0.55 + 0.35 * pulse,
  );
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawRotor(ctx, x, y, r, angle, colors, near) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.12 * Math.abs(Math.sin(angle))})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * (near ? 1.2 : 0.9), r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);
  ctx.strokeStyle = colors.rotor;
  ctx.lineWidth = near ? 2.2 : 1.5;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(-r * 0.2, -r * 0.18);
  ctx.lineTo(r * 0.2, r * 0.18);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  paint(ctx, colors.bodyDark, colors.ink, 1);
  ctx.restore();
}

function drawPlanetaryCraft(ctx, x, y, opts) {
  const { colors, claw, clock, bob } = opts;
  const hover = Math.sin(clock * 5.5) * (bob ?? 1.6);
  const bw = DRONE_BODY_W;
  const bh = DRONE_BODY_H;
  ctx.save();
  ctx.translate(x, y + hover);
  ctx.fillStyle = "rgba(15, 23, 42, 0.40)";
  ctx.beginPath();
  ctx.ellipse(0, bh + 12, bw * 0.38, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, bh / 2);
  ctx.lineTo(-18, bh / 2 + 14);
  ctx.moveTo(10, bh / 2);
  ctx.lineTo(18, bh / 2 + 14);
  ctx.moveTo(-5, bh / 2);
  ctx.lineTo(-7, bh / 2 + 14);
  ctx.moveTo(5, bh / 2);
  ctx.lineTo(7, bh / 2 + 14);
  ctx.stroke();
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = AERO_INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(-21, bh / 2 + 13, 8, 3);
  ctx.strokeRect(-21, bh / 2 + 13, 8, 3);
  ctx.fillRect(13, bh / 2 + 13, 8, 3);
  ctx.strokeRect(13, bh / 2 + 13, 8, 3);
  if (opts.rcs) {
    drawHoverPlume(ctx, -17, bh / 2 + 16, opts.scale, clock, 0.35);
    drawHoverPlume(ctx, 17, bh / 2 + 16, opts.scale, clock, 1.7);
  }

  const armY = -2;
  const armSpan = bw * 0.72;
  ctx.strokeStyle = "#4b5563";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-armSpan, armY);
  ctx.lineTo(armSpan, armY);
  ctx.stroke();

  const spin = clock * 22;
  const pods = [
    [-bw * 0.48, armY - 4, 0.4, -1, false],
    [bw * 0.48, armY - 4, 1.1, 1, false],
    [-bw * 0.62, armY + 3, 2.2, -1, true],
    [bw * 0.62, armY + 3, 3.0, 1, true],
  ];
  pods.forEach(([px, py, phase, side, near]) => {
    if (opts.rcs) drawRcsThruster(ctx, px, py, opts.scale, clock, colors, phase, side);
    else drawRotor(ctx, px, py, near ? 11 : 9, spin * (side < 0 ? 1 : -1), colors, near);
    roundRect(ctx, px - 5, py - 3, 10, 6, 1.5);
    paint(ctx, "#4b5563", AERO_INK, 1.4);
  });

  roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 3);
  paint(ctx, "#1e293b", AERO_INK, 2);
  roundRect(ctx, -bw / 2 + 5, -bh / 2 + 2, bw - 10, bh - 4, 2);
  paint(ctx, "#d97706", AERO_INK, 1.2);
  roundRect(ctx, -12, -bh / 2 - 6, 24, 8, 2);
  paint(ctx, "#e2e8f0", AERO_INK, 1.2);
  strokeFillRect(ctx, -10, -bh / 2 - 14, 20, 8, "#1e3a8a", AERO_INK, 1.1);
  ctx.strokeStyle = "#93c5fd";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-8, -bh / 2 - 10);
  ctx.lineTo(8, -bh / 2 - 10);
  ctx.moveTo(0, -bh / 2 - 14);
  ctx.lineTo(0, -bh / 2 - 6);
  ctx.stroke();
  ctx.fillStyle = "#22c55e";
  ctx.beginPath();
  ctx.arc(-bw / 2 + 6, 1, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(bw / 2 - 6, 1, 2, 0, Math.PI * 2);
  ctx.fill();

  const open = claw * 5;
  ctx.strokeStyle = "#d96b27";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-6, bh / 2 + 1);
  ctx.lineTo(-10 - open, bh / 2 + 12);
  ctx.moveTo(6, bh / 2 + 1);
  ctx.lineTo(10 + open, bh / 2 + 12);
  ctx.stroke();
  ctx.restore();
  return { boxX: x, boxY: y + hover + bh / 2 + 16 };
}

function drawDrone(ctx, x, y, opts) {
  if (opts.look === "space") return drawPlanetaryCraft(ctx, x, y, opts);
  const { colors, look, claw, clock, bob } = opts;
  const s = opts.scale;
  const hover = Math.sin(clock * 5.5) * (bob ?? 1.6);
  const hero = look !== "lab";
  const bw = hero ? DRONE_BODY_W : s * 0.76;
  const bh = hero ? DRONE_BODY_H : s * 0.36;
  ctx.save();
  ctx.translate(x, y + hover);
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, bh + 10, bw * 0.42, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const armY = -2;
  const armSpan = bw * 0.72;
  ctx.strokeStyle = colors.bodyDark;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-armSpan, armY);
  ctx.lineTo(armSpan, armY);
  ctx.stroke();

  const spin = clock * 22;
  const pods = [
    [-bw * 0.48, armY - 4, 0.4, -1, false],
    [bw * 0.48, armY - 4, 1.1, 1, false],
    [-bw * 0.62, armY + 3, 2.2, -1, true],
    [bw * 0.62, armY + 3, 3.0, 1, true],
  ];
  pods.forEach(([px, py, phase, side, near]) => {
    if (opts.rcs) drawRcsThruster(ctx, px, py, s, clock, colors, phase, side);
    else drawRotor(ctx, px, py, near ? 11 : 9, spin * (side < 0 ? 1 : -1), colors, near);
    roundRect(ctx, px - 5, py - 3, 10, 6, 1.5);
    paint(ctx, "#f97316", HERO_INK, 1.4);
  });

  roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 4);
  paint(ctx, colors.bodyDark, HERO_INK, 2.2);
  roundRect(ctx, -bw / 2, -bh / 2, bw, bh * 0.55, 4);
  paint(ctx, colors.body, HERO_INK, 1.2);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-bw / 2 + 4, -bh / 2 + 1);
  ctx.lineTo(bw / 2 - 4, -bh / 2 + 1);
  ctx.stroke();
  roundRect(ctx, -10, -bh / 2 + 2, 20, 6, 2);
  paint(ctx, "#1e293b", HERO_INK, 1);
  ctx.fillStyle = "#22c55e";
  ctx.beginPath();
  ctx.arc(-bw / 2 + 6, 1, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(bw / 2 - 6, 1, 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = colors.skid;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-12, bh / 2);
  ctx.lineTo(-16, bh / 2 + 8);
  ctx.lineTo(16, bh / 2 + 8);
  ctx.lineTo(12, bh / 2);
  ctx.stroke();

  const open = claw * 6;
  ctx.strokeStyle = "#f97316";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-6, bh / 2 + 2);
  ctx.lineTo(-10 - open, bh / 2 + 12);
  ctx.moveTo(6, bh / 2 + 2);
  ctx.lineTo(10 + open, bh / 2 + 12);
  ctx.stroke();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-5, bh / 2 + 2);
  ctx.lineTo(-8 - open, bh / 2 + 11);
  ctx.moveTo(5, bh / 2 + 2);
  ctx.lineTo(8 + open, bh / 2 + 11);
  ctx.stroke();
  ctx.restore();
  return { boxX: x, boxY: y + hover + bh / 2 + 16 };
}

function drawPackage(ctx, x, y, w, h, spin, colors, look) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  const left = -w / 2;
  const top = -h / 2;
  if (look === "space") {
    strokeFillRect(ctx, left, top, w, h, "#e2e8f0", HERO_INK, 2.2);
    ctx.fillStyle = "#d96b27";
    ctx.fillRect(left + 2, top + 3, 4, 5);
    ctx.fillRect(left + w - 6, top + 3, 4, 5);
    ctx.fillRect(left + 2, top + h - 8, 4, 5);
    ctx.fillRect(left + w - 6, top + h - 8, 4, 5);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(left + 6, top + 5, w - 12, 3);
    ctx.strokeStyle = AERO_INK;
    ctx.strokeRect(left + 5, top + 10, w - 10, h - 14);
    ctx.restore();
    return;
  }
  strokeFillRect(ctx, left, top, w, h, colors.box || "#d99b52", HERO_INK, 2.2);
  ctx.fillStyle = colors.tape || "#78350f";
  ctx.fillRect(-2.2, top, 4.4, h);
  strokeFillRect(ctx, left + 3, top + 3, w * 0.42, h * 0.32, colors.label || "#f8fafc", HERO_INK, 0.9);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(3, 1);
  ctx.lineTo(6, 5);
  ctx.lineTo(9, 1);
  ctx.moveTo(6, 5);
  ctx.lineTo(6, 9);
  ctx.stroke();
  ctx.restore();
}

function drawTrajectory(ctx, view, points, color, dash, width = 3.2) {
  if (!points || points.length < 2) return;
  ctx.save();
  ctx.beginPath();
  points.forEach((pt, i) => {
    const p = view.toScreen(pt.x, Math.max(FLOOR_Y, pt.y));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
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

export function createDroneScene() {
  const machine = createDroneMachine({ playSound: sound });
  const state = machine.state;
  const cache = createParallaxCache();

  function render(canvas, frame) {
    const pending = frame.pending;
    const sim = frame.sim;
    const pad = padXFrom(frame);
    const look = lookOf(frame);
    const colors = kit(look);
    const view = createView(canvas, pending.v0, pending.g, {
      targetRange: Math.max(
        pad || 0,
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
      padT: 56,
      padB: 88,
      padL: 64,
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
    const origin = view.toScreen(0, FLOOR_Y);
    const challengeIdle = Boolean(frame.challenge?.active) && state.phase === "idle";
    const showPad =
      Number.isFinite(pad) && (state.phase === "idle" ? !frame.challenge?.active : state.padSlide > 0.02);
    let padScreen = null;
    if (showPad) {
      const slide = frame.challenge?.active && state.phase !== "idle" ? state.padSlide : 1;
      const fromX = view.xHi + 4;
      const xWorld = lerp(fromX, pad, slide);
      padScreen = view.toScreen(xWorld, FLOOR_Y);
    }

    const houseS = 72;
    const ambientT = state.clock;
    const startX = origin.x;
    const skip = {
      x: padScreen ? padScreen.x + 42 : undefined,
      r: 110,
      padX: padScreen?.x,
      originX: origin.x,
      kind: worldKind(frame),
    };
    drawGround(ctx, view, scene, frame, colors, look, skip, "sky", ambientT);
    const droneAlong = challengeIdle ? 0 : state.droneX;
    const droneScale = Math.max(32, Math.min(40, view.m(1.05)));
    const hoverX = lerp(origin.x - 168, origin.x, droneAlong);
    const sitY = origin.y - droneScale * 0.52;
    const hoverY = sitY;
    const anchor = droneWorldAnchor(state, sim);
    const held = anchor.held;
    const riding = held && (state.phase === "flight" || (sim.isRunning && !sim.landed));
    const packageScreen = riding ? view.toScreen(anchor.x, anchor.y) : null;
    const dropScreen = !held ? view.toScreen(anchor.x, FLOOR_Y) : null;
    const { x: flyX, y: flyY } = droneScreenLayout({
      held,
      riding,
      hoverX,
      hoverY,
      packageScreen,
      dropScreen,
      droneScale,
      ascend: state.depart,
    });

    const padS = 26;
    const personS = look === "lab" ? 26 : 24;
    const cacheKey = [
      frame.planetId || "earth",
      look,
      Math.round(view.cssW),
      Math.round(view.originY),
      Math.round(origin.x / 8),
      Math.round((padScreen?.x || 0) / 8),
    ].join("|");
    const layerOpts = { entityX: startX, time: 0, amp: 0, centerX: startX, key: cacheKey };
    withCachedLayer(ctx, view, cache, "far", { ...layerOpts, factor: DRONE_FAR, blur: 1.2, opacity: 0.6 }, (bctx) => {
      drawGround(bctx, view, scene, frame, colors, look, skip, "far", 0);
    });
    withCachedLayer(ctx, view, cache, "mid", { ...layerOpts, factor: DRONE_MID, blur: 0.8, saturate: 0.72 }, (bctx) => {
      drawGround(bctx, view, scene, frame, colors, look, skip, "mid", 0);
    });
    withLayer(ctx, view, { entityX: startX, factor: DRONE_NEAR, time: 0, amp: 0, centerX: startX }, () => {
      drawGround(ctx, view, scene, frame, colors, look, skip, "near", ambientT);
    });
    drawGround(ctx, view, scene, frame, colors, look, skip, "fore", ambientT);
    drawPlanetBadge(ctx, scene.name, { x: 24, y: 16 });
    if (showPad && padScreen) {
      if (look !== "lab") drawDeliveryLot(ctx, padScreen.x, padScreen.y, houseS, look, colors, frame);
      drawPad(ctx, padScreen.x, padScreen.y, padS, colors, look);
      const mood = recipientMood(state);
      const waitX = padScreen.x - personS * 1.35;
      const pkgX = state.bounce ? view.toScreen(state.bounce.x, FLOOR_Y).x : padScreen.x;
      const rx = lerp(waitX, pkgX - personS * 0.7, state.collect);
      drawRecipient(ctx, rx, padScreen.y, {
        scale: personS,
        mood,
        look,
        collect: state.collect,
        planetId: frame.planetId,
      });
    }

    if (sim.trajectory.length <= 1 && frame.predicted?.length > 1 && !frame.challenge?.active) {
      drawTrajectory(ctx, view, frame.predicted, "rgba(226, 74, 16, 0.95)", [10, 7], 5);
    }
    if (frame.ghost?.length > 1) drawTrajectory(ctx, view, frame.ghost, "rgba(18, 130, 140, 0.88)", [8, 6], 4.2);
    if (sim.trajectory.length > 1) drawTrajectory(ctx, view, sim.trajectory, "#e24a10", [], 5.5);

    drawVectors(ctx, view, sim, pending, frame);

    let attach = { boxX: flyX, boxY: flyY + droneScale * 0.55 };
    if (!challengeIdle) {
      attach = drawDrone(ctx, flyX, flyY, {
        scale: droneScale,
        colors,
        look,
        claw: held ? 0 : 1,
        clock: state.clock,
        bob: riding ? 0.4 : held ? 1.8 : HOVER_BOB_PX,
        rcs: !hasAtmosphere(frame.planetId),
      });
    }

    let bx = attach.boxX;
    let by = attach.boxY;
    let spin = 0;
    const padTopY = (padScreen?.y ?? dropScreen?.y ?? view.originY) - PAD_TOP_PX;
    if (!held && (state.phase === "bounce" || state.phase === "settle") && state.bounce) {
      const p = view.toScreen(state.bounce.x, Math.max(FLOOR_Y, state.bounce.y));
      const floorY = view.toScreen(state.bounce.x, FLOOR_Y).y;
      const liftPx = Math.max(0, floorY - p.y);
      bx = state.outcome === "hit" ? (padScreen?.x ?? p.x) : p.x;
      by = padTopY - PARCEL_H / 2 - liftPx;
      spin = state.spin;
    } else if (!held) {
      const p = view.toScreen(sim.x, Math.max(FLOOR_Y, sim.y));
      bx = p.x;
      by = padTopY - PARCEL_H / 2;
      spin = state.spin;
    }
    if (!challengeIdle) drawPackage(ctx, bx, by, PARCEL_W, PARCEL_H, spin, colors, look);
  }

  return {
    reset() {
      stopDroneHum();
      machine.reset();
    },
    cueLaunch(opts) {
      stopDroneHum();
      machine.cueLaunch(opts);
    },
    skipToPhysics: machine.skipToPhysics,
    togglePause: machine.togglePause,
    isPaused: machine.isPaused,
    isCinematic: machine.isCinematic,
    tick: machine.tick,
    notifyLanded: machine.notifyLanded,
    render,
    phase: machine.phase,
  };
}
