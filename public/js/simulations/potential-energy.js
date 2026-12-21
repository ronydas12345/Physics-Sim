/**
 * Simulation 3.3 — Potential energy. Quasi-static Ug = mg(h − href) and Us = ½kx².
 * Scenario view: Cave, Slingshot, Dam. Potential energy is a scalar and is never drawn as a force.
 */

import {
  DT,
  ENERGY_EPSILON,
  G_WORLDS,
  HEIGHT_MAX,
  HEIGHT_TRIALS,
  K_TRIALS,
  MASS_TRIALS,
  SCAN_DURATION,
  SLING_K_MIN,
  SLING_X_MAX,
  SLING_X_MIN,
  X_TRIALS,
  applyExperiment,
  createState,
  elasticPE,
  evaluateChallenge,
  formatSigned,
  formatUnsigned,
  generateChallenge,
  gravitationalPE,
  liveState,
  reset as resetState,
  sampleElasticCurve,
  sampleGravityCurve,
  setG,
  setGravityConfig,
  setHeight,
  setHref,
  setIncline,
  setK,
  setMass,
  setSpringMass,
  setX,
  snapshot,
  stepTo,
  teacherReport,
} from "/lib/potential.js";
import { bindVisualModeBar, loadVisualPrefs, saveVisualPrefs, visualModeMarkup } from "../scenarios-potential/visual-mode.js";
import {
  hushPotentialSceneAudio,
  playPotentialSceneSound,
  setPotentialSceneAmbience,
  setPotentialSceneMuted,
  setPotentialSceneVolume,
  syncPotentialSceneAudio,
  unlockPotentialSceneAudio,
} from "../scenarios-potential/audio.js";
import { createCaveScene } from "../scenarios-potential/cave.js";
import { createSlingshotScene } from "../scenarios-potential/slingshot.js";
import { createDamScene } from "../scenarios-potential/dam.js";
import { createPeView, drawPill, formatEnergy } from "../scenarios-potential/draw.js";
import {
  CHALLENGE_TEXT,
  STORY_CAPTION,
  applyScenarioDefaults,
  caveExplain,
  damExplain,
  evaluateScenarioGoal,
  extrasMarkup,
  heightBoundsFor,
  massBoundsFor,
  slingExplain,
  snapCaveHeight,
} from "../scenarios-potential/sync.js";
import { forceArrowSpan, scaleForceMagnitude } from "/lib/forces.js";
import { renderXYScatter } from "../graphs.js";
import { sceneForGravity } from "/lib/planets.js";
import {
  bindChallenge,
  bindDownload,
  bindFullscreen,
  canvasLocalPoint,
  bindSceneHudRedraw,
  bindIdentityToggle,
  bindLabTabs,
  bindResetButtons,
  bindTeacher,
  createTrialBook,
} from "../platform/lab-kit.js";
import { bindTutorial } from "../platform/tutorial.js";
import { themeCanvas } from "../platform/theme.js";

const COLOR = {
  gravity: "#c45c26",
  normal: "#1c6b73",
  spring: "#7a3e08",
  hold: "#5c4634",
  energy: "#1c6b73",
  ug: "#c45c26",
  us: "#7a3e08",
  coil: "#4a5560",
  marker: "#c9a227",
  ref: "#2c6e49",
};

function sizeCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return { cssW, cssH, dpr };
}

function drawArrow(ctx, x1, y1, x2, y2, color, width = 3) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 4) return;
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
  ctx.lineTo(x2 - 10 * Math.cos(ang - 0.4), y2 - 10 * Math.sin(ang - 0.4));
  ctx.lineTo(x2 - 10 * Math.cos(ang + 0.4), y2 - 10 * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

function labelForce(ctx, x2, y2, originX, originY, text, color) {
  ctx.fillStyle = color;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = x2 >= originX ? "left" : "right";
  ctx.textBaseline = y2 <= originY ? "bottom" : "top";
  ctx.fillText(text, x2 + (x2 >= originX ? 6 : -6), y2);
}

function drawSignedForce(ctx, ox, oy, value, axis, color, label, unit, body) {
  if (Math.abs(value) < 0.001) return;
  const len = scaleForceMagnitude(Math.abs(value));
  const direction = axis === "x" ? (value >= 0 ? 0 : 180) : value >= 0 ? 90 : 270;
  const span = forceArrowSpan(ox, oy, direction, len, body);
  drawArrow(ctx, span.x1, span.y1, span.x2, span.y2, color, 3);
  labelForce(ctx, span.x2, span.y2, ox, oy, `${label} ${formatUnsigned(Math.abs(value), unit)}`, color);
}

function drawBox(ctx, x, y, w, h, label) {
  ctx.fillStyle = "#c45c26";
  ctx.strokeStyle = "#1b2430";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h, w, h, 8);
  else ctx.rect(x - w / 2, y - h, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff7ef";
  ctx.font = "700 12px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y - h / 2);
}

function drawSpring(ctx, x1, y, x2, coils = 10) {
  const span = x2 - x1;
  ctx.strokeStyle = COLOR.coil;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y);
  const amp = 11;
  const n = Math.max(6, coils);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const x = x1 + span * t;
    const yOff = i === 0 || i === n ? 0 : i % 2 === 0 ? amp : -amp;
    ctx.lineTo(x, y + yOff);
  }
  ctx.stroke();
}

function massSize(mass) {
  return 22 + 16 * (clamp01((mass - 0.5) / 19.5));
}

function clamp01(v) {
  return Math.min(1, Math.max(0, v));
}

function skyFill(ctx, cssW, groundY, scene) {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, scene.skyTop);
  sky.addColorStop(1, scene.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, cssW, groundY);
  ctx.fillStyle = scene.soil;
  ctx.fillRect(0, groundY, cssW, 400);
  ctx.fillStyle = scene.ground;
  ctx.fillRect(0, groundY, cssW, 10);
}

function gravityView(canvas, split) {
  const { cssW, cssH, dpr } = sizeCanvas(canvas);
  const pad = { l: split ? 44 : 56, r: 18, t: 36, b: 28 };
  const left = split?.left ?? 0;
  const width = split?.width ?? cssW;
  const groundY = cssH - pad.b;
  const plotH = Math.max(1, groundY - pad.t);
  const scaleY = plotH / HEIGHT_MAX;
  return { cssW, cssH, dpr, pad, left, width, groundY, scaleY };
}

function yOfH(h, view) {
  return view.groundY - h * view.scaleY;
}

function drawRuler(ctx, view, scene) {
  const x = view.left + 18;
  ctx.strokeStyle = scene.axis;
  ctx.fillStyle = scene.ink;
  ctx.lineWidth = 1.4;
  ctx.font = "11px IBM Plex Mono, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.beginPath();
  ctx.moveTo(x, yOfH(HEIGHT_MAX, view));
  ctx.lineTo(x, view.groundY);
  ctx.stroke();
  for (let h = 0; h <= HEIGHT_MAX; h += 5) {
    const y = yOfH(h, view);
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 7, y);
    ctx.stroke();
    ctx.fillText(`${h} m`, x + 10, y);
  }
}

function drawGravityScene(ctx, state, live, scene, view) {
  const { left, width, groundY } = view;
  const cx = left + width * 0.62;
  const h = live.displayHeight;
  const yTop = yOfH(h, view);
  const yRef = yOfH(live.href, view);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, width, view.cssH);
  ctx.clip();
  skyFill(ctx, view.cssW, groundY, scene);
  ctx.fillStyle = scene.soil;
  ctx.fillRect(left, groundY, width, view.cssH - groundY);
  ctx.fillStyle = scene.ground;
  ctx.fillRect(left, groundY, width, 10);
  drawRuler(ctx, view, scene);

  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = COLOR.ref;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left + 36, yRef);
  ctx.lineTo(left + width - 12, yRef);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = COLOR.ref;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText("h = 0", left + width - 16, yRef - 4);

  const boxW = massSize(live.mass) * 1.6;
  const boxH = massSize(live.mass);
  const platY = yTop;
  if (live.gravityConfig === "incline") {
    const theta = (live.inclineDeg * Math.PI) / 180;
    const run = (h / Math.max(Math.tan(theta), 0.2)) * view.scaleY;
    const x0 = left + 70;
    const x1 = Math.min(left + width - 36, x0 + run);
    ctx.fillStyle = "#8a7348";
    ctx.strokeStyle = "#1b2430";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, groundY);
    ctx.lineTo(x1, platY);
    ctx.lineTo(x1 + 18, platY);
    ctx.lineTo(x1 + 18, platY + 10);
    ctx.lineTo(x0 + 22, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const ox = x1 - 8;
    const oy = platY;
    drawBox(ctx, ox, oy, boxW, boxH, formatUnsigned(live.mass, "kg"));
    if (state.showVectors) {
      const body = { halfW: boxW / 2, halfH: boxH / 2 };
      drawSignedForce(ctx, ox, oy - boxH / 2, -live.Fg, "y", COLOR.gravity, "Fg", "N", body);
      const nx = Math.sin(theta);
      const ny = -Math.cos(theta);
      const nLen = scaleForceMagnitude(live.N);
      drawArrow(ctx, ox, oy - boxH / 2, ox + nx * nLen, oy - boxH / 2 + ny * nLen, COLOR.normal, 3);
      labelForce(ctx, ox + nx * nLen, oy - boxH / 2 + ny * nLen, ox, oy, `N ${formatUnsigned(live.N, "N")}`, COLOR.normal);
      if (live.hold > 0.02) {
        const hx = -Math.cos(theta);
        const hy = -Math.sin(theta);
        const hLen = scaleForceMagnitude(live.hold);
        drawArrow(ctx, ox, oy - boxH / 2, ox + hx * hLen, oy - boxH / 2 + hy * hLen, COLOR.hold, 3);
        labelForce(ctx, ox + hx * hLen, oy - boxH / 2 + hy * hLen, ox, oy, `hold ${formatUnsigned(live.hold, "N")}`, COLOR.hold);
      }
    }
  } else {
    ctx.fillStyle = "#8a7348";
    ctx.strokeStyle = "#1b2430";
    ctx.lineWidth = 2;
    const platW = 110;
    ctx.fillRect(cx - platW / 2, platY, platW, 12);
    ctx.strokeRect(cx - platW / 2, platY, platW, 12);
    ctx.fillStyle = scene.groundDark;
    ctx.fillRect(cx - 8, platY + 12, 16, groundY - platY - 12);
    drawBox(ctx, cx, platY, boxW, boxH, formatUnsigned(live.mass, "kg"));
    if (state.showVectors) {
      const body = { halfW: boxW / 2, halfH: boxH / 2 };
      drawSignedForce(ctx, cx, platY - boxH / 2, -live.Fg, "y", COLOR.gravity, "Fg", "N", body);
      drawSignedForce(ctx, cx, platY - boxH / 2, live.N, "y", COLOR.normal, "N", "N", body);
    }
  }

  ctx.strokeStyle = COLOR.marker;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(left + 36, yTop);
  ctx.lineTo(left + width - 12, yTop);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = scene.ink;
  ctx.font = "700 12px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`h = ${formatUnsigned(h, "m")}`, left + 40, Math.max(18, yTop - 8));
  ctx.restore();
}

function drawElasticScene(ctx, state, live, scene, view) {
  const { left, width, groundY, cssH } = view;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, width, cssH);
  ctx.clip();
  skyFill(ctx, view.cssW, groundY, scene);
  ctx.fillStyle = scene.soil;
  ctx.fillRect(left, groundY, width, cssH - groundY);
  ctx.fillStyle = scene.ground;
  ctx.fillRect(left, groundY, width, 10);

  const wallX = left + 28;
  const eqX = left + width * 0.55;
  const scaleX = ((width - 80) / 2) * 0.85;
  const boxX = eqX + live.displayX * scaleX;
  const boxY = groundY - 34;
  const boxW = massSize(live.springMass) * 1.7;
  const boxH = massSize(live.springMass);

  ctx.fillStyle = "#4a5560";
  ctx.fillRect(wallX - 16, 40, 16, groundY - 40);

  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = COLOR.marker;
  ctx.beginPath();
  ctx.moveTo(eqX, 28);
  ctx.lineTo(eqX, groundY);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = COLOR.marker;
  ctx.beginPath();
  ctx.moveTo(eqX, groundY - 4);
  ctx.lineTo(eqX - 6, groundY + 8);
  ctx.lineTo(eqX + 6, groundY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = scene.ink;
  ctx.font = "700 11px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("x = 0", eqX, 26);

  const coils = live.displayX >= 0 ? 12 : 7;
  drawSpring(ctx, wallX, boxY, boxX - boxW / 2, coils);
  drawBox(ctx, boxX, boxY + boxH / 2, boxW, boxH, formatUnsigned(live.springMass, "kg"));

  const kind = live.displayX > 0.01 ? "extension" : live.displayX < -0.01 ? "compression" : "equilibrium";
  ctx.fillStyle = scene.ink;
  ctx.font = "600 12px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`x = ${formatSigned(live.displayX, "m")} · ${kind}`, left + 22, groundY - 8);

  if (state.showVectors) {
    const body = { halfW: boxW / 2, halfH: boxH / 2 };
    const ox = boxX;
    const oy = boxY;
    drawSignedForce(ctx, ox, oy, live.Fs, "x", COLOR.spring, "Fs", "N", body);
    drawSignedForce(ctx, ox, oy, -live.FgSpring, "y", COLOR.gravity, "Fg", "N", body);
    drawSignedForce(ctx, ox, oy, live.NSpring, "y", COLOR.normal, "N", "N", body);
  }
  ctx.restore();
}

function renderScene(canvas, state, scene) {
  const live = liveState(state);
  const { cssW, cssH, dpr } = sizeCanvas(canvas);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  if (live.environment === "compare") {
    const mid = cssW / 2;
    drawGravityScene(ctx, state, live, scene, gravityView(canvas, { left: 0, width: mid }));
    ctx.strokeStyle = "rgba(27,36,48,0.35)";
    ctx.beginPath();
    ctx.moveTo(mid, 8);
    ctx.lineTo(mid, cssH - 8);
    ctx.stroke();
    drawElasticScene(ctx, state, live, scene, gravityView(canvas, { left: mid, width: cssW - mid }));
  } else if (live.environment === "elastic") {
    drawElasticScene(ctx, state, live, scene, gravityView(canvas));
  } else {
    drawGravityScene(ctx, state, live, scene, gravityView(canvas));
  }
  ctx.fillStyle = scene.ink;
  ctx.font = "700 14px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const title =
    live.environment === "compare"
      ? "Gravitational vs elastic potential energy"
      : live.environment === "elastic"
        ? "Elastic potential energy"
        : live.gravityConfig === "incline"
          ? "Gravitational potential energy · incline"
          : "Gravitational potential energy · platform";
  ctx.fillText(title, cssW / 2, 8);
}

function renderFbd(canvas, state) {
  const { cssW, cssH, dpr } = sizeCanvas(canvas);
  const ctx = canvas.getContext("2d");
  const theme = themeCanvas();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = theme.fill;
  ctx.fillRect(0, 0, cssW, cssH);
  const live = liveState(state);
  ctx.fillStyle = theme.ink;
  ctx.font = "700 12px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("Forces only — U is not a vector", cssW / 2, 8);

  function blob(cx, cy, forces) {
    ctx.fillStyle = theme.ink;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    for (const item of forces) {
      drawSignedForce(ctx, cx, cy, item.value, item.axis, item.color, item.label, "N");
    }
  }

  if (live.environment === "compare") {
    blob(cssW * 0.28, cssH * 0.55, [
      { value: -live.Fg, axis: "y", color: COLOR.gravity, label: "Fg" },
      { value: live.N, axis: "y", color: COLOR.normal, label: "N" },
    ]);
    blob(cssW * 0.72, cssH * 0.55, [
      { value: live.Fs, axis: "x", color: COLOR.spring, label: "Fs" },
      { value: -live.FgSpring, axis: "y", color: COLOR.gravity, label: "Fg" },
      { value: live.NSpring, axis: "y", color: COLOR.normal, label: "N" },
    ]);
    return;
  }
  if (live.environment === "elastic") {
    blob(cssW / 2, cssH * 0.55, [
      { value: live.Fs, axis: "x", color: COLOR.spring, label: "Fs" },
      { value: -live.FgSpring, axis: "y", color: COLOR.gravity, label: "Fg" },
      { value: live.NSpring, axis: "y", color: COLOR.normal, label: "N" },
    ]);
    return;
  }
  const forces = [{ value: -live.Fg, axis: "y", color: COLOR.gravity, label: "Fg" }];
  if (live.gravityConfig === "platform") forces.push({ value: live.N, axis: "y", color: COLOR.normal, label: "N" });
  else {
    forces.push({ value: live.N, axis: "y", color: COLOR.normal, label: "N" });
    if (live.hold > 0.02) forces.push({ value: live.hold, axis: "x", color: COLOR.hold, label: "hold" });
  }
  blob(cssW / 2, cssH * 0.55, forces);
}

function mapPlot(value, lo, hi, a, b) {
  if (hi === lo) return (a + b) / 2;
  return a + ((value - lo) / (hi - lo)) * (b - a);
}

function drawLandscapePanel(ctx, theme, { left, width, top, bottom, xLo, xHi, xLabel, curve, xKey, color, markerX, markerU, refX, title }) {
  const right = left + width;
  const ys = curve.map((p) => p.U).concat([markerU, 0]);
  let yLo = Math.min(...ys);
  let yHi = Math.max(...ys);
  if (yLo === yHi) {
    yLo -= 1;
    yHi += 1;
  } else {
    const padY = 0.08 * (yHi - yLo);
    yLo -= padY;
    yHi += padY;
  }
  const xOf = (x) => mapPlot(x, xLo, xHi, left + 44, right - 12);
  const yOf = (u) => mapPlot(u, yLo, yHi, bottom, top);
  ctx.strokeStyle = theme.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left + 44, top);
  ctx.lineTo(left + 44, bottom);
  ctx.lineTo(right - 12, bottom);
  ctx.stroke();
  if (yLo < 0 && yHi > 0) {
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.moveTo(left + 44, yOf(0));
    ctx.lineTo(right - 12, yOf(0));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  curve.forEach((p, i) => {
    const x = xOf(p[xKey]);
    const y = yOf(p.U);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  if (refX != null) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = COLOR.ref;
    ctx.beginPath();
    ctx.moveTo(xOf(refX), top);
    ctx.lineTo(xOf(refX), bottom);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = COLOR.marker;
  ctx.beginPath();
  ctx.arc(xOf(markerX), yOf(markerU), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.ink;
  ctx.font = "11px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(xLabel, (left + 44 + right - 12) / 2, bottom + 6);
  ctx.save();
  ctx.translate(left + 14, (top + bottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("U (J)", 0, 0);
  ctx.restore();
  if (title) {
    ctx.font = "700 12px Figtree, sans-serif";
    ctx.textBaseline = "bottom";
    ctx.fillText(title, (left + right) / 2, top - 2);
  }
}

function renderLandscape(canvas, state) {
  const { cssW, cssH, dpr } = sizeCanvas(canvas);
  if (cssW < 40 || cssH < 40) return;
  const ctx = canvas.getContext("2d");
  const theme = themeCanvas();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = theme.fill;
  ctx.fillRect(0, 0, cssW, cssH);
  const live = liveState(state);
  const top = 22;
  const bottom = cssH - 28;
  const gCurve = sampleGravityCurve({ mass: live.mass, g: live.g, href: live.href, steps: 40 });
  const sCurve = sampleElasticCurve({ k: live.k, steps: 48 });
  if (live.environment === "compare") {
    const mid = cssW / 2;
    drawLandscapePanel(ctx, theme, {
      left: 0,
      width: mid,
      top,
      bottom,
      xLo: 0,
      xHi: HEIGHT_MAX,
      xLabel: "h (m)",
      curve: gCurve,
      xKey: "h",
      color: COLOR.ug,
      markerX: live.displayHeight,
      markerU: live.Ug,
      refX: live.href,
      title: "Ug vs h",
    });
    drawLandscapePanel(ctx, theme, {
      left: mid,
      width: cssW - mid,
      top,
      bottom,
      xLo: -1,
      xHi: 1,
      xLabel: "x (m)",
      curve: sCurve,
      xKey: "x",
      color: COLOR.us,
      markerX: live.displayX,
      markerU: live.Us,
      title: "Us vs x",
    });
    return;
  }
  if (live.environment === "elastic") {
    drawLandscapePanel(ctx, theme, {
      left: 0,
      width: cssW,
      top,
      bottom,
      xLo: -1,
      xHi: 1,
      xLabel: "x (m)",
      curve: sCurve,
      xKey: "x",
      color: COLOR.us,
      markerX: live.displayX,
      markerU: live.Us,
    });
    return;
  }
  drawLandscapePanel(ctx, theme, {
    left: 0,
    width: cssW,
    top,
    bottom,
    xLo: 0,
    xHi: HEIGHT_MAX,
    xLabel: "h (m)",
    curve: gCurve,
    xKey: "h",
    color: COLOR.ug,
    markerX: live.displayHeight,
    markerU: live.Ug,
    refX: live.href,
  });
}

function meterScale(live) {
  if (live.environment === "elastic") return Math.max(40, 0.5 * live.k, live.Us * 1.25);
  if (live.environment === "compare") return Math.max(80, Math.abs(live.Ug), live.Us, 1) * 1.2;
  return Math.max(80, Math.abs(live.slope * HEIGHT_MAX), Math.abs(live.Ug) * 1.25);
}

function equationHtml(live) {
  const ug = `U<sub>g</sub> = (${live.mass.toFixed(2)} kg)(${live.g.toFixed(1)} m/s²)(${live.displayHeight.toFixed(2)} − ${live.href.toFixed(2)}) m = <strong>${formatSigned(live.Ug, "J")}</strong>`;
  const us = `U<sub>s</sub> = ½(${live.k.toFixed(0)} N/m)(${live.displayX.toFixed(2)} m)² = <strong>${formatUnsigned(live.Us, "J")}</strong>`;
  if (live.environment === "elastic") return us;
  if (live.environment === "compare") {
    const eq = live.equal ? "Ug and Us match." : `Difference ${formatSigned(live.deltaU, "J")}.`;
    return `${ug}<br>${us}<br>${eq}`;
  }
  return ug;
}

export function mountPotentialEnergy(root) {
  const canvas = root.querySelector("#axis-canvas");
  const fbd = root.querySelector("#fbd-canvas");
  const landscape = root.querySelector("#landscape-canvas");
  const graphRange = root.querySelector("#graph-range");
  const graphHeight = root.querySelector("#graph-height");
  const trialBody = root.querySelector("#trial-body");
  const massInput = root.querySelector("#mass-input");
  const heightInput = root.querySelector("#height-input");
  const gInput = root.querySelector("#g-input");
  const hrefInput = root.querySelector("#href-input");
  const kInput = root.querySelector("#k-input");
  const xInput = root.querySelector("#x-input");
  const springMassInput = root.querySelector("#spring-mass-input");
  const inclineInput = root.querySelector("#incline-input");
  const investValues = root.querySelector("#invest-values");
  const investHelp = root.querySelector("#invest-help");
  const gravityControls = root.querySelector("#gravity-controls");
  const elasticControls = root.querySelector("#elastic-controls");
  const inclineControl = root.querySelector("#incline-control");
  const visualHost = root.querySelector("#visual-mode-host");
  const extras = root.querySelector("#scenario-extras");
  const environmentSelector = root.querySelector("#environment-selector");
  const gravityConfig = root.querySelector("#gravity-config");
  const experimentSelector = root.querySelector("#scenario-selector");
  const investPanel = root.querySelector("#relationship-investigation");
  const stage = root.querySelector(".pe-stage");

  const visualPrefs = loadVisualPrefs();
  try {
    const qs = new URLSearchParams(window.location.search);
    const qScene = qs.get("scenario");
    if (qScene === "cave" || qScene === "slingshot" || qScene === "dam") {
      visualPrefs.mode = "scenario";
      visualPrefs.scenario = qScene;
      saveVisualPrefs(visualPrefs);
    }
    if (qs.get("mode") === "classic") visualPrefs.mode = "classic";
  } catch {
    /* ignore */
  }
  if (visualHost) visualHost.innerHTML = visualModeMarkup(visualPrefs);
  setPotentialSceneMuted(visualPrefs.muted);
  setPotentialSceneVolume(visualPrefs.volume);

  const scenes = {
    cave: createCaveScene(),
    slingshot: createSlingshotScene(),
    dam: createDamScene(),
  };

  let state = createState({ experiment: "mass-ug" });
  let running = false;
  let raf = 0;
  let lastStamp = 0;
  let carry = 0;
  let playback = 1;
  let autoRecord = false;
  let activeTab = "lab";
  let invest = "off";
  let identityOn = () => false;
  let lastAppliedScenario = null;
  let lastView = null;
  let sceneRaf = 0;
  let lastSceneStamp = 0;
  let drag = null;

  function illustrated() {
    return visualPrefs.mode === "scenario" || visualPrefs.mode === "story";
  }

  function sceneId() {
    return visualPrefs.scenario === "slingshot" || visualPrefs.scenario === "dam" ? visualPrefs.scenario : "cave";
  }

  function activeScene() {
    return scenes[sceneId()] || scenes.cave;
  }

  const trials = createTrialBook({
    columns: 11,
    renderRow: (t) => `<tr>
      <td>${t.id}</td>
      <td>${t.environment}</td>
      <td>${formatUnsigned(t.mass, "kg")}</td>
      <td>${formatUnsigned(t.height, "m")}</td>
      <td>${formatUnsigned(t.href, "m")}</td>
      <td>${formatUnsigned(t.g, "m/s²")}</td>
      <td>${formatSigned(t.Ug, "J")}</td>
      <td>${formatUnsigned(t.k, "N/m")}</td>
      <td>${formatSigned(t.x, "m")}</td>
      <td>${formatUnsigned(t.Us, "J")}</td>
      <td>${t.equal ? "yes" : "no"}</td>
    </tr>`,
    onChange() {
      trials.render(trialBody);
      drawCharts();
      download.sync();
    },
  });

  function trialSnapshot() {
    const snap = snapshot(state);
    return {
      environment: snap.environment,
      mass: snap.mass,
      height: snap.height,
      href: snap.href,
      g: snap.g,
      Ug: snap.Ug,
      k: snap.k,
      x: snap.x,
      xAbs: Math.abs(snap.x),
      Us: snap.Us,
      equal: snap.equal,
    };
  }

  function graphKeys() {
    if (invest === "mass-ug") return { xKey: "mass", yKey: "Ug", xLabel: "m (kg)", yLabel: "Ug (J)", color: COLOR.ug, fitDegree: 1 };
    if (invest === "height-ug") return { xKey: "height", yKey: "Ug", xLabel: "h (m)", yLabel: "Ug (J)", color: COLOR.ug, fitDegree: 1 };
    if (invest === "spring-x") return { xKey: "x", yKey: "Us", xLabel: "x (m)", yLabel: "Us (J)", color: COLOR.us, fitDegree: 2 };
    if (invest === "spring-k") return { xKey: "k", yKey: "Us", xLabel: "k (N/m)", yLabel: "Us (J)", color: COLOR.us, fitDegree: 1 };
    if (invest === "compare") return { xKey: "Ug", yKey: "Us", xLabel: "Ug (J)", yLabel: "Us (J)", color: COLOR.energy, fitDegree: 1 };
    return { xKey: "height", yKey: "Ug", xLabel: "h (m)", yLabel: "Ug (J)", color: COLOR.ug, fitDegree: 1 };
  }

  function identityFor(keys) {
    if (!identityOn()) return null;
    const snap = snapshot(state);
    if (keys.yKey === "Ug" && keys.xKey === "height") {
      return { yOfX: (h) => gravitationalPE(snap.mass, snap.g, h, snap.href), label: "Ug = mg(h − href)" };
    }
    if (keys.yKey === "Ug" && keys.xKey === "mass") {
      return { yOfX: (m) => gravitationalPE(m, snap.g, snap.height, snap.href), label: "Ug = m g Δh" };
    }
    if (keys.yKey === "Us" && keys.xKey === "x") {
      return { yOfX: (x) => elasticPE(snap.k, x), xMin: -1, xMax: 1, label: "Us = ½kx²" };
    }
    if (keys.yKey === "Us" && keys.xKey === "k") {
      return { yOfX: (k) => elasticPE(k, snap.x), label: "Us = ½x² k" };
    }
    if (keys.xKey === "Ug" && keys.yKey === "Us") {
      return { yOfX: (u) => u, label: "Us = Ug" };
    }
    return null;
  }

  function drawCharts() {
    if (activeTab !== "lab") return;
    const list = trials.list();
    const left = graphKeys();
    renderXYScatter(graphRange, list, {
      ...left,
      fitYName: left.yKey,
      fitXName: left.xKey,
      identity: identityFor(left),
    });
    renderXYScatter(graphHeight, list, {
      xKey: "x",
      yKey: "Us",
      xLabel: "x (m)",
      yLabel: "Us (J)",
      color: COLOR.us,
      fitDegree: 2,
      fitYName: "Us",
      fitXName: "x",
      identity: identityOn() ? { yOfX: (x) => elasticPE(state.k, x), xMin: -1, xMax: 1, label: "Us = ½kx²" } : null,
    });
    const titles = root.querySelectorAll("#graph-panel h2");
    if (titles[0]) titles[0].textContent = `Your Trials · ${left.yLabel.split(" ")[0]} vs. ${left.xLabel.split(" ")[0]}`;
    if (titles[1]) titles[1].textContent = "Your Trials · Us vs. x";
  }

  const teacher = bindTeacher(root, (on, line) => {
    if (!on) {
      line.hidden = true;
      return;
    }
    line.hidden = false;
    line.textContent = teacherReport(state);
  });
  identityOn = bindIdentityToggle(root, () => drawCharts());

  function describeCard(host, spec) {
    host.querySelector("#challenge-q").textContent = spec.prompt;
    host.querySelector("#challenge-givens").innerHTML = spec.givens
      .map((row) => `<div><dt>${row.label}</dt><dd>${row.value}</dd></div>`)
      .join("");
    host.querySelector("#challenge-goal").textContent = `Target: ${spec.goalLabel}`;
    host.querySelector("#challenge-unknown").textContent = `Find ${spec.unknownLabel}. Predict before you reveal.`;
  }

  function describeFeedback(host, challengeState) {
    const reveal = host.querySelector("#btn-reveal");
    const feedback = host.querySelector("#challenge-feedback");
    reveal.disabled = !challengeState.attempted;
    if (!challengeState.last) {
      feedback.textContent = "Write a prediction first. The solution stays hidden until you check.";
      return;
    }
    if (challengeState.revealed) {
      feedback.textContent = challengeState.spec.solutionHint;
      return;
    }
    feedback.textContent = challengeState.last.ok
      ? "That matches the potential-energy relation."
      : "Not yet. Use Ug = mg(h − href) or Us = ½kx², then check again.";
  }

  function applyParams(params) {
    stopLoop();
    state = createState({
      ...state,
      ...params,
      showVectors: params.showVectors ?? state.showVectors,
      showNet: params.showNet ?? state.showNet,
    });
    paint();
  }

  const challenge = bindChallenge(root, {
    generate: generateChallenge,
    apply(spec) {
      if (!spec) return;
      invest = spec.params.experiment || "off";
      applyParams(spec.params);
    },
    describeCard,
    describeFeedback,
    onGrade(ok) {
      playPotentialSceneSound(ok ? "grade-ok" : "grade-miss");
    },
  });

  function readNumber(input, fallback) {
    const n = Number(input.value);
    return Number.isFinite(n) ? n : fallback;
  }

  function syncInvest() {
    root.querySelectorAll("[data-invest]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.invest === invest);
    });
    if (!investValues) return;
    const chips = {
      "mass-ug": MASS_TRIALS.map((v) => `<button type="button" class="chip" data-invest-m="${v}">m = ${v} kg</button>`).join(""),
      "height-ug": HEIGHT_TRIALS.map((v) => `<button type="button" class="chip" data-invest-h="${v}">h = ${v} m</button>`).join(""),
      "spring-x": X_TRIALS.map((v) => `<button type="button" class="chip" data-invest-x="${v}">x = ${v} m</button>`).join(""),
      "spring-k": K_TRIALS.map((v) => `<button type="button" class="chip" data-invest-k="${v}">k = ${v} N/m</button>`).join(""),
    };
    if (invest === "off" || invest === "compare") {
      investValues.hidden = true;
      if (investHelp) {
        investHelp.textContent =
          invest === "compare"
            ? "Adjust either system until Ug and Us match. Different (m, h) and (k, x) pairs can store the same energy."
            : "Vary one quantity while holding the others constant, then record trials.";
      }
      return;
    }
    investValues.hidden = false;
    investValues.innerHTML = chips[invest] || "";
    const tips = {
      "mass-ug": "Hold h = 5 m and href = 0. Change mass. Ug vs m should be a line whose slope is g h.",
      "height-ug": "Hold m fixed. Change height, then move the reference. The graph is linear; href shifts the numbers, not the slope.",
      "spring-x": "Hold k fixed. Compare +x and −x. Doubling |x| multiplies Us by four.",
      "spring-k": "Hold x fixed. Us is proportional to k.",
    };
    if (investHelp) investHelp.textContent = tips[invest] || "";
  }

  function syncInputs() {
    const busy = running;
    if (document.activeElement !== massInput) massInput.value = String(state.mass);
    if (document.activeElement !== heightInput) heightInput.value = String(state.height);
    if (document.activeElement !== gInput) gInput.value = String(state.g);
    if (document.activeElement !== hrefInput) hrefInput.value = String(state.href);
    if (document.activeElement !== kInput) kInput.value = String(state.k);
    if (document.activeElement !== xInput) xInput.value = String(Number(state.x.toFixed(3)));
    if (document.activeElement !== springMassInput) springMassInput.value = String(state.springMass);
    if (inclineInput && document.activeElement !== inclineInput) inclineInput.value = String(state.inclineDeg);
    [massInput, heightInput, gInput, hrefInput, kInput, xInput, springMassInput, inclineInput].forEach((el) => {
      if (el) el.disabled = busy;
    });
    root.querySelector("#btn-play").disabled = busy;
    root.querySelector("#btn-pause").disabled = !busy;
    root.querySelector("#btn-step").disabled = busy;
    root.querySelectorAll("[data-environment]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.environment === state.environment);
      btn.disabled = busy;
    });
    root.querySelectorAll("[data-gconfig]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.gconfig === state.gravityConfig);
      btn.disabled = busy;
    });
    root.querySelectorAll("[data-experiment]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.experiment === state.experiment);
      btn.disabled = busy;
    });
    root.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.speed) === playback);
    });
    const vecToggle = root.querySelector("#toggle-vectors");
    if (document.activeElement !== vecToggle) vecToggle.checked = state.showVectors;
    const gravityOn = state.environment !== "elastic";
    const elasticOn = state.environment !== "gravity";
    if (gravityControls) gravityControls.hidden = !gravityOn;
    if (elasticControls) elasticControls.hidden = !elasticOn;
    if (inclineControl) inclineControl.hidden = !(gravityOn && state.gravityConfig === "incline");
    syncInvest();
    applyInputBounds();
    syncScenarioChrome();
    syncExtraChips();
  }

  function syncReadouts() {
    const live = liveState(state);
    const active = live.environment === "elastic" ? live.Us : live.environment === "compare" ? live.Ug : live.Ug;
    const scale = meterScale(live);
    const fill = root.querySelector("#energy-meter-fill");
    const meter = root.querySelector("#energy-meter");
    const label = root.querySelector("#energy-meter-label");
    const pct = Math.min(100, (Math.abs(active) / scale) * 100);
    if (fill) fill.style.width = `${pct}%`;
    meter?.classList.toggle("is-neg", active < -ENERGY_EPSILON);
    meter?.classList.toggle("is-eq", live.environment === "compare" && live.equal);
    if (label) label.textContent = formatSigned(active, "J");
    const set = (id, text) => {
      const el = root.querySelector(id);
      if (el) el.textContent = text;
    };
    set("#read-ug", illustrated() ? formatEnergy(live.Ug) : formatSigned(live.Ug, "J"));
    set("#read-us", illustrated() ? formatEnergy(live.Us).replace(/^[+−-]/, "") : formatUnsigned(live.Us, "J"));
    set("#read-m", formatUnsigned(live.mass, "kg"));
    set("#read-h", formatUnsigned(live.displayHeight, "m"));
    set("#read-href", formatUnsigned(live.href, "m"));
    set("#read-g", formatUnsigned(live.g, "m/s²"));
    set("#read-k", formatUnsigned(live.k, "N/m"));
    set("#read-x", formatSigned(live.displayX, "m"));
    set("#read-equal", live.equal ? "Ug = Us" : formatSigned(live.deltaU, "J"));
    const eq = root.querySelector("#equation-display");
    if (eq) eq.innerHTML = equationHtml(live);
    const status = root.querySelector("#eq-status");
    const eqLabel = root.querySelector("#eq-label");
    const eqNet = root.querySelector("#eq-net");
    const eqDetail = root.querySelector("#eq-detail");
    if (status) {
      status.classList.toggle("is-eq", live.environment === "compare" && live.equal);
      status.classList.toggle("is-uneq", live.environment === "compare" && !live.equal);
    }
    if (eqLabel) {
      eqLabel.textContent =
        live.environment === "compare" ? (live.equal ? "ENERGIES MATCH" : "NOT EQUAL YET") : live.environment === "elastic" ? "ELASTIC" : "GRAVITATIONAL";
    }
    if (eqNet) {
      eqNet.textContent = illustrated()
        ? formatEnergy(sceneId() === "slingshot" ? live.Us : live.Ug)
        : live.environment === "elastic"
          ? formatUnsigned(live.Us, "J")
          : formatSigned(live.Ug, "J");
    }
    if (eqDetail) {
      if (illustrated()) {
        eqDetail.textContent =
          sceneId() === "slingshot" ? slingExplain(live) : sceneId() === "dam" ? damExplain(live) : caveExplain(live);
      } else {
        eqDetail.textContent =
          live.environment === "elastic"
            ? "Us is the same for +x and −x of equal size. It is not a force."
            : live.environment === "compare"
              ? "Change m, h, k, or x until the two stored energies agree."
              : "Ug is measured from the dashed h = 0 line. Changing that line changes the number, not the physical height.";
      }
    }
    teacher.refresh();
  }

  function applyInputBounds() {
    if (!illustrated()) {
      massInput.min = "0.5";
      massInput.max = "20";
      heightInput.min = "0";
      heightInput.max = "20";
      gInput.min = "1";
      gInput.max = "20";
      hrefInput.min = "0";
      hrefInput.max = "20";
      xInput.min = "-1";
      xInput.max = "1";
      kInput.min = "10";
      return;
    }
    const id = sceneId();
    const massB = massBoundsFor(id);
    const heightB = heightBoundsFor(id);
    massInput.min = String(massB.min);
    massInput.max = String(massB.max);
    heightInput.min = String(heightB.min);
    heightInput.max = String(heightB.max);
    gInput.min = "1";
    gInput.max = "25";
    hrefInput.min = "0";
    hrefInput.max = id === "cave" ? "14" : "30";
    if (id === "slingshot") {
      xInput.min = String(SLING_X_MIN);
      xInput.max = String(SLING_X_MAX);
      kInput.min = String(SLING_K_MIN);
    }
  }

  function syncExtraChips() {
    if (!extras) return;
    extras.querySelectorAll("[data-cave-h]").forEach((btn) => {
      btn.classList.toggle("active", Math.abs(state.height - Number(btn.dataset.caveH)) < 0.1);
    });
    extras.querySelectorAll("[data-g-world]").forEach((btn) => {
      const world = G_WORLDS.find((item) => item.id === btn.dataset.gWorld);
      btn.classList.toggle("active", Boolean(world && Math.abs(state.g - world.g) < 0.15));
    });
    extras.querySelectorAll("[data-sling-x]").forEach((btn) => {
      btn.classList.toggle("active", Math.abs(state.x - Number(btn.dataset.slingX)) < 0.01);
    });
    extras.querySelectorAll("[data-dam-href]").forEach((btn) => {
      const key = btn.dataset.damHref;
      const target = key === "surface" ? state.height : Number(key);
      btn.classList.toggle("active", key !== "surface" && Math.abs(state.href - target) < 0.2);
    });
    const compare = extras.querySelector("#cave-compare");
    if (compare) compare.checked = Boolean(scenes.cave.local.compare);
  }

  function renderExtras() {
    if (!extras) return;
    if (!illustrated()) {
      extras.hidden = true;
      extras.innerHTML = "";
      return;
    }
    extras.hidden = false;
    extras.innerHTML = extrasMarkup(sceneId(), state);
    const compare = extras.querySelector("#cave-compare");
    if (compare) compare.checked = Boolean(scenes.cave.local.compare);
  }

  function syncScenarioChrome() {
    const on = illustrated();
    stage?.classList.toggle("scenario-stage", on && activeTab === "lab");
    if (environmentSelector) environmentSelector.hidden = on;
    if (gravityConfig) gravityConfig.hidden = on;
    if (experimentSelector) experimentSelector.hidden = on;
    if (investPanel) investPanel.hidden = on;
    if (on) {
      const id = sceneId();
      if (gravityControls) gravityControls.hidden = id === "slingshot";
      if (elasticControls) elasticControls.hidden = id !== "slingshot";
      if (inclineControl) inclineControl.hidden = true;
    }
    canvas?.setAttribute(
      "aria-label",
      on
        ? `${sceneId()} scene showing stored potential energy`
        : "Object on a platform or spring with stored potential energy",
    );
    if (on && !visualPrefs.muted) setPotentialSceneAmbience(sceneId());
    else setPotentialSceneAmbience("");
  }

  function applyScenario(id) {
    applyScenarioDefaults(state, id);
    scenes.cave.local.hoist = 1;
    scenes.cave.local.compare = false;
    scenes.slingshot.local.release = 0;
    scenes.slingshot.local.fly = 0;
    scenes.dam.local.pin = null;
    lastAppliedScenario = id;
    renderExtras();
  }

  function paintScene(dt = 0.016) {
    const view = createPeView(canvas);
    lastView = view;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.cssW, view.cssH);
    const live = liveState(state);
    const goal = evaluateScenarioGoal(sceneId(), state);
    activeScene().draw(ctx, view, {
      live,
      dt,
      now: performance.now(),
      challengeText: CHALLENGE_TEXT[sceneId()],
      feedback: goal.feedback,
      ok: goal.ok,
      targetUs: 50,
    });
    if (visualPrefs.mode === "story") {
      drawPill(ctx, view.cssW / 2, view.cssH - 52, STORY_CAPTION[sceneId()], { dark: true, align: "center" });
    }
    const flying = Boolean(scenes.slingshot.local.release || scenes.slingshot.local.fly);
    syncPotentialSceneAudio(sceneId(), {
      live,
      playing: sceneId() === "dam" || flying || running,
    });
  }

  function paint() {
    if (illustrated()) {
      paintScene();
    } else {
      const scene = sceneForGravity({ planetId: "earth", backgroundsOn: true });
      renderScene(canvas, state, scene);
    }
    if (fbd) renderFbd(fbd, state);
    if (landscape) renderLandscape(landscape, state);
    syncInputs();
    syncReadouts();
    drawCharts();
  }

  function startSceneLoop() {
    if (sceneRaf) return;
    lastSceneStamp = 0;
    sceneRaf = requestAnimationFrame(sceneLoop);
  }

  function stopSceneLoop() {
    if (sceneRaf) cancelAnimationFrame(sceneRaf);
    sceneRaf = 0;
    lastSceneStamp = 0;
  }

  function sceneLoop(stamp) {
    if (!illustrated() || activeTab !== "lab") {
      sceneRaf = 0;
      return;
    }
    const dt = Math.min(0.05, lastSceneStamp ? (stamp - lastSceneStamp) / 1000 : 0.016);
    lastSceneStamp = stamp;
    if (!running) {
      if (sceneId() === "slingshot") {
        const result = scenes.slingshot.tick(dt);
        if (result && Number.isFinite(result.x)) {
          setX(state, Math.max(SLING_X_MIN, Math.min(SLING_X_MAX, result.x)));
          if (result.snapped) {
            syncInputs();
            syncReadouts();
          }
        }
      } else if (sceneId() === "dam") {
        scenes.dam.tick(dt);
      }
      paintScene(dt);
    }
    sceneRaf = requestAnimationFrame(sceneLoop);
  }

  function stopLoop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastStamp = 0;
    carry = 0;
    syncInputs();
  }

  function finishRun() {
    stopLoop();
    if (autoRecord) trials.record(trialSnapshot());
    paint();
  }

  function tick(stamp) {
    if (!running) return;
    if (!lastStamp) lastStamp = stamp;
    const realDt = Math.min(0.05, (stamp - lastStamp) / 1000);
    lastStamp = stamp;
    carry += realDt * playback;
    while (carry + 1e-12 >= DT) {
      const next = Math.min(state.time + DT, state.duration || SCAN_DURATION);
      stepTo(state, next);
      carry -= DT;
      if (state.done || state.time >= (state.duration || SCAN_DURATION) - 1e-12) {
        finishRun();
        return;
      }
    }
    paint();
    raf = requestAnimationFrame(tick);
  }

  function play() {
    if (running) return;
    unlockPotentialSceneAudio();
    if (state.done || state.time >= (state.duration || SCAN_DURATION) - 1e-9) state = resetState(state);
    running = true;
    lastStamp = 0;
    carry = 0;
    raf = requestAnimationFrame(tick);
    syncInputs();
  }

  function pause() {
    stopLoop();
    paint();
  }

  function onReset() {
    stopLoop();
    if (illustrated()) applyScenario(sceneId());
    else state = resetState(state);
    paint();
  }

  const download = bindDownload(root, {
    filename: "ap-physics-1-3-3-trials",
    getTable() {
      return {
        title: "AP Physics 1 — 3.3 Potential Energy",
        columns: ["Trial", "env", "m (kg)", "h (m)", "href (m)", "g (m/s²)", "Ug (J)", "k (N/m)", "x (m)", "Us (J)", "equal"],
        rows: trials.list().map((t) => [t.id, t.environment, t.mass, t.height, t.href, t.g, t.Ug, t.k, t.x, t.Us, t.equal ? "yes" : "no"]),
      };
    },
  });
  const unbindFullscreen = bindFullscreen(root.querySelector("#btn-fullscreen"));
  const unbindHud = bindSceneHudRedraw(paint);
  const unbindTutorial = bindTutorial(root, { simulationId: "3-3" });

  const onKey = (event) => {
    if (event.target.matches("input, textarea, select")) return;
    if (event.code === "Space") {
      event.preventDefault();
      if (running) pause();
      else play();
    }
  };

  bindLabTabs(root, (name) => {
    activeTab = name;
    if (name === "lab" && illustrated()) startSceneLoop();
    requestAnimationFrame(() => paint());
  });
  bindResetButtons(root, onReset);
  root.querySelector("#btn-play").addEventListener("click", play);
  root.querySelector("#btn-pause").addEventListener("click", pause);
  root.querySelector("#btn-step").addEventListener("click", () => {
    if (running) return;
    stepTo(state, Math.min(state.time + 0.1, state.duration || SCAN_DURATION));
    if (state.done && autoRecord) trials.record(trialSnapshot());
    paint();
  });
  root.querySelector("#btn-check").addEventListener("click", () => {
    if (challenge.state.active && challenge.state.spec) {
      challenge.markAttempt(evaluateChallenge(snapshot(state), challenge.state.spec));
    }
    if (autoRecord) trials.record(trialSnapshot());
  });
  root.querySelectorAll("[data-environment]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopLoop();
      invest = "off";
      const exp =
        btn.dataset.environment === "compare" ? "compare" : btn.dataset.environment === "elastic" ? "spring-x" : "mass-ug";
      applyExperiment(state, exp);
      paint();
    });
  });
  root.querySelectorAll("[data-gconfig]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setGravityConfig(state, btn.dataset.gconfig);
      paint();
    });
  });
  root.querySelectorAll("[data-experiment]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopLoop();
      invest = btn.dataset.experiment;
      applyExperiment(state, btn.dataset.experiment);
      paint();
    });
  });
  root.querySelectorAll("[data-invest]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopLoop();
      invest = btn.dataset.invest;
      if (invest !== "off") applyExperiment(state, invest);
      else paint();
    });
  });
  investValues?.addEventListener("click", (event) => {
    const mBtn = event.target.closest("[data-invest-m]");
    const hBtn = event.target.closest("[data-invest-h]");
    const xBtn = event.target.closest("[data-invest-x]");
    const kBtn = event.target.closest("[data-invest-k]");
    if (mBtn) {
      setMass(state, Number(mBtn.dataset.investM));
      paint();
    }
    if (hBtn) {
      setHeight(state, Number(hBtn.dataset.investH));
      paint();
    }
    if (xBtn) {
      setX(state, Number(xBtn.dataset.investX));
      paint();
    }
    if (kBtn) {
      setK(state, Number(kBtn.dataset.investK));
      paint();
    }
  });
  root.querySelectorAll("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playback = Number(btn.dataset.speed);
      syncInputs();
    });
  });
  massInput.addEventListener("change", () => {
    setMass(state, readNumber(massInput, state.mass), illustrated() ? massBoundsFor(sceneId()) : undefined);
    paint();
  });
  heightInput.addEventListener("change", () => {
    let next = readNumber(heightInput, state.height);
    if (illustrated() && sceneId() === "cave") {
      const view = lastView || createPeView(canvas);
      scenes.cave.resetHoist(view, snapCaveHeight(state.height));
      scenes.cave.local.hoist = 0;
      next = snapCaveHeight(next);
    }
    setHeight(state, next, illustrated() ? heightBoundsFor(sceneId()) : undefined);
    paint();
  });
  gInput.addEventListener("change", () => {
    setG(state, readNumber(gInput, state.g), illustrated() ? { min: 1, max: 25 } : undefined);
    paint();
  });
  hrefInput.addEventListener("change", () => {
    setHref(state, readNumber(hrefInput, state.href));
    paint();
  });
  kInput.addEventListener("change", () => {
    let next = readNumber(kInput, state.k);
    if (illustrated() && sceneId() === "slingshot") next = Math.max(SLING_K_MIN, next);
    setK(state, next);
    paint();
  });
  xInput.addEventListener("change", () => {
    let next = readNumber(xInput, state.x);
    if (illustrated() && sceneId() === "slingshot") next = Math.max(SLING_X_MIN, Math.min(SLING_X_MAX, next));
    setX(state, next);
    paint();
  });
  springMassInput.addEventListener("change", () => {
    setSpringMass(state, readNumber(springMassInput, state.springMass));
    paint();
  });
  inclineInput?.addEventListener("change", () => {
    setIncline(state, readNumber(inclineInput, state.inclineDeg));
    paint();
  });
  root.querySelector("#toggle-vectors").addEventListener("change", (event) => {
    state.showVectors = event.target.checked;
    paint();
  });
  root.querySelector("#auto-record").addEventListener("change", (event) => {
    autoRecord = event.target.checked;
  });
  root.querySelector("#btn-record").addEventListener("click", () => trials.record(trialSnapshot()));
  root.querySelector("#btn-clear").addEventListener("click", () => trials.clear());

  extras?.addEventListener("click", (event) => {
    const plat = event.target.closest("[data-cave-h]");
    const worldBtn = event.target.closest("[data-g-world]");
    const slingX = event.target.closest("[data-sling-x]");
    const damHref = event.target.closest("[data-dam-href]");
    const release = event.target.closest("#sling-release");
    const pin = event.target.closest("#dam-pin");
    if (plat) {
      const view = lastView || createPeView(canvas);
      scenes.cave.resetHoist(view, snapCaveHeight(state.height));
      scenes.cave.local.hoist = 0;
      setHeight(state, Number(plat.dataset.caveH), heightBoundsFor("cave"));
      paint();
    }
    if (worldBtn) {
      const world = G_WORLDS.find((item) => item.id === worldBtn.dataset.gWorld);
      if (world) setG(state, world.g, { min: 1, max: 25 });
      paint();
    }
    if (slingX) {
      setX(state, Math.max(SLING_X_MIN, Math.min(SLING_X_MAX, Number(slingX.dataset.slingX))));
      paint();
    }
    if (damHref) {
      const key = damHref.dataset.damHref;
      setHref(state, key === "surface" ? state.height : Number(key));
      paint();
    }
    if (release) {
      unlockPotentialSceneAudio();
      playPotentialSceneSound("twang");
      scenes.slingshot.startRelease(liveState(state));
      startSceneLoop();
      paint();
    }
    if (pin) {
      unlockPotentialSceneAudio();
      playPotentialSceneSound("splash");
      scenes.dam.pinConfig(liveState(state));
      paint();
    }
  });
  extras?.addEventListener("change", (event) => {
    if (event.target.id !== "cave-compare") return;
    scenes.cave.local.compare = event.target.checked;
    if (event.target.checked) {
      const h = snapCaveHeight(state.height);
      scenes.cave.local.hA = h === 8 ? 4 : 8;
    }
    paint();
  });

  function cssPoint(event) {
    return canvasLocalPoint(event, canvas);
  }

  function onPointerDown(event) {
    if (!illustrated() || running) return;
    const view = lastView || createPeView(canvas);
    const point = cssPoint(event);
    const hit = activeScene().hitTest(view, point.x, point.y, liveState(state));
    if (!hit) return;
    event.preventDefault();
    if (hit.type === "platform") {
      scenes.cave.resetHoist(view, snapCaveHeight(state.height));
      scenes.cave.local.hoist = 0;
      setHeight(state, hit.h, heightBoundsFor("cave"));
      paint();
      return;
    }
    drag = { type: hit.type };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  }

  function onPointerMove(event) {
    const view = lastView || createPeView(canvas);
    const point = cssPoint(event);
    if (!drag) {
      if (!illustrated() || running) {
        canvas.style.cursor = "";
        return;
      }
      const hit = activeScene().hitTest(view, point.x, point.y, liveState(state));
      canvas.style.cursor = hit ? "grab" : "default";
      return;
    }
    if (drag.type === "href") {
      setHref(state, activeScene().hrefFromY(view, point.y));
      paintScene();
      syncInputs();
      syncReadouts();
    } else if (drag.type === "pouch") {
      setX(state, Math.max(SLING_X_MIN, Math.min(SLING_X_MAX, scenes.slingshot.pxToX(point.x, view))));
      paintScene();
      syncInputs();
      syncReadouts();
    } else if (drag.type === "parcel") {
      setHeight(state, scenes.dam.heightFromY(view, point.y), heightBoundsFor("dam"));
      paintScene();
      syncInputs();
      syncReadouts();
    }
  }

  function onPointerUp() {
    if (!drag) return;
    drag = null;
    canvas.style.cursor = "default";
    paint();
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  function applyVisualMode(prefs) {
    unlockPotentialSceneAudio();
    setPotentialSceneMuted(prefs.muted);
    setPotentialSceneVolume(prefs.volume);
    const nextId = illustrated() ? sceneId() : "classic";
    if (nextId !== lastAppliedScenario) {
      stopLoop();
      if (illustrated()) applyScenario(sceneId());
      else {
        applyExperiment(state, "mass-ug");
        lastAppliedScenario = "classic";
        renderExtras();
        syncPotentialSceneAudio("", { playing: false });
      }
    }
    if (illustrated()) startSceneLoop();
    else {
      stopSceneLoop();
      syncPotentialSceneAudio("", { playing: false });
    }
    paint();
  }

  bindVisualModeBar(root, { prefs: visualPrefs, onChange: applyVisualMode });
  if (illustrated()) applyScenario(sceneId());
  else {
    lastAppliedScenario = "classic";
    renderExtras();
  }

  window.addEventListener("keydown", onKey);
  window.addEventListener("pointerdown", () => unlockPotentialSceneAudio(), { once: true });
  const onResize = () => paint();
  window.addEventListener("resize", onResize);
  if (illustrated()) startSceneLoop();
  paint();

  return () => {
    stopLoop();
    stopSceneLoop();
    hushPotentialSceneAudio();
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    unbindFullscreen();
    unbindHud();
    unbindTutorial();
  };
}
