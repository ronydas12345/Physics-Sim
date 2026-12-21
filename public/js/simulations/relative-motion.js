import {
  AXIS_PAD,
  DIAGRAM_DT as CLASSIC_DT,
  DT as CLASSIC_STEP,
  FRAMES as CLASSIC_FRAMES,
  PRESETS as CLASSIC_PRESETS,
  createState as createClassicState,
  formatSigned as formatClassicSigned,
  formatUnsigned as formatClassicUnsigned,
  historyInFrame as classicHistory,
  meetingForecast,
  motionDiagramSamples as classicDots,
  reset as resetClassic,
  snapshot as classicSnapshot,
  stepTo as stepClassic,
  teacherReport as classicTeacher,
  viewInFrame,
} from "/lib/relative1d.js";
import {
  AIRPORT_PRESETS,
  DIAGRAM_DT,
  DOCKING_PRESETS,
  DT,
  FERRY_PRESETS,
  PLAYBACK_SPEEDS,
  RIVER_WIDTH,
  RIVER_Y_MAX,
  RIVER_Y_MIN,
  applyParams,
  crabAngleDeg,
  createState,
  dataTableRows,
  evaluateChallenge,
  extraHistory,
  formatSigned,
  formatUnsigned,
  framesFor,
  generateChallenge,
  historyInFrame,
  motionDiagramSamples,
  reset as resetScene,
  seekTo,
  setFrame,
  snapshot,
  stepTo,
  teacherReport,
} from "/lib/relative-motion.js";
import { challengeQuestionKey, createArenaScoreboard } from "/lib/challenge-scoreboard.js";
import { renderTimeSeries, renderXYScatter, timeAtPointer } from "../graphs.js";
import {
  bindCameraMode,
  bindChallenge,
  bindDownload,
  bindFullscreen,
  bindSceneHudRedraw,
  bindIdentityToggle,
  bindLabTabs,
  bindResetButtons,
  bindTeacher,
  createTrialBook,
} from "../platform/lab-kit.js";
import { bindTutorial } from "../platform/tutorial.js";
import { themeCanvas } from "../platform/theme.js";
import { CAMERA, cameraRange } from "/lib/camera.js";
import { bindSimEvents, createLabBus } from "../shared/lab-events.js";
import { bindVnLab } from "../visual-novel/renderer/vn-lab.js";
import { relativeMotionBriefingStory } from "../visual-novel/stories/relative-motion/briefing.js";
import {
  hushRelativeSceneAudio,
  playRelativeSceneSound,
  setRelativeSceneAmbience,
  setRelativeSceneMuted,
  setRelativeSceneVolume,
  syncRelativeSceneLoop,
  unlockRelativeSceneAudio,
} from "../scenarios-relative/audio.js";
import { airportApparentRange, airportView, createAirportScene } from "../scenarios-relative/airport.js";
import { createDockingScene, dockingView } from "../scenarios-relative/docking.js";
import { createFerryScene, ferryView } from "../scenarios-relative/ferry.js";
import { bindVisualModeBar, loadVisualPrefs, saveVisualPrefs, visualModeMarkup } from "../scenarios-relative/visual-mode.js";

function worldToX(world, view) {
  return view.originX + world * view.scale;
}

function xToWorld(px, view) {
  return (px - view.originX) / view.scale;
}

function createClassicView(canvas, viewState, cameraOpts = {}) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const pad = { l: 36, r: 36, t: 40, b: 36 };
  const range = cameraRange([viewState.xA, viewState.xB], {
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
  return { cssW, cssH, dpr, pad, scale, originX, min, max };
}

function drawArrow(ctx, x1, y1, x2, y2, color) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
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

function fillSky(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#d7ebf7");
  sky.addColorStop(1, "#f4efe6");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
}

function drawAxis(ctx, view, y) {
  const theme = themeCanvas();
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(view.pad.l, y);
  ctx.lineTo(view.cssW - view.pad.r, y);
  ctx.stroke();
  drawArrow(ctx, view.originX, y, view.cssW - view.pad.r, y, "#1c6b73");
  ctx.fillStyle = theme.muted;
  ctx.font = "600 12px Figtree, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("positive →", view.cssW - 18, y - 16);
  ctx.textAlign = "left";
  ctx.fillText("← negative", 18, y - 16);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = "12px IBM Plex Mono, monospace";
  const step = view.max - view.min > 60 ? 10 : 5;
  for (let world = Math.floor(view.min); world <= Math.ceil(view.max); world += 1) {
    const x = worldToX(world, view);
    const major = world % step === 0;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - (major ? 10 : 5));
    ctx.lineTo(x, y + (major ? 10 : 5));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = theme.ink;
      ctx.fillText(String(world), x, y + 12);
    }
  }
}

function drawBody(ctx, x, y, color, label) {
  ctx.beginPath();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = color;
  ctx.strokeStyle = "#1b2430";
  ctx.lineWidth = 2;
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "700 12px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);
}

function renderClassicTrack(canvas, state, cameraOpts, labels = {}) {
  const viewWorld = viewInFrame(state, state.frame);
  const view = createClassicView(canvas, viewWorld, cameraOpts);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.cssW, view.cssH);
  fillSky(ctx, view.cssW, view.cssH);
  const frameLabel = labels.frame ?? CLASSIC_FRAMES.find((f) => f.id === state.frame)?.label ?? "Ground";
  const tagA = labels.a ?? "A";
  const tagB = labels.b ?? "B";
  const relName = labels.rel ?? "v_A/B";
  ctx.fillStyle = "#1b2430";
  ctx.font = "700 16px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`Viewing from ${frameLabel} · t = ${state.time.toFixed(2)} s`, view.cssW / 2, 8);
  const yA = view.cssH * 0.42;
  const yB = view.cssH * 0.68;
  drawAxis(ctx, view, (yA + yB) / 2);
  const xA = worldToX(viewWorld.xA, view);
  const xB = worldToX(viewWorld.xB, view);
  if (Math.abs(viewWorld.vA) > 0.05) {
    drawArrow(ctx, xA, yA - 28, xA + Math.max(-70, Math.min(70, viewWorld.vA * 8)), yA - 28, "#c45c26");
  }
  if (Math.abs(viewWorld.vB) > 0.05) {
    drawArrow(ctx, xB, yB + 28, xB + Math.max(-70, Math.min(70, viewWorld.vB * 8)), yB + 28, "#1c6b73");
  }
  drawBody(ctx, xA, yA, "#c45c26", tagA);
  drawBody(ctx, xB, yB, "#1c6b73", tagB);
  const vAB = (labels.vRel != null ? labels.vRel : state.vA - state.vB);
  const midY = (yA + yB) / 2;
  const midX = (xA + xB) / 2;
  ctx.fillStyle = "#7a3e08";
  ctx.font = "700 12px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  if (Math.abs(vAB) > 0.05) {
    const dir = vAB > 0 ? 1 : -1;
    const span = Math.max(48, Math.min(90, Math.abs(xB - xA) * 0.35));
    drawArrow(ctx, midX - dir * span, midY, midX + dir * span, midY, "#7a3e08");
    ctx.fillText(`${relName} = ${formatClassicSigned(vAB, "m/s")}`, midX, midY - 8);
  } else {
    ctx.fillText(`${relName} = 0`, view.cssW / 2, midY - 8);
  }
  return view;
}

function renderClassicDiagram(canvas, state, cameraOpts) {
  const viewWorld = viewInFrame(state, state.frame);
  const view = createClassicView(canvas, viewWorld, cameraOpts);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.cssW, view.cssH);
  ctx.fillStyle = themeCanvas().fill;
  ctx.fillRect(0, 0, view.cssW, view.cssH);
  const yA = view.cssH * 0.38;
  const yB = view.cssH * 0.72;
  drawAxis(ctx, view, (yA + yB) / 2);
  const dots = classicDots(state, CLASSIC_DT).map((d) => ({
    ...d,
    ...viewInFrame(d, state.frame),
  }));
  function paintRow(keyX, y, color) {
    dots.forEach((dot, i) => {
      const x = worldToX(dot[keyX], view);
      const last = i === dots.length - 1;
      ctx.fillStyle = last ? "#c45c26" : color;
      ctx.beginPath();
      ctx.arc(x, y, last ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  paintRow("xA", yA, "#c45c26");
  paintRow("xB", yB, "#1c6b73");
}

function sceneFbdLabels(state) {
  const frames = framesFor(state.scenario);
  const frame = frames.find((item) => item.id === state.frame)?.label ?? state.frame;
  if (state.scenario === "docking") {
    return { a: "C", b: "S", rel: "v_CS", frame, vRel: snapshot(state).vCS };
  }
  return { a: "P", b: "W", rel: "v_PG", frame, vRel: snapshot(state).vPG };
}

function sceneAsClassicBodies(state) {
  const snap = snapshot(state);
  return {
    xA: snap.position,
    vA: snap.velocity,
    xB: snap.extraPosition,
    vB: snap.extraVelocity,
    time: state.time,
    frame: "ground",
    duration: state.duration,
  };
}

function renderFerryFbd(canvas, state) {
  const snap = snapshot(state);
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fillSky(ctx, cssW, cssH);
  const pad = { l: 52, r: 36, t: 44, b: 36 };
  const o = snap.observer;
  const west = 0 - o.vx * state.time;
  const east = RIVER_WIDTH - o.vx * state.time;
  const yLo = RIVER_Y_MIN - o.vy * state.time;
  const yHi = RIVER_Y_MAX - o.vy * state.time;
  const xMin = Math.min(west, east, snap.position) - 8;
  const xMax = Math.max(west, east, snap.position) + 8;
  const yMin = Math.min(yLo, yHi, snap.positionY) - 6;
  const yMax = Math.max(yLo, yHi, snap.positionY) + 6;
  const plotW = cssW - pad.l - pad.r;
  const plotH = cssH - pad.t - pad.b;
  const sx = plotW / Math.max(xMax - xMin, 1);
  const sy = plotH / Math.max(yMax - yMin, 1);
  const toX = (x) => pad.l + (x - xMin) * sx;
  const toY = (y) => pad.t + (y - yMin) * sy;
  ctx.fillStyle = "rgba(125, 211, 252, 0.35)";
  ctx.fillRect(toX(west), toY(yLo), toX(east) - toX(west), toY(yHi) - toY(yLo));
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(toX(west) - 10, toY(yLo), 10, toY(yHi) - toY(yLo));
  ctx.fillRect(toX(east), toY(yLo), 10, toY(yHi) - toY(yLo));
  const bx = toX(snap.position);
  const by = toY(snap.positionY);
  const w = snap.world;
  const scale = 10;
  drawArrow(ctx, bx, by, bx + w.vBWx * scale, by + w.vBWy * scale, "#0d9488");
  drawArrow(ctx, bx + w.vBWx * scale, by + w.vBWy * scale, bx + w.vBSx * scale, by + w.vBSy * scale, "#d97706");
  drawArrow(ctx, bx, by, bx + w.vBSx * scale, by + w.vBSy * scale, "#dc2626");
  ctx.beginPath();
  ctx.fillStyle = "#c45c26";
  ctx.strokeStyle = "#181c22";
  ctx.lineWidth = 2;
  ctx.moveTo(bx + 14, by);
  ctx.lineTo(bx - 10, by - 9);
  ctx.lineTo(bx - 10, by + 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const frameLabel = framesFor("ferry").find((item) => item.id === state.frame)?.label ?? "Shore";
  ctx.fillStyle = "#1b2430";
  ctx.font = "700 16px Figtree, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`Classic / FBD · ${frameLabel} · t = ${state.time.toFixed(2)} s`, cssW / 2, 8);
  ctx.font = "700 12px IBM Plex Mono, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`v_BS = (${w.vBSx.toFixed(1)}, ${w.vBSy.toFixed(1)}) m/s`, 16, cssH - 18);
  return { cssW, cssH, dpr, scale: sx, originX: pad.l - xMin * sx };
}

function overlayDockingFbd(canvas, state, view) {
  if (!view) return;
  const snap = snapshot(state);
  const w = snap.world;
  if (w?.xCM == null) return;
  const ctx = canvas.getContext("2d");
  const x = worldToX(w.xCM + snap.shift.x, view);
  const y = view.cssH * 0.55;
  ctx.save();
  ctx.fillStyle = w.docked ? "#059669" : "#6d28d9";
  ctx.beginPath();
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x + 8, y);
  ctx.lineTo(x, y + 8);
  ctx.lineTo(x - 8, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#1b2430";
  ctx.font = "700 11px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(w.docked ? "CM · capture" : "CM", x, y - 10);
  if (w.docked) {
    ctx.fillStyle = "rgba(74, 222, 128, 0.95)";
    ctx.beginPath();
    ctx.arc(x, y - 28, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderClassicScene(canvas, state, cameraOpts) {
  if (state.scenario === "ferry") return renderFerryFbd(canvas, state);
  const labels = sceneFbdLabels(state);
  const view = renderClassicTrack(canvas, sceneAsClassicBodies(state), cameraOpts, labels);
  if (state.scenario === "docking") overlayDockingFbd(canvas, state, view);
  return view;
}

function renderSceneDiagram(canvas, state) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = themeCanvas().fill;
  ctx.fillRect(0, 0, cssW, cssH);
  const dots = motionDiagramSamples(state, DIAGRAM_DT);
  const xs = dots.flatMap((d) => [d.position, d.extraPosition]);
  const lo = Math.min(-4, ...xs) - 2;
  const hi = Math.max(4, ...xs) + 2;
  const pad = 36;
  const scale = (cssW - pad * 2) / Math.max(hi - lo, 1);
  const origin = pad + (0 - lo) * scale;
  const y1 = cssH * 0.38;
  const y2 = cssH * 0.7;
  ctx.strokeStyle = themeCanvas().line;
  ctx.beginPath();
  ctx.moveTo(pad, (y1 + y2) / 2);
  ctx.lineTo(cssW - pad, (y1 + y2) / 2);
  ctx.stroke();
  dots.forEach((dot, i) => {
    const last = i === dots.length - 1;
    ctx.fillStyle = last ? "#c45c26" : "#fdba74";
    ctx.beginPath();
    ctx.arc(origin + dot.position * scale, y1, last ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = last ? "#2563eb" : "#93c5fd";
    ctx.beginPath();
    ctx.arc(origin + dot.extraPosition * scale, y2, last ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = themeCanvas().muted;
  ctx.font = "600 12px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Primary  ·  Δt = ${DIAGRAM_DT.toFixed(2)} s`, pad, 14);
  ctx.fillText("Secondary", pad, cssH - 10);
}

export function mountRelativeMotion(root) {
  const canvas = root.querySelector("#axis-canvas");
  const diagram = root.querySelector("#diagram-canvas");
  const graphXt = root.querySelector("#graph-xt");
  const graphVt = root.querySelector("#graph-vt");
  const graphAt = root.querySelector("#graph-at");
  const graphRange = root.querySelector("#graph-range");
  const graphHeight = root.querySelector("#graph-height");
  const trialBody = root.querySelector("#trial-body");
  const tableBody = root.querySelector("#data-table-body");
  const stage = root.querySelector(".relative-stage");
  const visualHost = root.querySelector("#visual-mode-host");
  const visualPrefs = loadVisualPrefs();
  try {
    const qs = new URLSearchParams(window.location.search);
    const qScene = qs.get("scenario");
    if (qScene === "airport" || qScene === "ferry" || qScene === "docking") {
      visualPrefs.mode = "scenario";
      visualPrefs.scenario = qScene;
      saveVisualPrefs(visualPrefs);
    }
    if (qs.get("mode") === "classic") visualPrefs.mode = "classic";
  } catch {
    /* ignore */
  }
  if (visualHost) visualHost.innerHTML = visualModeMarkup(visualPrefs);
  setRelativeSceneMuted(visualPrefs.muted);
  setRelativeSceneVolume(visualPrefs.volume);

  const scenes = {
    airport: createAirportScene(),
    ferry: createFerryScene(),
    docking: createDockingScene(),
  };

  let sceneState = createState({ scenario: visualPrefs.scenario === "classic" ? "airport" : visualPrefs.scenario });
  let classicState = createClassicState();
  let running = false;
  let raf = 0;
  let lastStamp = 0;
  let carry = 0;
  let playback = 1;
  let autoRecord = false;
  let activeTab = "lab";
  let view = null;
  let lastLabVisualMode = visualPrefs.mode === "classic" ? "classic" : "scenario";
  let challengeLevel = 1;
  let showDiagram = true;
  let paintVisual = () => {};
  const labBus = createLabBus();
  const scoreboard = createArenaScoreboard();

  const xAInput = root.querySelector("#xa-input");
  const vAInput = root.querySelector("#va-input");
  const xBInput = root.querySelector("#xb-input");
  const vBInput = root.querySelector("#vb-input");
  const tInput = root.querySelector("#duration-input");
  const vpwInput = root.querySelector("#vpw-input");
  const vwgInput = root.querySelector("#vwg-input");
  const xp0Input = root.querySelector("#xp0-input");
  const vbwInput = root.querySelector("#vbw-input");
  const headingInput = root.querySelector("#heading-input");
  const vwsInput = root.querySelector("#vws-input");
  const vcgxInput = root.querySelector("#vcgx-input");
  const vcgyInput = root.querySelector("#vcgy-input");
  const vsgxInput = root.querySelector("#vsgx-input");
  const vsgyInput = root.querySelector("#vsgy-input");
  const xc0Input = root.querySelector("#xc0-input");
  const yc0Input = root.querySelector("#yc0-input");
  const xStationInput = root.querySelector("#xstation-input");
  const ys0Input = root.querySelector("#ys0-input");
  const mcInput = root.querySelector("#mc-input");
  const msInput = root.querySelector("#ms-input");
  const collisionToggle = root.querySelector("#toggle-collision");
  const xs0Input = root.querySelector("#xs0-input");
  const vogInput = root.querySelector("#vog-input");
  const xf0Input = root.querySelector("#xf0-input");
  const yf0Input = root.querySelector("#yf0-input");
  const scrubber = root.querySelector("#time-scrubber");

  const trials = createTrialBook({
    columns: 8,
    renderRow: (t) => `<tr>
      <td>${t.id}</td>
      <td>${t.scene || t.frame}</td>
      <td>${t.frame}</td>
      <td>${formatUnsigned(t.time, "s")}</td>
      <td>${formatSigned(t.position ?? t.xA, "m")}</td>
      <td>${formatSigned(t.velocity ?? t.vA, "m/s")}</td>
      <td>${formatSigned(t.acceleration ?? 0, "m/s²")}</td>
      <td>${formatSigned(t.rel ?? t.vAB, "m/s")}</td>
    </tr>`,
    onChange() {
      trials.render(trialBody);
      drawCharts();
      download.sync();
    },
  });

  function illustrated() {
    const mode = visualPrefs.mode === "classic" || visualPrefs.mode === "story" || visualPrefs.mode === "scenario"
      ? visualPrefs.mode
      : lastLabVisualMode;
    if (mode === "classic") return false;
    return true;
  }

  let challengeSpec = null;

  function usingScene() {
    return illustrated() || Boolean(challengeSpec?.scenario);
  }

  function sceneId() {
    if (visualPrefs.mode === "story") return visualPrefs.scenario || "airport";
    return visualPrefs.scenario || "airport";
  }

  function physicsScenario() {
    return usingScene() ? sceneState.scenario : sceneId();
  }

  function activeEngineTime() {
    return usingScene() ? sceneState.time : classicState.time;
  }

  function activeDuration() {
    return usingScene() ? sceneState.duration : classicState.duration;
  }

  function trialSnapshot() {
    if (!usingScene()) return classicSnapshot(classicState);
    const snap = snapshot(sceneState);
    return {
      scene: sceneState.scenario,
      frame: sceneState.frame,
      time: snap.time,
      position: snap.position,
      velocity: snap.velocity,
      acceleration: 0,
      rel: snap.vPG ?? snap.vCS ?? snap.world?.vBSx ?? snap.velocity,
      vPG: snap.vPG,
      vCS: snap.vCS,
      tCross: snap.tCross,
      yLand: snap.yLand,
      tDock: snap.tDock,
      headingDeg: sceneState.headingDeg,
    };
  }

  function drawLiveGraphs() {
    if (activeTab !== "lab") return;
    if (usingScene()) {
      const history = historyInFrame(sceneState);
      const extra = extraHistory(sceneState);
      renderTimeSeries(graphXt, history, {
        yKey: "position",
        color: "#c45c26",
        xLabel: "Time (s)",
        yLabel: "x in this frame (m)",
        duration: sceneState.duration,
        now: sceneState.time,
        extraHistory: extra,
        extraColor: "#2563eb",
        extraLabel: "B",
      });
      renderTimeSeries(graphVt, history, {
        yKey: "velocity",
        color: "#0d9488",
        xLabel: "Time (s)",
        yLabel: "v in this frame (m/s)",
        duration: sceneState.duration,
        now: sceneState.time,
        extraHistory: extra,
        extraColor: "#2563eb",
        extraLabel: "B",
      });
      renderTimeSeries(graphAt, history, {
        yKey: "acceleration",
        color: "#b45309",
        xLabel: "Time (s)",
        yLabel: "a (m/s²)",
        duration: sceneState.duration,
        now: sceneState.time,
      });
      return;
    }
    const history = classicHistory(classicState, classicState.frame).map((row) => ({
      time: row.time,
      position: row.xA,
      velocity: row.vA,
      acceleration: 0,
      extraPosition: row.xB,
      extraVelocity: row.vB,
    }));
    const extra = history.map((row) => ({ time: row.time, position: row.extraPosition, velocity: row.extraVelocity, acceleration: 0 }));
    renderTimeSeries(graphXt, history, {
      yKey: "position",
      color: "#c45c26",
      xLabel: "Time (s)",
      yLabel: "x in this frame (m)",
      duration: classicState.duration,
      now: classicState.time,
      extraHistory: extra,
      extraColor: "#1c6b73",
      extraLabel: "B",
    });
    renderTimeSeries(graphVt, history, {
      yKey: "velocity",
      color: "#0d9488",
      xLabel: "Time (s)",
      yLabel: "v in this frame (m/s)",
      duration: classicState.duration,
      now: classicState.time,
      extraHistory: extra,
      extraColor: "#1c6b73",
      extraLabel: "B",
    });
    renderTimeSeries(graphAt, history, {
      yKey: "acceleration",
      color: "#b45309",
      xLabel: "Time (s)",
      yLabel: "a (m/s²)",
      duration: classicState.duration,
      now: classicState.time,
    });
  }

  let identityOn = () => false;

  function drawCharts() {
    if (activeTab !== "lab") return;
    const list = trials.list();
    renderXYScatter(graphRange, list, {
      xKey: usingScene() ? "velocity" : "vAB",
      yKey: usingScene() ? "position" : "xAB",
      xLabel: usingScene() ? "v in frame (m/s)" : "v_A/B (m/s)",
      yLabel: usingScene() ? "x in frame (m)" : "x_A/B (m)",
      color: "#c45c26",
      fitYName: "x",
      fitXName: "v",
    });
    renderXYScatter(graphHeight, list, {
      xKey: "time",
      yKey: usingScene() ? "position" : "separation",
      xLabel: "Time (s)",
      yLabel: usingScene() ? "x (m)" : "Separation (m)",
      color: "#1c6b73",
      fitYName: "x",
      fitXName: "t",
      identity: identityOn() && usingScene()
        ? {
            yOfX: (t) => {
              const snap = snapshot(sceneState);
              return snap.position - snap.velocity * sceneState.time + snap.velocity * t;
            },
            label: "x = x₀ + v t",
            xMin: 0,
            xMax: sceneState.duration,
          }
        : null,
    });
    drawLiveGraphs();
  }

  const teacher = bindTeacher(root, (on, line) => {
    if (!on) {
      line.hidden = true;
      return;
    }
    line.hidden = false;
    line.textContent = usingScene() ? teacherReport(sceneState) : classicTeacher(classicState);
  });
  identityOn = bindIdentityToggle(root, () => drawCharts());

  function describeCard(host, spec) {
    host.querySelector("#challenge-q").textContent = spec.prompt;
    host.querySelector("#challenge-givens").innerHTML = spec.givens
      .map((row) => `<div><dt>${row.label}</dt><dd>${row.value}</dd></div>`)
      .join("");
    host.querySelector("#challenge-goal").textContent = `Target: ${spec.goalLabel}`;
    host.querySelector("#challenge-unknown").textContent = `Find ${spec.unknownLabel}.`;
  }

  function describeFeedback(host, challengeState) {
    const feedback = host.querySelector("#challenge-feedback");
    const reveal = host.querySelector("#btn-reveal");
    if (!challengeState.spec || !challengeState.attempted) {
      feedback.className = "feedback";
      feedback.textContent = "Switch the observer if it helps, then check. The world motion does not change.";
      reveal.disabled = true;
      return;
    }
    const result = challengeState.last;
    feedback.className = `feedback ${result.ok ? "hit" : "miss"}`;
    const bits = [];
    if (result.vPG != null) bits.push(`v_PG = ${formatSigned(result.vPG, "m/s")}`);
    if (result.slope != null) bits.push(`slope = ${formatSigned(result.slope, "m/s")}`);
    if (result.vCS != null) bits.push(`v_CS = ${formatSigned(result.vCS, "m/s")}`);
    if (result.vAB != null) bits.push(`v_A/B = ${formatClassicSigned(result.vAB, "m/s")}`);
    if (result.time != null) bits.push(`t = ${formatUnsigned(result.time, "s")}`);
    if (result.drift != null) bits.push(`Δy = ${formatSigned(result.drift, "m")}`);
    let text = `Yours: ${bits.join(", ") || "see live panel"}. `;
    text += result.ok ? "The frame description matches." : "Subtract the observer’s ground velocity, then add along the chain.";
    if (challengeState.revealed) text += ` Hint: ${challengeState.spec.solutionHint}`;
    feedback.textContent = text;
    reveal.disabled = false;
  }

  function applyClassic(params) {
    stopLoop();
    classicState = createClassicState({ ...params, frame: params.frame ?? classicState.frame });
    paint();
  }

  function applyScene(params) {
    stopLoop();
    sceneState = applyParams(sceneState, params);
    paint();
  }

  const challenge = bindChallenge(root, {
    generate: () =>
      illustrated()
        ? generateChallenge(challengeLevel, Math.random, { scenario: sceneId() })
        : generateChallenge(challengeLevel),
    apply(spec) {
      challengeSpec = spec;
      if (!spec) {
        scoreboard.reset();
        syncStage();
        paint();
        return;
      }
      if (spec.scenario) {
        applyScene({ ...spec.params, scenario: spec.scenario, frame: spec.frame });
        syncStage();
      } else {
        applyClassic({ ...spec.params, frame: "ground" });
      }
    },
    describeCard,
    describeFeedback,
    onQuestion(spec) {
      scoreboard.beginQuestion(challengeQuestionKey(spec, String(Date.now())));
    },
    onGrade(ok) {
      scoreboard.grade(ok);
      playRelativeSceneSound(ok ? "grade-ok" : "grade-miss");
      paint();
    },
  });

  function paintFrameBar() {
    const frames = usingScene() ? framesFor(sceneState.scenario) : CLASSIC_FRAMES;
    const current = usingScene() ? sceneState.frame : classicState.frame;
    root.querySelectorAll("[data-frame-slot]").forEach((btn, i) => {
      const spec = frames[i];
      if (!spec) {
        btn.hidden = true;
        return;
      }
      btn.hidden = false;
      btn.dataset.frame = spec.id;
      btn.textContent = spec.label;
      btn.classList.toggle("active", spec.id === current);
    });
  }

  function syncControlsVisibility() {
    const sceneOn = usingScene();
    const id = physicsScenario();
    root.querySelector("#classic-controls")?.toggleAttribute("hidden", sceneOn);
    root.querySelector("#classic-camera")?.toggleAttribute("hidden", sceneOn && id !== "airport");
    root.querySelector("#airport-controls")?.toggleAttribute("hidden", !sceneOn || id !== "airport");
    root.querySelector("#ferry-controls")?.toggleAttribute("hidden", !sceneOn || id !== "ferry");
    root.querySelector("#docking-controls")?.toggleAttribute("hidden", !sceneOn || id !== "docking");
    root.querySelectorAll(".classic-only").forEach((el) => {
      el.hidden = sceneOn;
    });
    root.querySelector("#challenge-tiers")?.toggleAttribute("hidden", illustrated());
    const scenePresets = new Set([
      ...AIRPORT_PRESETS.map((p) => p.id),
      ...FERRY_PRESETS.map((p) => p.id),
      ...DOCKING_PRESETS.map((p) => p.id),
    ]);
    root.querySelectorAll("[data-preset]").forEach((btn) => {
      const idPreset = btn.dataset.preset;
      if (btn.classList.contains("classic-only")) return;
      if (CLASSIC_PRESETS.some((p) => p.id === idPreset)) return;
      const airport = AIRPORT_PRESETS.some((p) => p.id === idPreset);
      const ferry = FERRY_PRESETS.some((p) => p.id === idPreset);
      const dock = DOCKING_PRESETS.some((p) => p.id === idPreset);
      btn.hidden = !sceneOn || (airport && id !== "airport") || (ferry && id !== "ferry") || (dock && id !== "docking");
      void scenePresets;
    });
  }

  function syncStage() {
    const on = illustrated() && activeTab === "lab";
    const fbd = usingScene() && !illustrated();
    stage?.classList.toggle("scenario-stage", on);
    canvas?.setAttribute(
      "aria-label",
      on
        ? `${sceneId()} reference-frame scene`
        : fbd
          ? `Classic FBD ${sceneState.scenario}`
          : "Objects A and B on a one-dimensional axis",
    );
    if (on && sceneState.scenario !== sceneId() && !challengeSpec?.scenario) {
      sceneState = createState({ scenario: sceneId(), duration: sceneState.duration });
    }
    if (on && !visualPrefs.muted) setRelativeSceneAmbience(sceneId());
    else setRelativeSceneAmbience("");
    syncControlsVisibility();
    paintFrameBar();
  }

  function paintTable() {
    if (!tableBody) return;
    if (!usingScene()) {
      const rows = classicDots(classicState, CLASSIC_DT).map((row) => ({
        ...viewInFrame({ ...classicState, ...row }, classicState.frame),
        time: row.time,
      }));
      tableBody.innerHTML = rows
        .map((row) => {
          const on = Math.abs(row.time - classicState.time) < CLASSIC_DT / 2;
          return `<tr data-t="${row.time}" class="${on ? "is-now" : ""}">
            <td>${row.time.toFixed(2)}</td>
            <td>${row.xA.toFixed(2)}</td>
            <td>${row.vA.toFixed(2)}</td>
            <td>0.00</td>
          </tr>`;
        })
        .join("");
      return;
    }
    const rows = dataTableRows(sceneState, DIAGRAM_DT);
    tableBody.innerHTML = rows
      .map((row) => {
        const on = Math.abs(row.t - sceneState.time) < DIAGRAM_DT / 2;
        return `<tr data-t="${row.t}" class="${on ? "is-now" : ""}">
          <td>${row.t.toFixed(2)}</td>
          <td>${row.x.toFixed(2)}</td>
          <td>${row.v.toFixed(2)}</td>
          <td>${row.a.toFixed(2)}</td>
        </tr>`;
      })
      .join("");
  }

  function paintReadouts() {
    if (usingScene()) {
      const snap = snapshot(sceneState);
      const frames = framesFor(sceneState.scenario);
      const label = frames.find((f) => f.id === sceneState.frame)?.label ?? sceneState.frame;
      root.querySelector("#read-frame").textContent = label;
      root.querySelector("#read-t").textContent = formatUnsigned(snap.time, "s");
      root.querySelector("#read-x").textContent = formatSigned(snap.position, "m");
      root.querySelector("#read-v").textContent = formatSigned(snap.velocity, "m/s");
      root.querySelector("#read-a").textContent = formatSigned(0, "m/s²");
      const rel =
        sceneState.scenario === "airport"
          ? snap.vPG
          : sceneState.scenario === "docking"
            ? snap.world.vCSx
            : snap.world.vBSx;
      root.querySelector("#read-rel").textContent = formatSigned(rel, "m/s");
      const relLabel = root.querySelector("#read-rel-label");
      if (relLabel) {
        relLabel.innerHTML =
          sceneState.scenario === "ferry"
            ? "v<sub>BS</sub> = v<sub>BW</sub> + v<sub>WS</sub>"
            : sceneState.scenario === "docking"
              ? "v<sub>CS</sub> = v<sub>CG</sub> − v<sub>SG</sub>"
              : "v<sub>PG</sub> = v<sub>PW</sub> + v<sub>WG</sub>";
      }
      root.querySelector("#read-extra").textContent = formatSigned(snap.extraVelocity, "m/s");
      root.querySelector("#read-meet").textContent =
        sceneState.scenario === "docking" && snap.docked
          ? "Capture light on · both share v_CM"
          : sceneState.scenario === "docking" && sceneState.allowCollision
            ? `v_CM ${formatSigned(snap.vCM ?? 0, "m/s")} · collision armed`
            : "Δt unchanged · a_rel = 0";
      const note = root.querySelector("#frame-note");
      note.textContent =
        sceneState.frame === "ground" || sceneState.frame === "shore" || sceneState.frame === "inertial"
          ? "Observer velocity is zero. Screen shift is zero until you pick a moving frame."
          : `Observer velocity ${formatSigned(snap.observer.vx, "m/s")}. Apparent v = v_ground − v_O.`;
      return;
    }
    const snap = classicSnapshot(classicState);
    const shown = viewInFrame(classicState, classicState.frame);
    const frameLabel = CLASSIC_FRAMES.find((f) => f.id === classicState.frame)?.label ?? "Ground";
    root.querySelector("#read-frame").textContent = frameLabel;
    root.querySelector("#read-t").textContent = formatClassicUnsigned(snap.time, "s");
    root.querySelector("#read-x").textContent = formatClassicSigned(shown.xA, "m");
    root.querySelector("#read-v").textContent = formatClassicSigned(shown.vA, "m/s");
    root.querySelector("#read-a").textContent = formatClassicSigned(0, "m/s²");
    root.querySelector("#read-rel").textContent = formatClassicSigned(snap.vAB, "m/s");
    const relLabel = root.querySelector("#read-rel-label");
    if (relLabel) relLabel.innerHTML = "v<sub>A/B</sub> = v<sub>A</sub> − v<sub>B</sub>";
    root.querySelector("#read-extra").textContent = formatClassicSigned(shown.vB, "m/s");
    const meet = meetingForecast({ xA: classicState.xA0, vA: classicState.vA, xB: classicState.xB0, vB: classicState.vB }, classicState.duration);
    root.querySelector("#read-meet").textContent =
      meet.kind === "future" || meet.kind === "now" ? formatClassicUnsigned(meet.time, "s") : "Δt unchanged · a_rel = 0";
  }

  function syncInputs() {
    const busy = running;
    if (usingScene()) {
      if (document.activeElement !== vpwInput) vpwInput.value = String(sceneState.vPW);
      if (document.activeElement !== vwgInput) vwgInput.value = String(sceneState.vWG);
      if (document.activeElement !== xp0Input) xp0Input.value = String(sceneState.xP0);
      if (document.activeElement !== vbwInput) vbwInput.value = String(sceneState.vBW);
      if (document.activeElement !== headingInput) headingInput.value = String(Number(sceneState.headingDeg.toFixed(1)));
      if (document.activeElement !== vwsInput) vwsInput.value = String(sceneState.vWS);
      if (document.activeElement !== vcgxInput) vcgxInput.value = String(sceneState.vCGx);
      if (document.activeElement !== vcgyInput) vcgyInput.value = String(sceneState.vCGy);
      if (document.activeElement !== vsgxInput) vsgxInput.value = String(sceneState.vSGx);
      if (document.activeElement !== vsgyInput) vsgyInput.value = String(sceneState.vSGy);
      if (document.activeElement !== xc0Input) xc0Input.value = String(sceneState.xC0);
      if (document.activeElement !== yc0Input) yc0Input.value = String(sceneState.yC0);
      if (document.activeElement !== xStationInput) xStationInput.value = String(sceneState.xStation0);
      if (document.activeElement !== ys0Input) ys0Input.value = String(sceneState.yS0);
      if (document.activeElement !== mcInput) mcInput.value = String(sceneState.mC);
      if (document.activeElement !== msInput) msInput.value = String(sceneState.mS);
      if (collisionToggle && document.activeElement !== collisionToggle) {
        collisionToggle.checked = Boolean(sceneState.allowCollision);
      }
      if (document.activeElement !== xs0Input) xs0Input.value = String(sceneState.xS0);
      if (document.activeElement !== vogInput) vogInput.value = String(sceneState.vOG);
      if (document.activeElement !== xf0Input) xf0Input.value = String(sceneState.xF0);
      if (document.activeElement !== yf0Input) yf0Input.value = String(sceneState.yF0);
      if (document.activeElement !== tInput) tInput.value = String(sceneState.duration);
    } else {
      if (document.activeElement !== xAInput) xAInput.value = String(classicState.xA0);
      if (document.activeElement !== vAInput) vAInput.value = String(classicState.vA);
      if (document.activeElement !== xBInput) xBInput.value = String(classicState.xB0);
      if (document.activeElement !== vBInput) vBInput.value = String(classicState.vB);
      if (document.activeElement !== tInput) tInput.value = String(classicState.duration);
    }
    if (scrubber) {
      scrubber.max = String(activeDuration());
      if (document.activeElement !== scrubber) scrubber.value = String(activeEngineTime());
    }
    PLAYBACK_SPEEDS.forEach((speed) => {
      root.querySelector(`[data-speed="${speed}"]`)?.classList.toggle("active", speed === playback);
    });
    root.querySelectorAll("[data-level]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.level) === challengeLevel);
    });
    paintFrameBar();
    [xAInput, vAInput, xBInput, vBInput, tInput, vpwInput, vwgInput, xp0Input, xs0Input, vogInput, vbwInput, headingInput, vwsInput, xf0Input, yf0Input, vcgxInput, vcgyInput, vsgxInput, vsgyInput, xc0Input, yc0Input, xStationInput, ys0Input, mcInput, msInput, collisionToggle].forEach((el) => {
      if (el) el.disabled = busy;
    });
    root.querySelector("#btn-play").disabled = busy;
    root.querySelector("#btn-pause").disabled = !busy;
    root.querySelector("#btn-step").disabled = busy;
  }

  function paint() {
    if (illustrated()) {
      const scene = scenes[sceneId()] || scenes.airport;
      const airportCam = camera?.options({
        pad: 5,
        minSpan: 32,
        followSpan: 32,
        followEdge: 5,
      });
      view =
        sceneId() === "ferry"
          ? ferryView(canvas, sceneState)
          : sceneId() === "docking"
            ? dockingView(canvas, sceneState)
            : airportView(canvas, sceneState, airportCam);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.clearRect(0, 0, view.cssW, view.cssH);
      scene.draw(ctx, view, sceneState);
      if (showDiagram) renderSceneDiagram(diagram, sceneState);
    } else if (usingScene()) {
      const cameraOpts = camera?.options({
        pad: AXIS_PAD,
        minSpan: 40,
        followSpan: 28,
        followEdge: AXIS_PAD,
      });
      view = renderClassicScene(canvas, sceneState, cameraOpts);
      if (showDiagram) renderSceneDiagram(diagram, sceneState);
    } else {
      const cameraOpts = camera?.options({
        pad: AXIS_PAD,
        minSpan: 40,
        followSpan: 28,
        followEdge: AXIS_PAD,
      });
      view = renderClassicTrack(canvas, classicState, cameraOpts);
      if (showDiagram) renderClassicDiagram(diagram, classicState, cameraOpts);
    }
    if (diagram) diagram.closest(".lab-bottom").hidden = !showDiagram;
    paintReadouts();
    paintTable();
    syncInputs();
    teacher.refresh();
    drawLiveGraphs();
  }

  function stopLoop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastStamp = 0;
    carry = 0;
    syncRelativeSceneLoop(sceneId(), { playing: false });
  }

  function finishRun() {
    if (autoRecord) trials.record(trialSnapshot());
    stopLoop();
    paint();
  }

  function tick(stamp) {
    if (!running) return;
    if (!lastStamp) lastStamp = stamp;
    const realDt = Math.min(0.05, (stamp - lastStamp) / 1000);
    lastStamp = stamp;
    const step = usingScene() ? DT : CLASSIC_STEP;
    carry += realDt * playback;
    while (carry + 1e-12 >= step) {
      if (usingScene()) {
        const next = Math.min(sceneState.time + step, sceneState.duration);
        stepTo(sceneState, next);
        carry -= step;
        if (sceneState.time >= sceneState.duration - 1e-12) {
          finishRun();
          return;
        }
      } else {
        const next = Math.min(classicState.time + step, classicState.duration);
        stepClassic(classicState, next);
        carry -= step;
        if (classicState.time >= classicState.duration - 1e-12) {
          finishRun();
          return;
        }
      }
    }
    if (illustrated()) {
      syncRelativeSceneLoop(sceneId(), { playing: true, snap: snapshot(sceneState) });
    }
    paint();
    raf = requestAnimationFrame(tick);
  }

  function play() {
    if (running) return;
    unlockRelativeSceneAudio();
    if (illustrated() && sceneId() === "ferry") playRelativeSceneSound("horn");
    if (usingScene()) {
      if (sceneState.time >= sceneState.duration - 1e-9) sceneState = resetScene(sceneState);
    } else if (classicState.time >= classicState.duration - 1e-9) {
      const frame = classicState.frame;
      classicState = resetClassic(classicState);
      classicState.frame = frame;
    }
    running = true;
    lastStamp = 0;
    carry = 0;
    raf = requestAnimationFrame(tick);
    syncInputs();
  }

  function pause() {
    if (!running) return;
    stopLoop();
    paint();
  }

  function onReset() {
    if (autoRecord && activeEngineTime() > 1e-9) trials.record(trialSnapshot());
    stopLoop();
    if (usingScene()) sceneState = resetScene(sceneState);
    else classicState = resetClassic(classicState);
    Object.values(scenes).forEach((scene) => scene.reset?.());
    paint();
  }

  function readNumber(input, fallback) {
    const n = Number(input.value);
    return Number.isFinite(n) ? n : fallback;
  }

  function sceneParamsFromUi() {
    return {
      scenario: usingScene() ? sceneState.scenario : sceneId(),
      frame: sceneState.frame,
      duration: readNumber(tInput, sceneState.duration),
      vPW: readNumber(vpwInput, sceneState.vPW),
      vWG: readNumber(vwgInput, sceneState.vWG),
      xP0: readNumber(xp0Input, sceneState.xP0),
      xS0: readNumber(xs0Input, sceneState.xS0),
      vOG: readNumber(vogInput, sceneState.vOG),
      vBW: readNumber(vbwInput, sceneState.vBW),
      headingDeg: readNumber(headingInput, sceneState.headingDeg),
      vWS: readNumber(vwsInput, sceneState.vWS),
      xF0: readNumber(xf0Input, sceneState.xF0),
      yF0: readNumber(yf0Input, sceneState.yF0),
      vCGx: readNumber(vcgxInput, sceneState.vCGx),
      vCGy: readNumber(vcgyInput, sceneState.vCGy),
      vSGx: readNumber(vsgxInput, sceneState.vSGx),
      vSGy: readNumber(vsgyInput, sceneState.vSGy),
      xC0: readNumber(xc0Input, sceneState.xC0),
      yC0: readNumber(yc0Input, sceneState.yC0),
      xStation0: readNumber(xStationInput, sceneState.xStation0),
      yS0: readNumber(ys0Input, sceneState.yS0),
      mC: readNumber(mcInput, sceneState.mC),
      mS: readNumber(msInput, sceneState.mS),
      allowCollision: Boolean(collisionToggle?.checked),
    };
  }

  function classicParamsFromUi() {
    return {
      xA: readNumber(xAInput, classicState.xA0),
      vA: readNumber(vAInput, classicState.vA),
      xB: readNumber(xBInput, classicState.xB0),
      vB: readNumber(vBInput, classicState.vB),
      duration: readNumber(tInput, classicState.duration),
      frame: classicState.frame,
    };
  }

  function seek(t) {
    stopLoop();
    if (usingScene()) seekTo(sceneState, t);
    else {
      const frame = classicState.frame;
      classicState = createClassicState({
        xA: classicState.xA0,
        vA: classicState.vA,
        xB: classicState.xB0,
        vB: classicState.vB,
        duration: classicState.duration,
        frame,
      });
      stepClassic(classicState, t);
    }
    paint();
  }

  const camera = bindCameraMode(root, {
    objectCount: 2,
    rangeForLock() {
      if (usingScene() && sceneState.scenario === "airport") {
        return airportApparentRange(sceneState, { mode: CAMERA.FIT, pad: 5, minSpan: 32 });
      }
      const viewWorld = viewInFrame(classicState, classicState.frame);
      return cameraRange([viewWorld.xA, viewWorld.xB], {
        mode: CAMERA.FIT,
        pad: AXIS_PAD,
        minSpan: 40,
      });
    },
    onChange: () => paint(),
  });

  function applyVisualMode(prefs) {
    unlockRelativeSceneAudio();
    setRelativeSceneMuted(prefs.muted);
    setRelativeSceneVolume(prefs.volume);
    if (prefs.mode === "classic" || prefs.mode === "scenario") lastLabVisualMode = prefs.mode;
    if (activeTab !== "lab") root.querySelector("#tab-btn-lab")?.click();
    stopLoop();
    if (prefs.mode !== "classic") {
      const scenario = prefs.scenario || "airport";
      const bump = scenario === "docking" ? { duration: Math.max(sceneState.duration, 50) } : {};
      sceneState = applyParams(sceneState, { scenario, ...bump });
    }
    syncStage();
    paint();
    if (challenge.state.active) root.querySelector("#btn-new-target")?.click();
  }

  paintVisual = bindVisualModeBar(root, { prefs: visualPrefs, onChange: applyVisualMode });

  bindLabTabs(root, (name) => {
    activeTab = name;
    if (name === "lab") {
      paint();
      drawCharts();
    }
  });
  bindResetButtons(root, onReset);
  const download = bindDownload(root, {
    filename: "ap-physics-1-1-4-trials",
    getTable() {
      return {
        title: "AP Physics 1 — 1.4 Reference Frames and Relative Motion",
        columns: ["Trial", "Scene", "Frame", "t", "x", "v", "a", "rel"],
        rows: trials.list().map((t) => [t.id, t.scene || "classic", t.frame, t.time, t.position ?? t.xA, t.velocity ?? t.vA, t.acceleration ?? 0, t.rel ?? t.vAB]),
      };
    },
  });
  const unbindFullscreen = bindFullscreen(root.querySelector("#btn-fullscreen"));
  const unbindHud = bindSceneHudRedraw(paint);
  const unbindTutorial = bindTutorial(root, {
    simulationId: "1-4",
    bus: labBus,
    guidedLabContext: () =>
      visualPrefs.mode === "classic" ? "classic" : visualPrefs.mode === "story" ? "story" : "scenario",
  });
  const unbindVn = bindVnLab(root, { bus: labBus, story: relativeMotionBriefingStory });
  const unbindSim = bindSimEvents(root, labBus);

  root.querySelector("#btn-play").addEventListener("click", play);
  root.querySelector("#btn-pause").addEventListener("click", pause);
  root.querySelector("#btn-step").addEventListener("click", () => {
    if (running) return;
    if (usingScene()) stepTo(sceneState, Math.min(sceneState.time + 0.1, sceneState.duration));
    else stepClassic(classicState, Math.min(classicState.time + 0.1, classicState.duration));
    paint();
  });
  root.querySelector("#btn-check").addEventListener("click", () => {
    if (challenge.state.active && challenge.state.spec) {
      const spec = challenge.state.spec;
      const measured = spec.scenario ? snapshot(sceneState) : classicSnapshot(classicState);
      const grade = evaluateChallenge(measured, spec);
      challenge.markAttempt(grade);
    }
    if (autoRecord && activeEngineTime() > 1e-9) trials.record(trialSnapshot());
  });
  root.querySelectorAll("[data-frame-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.frame;
      if (!id) return;
      if (usingScene()) setFrame(sceneState, id);
      else classicState.frame = id;
      paint();
    });
  });
  root.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.preset;
      const airport = AIRPORT_PRESETS.find((p) => p.id === id);
      const ferry = FERRY_PRESETS.find((p) => p.id === id);
      const dock = DOCKING_PRESETS.find((p) => p.id === id);
      const classic = CLASSIC_PRESETS.find((p) => p.id === id);
      if (airport) applyScene({ scenario: "airport", ...airport });
      else if (ferry) applyScene({ scenario: "ferry", ...ferry });
      else if (dock) applyScene({ scenario: "docking", ...dock });
      else if (classic) applyClassic({ ...classic, duration: classicState.duration });
    });
  });
  root.querySelectorAll("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playback = Number(btn.dataset.speed) || 1;
      syncInputs();
    });
  });
  root.querySelectorAll("[data-level]").forEach((btn) => {
    btn.addEventListener("click", () => {
      challengeLevel = Number(btn.dataset.level) || 1;
      syncInputs();
      if (challenge.state.active && !illustrated()) root.querySelector("#btn-new-target")?.click();
    });
  });
  [xAInput, vAInput, xBInput, vBInput, tInput].forEach((input) => {
    input?.addEventListener("change", () => {
      if (usingScene()) applyScene(sceneParamsFromUi());
      else applyClassic(classicParamsFromUi());
    });
  });
  [vpwInput, vwgInput, xp0Input, xs0Input, vogInput, vbwInput, headingInput, vwsInput, xf0Input, yf0Input, vcgxInput, vcgyInput, vsgxInput, vsgyInput, xc0Input, yc0Input, xStationInput, ys0Input, mcInput, msInput].forEach((input) => {
    input?.addEventListener("change", () => applyScene(sceneParamsFromUi()));
  });
  collisionToggle?.addEventListener("change", () => applyScene(sceneParamsFromUi()));
  root.querySelector("#btn-crab")?.addEventListener("click", () => {
    const ang = crabAngleDeg(sceneState.vWS, sceneState.vBW);
    if (ang == null) return;
    applyScene({ ...sceneParamsFromUi(), headingDeg: ang, scenario: "ferry" });
  });
  const rcs = (dvx, dvy) => {
    applyScene({
      ...sceneParamsFromUi(),
      scenario: "docking",
      vCGx: sceneState.vCGx + dvx,
      vCGy: sceneState.vCGy + dvy,
      rcsUntil: 0.45,
    });
  };
  root.querySelector("#rcs-neg-x")?.addEventListener("click", () => rcs(-0.2, 0));
  root.querySelector("#rcs-pos-x")?.addEventListener("click", () => rcs(0.2, 0));
  root.querySelector("#rcs-neg-y")?.addEventListener("click", () => rcs(0, -0.15));
  root.querySelector("#rcs-pos-y")?.addEventListener("click", () => rcs(0, 0.15));
  root.querySelector("#auto-record").addEventListener("change", (event) => {
    autoRecord = event.target.checked;
  });
  root.querySelector("#toggle-diagram")?.addEventListener("change", (event) => {
    showDiagram = event.target.checked;
    paint();
  });
  root.querySelector("#btn-record").addEventListener("click", () => trials.record(trialSnapshot()));
  root.querySelector("#btn-clear").addEventListener("click", () => trials.clear());
  scrubber?.addEventListener("input", () => seek(Number(scrubber.value)));
  const onGraphClick = (event) => {
    if (running) return;
    seek(timeAtPointer(event.currentTarget, event, activeDuration()));
  };
  [graphXt, graphVt, graphAt].forEach((el) => el?.addEventListener("click", onGraphClick));
  tableBody?.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-t]");
    if (!row || running) return;
    seek(Number(row.dataset.t));
  });

  const onKey = (event) => {
    if (event.target.matches("input, textarea, select")) return;
    if (event.code === "Space") {
      event.preventDefault();
      if (running) pause();
      else play();
    }
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("pointerdown", () => unlockRelativeSceneAudio(), { once: true });

  const resize = new ResizeObserver(() => {
    paint();
    drawCharts();
  });
  resize.observe(canvas);
  if (diagram) resize.observe(diagram);
  [graphXt, graphVt, graphAt, graphRange, graphHeight].forEach((el) => el && resize.observe(el));

  trials.render(trialBody);
  download.sync();
  syncStage();
  paint();
  drawCharts();

  return () => {
    stopLoop();
    hushRelativeSceneAudio();
    download.destroy();
    unbindFullscreen?.();
    unbindHud?.();
    unbindTutorial?.();
    unbindVn?.();
    unbindSim?.();
    resize.disconnect();
    window.removeEventListener("keydown", onKey);
    [graphXt, graphVt, graphAt].forEach((el) => el?.removeEventListener("click", onGraphClick));
  };
}
