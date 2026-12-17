import {
  AXIS_MAX,
  AXIS_MIN,
  createState,
  displayedPosition,
  displacement,
  evaluateChallenge,
  formatAllowedDirectionChanges,
  formatDistance,
  formatSignedMeters,
  generateChallenge,
  nudgeDisplayed,
  reset as resetState,
  setDisplayedPosition,
  setPositiveRight,
  setWorldPosition,
  teacherReport,
} from "/lib/vectors1d.js";
import { renderXYScatter } from "../graphs.js";
import {
  bindCameraMode,
  bindChallenge,
  bindDownload,
  bindFullscreen,
  bindIdentityToggle,
  bindLabTabs,
  bindResetButtons,
  bindTeacher,
  createTrialBook,
} from "../platform/lab-kit.js";
import { bindTutorial } from "../platform/tutorial.js";
import { CAMERA, cameraRange } from "/lib/camera.js";
import { LAB_EVENTS, createLabBus } from "../shared/lab-events.js";
import { bindVnLab } from "../visual-novel/renderer/vn-lab.js";
import { scalars1dBriefingStory } from "../visual-novel/stories/scalars-1d/briefing.js";
import {
  hushMotionAudio,
  setMotionAmbience,
  setMotionMuted,
  setMotionVolume,
  stopMotor,
  syncGaitSounds,
  unlockMotionAudio,
} from "../scenarios-1d/audio.js";
import { createCorridorScene } from "../scenarios-1d/corridor.js";
import { createHallwayScene } from "../scenarios-1d/hallway.js";
import {
  createMotion,
  flavorChallengePrompt,
  followDrag,
  nearestPlace,
  placesFor,
  snapMotion,
  tickMotion,
  travelTo,
} from "../scenarios-1d/math.js";
import { createScenarioView, xToWorld as sceneXToWorld } from "../scenarios-1d/motion.js";
import { createRobotScene } from "../scenarios-1d/robot.js";
import { createTrainScene } from "../scenarios-1d/train.js";
import { bindVisualModeBar, loadVisualPrefs, visualModeMarkup } from "../scenarios-1d/visual-mode.js";

const MIN_X = AXIS_MIN;
const MAX_X = AXIS_MAX;
const DRAG_PX = 8;

function worldToX(world, view) {
  return view.originX + world * view.scale;
}

function xToWorld(px, view) {
  return (px - view.originX) / view.scale;
}

function createView(canvas, followX, cameraOpts = {}) {
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const w = Math.round(cssW * dpr);
  const h = Math.round(cssH * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const pad = { l: 36, r: 36, t: 28, b: 42 };
  const range = cameraRange([followX], {
    mode: CAMERA.ORIGIN,
    pad: 1.5,
    minSpan: MAX_X - MIN_X,
    followSpan: 16,
    followEdge: 2,
    ...cameraOpts,
  });
  const min = range.lo;
  const max = range.hi;
  const plotW = cssW - pad.l - pad.r;
  const scale = plotW / Math.max(max - min, 1);
  const originX = pad.l + (0 - min) * scale;
  const axisY = cssH * 0.55;
  return { cssW, cssH, dpr, pad, scale, originX, axisY, min, max };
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

function renderAxis(canvas, state, showVectors, cameraOpts, visualX) {
  const markerWorld = Number.isFinite(visualX) ? visualX : state.currentPosition;
  const view = createView(canvas, markerWorld, cameraOpts);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.cssW, view.cssH);

  const sky = ctx.createLinearGradient(0, 0, 0, view.cssH);
  sky.addColorStop(0, "#d7ebf7");
  sky.addColorStop(1, "#f4efe6");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.cssW, view.cssH);

  const y = view.axisY;
  ctx.strokeStyle = "#1b2430";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(view.pad.l, y);
  ctx.lineTo(view.cssW - view.pad.r, y);
  ctx.stroke();

  const posEnd = state.positiveRight ? view.cssW - view.pad.r : view.pad.l;
  drawArrow(ctx, view.originX, y, posEnd, y, "#1c6b73");
  ctx.fillStyle = "#4d5a68";
  ctx.font = "600 12px Figtree, sans-serif";
  if (state.positiveRight) {
    ctx.textAlign = "right";
    ctx.fillText("positive →", view.cssW - 18, y - 18);
    ctx.textAlign = "left";
    ctx.fillText("← negative", 18, y - 18);
  } else {
    ctx.textAlign = "left";
    ctx.fillText("← positive", 18, y - 18);
    ctx.textAlign = "right";
    ctx.fillText("negative →", view.cssW - 18, y - 18);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = "12px IBM Plex Mono, monospace";
  for (let world = Math.floor(view.min); world <= Math.ceil(view.max); world += 1) {
    const x = worldToX(world, view);
    const major = world % 5 === 0;
    ctx.strokeStyle = "rgba(27,36,48,0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - (major ? 10 : 5));
    ctx.lineTo(x, y + (major ? 10 : 5));
    ctx.stroke();
    if (major) {
      const label = state.positiveRight ? world : -world;
      ctx.fillStyle = "#1b2430";
      ctx.fillText(String(label), x, y + 14);
    }
  }

  const x0 = worldToX(0, view);
  ctx.fillStyle = "#1b2430";
  ctx.font = "600 11px Figtree, sans-serif";
  ctx.fillText("origin", x0, y + 32);

  const xInit = worldToX(state.initialPosition, view);
  const xNow = worldToX(markerWorld, view);
  const xDisp = worldToX(state.currentPosition, view);
  if (showVectors && Math.abs(state.currentPosition - state.initialPosition) > 0.05) {
    drawArrow(ctx, xInit, y - 36, xDisp, y - 36, "#c45c26");
    ctx.fillStyle = "#c45c26";
    ctx.font = "600 12px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("displacement", (xInit + xDisp) / 2, y - 54);
  } else if (showVectors) {
    ctx.fillStyle = "#4d5a68";
    ctx.font = "600 12px Figtree, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Δx = 0", xDisp, y - 48);
  }

  ctx.beginPath();
  ctx.fillStyle = "rgba(240,162,2,0.2)";
  ctx.arc(xNow, y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = "#f0a202";
  ctx.strokeStyle = "#7a3e08";
  ctx.lineWidth = 2;
  ctx.arc(xNow, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return view;
}

export function mountVectors1D(root) {
  const canvas = root.querySelector("#axis-canvas");
  const readX = root.querySelector("#read-x");
  const readDx = root.querySelector("#read-dx");
  const dxArrow = root.querySelector("#dx-arrow");
  const readD = root.querySelector("#read-d");
  const input = root.querySelector("#pos-input");
  const graphRange = root.querySelector("#graph-range");
  const trialBody = root.querySelector("#trial-body");
  const graphHeight = root.querySelector("#graph-height");
  const stage = root.querySelector(".vectors-1d-stage") || root.querySelector(".track-stage");
  const visualHost = root.querySelector("#visual-mode-host");
  const visualPrefs = loadVisualPrefs();
  if (visualHost) visualHost.innerHTML = visualModeMarkup(visualPrefs);
  setMotionMuted(visualPrefs.muted);
  setMotionVolume(visualPrefs.volume);

  let state = createState();
  let showVectors = true;
  let view = null;
  let lastCameraRange = { lo: MIN_X, hi: MAX_X };
  let camera;
  let dragging = false;
  let didDrag = false;
  let pointerStartX = 0;
  let autoRecord = false;
  let activeTab = "lab";
  let lastLabVisualMode = visualPrefs.mode === "classic" ? "classic" : "scenario";
  let storyViewTransient = false;
  let raf = 0;
  let lastTs = 0;
  const motion = createMotion(state.currentPosition);
  const labBus = createLabBus();
  const scenes = {
    hallway: createHallwayScene(),
    robot: createRobotScene(),
    train: createTrainScene(),
    corridor: createCorridorScene(),
  };

  const trials = createTrialBook({
    columns: 5,
    renderRow: (t) => `<tr>
      <td>${t.id}</td>
      <td>${formatSignedMeters(t.position)}</td>
      <td>${formatSignedMeters(t.displacement)}</td>
      <td>${formatDistance(t.distance)}</td>
      <td>${t.positiveRight ? "right" : "left"}</td>
    </tr>`,
    onChange() {
      trials.render(trialBody);
      drawCharts();
      download.sync();
    },
  });

  function snapshot() {
    return {
      position: displayedPosition(state),
      displacement: displacement(state),
      distance: state.distanceTraveled,
      positiveRight: state.positiveRight,
    };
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
      xMin: -12,
      xMax: 12,
      fitYName: "D",
      fitXName: "Δx",
      identity: identityOn()
        ? { yOfX: (dx) => Math.abs(dx), label: "D = |Δx|", xMin: -12, xMax: 12 }
        : null,
    });
    renderXYScatter(graphHeight, list, {
      xKey: "distance",
      yKey: "position",
      xLabel: "Distance (m)",
      yLabel: "Position (m)",
      color: "#1c6b73",
      xMin: 0,
      yMin: -12,
      yMax: 12,
      fitYName: "x",
      fitXName: "D",
    });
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
    return visualPrefs.scenario === "robot" || visualPrefs.scenario === "train" ? visualPrefs.scenario : "hallway";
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
    if (labVisual() === "story") return scenes.corridor;
    return scenes[scenarioId()] || scenes.hallway;
  }

  function flavorId() {
    return labVisual() === "story" ? "corridor" : scenarioId();
  }

  function cameraOpts() {
    return camera?.options({
      pad: 1.5,
      minSpan: MAX_X - MIN_X,
      followSpan: 16,
      followEdge: 2,
    });
  }

  function describeCard(host, spec) {
    const prompt =
      illustrated() ? flavorChallengePrompt(spec, flavorId()) || spec.prompt : spec.prompt;
    const allowed = formatAllowedDirectionChanges(spec.directionChanges);
    host.querySelector("#challenge-q").textContent = `${prompt} ${allowed}`;
    host.querySelector("#challenge-givens").innerHTML = spec.givens
      .map((row) => `<div><dt>${row.label}</dt><dd>${row.value}</dd></div>`)
      .join("");
    const t = spec.targets;
    host.querySelector("#challenge-goal").textContent =
      spec.type === "round-trip"
        ? `Target: Δx = 0 m and distance = ${formatDistance(t.distance)}`
        : `Target: x = ${formatSignedMeters(t.position)} and distance = ${formatDistance(t.distance)}`;
    host.querySelector("#challenge-unknown").textContent = `Find ${spec.unknownLabel}.`;
  }

  function describeFeedback(host, challengeState) {
    const feedback = host.querySelector("#challenge-feedback");
    const reveal = host.querySelector("#btn-reveal");
    if (!challengeState.spec || !challengeState.attempted) {
      feedback.className = "feedback";
      feedback.textContent = "The solution stays hidden until you check.";
      reveal.disabled = true;
      return;
    }
    const result = challengeState.last;
    feedback.className = `feedback ${result.ok ? "hit" : "miss"}`;
    let text = `Yours: x = ${formatSignedMeters(result.position)}, D = ${formatDistance(result.distance)}. `;
    text += result.ok
      ? "Close enough."
      : "Distance is path length. Turning around adds meters without changing the final shortcut.";
    if (challengeState.revealed) text += ` Hint: ${challengeState.spec.solutionHint}`;
    feedback.textContent = text;
    reveal.disabled = false;
  }

  const challenge = bindChallenge(root, {
    generate: generateChallenge,
    apply(spec) {
      if (!spec) return;
      state = createState({ positiveRight: state.positiveRight });
      snapMotion(motion, state.currentPosition);
      Object.values(scenes).forEach((scene) => scene.reset?.());
      paint();
    },
    describeCard,
    describeFeedback,
    onGrade(ok) {
      unlockMotionAudio();
      activeScene().notifyGrade?.(ok);
      paint();
    },
  });

  function syncStage() {
    const scenarioOn = illustrated() && activeTab === "lab";
    stage?.classList.toggle("scenario-stage", scenarioOn);
    canvas?.setAttribute(
      "aria-label",
      scenarioOn ? `${activeScene().id} one-dimensional motion` : "One-dimensional position axis",
    );
    if (scenarioOn && !visualPrefs.muted) setMotionAmbience(flavorId());
    else {
      setMotionAmbience("");
      stopMotor();
    }
  }

  function paintReadouts() {
    const x = displayedPosition(state);
    const dx = displacement(state);
    readX.textContent = formatSignedMeters(x);
    readD.textContent = formatDistance(state.distanceTraveled);
    readDx.childNodes[0].textContent = `${formatSignedMeters(dx)} `;
    dxArrow.textContent = Math.abs(dx) < 0.05 ? "" : dx > 0 ? "→" : "←";
    if (document.activeElement !== input) input.value = String(Math.round(x * 10) / 10);
    root.querySelector("#dir-right").classList.toggle("active", state.positiveRight);
    root.querySelector("#dir-left").classList.toggle("active", !state.positiveRight);
    teacher.refresh();
  }

  function paint() {
    if (activeTab === "lab") {
      if (illustrated()) {
        view = createScenarioView(canvas, motion.displayX, cameraOpts());
        lastCameraRange = { lo: view.min, hi: view.max };
        const ctx = canvas.getContext("2d");
        ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        ctx.clearRect(0, 0, view.cssW, view.cssH);
        activeScene().draw(ctx, view, {
          state,
          motion,
          showVectors,
          challenge: challenge.state,
          now: Date.now(),
        });
      } else {
        view = renderAxis(canvas, state, showVectors, cameraOpts(), motion.displayX);
        lastCameraRange = { lo: view.min, hi: view.max };
      }
    }
    paintReadouts();
  }

  function loop(ts) {
    raf = requestAnimationFrame(loop);
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    tickMotion(motion, ts, dt);
    if (illustrated()) syncGaitSounds(motion, flavorId());
    else stopMotor();
    paint();
    const scenarioOn = activeTab === "lab" && illustrated();
    if (!scenarioOn && !motion.moving && !motion.turning && !motion.dragging) {
      cancelAnimationFrame(raf);
      raf = 0;
      lastTs = 0;
    }
  }

  function syncLoop() {
    const scenarioOn = activeTab === "lab" && illustrated();
    const traveling = motion.moving || motion.turning || motion.dragging;
    const need = activeTab === "lab" && (scenarioOn || traveling);
    if (need && !raf) {
      lastTs = 0;
      raf = requestAnimationFrame(loop);
    }
    if (!need && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      lastTs = 0;
      stopMotor();
      if (activeTab === "lab") paint();
    }
  }

  function applyVisualMode(prefs) {
    unlockMotionAudio();
    setMotionMuted(prefs.muted);
    setMotionVolume(prefs.volume);
    storyViewTransient = false;
    if (prefs.mode === "classic" || prefs.mode === "scenario") {
      lastLabVisualMode = prefs.mode;
    }
    if (activeTab !== "lab") {
      root.querySelector("#tab-btn-lab")?.click();
    }
    syncStage();
    syncLoop();
    paint();
  }

  const visualPaint = bindVisualModeBar(root, {
    prefs: visualPrefs,
    onChange: applyVisualMode,
  });

  function emitMove(prev) {
    if (state.currentPosition === prev) return;
    labBus.emit(LAB_EVENTS.NUDGED, { controlId: "axis" });
    const reversing = Math.sign(state.currentPosition - prev) !== 0 && Math.sign(state.currentPosition - prev) !== motion.facing;
    activeScene().notifyMove?.({
      from: prev,
      to: state.currentPosition,
      reversing,
    });
  }

  function animateToCurrent() {
    travelTo(motion, state.currentPosition, performance.now());
    syncLoop();
    paint();
  }

  function moveDisplayed(next) {
    const prev = state.currentPosition;
    setDisplayedPosition(state, next);
    emitMove(prev);
    animateToCurrent();
  }

  const onPointerDown = (event) => {
    if (!view) return;
    event.preventDefault();
    unlockMotionAudio();
    const rect = canvas.getBoundingClientRect();
    pointerStartX = event.clientX;
    didDrag = false;
    dragging = true;
    canvas.style.cursor = "grabbing";
    canvas.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event) => {
    if (!dragging || !view) return;
    if (!didDrag && Math.abs(event.clientX - pointerStartX) < DRAG_PX) return;
    didDrag = true;
    const rect = canvas.getBoundingClientRect();
    const mapper = illustrated() ? sceneXToWorld : xToWorld;
    followDrag(motion, mapper(event.clientX - rect.left, view));
    paint();
  };
  const onPointerUp = (event) => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = "grab";
    if (!view) return;
    const rect = canvas.getBoundingClientRect();
    const mapper = illustrated() ? sceneXToWorld : xToWorld;
    let world = mapper(event.clientX - rect.left, view);
    if (illustrated()) {
      const place = nearestPlace(placesFor(flavorId()), world, 0.45);
      if (place && !didDrag) world = place.x;
    }
    const prev = state.currentPosition;
    if (didDrag) {
      setWorldPosition(state, motion.displayX);
      snapMotion(motion, state.currentPosition);
    } else {
      setWorldPosition(state, world);
      travelTo(motion, state.currentPosition, performance.now());
    }
    emitMove(prev);
    didDrag = false;
    syncLoop();
    paint();
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  const download = bindDownload(root, {
    filename: "ap-physics-1-1-1-trials",
    getTable() {
      return {
        title: "AP Physics 1 — 1.1 Scalars and Vectors in One Dimension",
        columns: [
          "Trial",
          "Position (m)",
          "Displacement (m)",
          "Distance (m)",
          "Positive direction",
        ],
        rows: trials.list().map((t) => [
          t.id,
          t.position,
          t.displacement,
          t.distance,
          t.positiveRight ? "right" : "left",
        ]),
      };
    },
  });
  const unbindFullscreen = bindFullscreen(root.querySelector("#btn-fullscreen"));
  const unbindTutorial = bindTutorial(root, { simulationId: "1-1", bus: labBus });
  const unbindVn = bindVnLab(root, { bus: labBus, story: scalars1dBriefingStory });
  const onReset = () => {
    if (autoRecord && state.distanceTraveled > 0) trials.record(snapshot());
    state = resetState(state);
    snapMotion(motion, state.currentPosition);
    Object.values(scenes).forEach((scene) => scene.reset?.());
    labBus.emit(LAB_EVENTS.EXPERIMENT_RESET, { controlId: "btn-reset-run" });
    paint();
  };
  const onNeg = () => {
    const prev = state.currentPosition;
    nudgeDisplayed(state, -1);
    emitMove(prev);
    animateToCurrent();
  };
  const onPos = () => {
    const prev = state.currentPosition;
    nudgeDisplayed(state, 1);
    emitMove(prev);
    animateToCurrent();
  };
  const onCheck = () => {
    unlockMotionAudio();
    if (challenge.state.active && challenge.state.spec) {
      challenge.markAttempt(evaluateChallenge(state, challenge.state.spec));
    }
    if (autoRecord && state.distanceTraveled > 0) trials.record(snapshot());
    paint();
  };
  const onKey = (event) => {
    if (event.target.matches("input, textarea, button, select")) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onPos();
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onNeg();
    }
  };

  const showTab = bindLabTabs(root, (name) => {
    activeTab = name;
    syncStage();
    syncLoop();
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
  root.querySelector("#nudge-neg").addEventListener("click", onNeg);
  root.querySelector("#nudge-pos").addEventListener("click", onPos);
  root.querySelector("#btn-check").addEventListener("click", onCheck);
  root.querySelector("#dir-right").addEventListener("click", () => {
    setPositiveRight(state, true);
    paint();
  });
  root.querySelector("#dir-left").addEventListener("click", () => {
    setPositiveRight(state, false);
    paint();
  });
  input.addEventListener("change", () => {
    const n = Number(input.value);
    if (Number.isFinite(n)) moveDisplayed(n);
  });
  root.querySelector("#toggle-vectors").addEventListener("change", (event) => {
    showVectors = event.target.checked;
    paint();
  });
  root.querySelector("#auto-record").addEventListener("change", (event) => {
    autoRecord = event.target.checked;
  });
  root.querySelector("#btn-record").addEventListener("click", () => trials.record(snapshot()));
  root.querySelector("#btn-clear").addEventListener("click", () => trials.clear());
  window.addEventListener("keydown", onKey);
  const resize = new ResizeObserver(() => {
    paint();
    drawCharts();
  });
  resize.observe(canvas);
  resize.observe(graphRange);
  resize.observe(graphHeight);
  trials.render(trialBody);
  download.sync();
  syncStage();
  syncLoop();
  paint();
  drawCharts();
  labBus.on(LAB_EVENTS.STORY_AWAITS_LAB, () => {
    if (visualPrefs.mode !== "story") {
      storyViewTransient = true;
      visualPrefs.mode = "story";
      visualPaint?.();
    }
    if (activeTab !== "lab") showTab("lab");
    else {
      syncStage();
      syncLoop();
      paint();
    }
  });
  labBus.on(LAB_EVENTS.STORY_RESUMES, () => {
    if (!storyViewTransient) return;
    storyViewTransient = false;
    visualPrefs.mode = lastLabVisualMode === "classic" ? "classic" : "scenario";
    visualPaint?.();
  });

  return () => {
    if (raf) cancelAnimationFrame(raf);
    hushMotionAudio();
    download.destroy();
    unbindFullscreen?.();
    unbindTutorial?.();
    unbindVn?.();
    resize.disconnect();
    window.removeEventListener("keydown", onKey);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
  };
}
