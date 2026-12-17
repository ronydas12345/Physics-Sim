/**
 * University mechatronics test facility for Simulation 1.3.
 * AMR-01 is the measured object. Gravity stays off.
 */

import { formatUnsigned } from "../../../lib/kinematics1d.js";
import { OVERSCAN_PX, fillBleed, frameTime, hazeScenery, strokeHeroRim, withHeroIsolation, withLayer } from "../scenarios/layers.js";
import { playRepresentSceneSound } from "./audio.js";
import {
  DOT_A,
  DOT_B,
  RLAYER,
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
import { LAB_DOMAIN } from "./worlds.js";

export const ROBOT_ID = "AMR-01";
const OUTLINE = "#0f172a";
const GATES = [0, 10, 20, 30];

function layout(view) {
  const { cssH } = view;
  const ceilingY = Math.round(cssH * 0.14);
  const windowBottomY = Math.round(cssH * 0.28);
  const labFloorBackY = Math.round(cssH * 0.66);
  const trackTopY = Math.round(cssH * 0.75);
  const trackBottomY = Math.round(cssH * 0.81);
  const dadoH = 34;
  const peopleY = trackTopY - 3;
  const laneH = Math.max(12, trackBottomY - trackTopY);
  return {
    ceilingY,
    windowTop: ceilingY,
    windowBottomY,
    windowH: windowBottomY - ceilingY,
    labFloorBackY,
    dadoH,
    dadoTopY: labFloorBackY - dadoH,
    trackTopY,
    trackBottomY,
    laneH,
    contactY: trackTopY + laneH * 0.72,
    peopleY,
    rulerY: cssH - 18,
  };
}

function drawWindowSky(ctx, view, lay) {
  const g = ctx.createLinearGradient(0, 0, 0, lay.windowBottomY);
  g.addColorStop(0, "#bae6fd");
  g.addColorStop(1, "#e2e8f0");
  ctx.fillStyle = g;
  fillBleed(ctx, view, 0, lay.windowBottomY);
}

function drawCampus(ctx, view, lay) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-OVERSCAN_PX, lay.windowTop, view.cssW + OVERSCAN_PX * 2, lay.windowH);
  ctx.clip();
  ctx.fillStyle = "#6b8a68";
  const base = lay.windowBottomY;
  for (let x = -OVERSCAN_PX; x < view.cssW + OVERSCAN_PX; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(x + 13, base - 28 - hash01(x) * 16, x + 26, base);
    ctx.fill();
  }
  ctx.fillStyle = "#785c4a";
  for (let i = 0; i < 6; i += 1) {
    const x = -OVERSCAN_PX + 50 + i * 170;
    const h = 22 + hash01(i + 3) * 10;
    ctx.fillRect(x, base - h, 40, h);
    ctx.fillStyle = "#93c5fd";
    ctx.fillRect(x + 6, base - h + 6, 10, 8);
    ctx.fillRect(x + 22, base - h + 6, 10, 8);
    ctx.fillStyle = "#785c4a";
  }
  ctx.restore();
}

function drawCeiling(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "#334155";
  fillBleed(ctx, view, 0, lay.ceilingY);
  ctx.fillStyle = "#f8fafc";
  for (let x = -OVERSCAN_PX + 24; x < view.cssW + OVERSCAN_PX; x += 88) {
    roundRect(ctx, x, lay.ceilingY - 8, 40, 4, 1);
    ctx.fill();
  }
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, lay.ceilingY - 18);
  ctx.lineTo(view.cssW + OVERSCAN_PX, lay.ceilingY - 18);
  ctx.stroke();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, lay.ceilingY - 12);
  ctx.lineTo(view.cssW + OVERSCAN_PX, lay.ceilingY - 12);
  ctx.stroke();
  ctx.restore();
}

function drawWindows(ctx, view, lay) {
  ctx.save();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 3;
  for (let x = -OVERSCAN_PX + 36; x < view.cssW + OVERSCAN_PX; x += 62) {
    ctx.beginPath();
    ctx.moveTo(x, lay.windowTop);
    ctx.lineTo(x, lay.windowBottomY);
    ctx.stroke();
  }
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-OVERSCAN_PX, lay.windowTop);
  ctx.lineTo(view.cssW + OVERSCAN_PX, lay.windowTop);
  ctx.moveTo(-OVERSCAN_PX, lay.windowBottomY);
  ctx.lineTo(view.cssW + OVERSCAN_PX, lay.windowBottomY);
  ctx.stroke();
  ctx.restore();
}

function drawLabWall(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "#d6dde4";
  fillBleed(ctx, view, lay.windowBottomY, lay.dadoTopY - lay.windowBottomY);
  ctx.fillStyle = "#94a3b8";
  fillBleed(ctx, view, lay.dadoTopY, lay.dadoH);
  ctx.fillStyle = "#475569";
  fillBleed(ctx, view, lay.dadoTopY, 4);
  const hy = lay.labFloorBackY - 4;
  for (let x = -OVERSCAN_PX; x < view.cssW + OVERSCAN_PX; x += 14) {
    ctx.fillStyle = (Math.floor((x + OVERSCAN_PX) / 14) % 2 === 0) ? "#eab308" : "#1e293b";
    ctx.fillRect(x, hy, 14, 4);
  }
  ctx.restore();
}

function drawColumns(ctx, view, lay) {
  ctx.save();
  for (let x = -OVERSCAN_PX + 40; x < view.cssW + OVERSCAN_PX; x += 220) {
    ctx.fillStyle = "#575f6b";
    ctx.fillRect(x, lay.ceilingY, 14, lay.labFloorBackY - lay.ceilingY);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 1, lay.ceilingY);
    ctx.lineTo(x + 1, lay.labFloorBackY);
    ctx.moveTo(x + 13, lay.ceilingY);
    ctx.lineTo(x + 13, lay.labFloorBackY);
    ctx.stroke();
    ctx.fillStyle = "#334155";
    ctx.fillRect(x - 4, lay.labFloorBackY - 5, 22, 5);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(x - 1, lay.labFloorBackY - 3, 3, 3);
    ctx.fillRect(x + 12, lay.labFloorBackY - 3, 3, 3);
  }
  ctx.restore();
}

function drawRack(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x - 11, y - 42, 22, 42);
  ctx.fillStyle = "#334155";
  ctx.fillRect(x - 13, y - 3, 26, 3);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 ? "#22c55e" : "#38bdf8";
    ctx.fillRect(x - 8, y - 38 + i * 6, 16, 2);
  }
  hazeScenery(ctx, x - 13, y - 42, 26, 42);
  ctx.restore();
}

function drawArmCell(ctx, view, lay) {
  const x = view.cssW * 0.58;
  const y = lay.labFloorBackY;
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.6;
  ctx.fillRect(x - 28, y - 48, 56, 48);
  ctx.strokeRect(x - 28, y - 48, 56, 48);
  ctx.fillStyle = "#475569";
  ctx.fillRect(x - 29, y - 48, 3, 48);
  ctx.fillRect(x + 26, y - 48, 3, 48);
  ctx.fillStyle = "#334155";
  ctx.fillRect(x - 10, y - 6, 20, 6);
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x, y - 22);
  ctx.lineTo(x + 14, y - 34);
  ctx.lineTo(x + 22, y - 26);
  ctx.stroke();
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.arc(x + 22, y - 26, 2.4, 0, Math.PI * 2);
  ctx.fill();
  hazeScenery(ctx, x - 29, y - 48, 58, 48);
  ctx.restore();
}

function drawStencil(ctx, view, lay) {
  const x = view.cssW * 0.46;
  const y = lay.windowBottomY + 16;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#1e293b";
  ctx.font = "700 9px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("LASER CLASS 1", x, y);
  ctx.fillText("AUTONOMOUS TEST ZONE", x, y + 12);
  ctx.restore();
}

function drawEpoxyFloor(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "#cbd5e1";
  fillBleed(ctx, view, lay.labFloorBackY, lay.trackTopY - lay.labFloorBackY);
  ctx.strokeStyle = "rgba(51, 65, 85, 0.14)";
  ctx.lineWidth = 1;
  const h = lay.trackTopY - lay.labFloorBackY;
  for (let i = 1; i < 5; i += 1) {
    const y = lay.labFloorBackY + (h * i) / 5;
    ctx.beginPath();
    ctx.moveTo(-OVERSCAN_PX, y);
    ctx.lineTo(view.cssW + OVERSCAN_PX, y);
    ctx.stroke();
  }
  for (let x = -OVERSCAN_PX; x < view.cssW + OVERSCAN_PX; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, lay.labFloorBackY);
    ctx.lineTo(x + 8, lay.trackTopY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawForegroundFloor(ctx, view, lay) {
  ctx.save();
  ctx.fillStyle = "#8d98a3";
  fillBleed(ctx, view, lay.trackBottomY, view.cssH - lay.trackBottomY);
  ctx.restore();
}

function softShadow(ctx, x, y, rx = 12, ry = 2.4) {
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBench(ctx, x, y, live) {
  ctx.save();
  softShadow(ctx, x, y + 1, 22, 2.6);
  ctx.fillStyle = "#334155";
  ctx.fillRect(x - 20, y - 12, 4, 12);
  ctx.fillRect(x + 16, y - 12, 4, 12);
  ctx.fillStyle = "#9a6b4c";
  ctx.fillRect(x - 22, y - 18, 44, 6);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(x - 14, y - 30, 20, 12);
  ctx.strokeStyle = live ? "#4ade80" : "#166534";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 24);
  ctx.quadraticCurveTo(x - 4, y - 30, x, y - 22);
  ctx.quadraticCurveTo(x + 6, y - 18, x + 4, y - 26);
  ctx.stroke();
  ctx.restore();
}

function drawPerson(ctx, x, y, { coat = false, sit = false } = {}) {
  ctx.save();
  softShadow(ctx, x, y + 1, 8, 2.2);
  ctx.translate(x, y);
  ctx.fillStyle = coat ? "#f8fafc" : "#1d4ed8";
  roundRect(ctx, -5, sit ? -16 : -22, 10, sit ? 12 : 16, 3);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = "#e0ac69";
  ctx.beginPath();
  ctx.arc(0, sit ? -20 : -28, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrackMat(ctx, view, lay, state, local) {
  ctx.save();
  ctx.fillStyle = "#2c3540";
  fillBleed(ctx, view, lay.trackTopY, lay.laneH);
  ctx.fillStyle = "#eab308";
  fillBleed(ctx, view, lay.trackTopY, 3);
  ctx.fillStyle = "#eab308";
  fillBleed(ctx, view, lay.trackBottomY - 2, 2);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 1;
  ctx.font = "600 9px IBM Plex Mono, monospace";
  ctx.fillStyle = "#f1f5f9";
  ctx.textAlign = "center";
  for (let m = 0; m <= 30; m += 1) {
    const x = worldToX(m, view);
    const major = m % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(x, lay.trackBottomY);
    ctx.lineTo(x, lay.trackBottomY - (major ? 7 : 4));
    ctx.stroke();
  }
  for (let m = 0; m <= 30; m += 5) {
    const x = worldToX(m, view);
    ctx.fillStyle = "#eab308";
    ctx.fillRect(x - 5, lay.trackTopY + 4, 10, 10);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x - 3, lay.trackTopY + 6, 6, 6);
  }
  GATES.forEach((m) => {
    const x = worldToX(m, view);
    ctx.fillStyle = "#b45309";
    ctx.fillRect(x - 3, lay.trackTopY - 18, 6, 18);
    const hit = Math.abs(state.position - m) < 0.35;
    ctx.strokeStyle = hit ? "rgba(74, 222, 128, 0.8)" : "rgba(239, 68, 68, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, lay.trackTopY - 18);
    ctx.lineTo(x, lay.trackTopY);
    ctx.stroke();
    if (hit && local.lastGate !== m) {
      local.lastGate = m;
      playRepresentSceneSound("gate");
    }
  });
  const dock = worldToX(-2, view);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(dock - 16, lay.trackTopY - 4, 32, 6);
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(dock - 12, lay.trackTopY - 10, 8, 4);
  ctx.restore();
}

function drawGateMarkers(ctx, view, lay) {
  ctx.save();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.4;
  GATES.forEach((m) => {
    const x = worldToX(m, view);
    const pillY = lay.trackTopY - 22;
    ctx.beginPath();
    ctx.moveTo(x, pillY);
    ctx.lineTo(x, lay.trackTopY - 12);
    ctx.stroke();
    drawStationPill(ctx, x, pillY, ["Gate", `${m} m`]);
  });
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

function drawRobot(ctx, x, y, state, local) {
  const mode = speedingState(state);
  const face = state.velocity < -0.08 ? -1 : 1;
  const r = 6;
  const theta = local.wheel;
  const braking = mode === "brake";
  const reverse = state.velocity < -0.08;
  ctx.save();
  drawContactShadow(ctx, x, y + 2, 26, 3.4);
  ctx.translate(x, y);
  ctx.save();
  ctx.scale(face, 1);
  roundRect(ctx, -29, -22, 58, 18, 4);
  paint(ctx, "#ffffff", OUTLINE, 2.2);
  ctx.beginPath();
  ctx.moveTo(-27, -22);
  ctx.lineTo(27, -22);
  strokeHeroRim(ctx);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-29, -8, 58, 6);
  ctx.fillStyle = "#f97316";
  ctx.fillRect(-29, -22, 6, 18);
  ctx.fillRect(23, -22, 6, 18);
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.arc(-22, -24, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(4, -28, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(6, 182, 212, 0.18)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(4, -28, 14, -0.6, 0.6);
  ctx.stroke();
  ctx.fillStyle = "#64748b";
  ctx.fillRect(12, -34, 2, 10);
  ctx.fillRect(16, -32, 2, 8);
  ctx.fillStyle = reverse ? "#f8fafc" : braking ? "#ef4444" : "#7f1d1d";
  ctx.fillRect(-28, -12, 5, 3);
  ctx.fillStyle = "#fef08a";
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(29, -14);
  ctx.lineTo(48, -8);
  ctx.lineTo(48, -18);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  const wheels = [-18, -4, 10, 22];
  wheels.forEach((wx) => {
    ctx.beginPath();
    ctx.arc(wx, 2, r, 0, Math.PI * 2);
    paint(ctx, "#0f172a", OUTLINE, 1.2);
    ctx.strokeStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(wx, 2);
    ctx.lineTo(wx + Math.cos(theta) * 5, 2 + Math.sin(theta) * 5);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(2, 4, 3, 0, Math.PI * 2);
  paint(ctx, "#334155", OUTLINE, 1);
  ctx.restore();
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 8px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(ROBOT_ID, 0, -14);
  ctx.restore();
}

function flavorPrompt(spec) {
  if (!spec) return "";
  if (spec.type === "piecewise-a") return "AMR-01 changes commanded a at the optical gates. Read v after the last cut.";
  return spec.prompt.replace("object", "robot");
}

export function createLabScene() {
  const local = { wheel: 0, lastX: 0, lastGate: null };
  return {
    id: "lab",
    domain: LAB_DOMAIN,
    reset() {
      local.wheel = 0;
      local.lastGate = null;
    },
    tick(_dt, state) {
      const r = 6 / 18;
      local.wheel += (state.position - local.lastX) / Math.max(r, 0.2);
      local.lastX = state.position;
    },
    flavorPrompt,
    draw(ctx, view, frame) {
      const state = frame.state;
      const lay = layout(view);
      const t = frameTime(frame);
      const entityX = worldToX(state.position, view);
      const centerX = worldToX(state.initialPosition ?? 0, view);
      const peopleY = lay.peopleY;
      const layerOpts = { entityX, centerX, time: t, amp: 0 };
      drawWindowSky(ctx, view, lay);
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.SKY, blur: 0.55, opacity: 0.78 }, () => {
        drawCampus(ctx, view, lay);
      });
      drawCeiling(ctx, view, lay);
      drawWindows(ctx, view, lay);
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.MID, blur: 0.45, saturate: 0.86 }, () => {
        drawLabWall(ctx, view, lay);
      });
      ctx.filter = "none";
      drawColumns(ctx, view, lay);
      drawRack(ctx, view.cssW * 0.35, lay.labFloorBackY);
      drawRack(ctx, view.cssW * 0.84, lay.labFloorBackY);
      drawArmCell(ctx, view, lay);
      drawStencil(ctx, view, lay);
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.NEAR }, () => {
        drawEpoxyFloor(ctx, view, lay);
        drawBench(ctx, worldToX(-7.5, view), peopleY, true);
        drawBench(ctx, worldToX(6.5, view), peopleY, true);
        drawBench(ctx, worldToX(17.5, view), peopleY, false);
        drawPerson(ctx, worldToX(-7.5, view) - 12, peopleY, { sit: true });
        drawPerson(ctx, worldToX(4.5, view) + 18, peopleY, { coat: true });
        drawPerson(ctx, worldToX(6.5, view) + 16, peopleY, { coat: true });
        drawPerson(ctx, worldToX(17.5, view) + 16, peopleY, {});
      });
      ctx.filter = "none";
      withLayer(ctx, view, { ...layerOpts, factor: RLAYER.FORE }, () => {
        drawForegroundFloor(ctx, view, lay);
        drawTrackMat(ctx, view, lay, state, local);
        drawGateMarkers(ctx, view, lay);
        drawOriginGuide(ctx, view, lay);
        if (frame.showTrail !== false) drawGhostTrail(ctx, view, state, lay.contactY + 10, { color: DOT_A });
        if (frame.stateB) drawGhostTrail(ctx, view, frame.stateB, lay.contactY + 22, { color: DOT_B });
        withHeroIsolation(ctx, () => drawRobot(ctx, entityX, lay.contactY, state, local));
        if (frame.stateB) {
          withHeroIsolation(ctx, () => {
            drawRobot(ctx, worldToX(frame.stateB.position, view), lay.contactY - 16, frame.stateB, local);
          });
        }
        drawMotionVectors(ctx, view, state, lay.trackTopY - 28, { show: frame.showVectors });
        drawRuler(ctx, view, lay.rulerY, {
          dark: true,
          edgeToEdge: true,
          inset: 24,
          font: "700 11px IBM Plex Mono, monospace",
          width: 1.5,
        });
        drawOriginPin(ctx, view, lay.rulerY, { lift: 6 });
      });
      drawTelemetryCard(ctx, `${ROBOT_ID} test lane`, [
        ...telemetryLines(state),
        { text: `gate ${formatUnsigned(state.position, "m")}` },
      ]);
      drawDirectionCue(ctx, 28, { pill: true });
    },
  };
}
