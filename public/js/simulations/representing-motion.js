import {
  AXIS_MAX,
  AXIS_MIN,
  DIAGRAM_DT,
  DT,
  PLAYBACK_SPEEDS,
  REPRESENT_PRESETS,
  SAMPLE_INTERVALS,
  createState,
  dataTableRows,
  diagramLanes,
  evaluateChallenge,
  formatSigned,
  formatUnsigned,
  generateRepresentChallenge,
  intervalSnapshot,
  motionDiagramSamples,
  positionAt,
  reset as resetState,
  seekTo,
  snapshot,
  stepTo,
  teacherReport,
} from "/lib/kinematics1d.js";
import { challengeQuestionKey, createArenaScoreboard } from "/lib/challenge-scoreboard.js";
import { renderTimeSeries, renderXYScatter, timeAtPointer } from "../graphs.js";
import {
  bindCameraMode,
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
import { CAMERA, cameraRange } from "/lib/camera.js";
import { createLabBus } from "../shared/lab-events.js";
import { bindVnLab } from "../visual-novel/renderer/vn-lab.js";
import { representingMotionBriefingStory } from "../visual-novel/stories/representing-motion/briefing.js";
import {
  hushRepresentSceneAudio,
  setRepresentSceneAmbience,
  setRepresentSceneMuted,
  setRepresentSceneVolume,
  syncRepresentSceneLoop,
  unlockRepresentSceneAudio,
} from "../scenarios-represent/audio.js";
import { createScenarioView, hitDotAt, xToWorld as sceneXToWorld } from "../scenarios-represent/draw.js";
import { createFacilityScene } from "../scenarios-represent/facility.js";
import { createLabScene } from "../scenarios-represent/lab.js";
import { createTrackScene } from "../scenarios-represent/track.js";
import { createTrafficScene } from "../scenarios-represent/traffic.js";
import { bindTranslatePanel, translateMarkup } from "../scenarios-represent/translate.js";
import { bindVisualModeBar, loadVisualPrefs, visualModeMarkup } from "../scenarios-represent/visual-mode.js";

function worldToX(world, view) {
  return view.originX + world * view.scale;
}

function xToWorld(px, view) {
  return (px - view.originX) / view.scale;
}

function createView(canvas, state, axisYFrac = 0.58, cameraOpts = {}) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const pad = { l: 70, r: 70, t: 36, b: 40 };
  const range = cameraRange([state.position], {
    mode: CAMERA.ORIGIN,
    pad: 2,
    minSpan: AXIS_MAX - AXIS_MIN,
    followSpan: 24,
    followEdge: 3,
    ...cameraOpts,
  });
  const min = range.lo;
  const max = range.hi;
  const plotW = cssW - pad.l - pad.r;
  const scale = plotW / Math.max(max - min, 1);
  const originX = pad.l + (0 - min) * scale;
  const axisY = cssH * axisYFrac;
  return { cssW, cssH, dpr, pad, scale, originX, axisY, min, max };
}

function drawArrow(ctx, x1, y1, x2, y2, color) {
  const ang = Math.atan2(y2 - y1, x2 - y1);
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

function drawAxis(ctx, view) {
  const theme = themeCanvas();
  const y = view.axisY;
  ctx.strokeStyle = theme.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(view.pad.l, y);
  ctx.lineTo(view.cssW - view.pad.r, y);
  ctx.stroke();
  drawArrow(ctx, view.originX, y, view.cssW - view.pad.r, y, "#1c6b73");
  ctx.fillStyle = theme.muted;
  ctx.font = "600 12px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("West ← 0 → East", 242, 28);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = "12px IBM Plex Mono, monospace";
  const step = view.max - view.min > 50 ? 10 : 5;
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

function drawWalls(ctx, view) {
  ctx.strokeStyle = "#7a3e08";
  ctx.lineWidth = 4;
  for (const wall of [AXIS_MIN, AXIS_MAX]) {
    const x = worldToX(wall, view);
    ctx.beginPath();
    ctx.moveTo(x, view.axisY - 28);
    ctx.lineTo(x, view.axisY + 28);
    ctx.stroke();
  }
}

function renderTrack(canvas, state, { showObject, showVectors, collide, cameraOpts, stateB }) {
  const view = createView(canvas, state, 0.58, cameraOpts);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.cssW, view.cssH);
  const sky = ctx.createLinearGradient(0, 0, 0, view.cssH);
  sky.addColorStop(0, "#d7ebf7");
  sky.addColorStop(1, "#f4efe6");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.cssW, view.cssH);
  ctx.fillStyle = "#1b2430";
  ctx.font = "700 18px IBM Plex Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`Time: ${state.time.toFixed(2)} s`, view.cssW / 2, 8);
  drawAxis(ctx, view);
  if (collide) drawWalls(ctx, view);
  const tRev = state.reversalAt;
  if (!state.bounces && tRev != null && state.time + 1e-9 >= tRev) {
    const xRev = worldToX(positionAt(state, tRev), view);
    ctx.fillStyle = "#7a3e08";
    ctx.beginPath();
    ctx.moveTo(xRev, view.axisY - 28);
    ctx.lineTo(xRev + 7, view.axisY - 16);
    ctx.lineTo(xRev - 7, view.axisY - 16);
    ctx.closePath();
    ctx.fill();
    ctx.font = "600 11px Figtree, sans-serif";
    ctx.fillText("v = 0", xRev, view.axisY - 42);
  }
  if (showObject) {
    const drawDot = (body, color) => {
      const xNow = worldToX(body.position, view);
      if (showVectors) {
        const vPx = Math.max(-72, Math.min(72, body.velocity * 8));
        if (Math.abs(vPx) > 6) drawArrow(ctx, xNow, view.axisY - 36, xNow + vPx, view.axisY - 36, "#0d9488");
        const aPx = Math.max(-56, Math.min(56, body.acceleration * 16));
        if (Math.abs(aPx) > 6) drawArrow(ctx, xNow, view.axisY + 28, xNow + aPx, view.axisY + 28, "#b45309");
      }
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.arc(xNow, view.axisY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawDot(state, "#f97316");
    if (stateB) drawDot(stateB, "#2563eb");
  }
  return view;
}

function renderDiagram(canvas, state, { cameraOpts, sampleDt, stateB, highlightT }) {
  const view = createView(canvas, state, 0.42, cameraOpts);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.cssW, view.cssH);
  ctx.fillStyle = themeCanvas().fill;
  ctx.fillRect(0, 0, view.cssW, view.cssH);
  drawAxis(ctx, view);
  const paintLane = (body, color, yOff = 0) => {
    const lanes = diagramLanes(motionDiagramSamples(body, sampleDt));
    lanes.forEach((dot, i) => {
      const x = worldToX(dot.position, view);
      const y = view.axisY + yOff + (dot.lane ? 10 : 0);
      if (i > 0) {
        const prev = lanes[i - 1];
        const x0 = worldToX(prev.position, view);
        const y0 = view.axisY + yOff + (prev.lane ? 10 : 0);
        ctx.strokeStyle = "rgba(15,23,42,0.28)";
        ctx.setLineDash(prev.lane !== dot.lane ? [3, 3] : []);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.arc(x, y, highlightT != null && Math.abs(dot.time - highlightT) < sampleDt / 2 ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (Math.abs(dot.velocity) > 0.15) {
        const vLen = Math.max(-24, Math.min(24, dot.velocity * 3));
        drawArrow(ctx, x, y - 12, x + vLen, y - 12, "#0d9488");
      }
    });
  };
  paintLane(state, "#f97316", 0);
  if (stateB) paintLane(stateB, "#2563eb", 22);
  ctx.fillStyle = themeCanvas().muted;
  ctx.font = "600 12px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Δt = ${sampleDt.toFixed(2)} s between dots`, view.pad.l, 14);
  return view;
}

function cloneParams(state, extra = {}) {
  return {
    initialPosition: state.initialPosition,
    initialVelocity: state.initialVelocity,
    acceleration: state.segments?.[0]?.a ?? state.acceleration,
    duration: state.duration,
    collide: state.collide,
    cuts: state.cuts,
    ...extra,
  };
}

export function mountRepresentingMotion(root) {
  const canvas = root.querySelector("#axis-canvas");
  const diagram = root.querySelector("#diagram-canvas");
  const graphXt = root.querySelector("#graph-xt");
  const graphVt = root.querySelector("#graph-vt");
  const graphAt = root.querySelector("#graph-at");
  const graphRange = root.querySelector("#graph-range");
  const graphHeight = root.querySelector("#graph-height");
  const trialBody = root.querySelector("#trial-body");
  const tableBody = root.querySelector("#data-table-body");
  const x0Input = root.querySelector("#x0-input");
  const v0Input = root.querySelector("#v0-input");
  const aInput = root.querySelector("#a-input");
  const tInput = root.querySelector("#duration-input");
  const tStartInput = root.querySelector("#interval-start");
  const tEndInput = root.querySelector("#interval-end");
  const scrubber = root.querySelector("#time-scrubber");
  const stage = root.querySelector(".represent-stage") || root.querySelector(".track-stage");
  const visualHost = root.querySelector("#visual-mode-host");
  const translateHost = root.querySelector("#translate-host");
  const visualPrefs = loadVisualPrefs();
  if (visualHost) visualHost.innerHTML = visualModeMarkup(visualPrefs);
  if (translateHost) translateHost.innerHTML = translateMarkup();
  setRepresentSceneMuted(visualPrefs.muted);
  setRepresentSceneVolume(visualPrefs.volume);
  bindTranslatePanel(root);

  let state = createState(REPRESENT_PRESETS.find((p) => p.id === "const-v") || {});
  let stateB = null;
  let running = false;
  let raf = 0;
  let lastStamp = 0;
  let carry = 0;
  let playback = 1;
  let showObject = true;
  let showDiagram = true;
  let showVectors = true;
  let showArea = true;
  let showTangent = true;
  let compareOn = false;
  let pauseAtReverse = false;
  let autoRecord = false;
  let activeTab = "lab";
  let view = null;
  let lastCameraRange = { lo: AXIS_MIN, hi: AXIS_MAX };
  let camera;
  let dragging = false;
  let graphs = { x: true, v: true, a: true };
  let intervalStart = 0;
  let intervalEnd = 0;
  let intervalFollow = true;
  let sampleDt = DIAGRAM_DT;
  let challengeLevel = 1;
  let vehicleKind = "sedan";
  let lastLabVisualMode = visualPrefs.mode === "classic" ? "classic" : "scenario";
  const labBus = createLabBus();
  const scoreboard = createArenaScoreboard();
  const scenes = {
    track: createTrackScene(),
    lab: createLabScene(),
    traffic: createTrafficScene(),
    facility: createFacilityScene(),
  };

  const trials = createTrialBook({
    columns: 8,
    renderRow: (t) => `<tr>
      <td>${t.id}</td>
      <td>${formatUnsigned(t.time, "s")}</td>
      <td>${formatSigned(t.position, "m")}</td>
      <td>${formatSigned(t.displacement, "m")}</td>
      <td>${formatUnsigned(t.distance, "m")}</td>
      <td>${formatSigned(t.velocity, "m/s")}</td>
      <td>${formatSigned(t.acceleration, "m/s²")}</td>
      <td>${t.averageVelocity == null ? "—" : formatSigned(t.averageVelocity, "m/s")}</td>
    </tr>`,
    onChange() {
      trials.render(trialBody);
      drawCharts();
      download.sync();
    },
  });

  function trialSnapshot() {
    return snapshot(state);
  }

  function physicsSnapshot() {
    const snap = snapshot(state);
    return {
      ...snap,
      positionB: stateB?.position,
    };
  }

  function hideGraphTools() {
    return Boolean(challenge.state?.active && challenge.state?.spec?.hideTools && !challenge.state?.attempted);
  }

  function currentInterval() {
    const tI = intervalFollow ? intervalStart : Number(tStartInput?.value) || intervalStart;
    const tF = intervalFollow ? state.time : Number(tEndInput?.value) || intervalEnd;
    intervalStart = Math.max(0, Math.min(tI, state.duration));
    intervalEnd = Math.max(intervalStart, Math.min(intervalFollow ? state.time : tF, state.duration));
    return intervalSnapshot(state, intervalStart, intervalEnd);
  }

  function drawLiveGraphs() {
    if (activeTab !== "lab") return;
    const history = state.history;
    const hideTools = hideGraphTools();
    const win = currentInterval();
    const extra = compareOn && stateB ? stateB.history : null;
    if (graphs.x) {
      renderTimeSeries(graphXt, history, {
        yKey: "position",
        color: "#c45c26",
        xLabel: "Time (s)",
        yLabel: "Position (m)",
        duration: state.duration,
        now: state.time,
        extraHistory: extra,
        extraColor: "#2563eb",
        extraLabel: "B",
        hideTools,
        interval: { t1: win.tI, t2: win.tF },
        tangent: showTangent
          ? { t: state.time, y: state.position, slope: state.velocity, label: `v = ${formatSigned(state.velocity, "m/s")}` }
          : null,
        secant:
          showTangent && win.tF - win.tI > 1e-6
            ? {
                t1: win.tI,
                t2: win.tF,
                label: `v_avg ${formatSigned(win.averageVelocity, "m/s")}`,
              }
            : null,
      });
    }
    if (graphs.v) {
      renderTimeSeries(graphVt, history, {
        yKey: "velocity",
        color: "#0d9488",
        xLabel: "Time (s)",
        yLabel: "Velocity (m/s)",
        duration: state.duration,
        now: state.time,
        fillSigned: showArea,
        extraHistory: extra,
        extraColor: "#2563eb",
        extraLabel: "B",
        hideTools,
        interval: { t1: win.tI, t2: win.tF },
        tangent: showTangent
          ? { t: state.time, y: state.velocity, slope: state.acceleration, label: `a = ${formatSigned(state.acceleration, "m/s²")}` }
          : null,
      });
    }
    if (graphs.a) {
      renderTimeSeries(graphAt, history, {
        yKey: "acceleration",
        color: "#b45309",
        xLabel: "Time (s)",
        yLabel: "Acceleration (m/s²)",
        duration: state.duration,
        now: state.time,
        fillSigned: showArea,
        extraHistory: extra,
        extraColor: "#2563eb",
        extraLabel: "B",
        hideTools,
        interval: { t1: win.tI, t2: win.tF },
      });
    }
  }

  let identityOn = () => false;

  function drawCharts() {
    if (activeTab !== "lab") return;
    const list = trials.list();
    renderXYScatter(graphRange, list, {
      xKey: "displacement",
      yKey: "distance",
      xLabel: "Displacement (m)",
      yLabel: "Distance (m)",
      color: "#c45c26",
      fitYName: "D",
      fitXName: "Δx",
      identity: identityOn()
        ? { yOfX: (dx) => Math.abs(dx), label: "D = |Δx|", xMin: -20, xMax: 20 }
        : null,
    });
    renderXYScatter(graphHeight, list, {
      xKey: "time",
      yKey: "averageVelocity",
      xLabel: "Time (s)",
      yLabel: "Average velocity (m/s)",
      color: "#1c6b73",
      fitYName: "v_avg",
      fitXName: "t",
      identity: identityOn()
        ? {
            yOfX: (t) => state.initialVelocity + 0.5 * (state.segments?.[0]?.a ?? state.acceleration) * t,
            label: "v_avg = v₀ + ½ a t",
            xMin: 0,
            xMax: state.duration,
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
    line.textContent = teacherReport(state);
  });
  identityOn = bindIdentityToggle(root, () => drawCharts());

  function scenarioId() {
    return visualPrefs.scenario === "lab" || visualPrefs.scenario === "traffic" ? visualPrefs.scenario : "track";
  }

  function labVisual() {
    if (visualPrefs.mode === "classic") return "classic";
    if (visualPrefs.mode === "story") return "story";
    if (visualPrefs.mode === "scenario") return "scenario";
    return lastLabVisualMode === "classic" ? "classic" : "scenario";
  }

  function illustrated() {
    const mode = labVisual();
    return mode === "scenario" || mode === "story";
  }

  function activeScene() {
    if (labVisual() === "story") return scenes.facility;
    return scenes[scenarioId()] || scenes.track;
  }

  function flavorId() {
    return labVisual() === "story" ? "track" : scenarioId();
  }

  function cameraOpts() {
    return camera?.options({
      pad: 2,
      minSpan: illustrated() ? 50 : AXIS_MAX - AXIS_MIN,
      followSpan: illustrated() ? 36 : 24,
      followEdge: illustrated() ? 4 : 3,
    });
  }

  function describeCard(host, spec) {
    const prompt = illustrated() ? activeScene().flavorPrompt?.(spec) || spec.prompt : spec.prompt;
    host.querySelector("#challenge-q").textContent = prompt;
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
      feedback.textContent = "Predict from the representations, then run and check. Tangent and area overlays stay hidden until then.";
      reveal.disabled = true;
      return;
    }
    const result = challengeState.last;
    feedback.className = `feedback ${result.ok ? "hit" : "miss"}`;
    let text = `Yours: t = ${formatUnsigned(result.time, "s")}, x = ${formatSigned(result.position, "m")}, v = ${formatSigned(result.velocity, "m/s")}. `;
    text += result.ok ? "The representations agree." : "Match the live values to the graph markers at the same time.";
    if (challengeState.revealed) text += ` Hint: ${challengeState.spec.solutionHint}`;
    feedback.textContent = text;
    reveal.disabled = false;
  }

  function syncCompare() {
    if (!compareOn) {
      stateB = null;
      return;
    }
    const other = REPRESENT_PRESETS.find((p) => p.id === "speed-up") || REPRESENT_PRESETS[3];
    stateB = createState({
      ...other,
      duration: state.duration,
      collide: false,
    });
    if (state.time > 1e-12) stepTo(stateB, state.time);
  }

  function applyMotion(params) {
    stopLoop();
    state = createState({
      initialPosition: params.initialPosition,
      initialVelocity: params.initialVelocity,
      acceleration: params.acceleration,
      duration: params.duration,
      collide: params.collide,
      cuts: params.cuts || [],
    });
    intervalStart = 0;
    intervalEnd = 0;
    syncCompare();
    paint();
  }

  const challenge = bindChallenge(root, {
    generate: () => generateRepresentChallenge(Math.random, challengeLevel),
    apply(spec) {
      if (!spec) {
        scoreboard.reset();
        return;
      }
      applyMotion({ ...spec.params, collide: false });
      if (spec.paramsB) {
        compareOn = true;
        const compare = root.querySelector("#toggle-compare");
        if (compare) compare.checked = true;
        stateB = createState({ ...spec.paramsB, collide: false });
      }
    },
    describeCard,
    describeFeedback,
    onQuestion(spec) {
      scoreboard.beginQuestion(challengeQuestionKey(spec, String(Date.now())));
    },
    onGrade(ok) {
      const applied = scoreboard.grade(ok);
      if (applied.applied) activeScene().notifyGrade?.(ok);
      paint();
    },
  });

  function syncStage() {
    const scenarioOn = illustrated() && activeTab === "lab";
    stage?.classList.toggle("scenario-stage", scenarioOn);
    canvas?.setAttribute(
      "aria-label",
      scenarioOn ? `${activeScene().id} one-dimensional motion` : "Object moving on a one-dimensional position axis",
    );
    if (scenarioOn && !visualPrefs.muted) setRepresentSceneAmbience(flavorId());
    else setRepresentSceneAmbience("");
  }

  function paintTable() {
    if (!tableBody) return;
    const rows = dataTableRows(state, sampleDt);
    tableBody.innerHTML = rows
      .map((row) => {
        const on = Math.abs(row.t - state.time) < sampleDt / 2;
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
    const snap = snapshot(state);
    root.querySelector("#read-t").textContent = formatUnsigned(snap.time, "s");
    root.querySelector("#read-x").textContent = formatSigned(snap.position, "m");
    const dxNode = root.querySelector("#read-dx");
    dxNode.childNodes[0].textContent = `${formatSigned(snap.displacement, "m")} `;
    root.querySelector("#dx-arrow").textContent =
      Math.abs(snap.displacement) < 0.05 ? "" : snap.displacement > 0 ? "→" : "←";
    root.querySelector("#read-d").textContent = formatUnsigned(snap.distance, "m");
    root.querySelector("#read-v").textContent = formatSigned(snap.velocity, "m/s");
    root.querySelector("#read-a").textContent = formatSigned(snap.acceleration, "m/s²");
    root.querySelector("#read-slope-x").textContent = formatSigned(state.velocity, "m/s");
    root.querySelector("#read-slope-v").textContent = formatSigned(state.acceleration, "m/s²");
    const win = currentInterval();
    root.querySelector("#read-area-v").textContent = formatSigned(win.displacement, "m");
    root.querySelector("#read-area-d").textContent = formatUnsigned(win.distance, "m");
    root.querySelector("#read-area-a").textContent = formatSigned(win.vF - win.vI, "m/s");
    const eq = root.querySelector("#read-eq-x");
    if (eq) {
      eq.textContent = `x = ${formatSigned(state.initialPosition, "m")} + (${formatSigned(state.initialVelocity, "m/s")})t + ½(${formatSigned(state.segments?.[0]?.a ?? state.acceleration, "m/s²")})t²`;
    }
    if (document.activeElement !== tStartInput && tStartInput) tStartInput.value = String(Math.round(intervalStart * 10) / 10);
    if (document.activeElement !== tEndInput && tEndInput) tEndInput.value = String(Math.round(intervalEnd * 10) / 10);
    if (scrubber && document.activeElement !== scrubber) {
      scrubber.max = String(state.duration);
      scrubber.value = String(state.time);
    }
    teacher.refresh();
  }

  function paint() {
    if (activeTab === "lab") {
      if (illustrated()) {
        view = createScenarioView(canvas, state.position, cameraOpts());
        lastCameraRange = { lo: view.min, hi: view.max };
        const ctx = canvas.getContext("2d");
        ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        ctx.clearRect(0, 0, view.cssW, view.cssH);
        activeScene().draw(ctx, view, {
          state,
          stateB: compareOn ? stateB : null,
          showVectors,
          showTrail: showDiagram,
          vehicleKind,
          challenge: challenge.state,
          scoreboard: scoreboard.snapshot(),
          now: new Date(),
        });
      } else {
        view = renderTrack(canvas, state, {
          showObject,
          showVectors,
          collide: state.collide,
          cameraOpts: cameraOpts(),
          stateB: compareOn ? stateB : null,
        });
        lastCameraRange = { lo: view.min, hi: view.max };
      }
      if (showDiagram) {
        renderDiagram(diagram, state, {
          cameraOpts: cameraOpts(),
          sampleDt,
          stateB: compareOn ? stateB : null,
          highlightT: state.time,
        });
      }
    }
    root.querySelector("#wrap-diagram").hidden = !showDiagram;
    paintReadouts();
    paintTable();
    syncInputs();
    drawLiveGraphs();
  }

  function stopLoop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastStamp = 0;
    carry = 0;
    syncRepresentSceneLoop(flavorId(), { velocity: 0, acceleration: 0, playing: false });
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
    carry += realDt * playback;
    const tRev = state.collide ? null : state.reversalAt;
    while (carry + 1e-12 >= DT) {
      const next = Math.min(state.time + DT, state.duration);
      if (pauseAtReverse && tRev != null && state.time < tRev && next + 1e-12 >= tRev) {
        stepTo(state, tRev);
        if (stateB) stepTo(stateB, tRev);
        carry = 0;
        stopLoop();
        paint();
        return;
      }
      const prev = state.time;
      stepTo(state, next);
      if (stateB) stepTo(stateB, next);
      activeScene().tick?.(next - prev, state);
      carry -= DT;
      if (state.time >= state.duration - 1e-12) {
        finishRun();
        return;
      }
    }
    if (illustrated()) {
      syncRepresentSceneLoop(flavorId(), {
        velocity: state.velocity,
        acceleration: state.acceleration,
        playing: true,
      });
    }
    paint();
    raf = requestAnimationFrame(tick);
  }

  function play() {
    if (running) return;
    unlockRepresentSceneAudio();
    if (state.time >= state.duration - 1e-9) {
      state = resetState(state);
      if (stateB) stateB = resetState(stateB);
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
    if (autoRecord && state.time > 1e-9) trials.record(trialSnapshot());
    stopLoop();
    state = resetState(state);
    if (stateB) stateB = resetState(stateB);
    Object.values(scenes).forEach((scene) => scene.reset?.());
    intervalStart = 0;
    intervalEnd = 0;
    paint();
  }

  function readNumber(input, fallback) {
    const n = Number(input.value);
    return Number.isFinite(n) ? n : fallback;
  }

  function paramsFromUi() {
    return {
      initialPosition: readNumber(x0Input, state.initialPosition),
      initialVelocity: readNumber(v0Input, state.initialVelocity),
      acceleration: readNumber(aInput, state.acceleration),
      duration: readNumber(tInput, state.duration),
      collide: state.collide,
      cuts: state.cuts,
    };
  }

  function seek(t) {
    stopLoop();
    seekTo(state, t);
    if (stateB) seekTo(stateB, t);
    paint();
  }

  function syncInputs() {
    if (document.activeElement !== x0Input) x0Input.value = String(state.initialPosition);
    if (document.activeElement !== v0Input) v0Input.value = String(state.initialVelocity);
    if (document.activeElement !== aInput) aInput.value = String(state.segments?.[0]?.a ?? state.acceleration);
    if (document.activeElement !== tInput) tInput.value = String(state.duration);
    root.querySelector("#read-x0").textContent = formatSigned(state.initialPosition, "m");
    root.querySelector("#read-v0").textContent = formatSigned(state.initialVelocity, "m/s");
    root.querySelector("#read-a0").textContent = formatSigned(state.segments?.[0]?.a ?? state.acceleration, "m/s²");
    root.querySelector("#read-T").textContent = formatUnsigned(state.duration, "s");
    REPRESENT_PRESETS.forEach((preset) => {
      const btn = root.querySelector(`[data-preset="${preset.id}"]`);
      const a0 = state.segments?.[0]?.a ?? state.acceleration;
      const active =
        preset.initialPosition === state.initialPosition &&
        preset.initialVelocity === state.initialVelocity &&
        preset.acceleration === a0 &&
        Boolean(preset.cuts?.length) === Boolean(state.cuts?.length) &&
        state.time < 1e-9;
      btn?.classList.toggle("active", active);
    });
    PLAYBACK_SPEEDS.forEach((speed) => {
      root.querySelector(`[data-speed="${speed}"]`)?.classList.toggle("active", speed === playback);
    });
    SAMPLE_INTERVALS.forEach((dt) => {
      root.querySelector(`[data-sample="${dt}"]`)?.classList.toggle("active", Math.abs(dt - sampleDt) < 1e-9);
    });
    root.querySelectorAll("[data-level]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.level) === challengeLevel);
    });
    root.querySelector("#btn-collide")?.classList.toggle("active", state.collide);
    root.querySelector("#btn-collide")?.setAttribute("aria-pressed", String(state.collide));
    const busy = running;
    [x0Input, v0Input, aInput, tInput].forEach((el) => {
      el.disabled = busy;
    });
    root.querySelector("#btn-play").disabled = busy;
    root.querySelector("#btn-pause").disabled = !busy;
    root.querySelector("#btn-step").disabled = busy;
    root.querySelector("#btn-step-back")?.toggleAttribute("disabled", busy);
    root.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.disabled = busy;
    });
    canvas.style.cursor = !busy && state.time === 0 ? "grab" : "default";
  }

  function applyVisualMode(prefs) {
    unlockRepresentSceneAudio();
    setRepresentSceneMuted(prefs.muted);
    setRepresentSceneVolume(prefs.volume);
    if (prefs.mode === "classic" || prefs.mode === "scenario") lastLabVisualMode = prefs.mode;
    if (activeTab !== "lab") root.querySelector("#tab-btn-lab")?.click();
    Object.values(scenes).forEach((scene) => scene.reset?.());
    syncStage();
    paint();
  }

  bindVisualModeBar(root, { prefs: visualPrefs, onChange: applyVisualMode });

  const onPointerDown = (event) => {
    if (running || state.time > 1e-9 || !view) return;
    event.preventDefault();
    dragging = true;
    canvas.style.cursor = "grabbing";
    canvas.setPointerCapture(event.pointerId);
    const mapper = illustrated() ? sceneXToWorld : xToWorld;
    applyMotion({ ...paramsFromUi(), initialPosition: mapper(canvasLocalPoint(event, canvas).x, view) });
  };
  const onPointerMove = (event) => {
    if (!dragging || !view) return;
    const mapper = illustrated() ? sceneXToWorld : xToWorld;
    applyMotion({ ...paramsFromUi(), initialPosition: mapper(canvasLocalPoint(event, canvas).x, view) });
  };
  const onPointerUp = () => {
    dragging = false;
    canvas.style.cursor = state.time === 0 ? "grab" : "default";
  };

  const download = bindDownload(root, {
    filename: "ap-physics-1-1-3-trials",
    getTable() {
      return {
        title: "AP Physics 1 — 1.3 Representing Motion",
        columns: [
          "Trial",
          "Time (s)",
          "Position (m)",
          "Displacement (m)",
          "Distance (m)",
          "Velocity (m/s)",
          "Acceleration (m/s^2)",
          "Average velocity (m/s)",
        ],
        rows: trials.list().map((t) => [
          t.id,
          t.time,
          t.position,
          t.displacement,
          t.distance,
          t.velocity,
          t.acceleration,
          t.averageVelocity,
        ]),
      };
    },
  });
  const unbindFullscreen = bindFullscreen(root.querySelector("#btn-fullscreen"));
  const unbindHud = bindSceneHudRedraw(paint);
  const unbindTutorial = bindTutorial(root, { simulationId: "1-3", bus: labBus });
  const unbindVn = bindVnLab(root, { bus: labBus, story: representingMotionBriefingStory });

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
    syncStage();
    requestAnimationFrame(() => {
      paint();
      drawCharts();
    });
  });

  camera = bindCameraMode(root, {
    objectCount: 1,
    rangeForLock: () => lastCameraRange,
    onChange: () => paint(),
  });

  bindResetButtons(root, onReset);
  root.querySelector("#btn-play").addEventListener("click", play);
  root.querySelector("#btn-pause").addEventListener("click", pause);
  root.querySelector("#btn-step").addEventListener("click", () => {
    if (running) return;
    const next = Math.min(state.time + 0.1, state.duration);
    stepTo(state, next);
    if (stateB) stepTo(stateB, next);
    activeScene().tick?.(0.1, state);
    if (state.time >= state.duration - 1e-12 && autoRecord) trials.record(trialSnapshot());
    paint();
  });
  root.querySelector("#btn-step-back")?.addEventListener("click", () => {
    if (running) return;
    seek(Math.max(0, state.time - 0.1));
  });
  root.querySelector("#btn-check").addEventListener("click", () => {
    if (challenge.state.active && challenge.state.spec) {
      challenge.markAttempt(evaluateChallenge(physicsSnapshot(), challenge.state.spec));
    }
    if (autoRecord && state.time > 1e-9) trials.record(trialSnapshot());
  });
  root.querySelector("#btn-collide")?.addEventListener("click", () => {
    applyMotion({ ...paramsFromUi(), collide: !state.collide });
  });
  root.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = REPRESENT_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (!preset) return;
      applyMotion({ ...preset, duration: state.duration, collide: state.collide });
    });
  });
  root.querySelectorAll("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playback = Number(btn.dataset.speed);
      syncInputs();
    });
  });
  root.querySelectorAll("[data-sample]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sampleDt = Number(btn.dataset.sample);
      paint();
    });
  });
  root.querySelectorAll("[data-level]").forEach((btn) => {
    btn.addEventListener("click", () => {
      challengeLevel = Number(btn.dataset.level) || 1;
      syncInputs();
    });
  });
  [x0Input, v0Input, aInput, tInput].forEach((input) => {
    input.addEventListener("change", () => applyMotion(paramsFromUi()));
  });
  tStartInput?.addEventListener("change", () => {
    intervalFollow = false;
    root.querySelector("#interval-follow").checked = false;
    intervalStart = readNumber(tStartInput, intervalStart);
    paint();
  });
  tEndInput?.addEventListener("change", () => {
    intervalFollow = false;
    root.querySelector("#interval-follow").checked = false;
    intervalEnd = readNumber(tEndInput, intervalEnd);
    paint();
  });
  root.querySelector("#interval-follow")?.addEventListener("change", (event) => {
    intervalFollow = event.target.checked;
    paint();
  });
  scrubber?.addEventListener("input", () => {
    seek(Number(scrubber.value) || 0);
  });
  root.querySelector("#toggle-object")?.addEventListener("change", (event) => {
    showObject = event.target.checked;
    paint();
  });
  root.querySelector("#toggle-diagram")?.addEventListener("change", (event) => {
    showDiagram = event.target.checked;
    paint();
  });
  root.querySelector("#toggle-vectors")?.addEventListener("change", (event) => {
    showVectors = event.target.checked;
    paint();
  });
  root.querySelector("#toggle-area")?.addEventListener("change", (event) => {
    showArea = event.target.checked;
    drawLiveGraphs();
  });
  root.querySelector("#toggle-tangent")?.addEventListener("change", (event) => {
    showTangent = event.target.checked;
    drawLiveGraphs();
  });
  root.querySelector("#toggle-compare")?.addEventListener("change", (event) => {
    compareOn = event.target.checked;
    syncCompare();
    paint();
  });
  root.querySelector("#pause-reverse")?.addEventListener("change", (event) => {
    pauseAtReverse = event.target.checked;
  });
  root.querySelector("#auto-record")?.addEventListener("change", (event) => {
    autoRecord = event.target.checked;
  });
  root.querySelector("#vehicle-kind")?.addEventListener("change", (event) => {
    vehicleKind = event.target.value;
    scenes.traffic.setKind?.(vehicleKind);
    paint();
  });
  root.querySelector("#btn-record").addEventListener("click", () => {
    trials.record(trialSnapshot());
  });
  root.querySelector("#btn-clear").addEventListener("click", () => trials.clear());
  root.querySelectorAll("[data-graph]").forEach((box) => {
    box.addEventListener("change", () => {
      graphs[box.dataset.graph] = box.checked;
      root.querySelector(`#wrap-${box.dataset.graph}`).hidden = !box.checked;
      drawLiveGraphs();
    });
  });
  const onGraphClick = (event) => {
    if (running) return;
    seek(timeAtPointer(event.currentTarget, event, state.duration));
  };
  [graphXt, graphVt, graphAt].forEach((el) => el?.addEventListener("click", onGraphClick));
  tableBody?.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-t]");
    if (!row || running) return;
    seek(Number(row.dataset.t));
  });
  diagram?.addEventListener("click", (event) => {
    if (running || !diagram) return;
    const rect = diagram.getBoundingClientRect();
    const dprView = createView(diagram, state, 0.42, cameraOpts());
    const hit = hitDotAt(dprView, state, event.clientX - rect.left, event.clientY - rect.top, dprView.axisY, sampleDt);
    if (hit) seek(hit.time);
  });

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("keydown", onKey);
  window.addEventListener("pointerdown", () => unlockRepresentSceneAudio(), { once: true });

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
    hushRepresentSceneAudio();
    download.destroy();
    unbindFullscreen?.();
    unbindHud?.();
    unbindTutorial?.();
    unbindVn?.();
    resize.disconnect();
    window.removeEventListener("keydown", onKey);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
    [graphXt, graphVt, graphAt].forEach((el) => el?.removeEventListener("click", onGraphClick));
  };
}

void cloneParams;
