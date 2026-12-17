/**
 * Story visual for simulation 1.5: the facility rails from The Incomplete Report.
 * Physics stays in lib/projectile.js. This file only draws the apparatus.
 */

import { createView } from "../render.js";
import { playScenarioSound } from "./audio.js";
import { drawPlanetBadge } from "./layers.js";
import { drawPlanetHorizon } from "./planet-horizon.js";
import { createFacilityMachine } from "./facility-machine.js";
import { challengeOutcome, targetWorldX } from "./math.js";

const INK = "#243044";
const FLOOR_Y = 0;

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

function sound(frame, court, lab) {
  playScenarioSound(labPack(frame) ? lab || `lab-${court}` : court);
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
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

function kit(look) {
  if (look === "lab") {
    return {
      skyTop: "#d7e0e6",
      skyBottom: "#f4f1ea",
      ground: "#9aa3ad",
      soil: "#6d7782",
      pad: "#c5ccd4",
      rail: "#4a5564",
      sleeper: "#6d5344",
      hangar: "#b7c0c8",
      roof: "#6d7782",
      barrel: "#6d7782",
      mount: "#3d4c5c",
      shot: "#c9a227",
      flag: "#c45c26",
      ink: "#243044",
    };
  }
  if (look === "space") {
    return {
      skyTop: "#0b0e14",
      skyBottom: "#161c26",
      ground: "#1a2230",
      soil: "#0c1016",
      pad: "#1e2836",
      rail: "#3ee0f0",
      sleeper: "#2a3344",
      hangar: "#161c26",
      roof: "#0b0e14",
      barrel: "#2a3344",
      mount: "#1a2230",
      shot: "#7ae7ff",
      flag: "#3ee0f0",
      ink: "#0b0e14",
    };
  }
  return {
    skyTop: "#8ec4e6",
    skyBottom: "#e7f3fb",
    ground: "#6f8f63",
    soil: "#5a4634",
    pad: "#c5ccd4",
    rail: "#3a4048",
    sleeper: "#6a4a36",
    hangar: "#3d4c5c",
    roof: "#2a3344",
    barrel: "#4a5564",
    mount: "#2a3344",
    shot: "#d2a45c",
    flag: "#e24a10",
    ink: "#1b2430",
  };
}

function padXFrom(frame) {
  const pending = frame.pending;
  const spec = frame.challenge?.active ? frame.challenge.spec : null;
  return targetWorldX({
    v0: pending.v0,
    angleDeg: pending.angleDeg,
    g: pending.g,
    challengeActive: Boolean(spec),
    secrets: spec?.secrets ?? null,
    vertical: Number(pending.angleDeg) === 90,
  });
}

function drawHills(ctx, view, colors, look, planetId) {
  if (look === "lab") return;
  if (look === "space") {
    drawPlanetHorizon(ctx, view, { planetId, horizonY: view.originY });
    return;
  }
  const y = view.originY;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.quadraticCurveTo(view.cssW * 0.22, y - 36, view.cssW * 0.48, y - 14);
  ctx.quadraticCurveTo(view.cssW * 0.72, y - 44, view.cssW, y - 10);
  ctx.lineTo(view.cssW, y);
  ctx.closePath();
  ctx.fillStyle = colors.ground;
  ctx.fill();
}

function drawHangar(ctx, origin, s, colors, look) {
  const x = origin.x - s * 3.2;
  const y = origin.y;
  roundRect(ctx, x, y - s * 2.15, s * 2.4, s * 2.15, 3);
  paint(ctx, colors.hangar, colors.ink, 1.3);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.08, y - s * 2.12);
  ctx.lineTo(x + s * 1.2, y - s * 2.55);
  ctx.lineTo(x + s * 2.48, y - s * 2.12);
  ctx.closePath();
  paint(ctx, colors.roof, colors.ink, 1.3);
  roundRect(ctx, x + s * 0.85, y - s * 1.15, s * 0.7, s * 1.15, 2);
  paint(ctx, look === "space" ? "#0c1016" : "#1b2430", colors.ink, 1);
  roundRect(ctx, x + s * 0.22, y - s * 1.7, s * 0.38, s * 0.28, 2);
  paint(ctx, look === "space" ? "#7ae7ff" : "#9ec4d8", colors.ink, 0.9);
  ctx.font = "700 9px Figtree, sans-serif";
  ctx.fillStyle = look === "space" ? "#3ee0f0" : "#f4efe6";
  ctx.textAlign = "center";
  ctx.fillText("BAY", x + s * 1.2, y - s * 1.85);
  roundRect(ctx, x + s * 0.12, y - s * 2.02, s * 0.92, s * 0.22, 2);
  paint(ctx, look === "space" ? "#0c1016" : "#f4efe6", colors.ink, 1);
  ctx.fillStyle = colors.ink;
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.fillText("TESTING AREA", x + s * 0.58, y - s * 1.87);
}

function drawResearcher(ctx, x, y, s, { hair, coat, clip }) {
  const skin = "#e4b894";
  const hipY = y - s * 0.4;
  const shoulderY = hipY - s * 0.34;
  const headY = shoulderY - s * 0.26;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2.6, s * 0.1);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.1, hipY);
  ctx.lineTo(x - s * 0.14, y - s * 0.04);
  ctx.moveTo(x + s * 0.1, hipY);
  ctx.lineTo(x + s * 0.16, y - s * 0.04);
  ctx.stroke();
  roundRect(ctx, x - s * 0.2, y - s * 0.08, s * 0.16, s * 0.08, 2);
  paint(ctx, "#3d4c5c", INK, 1);
  roundRect(ctx, x + s * 0.04, y - s * 0.08, s * 0.16, s * 0.08, 2);
  paint(ctx, "#3d4c5c", INK, 1);
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.16, shoulderY + s * 0.04);
  ctx.lineTo(x - s * 0.28, hipY + s * 0.06);
  ctx.moveTo(x + s * 0.16, shoulderY + s * 0.04);
  ctx.lineTo(x + s * 0.3, hipY - s * 0.02);
  ctx.stroke();
  roundRect(ctx, x - s * 0.16, hipY - s * 0.02, s * 0.32, s * 0.18, 5);
  paint(ctx, "#3d4c5c", INK, 1.2);
  roundRect(ctx, x - s * 0.2, shoulderY, s * 0.4, hipY - shoulderY + s * 0.06, 6);
  paint(ctx, coat, INK, 1.4);
  ctx.beginPath();
  ctx.arc(x, headY, s * 0.13, 0, Math.PI * 2);
  paint(ctx, skin, INK, 1.3);
  ctx.beginPath();
  ctx.ellipse(x, headY - s * 0.04, s * 0.14, s * 0.09, 0, Math.PI, Math.PI * 2);
  paint(ctx, hair, INK, 1.1);
  if (clip) {
    roundRect(ctx, x + s * 0.18, hipY - s * 0.18, s * 0.16, s * 0.22, 2);
    paint(ctx, "#f4efe6", INK, 1);
    ctx.fillStyle = INK;
    ctx.font = `700 ${Math.max(6, s * 0.18)}px Figtree, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("REPORT", x + s * 0.26, hipY - s * 0.07);
  }
}

function drawConsole(ctx, x, y, s, colors) {
  roundRect(ctx, x - s * 0.55, y - s * 0.72, s * 1.1, s * 0.72, 4);
  paint(ctx, colors.mount, colors.ink, 1.2);
  roundRect(ctx, x - s * 0.42, y - s * 0.62, s * 0.84, s * 0.28, 3);
  paint(ctx, lookPanel(colors), colors.ink, 1);
  ctx.fillStyle = colors.shot;
  ctx.fillRect(x - s * 0.32, y - s * 0.52, s * 0.18, s * 0.08);
  ctx.fillStyle = colors.flag;
  ctx.fillRect(x - s * 0.08, y - s * 0.52, s * 0.18, s * 0.08);
  ctx.fillStyle = colors.rail;
  ctx.fillRect(x + s * 0.16, y - s * 0.52, s * 0.18, s * 0.08);
  roundRect(ctx, x - s * 0.28, y - s * 0.28, s * 0.22, s * 0.18, 2);
  paint(ctx, "#f4efe6", colors.ink, 1);
  ctx.fillStyle = colors.ink;
  ctx.font = "700 7px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("θ v g", x + s * 0.18, y - s * 0.18);
}

function lookPanel(colors) {
  return colors.skyTop === "#0b0e14" ? "#0c1016" : "#1b2430";
}

function drawRails(ctx, view, colors) {
  const y = view.originY;
  ctx.fillStyle = colors.sleeper;
  for (let x = 8; x < view.cssW; x += 18) {
    ctx.fillRect(x, y - 3, 10, 6);
  }
  ctx.strokeStyle = colors.rail;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, y - 2);
  ctx.lineTo(view.cssW, y - 2);
  ctx.moveTo(0, y + 3);
  ctx.lineTo(view.cssW, y + 3);
  ctx.stroke();
}

function drawStakes(ctx, view, colors) {
  ctx.font = "600 9px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = colors.ink;
  const xHi = view.xHi ?? 40;
  for (let x = 10; x <= xHi + 0.01; x += 10) {
    const p = view.toScreen(x, FLOOR_Y);
    ctx.strokeStyle = colors.flag;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - 16);
    ctx.stroke();
    ctx.fillStyle = colors.flag;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 16);
    ctx.lineTo(p.x + 8, p.y - 12);
    ctx.lineTo(p.x, p.y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.ink;
    ctx.fillText(`${x} m`, p.x, p.y + 8);
  }
}

function drawFlag(ctx, x, y, s, colors) {
  ctx.fillStyle = "rgba(27, 36, 48, 0.14)";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, s * 0.55, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x - s * 0.06, y - s * 1.35, s * 0.12, s * 1.35, 2);
  paint(ctx, colors.mount, colors.ink, 1.1);
  ctx.beginPath();
  ctx.moveTo(x + s * 0.04, y - s * 1.32);
  ctx.lineTo(x + s * 0.72, y - s * 1.05);
  ctx.lineTo(x + s * 0.04, y - s * 0.78);
  ctx.closePath();
  paint(ctx, colors.flag, colors.ink, 1.2);
  roundRect(ctx, x - s * 0.42, y - s * 0.08, s * 0.84, s * 0.1, 2);
  paint(ctx, colors.pad, colors.ink, 1);
}

function drawShot(ctx, x, y, r, colors, flash) {
  ctx.fillStyle = "rgba(27, 36, 48, 0.16)";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.55, r * 1.1, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  paint(ctx, colors.shot, colors.ink, 1.4);
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(244, 239, 230, 0.45)";
  ctx.fill();
  if (flash > 0.04) {
    ctx.beginPath();
    ctx.arc(x, y, r * (1.4 + flash), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(201, 162, 39, ${0.28 * flash})`;
    ctx.fill();
  }
}

function drawLauncher(ctx, origin, opts) {
  const { angleRad, recoil, colors, look, scale: s } = opts;
  const kick = recoil * s * 0.18;
  const x = origin.x;
  const y = origin.y;
  const mouth = {
    x: x + Math.cos(-angleRad) * (s * 1.35 - kick),
    y: y + Math.sin(-angleRad) * (s * 1.35 - kick),
  };

  ctx.fillStyle = "rgba(27, 36, 48, 0.14)";
  ctx.beginPath();
  ctx.ellipse(x + s * 0.15, y + 2, s * 1.05, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  roundRect(ctx, x - s * 0.72, y - s * 0.28, s * 1.55, s * 0.28, 4);
  paint(ctx, colors.mount, colors.ink, 1.4);
  roundRect(ctx, x - s * 1.12, y - s * 0.62, s * 0.38, s * 0.62, 10);
  paint(ctx, colors.barrel, colors.ink, 1.3);
  ctx.beginPath();
  ctx.arc(x - s * 0.93, y - s * 0.62, s * 0.16, Math.PI, 0);
  paint(ctx, colors.pad, colors.ink, 1.1);
  ctx.beginPath();
  ctx.arc(x - s * 0.42, y, s * 0.16, 0, Math.PI * 2);
  paint(ctx, colors.rail, colors.ink, 1.1);
  ctx.beginPath();
  ctx.arc(x + s * 0.48, y, s * 0.16, 0, Math.PI * 2);
  paint(ctx, colors.rail, colors.ink, 1.1);

  ctx.save();
  ctx.translate(x, y - s * 0.22);
  ctx.rotate(-angleRad);
  roundRect(ctx, -s * 0.22 - kick, -s * 0.16, s * 1.55, s * 0.32, 6);
  paint(ctx, colors.barrel, colors.ink, 1.4);
  roundRect(ctx, s * 1.18 - kick, -s * 0.2, s * 0.18, s * 0.4, 3);
  paint(ctx, look === "space" ? colors.shot : "#c9a227", colors.ink, 1.1);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(x, y - s * 0.22, s * 0.14, 0, Math.PI * 2);
  paint(ctx, colors.pad, colors.ink, 1.2);
  return mouth;
}

function drawGround(ctx, view, scene, frame, colors, look) {
  const { cssW, cssH, originY } = view;
  const sky = ctx.createLinearGradient(0, 0, 0, originY);
  sky.addColorStop(0, scene.skyTop || colors.skyTop);
  sky.addColorStop(1, scene.skyBottom || colors.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, cssW, cssH);
  if (look === "lab") {
    ctx.strokeStyle = "rgba(36, 48, 68, 0.1)";
    ctx.lineWidth = 1;
    for (let x = 0; x < cssW; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, originY);
      ctx.stroke();
    }
  } else drawHills(ctx, view, colors, look, frame.planetId);
  const dirt = ctx.createLinearGradient(0, originY, 0, cssH);
  dirt.addColorStop(0, colors.ground);
  dirt.addColorStop(1, colors.soil);
  ctx.fillStyle = dirt;
  ctx.fillRect(0, originY, cssW, cssH - originY);
  drawRails(ctx, view, colors);
}

function drawTrajectory(ctx, view, points, color, dash, width = 5) {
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

export function createFacilityScene() {
  const machine = createFacilityMachine({ playSound: (name) => playScenarioSound(name) });
  const state = machine.state;

  function render(canvas, frame) {
    const pending = frame.pending;
    const sim = frame.sim;
    const look = lookOf(frame);
    const colors = kit(look);
    const pad = padXFrom(frame);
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
      padT: 48,
      padB: 86,
      padL: 176,
    });
    const ctx = canvas.getContext("2d");
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.cssW, view.cssH);

    const scene = frame.scene ?? {
      skyTop: colors.skyTop,
      skyBottom: colors.skyBottom,
      ground: colors.ground,
      name: "Testing area",
    };
    drawGround(ctx, view, scene, frame, colors, look);
    const origin = view.toScreen(0, FLOOR_Y);
    const launchS = Math.max(28, Math.min(42, view.m(1.15)));
    drawHangar(ctx, origin, launchS, colors, look);
    drawConsole(ctx, origin.x - launchS * 2.45, origin.y, launchS * 0.7, colors);
    const crewS = Math.max(26, Math.min(38, launchS * 0.95));
    drawResearcher(ctx, origin.x - launchS * 1.72, origin.y, crewS, {
      hair: "#2b241c",
      coat: "#f4f1ea",
      clip: false,
    });
    drawResearcher(ctx, origin.x - launchS * 1.08, origin.y, crewS, {
      hair: "#6d5344",
      coat: "#e8e0d2",
      clip: true,
    });
    drawStakes(ctx, view, colors);

    if (scene.name) {
      const label = scene.name === "Custom" ? "Lab prototype" : "Facility rails";
      drawPlanetBadge(ctx, label, { x: 24, y: 16 });
    }

    const showPad = Number.isFinite(pad) && !(frame.challenge?.active && !sim.isRunning && !sim.landed);
    if (showPad) {
      const dest = view.toScreen(pad, FLOOR_Y);
      drawFlag(ctx, dest.x, dest.y, Math.max(22, Math.min(32, view.m(0.85))), colors);
    }

    const angleRad = (pending.angleDeg * Math.PI) / 180;
    const mouth = drawLauncher(ctx, origin, {
      angleRad,
      recoil: state.recoil,
      colors,
      look,
      scale: launchS,
    });

    if (sim.trajectory.length <= 1 && frame.predicted?.length > 1 && !frame.challenge?.active) {
      drawTrajectory(ctx, view, frame.predicted, "rgba(226, 74, 16, 0.9)", [10, 7], 5);
    }
    if (frame.ghost?.length > 1) drawTrajectory(ctx, view, frame.ghost, "rgba(18, 130, 140, 0.85)", [8, 6], 4.2);
    if (sim.trajectory.length > 1) drawTrajectory(ctx, view, sim.trajectory, "#e24a10", [], 5.5);

    drawVectors(ctx, view, sim, pending, frame);

    const held = !sim.isRunning && !(sim.landed && sim.trajectory.length > 1);
    let sx = mouth.x;
    let sy = mouth.y;
    if (!held) {
      const p = view.toScreen(sim.x, Math.max(FLOOR_Y, sim.y));
      sx = p.x;
      sy = p.y;
    }
    drawShot(ctx, sx, sy, Math.max(7, Math.min(11, view.m(0.28))), colors, held ? 0 : state.flash);
  }

  return {
    reset: () => machine.reset(),
    cueLaunch: (opts) => machine.cueLaunch(opts),
    skipToPhysics: () => machine.skipToPhysics(),
    togglePause: () => machine.togglePause(),
    isPaused: () => machine.isPaused(),
    isCinematic: () => machine.isCinematic(),
    tick: (dt) => machine.tick(dt),
    notifyLanded(frame) {
      const spec = frame?.challenge?.spec;
      const outcome = challengeOutcome(frame?.sim, spec);
      if (outcome) sound(frame, outcome.close ? "ding" : "fail", outcome.close ? "lab-ding" : "lab-fail");
      else sound(frame, "thud", "lab-thud");
    },
    render,
    phase: () => machine.phase(),
  };
}
