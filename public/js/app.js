import { CAMERA } from "/lib/camera.js";
import {
  analyzeLaunch,
  analytical,
  clamp,
  generateChallenge,
  goalTolerance,
  measuredGoal,
  createLaunchState,
  launch as startLaunch,
  pause as pauseSim,
  predictedTrajectory,
  rangeError,
  resume as resumeSim,
  step,
  sweepAngles,
} from "/lib/projectile.js";
import { renderTheoryGraphs, renderTrialGraphs } from "./graphs.js";
import { renderFbd, renderSimulation } from "./render.js";
import {
  bindCameraMode,
  bindDownload,
  bindFullscreen,
  bindSceneHudRedraw,
  bindResetButtons,
  cameraModeControls,
  decorateActionButtons,
  labIconToolbar,
  setButtonLabel,
  setStagePlaying,
} from "./platform/lab-kit.js";
import { bindTheoryVisuals } from "./platform/theory-visuals.js";
import { bindLearningTutorial } from "./learning/engine/instruction-window.js";
import { LAB_EVENTS, bindSimEvents, createLabBus } from "./shared/lab-events.js";
import { bindVnLab } from "./visual-novel/renderer/vn-lab.js";
import { planetById, planetChipStyle, planetIcon, sceneForGravity } from "/lib/planets.js";
import { challengeQuestionKey, createArenaScoreboard } from "/lib/challenge-scoreboard.js";
import { createBasketballScene } from "./scenarios/basketball.js";
import { createMissileScene } from "./scenarios/missile.js";
import { createDroneScene } from "./scenarios/drone.js";
import { createFacilityScene } from "./scenarios/facility.js";
import {
  bindVisualModeBar,
  loadVisualPrefs,
  saveVisualPrefs,
  visualModeMarkup,
} from "./scenarios/visual-mode.js";
import {
  hushScenarioAudio,
  setScenarioMuted,
  setScenarioVolume,
  unlockScenarioAudio,
} from "./scenarios/audio.js";

const toolbarSlot = document.getElementById("lab-icon-toolbar");
if (toolbarSlot && !toolbarSlot.querySelector("#btn-reset")) {
  toolbarSlot.innerHTML = labIconToolbar();
}

const $ = (id) => document.getElementById(id);
const THEORY_EXAMPLE = { v0: 20, g: 9.8 };

const ui = {
  v0: 20,
  angleDeg: 45,
  g: 9.8,
};

const SCENARIOS = {
  "max-range": { angleDeg: 45, v0: 20, planet: "earth" },
  "pair-30": { angleDeg: 30, v0: 20, planet: "earth" },
  "pair-60": { angleDeg: 60, v0: 20, planet: "earth" },
  vertical: { angleDeg: 90, v0: 20, planet: "earth" },
  slow: { angleDeg: 45, v0: 10, planet: "earth" },
  fast: { angleDeg: 45, v0: 40, planet: "earth" },
  moon: { angleDeg: 45, v0: 20, planet: "moon" },
  jupiter: { angleDeg: 45, v0: 20, planet: "jupiter" },
};

const labBus = createLabBus();
let sim = createLaunchState(ui);
let trials = [];
let predicted = predictedTrajectory(ui);
let ghost = [];
let debugMode = false;
let autoRecord = false;
let planetId = "earth";
let planetBackgrounds = true;
let activeTab = "lab";
let playback = 1;
let scenarioId = "max-range";
let showForces = true;
let showNet = true;
let showVelocity = true;
let showAccel = true;
let yLock = null;
const visualPrefs = loadVisualPrefs();
let lastLabVisualMode = visualPrefs.mode === "classic" ? "classic" : "scenario";
let storyViewTransient = false;
const personified = {
  basketball: createBasketballScene(),
  missile: createMissileScene(),
  drone: createDroneScene(),
  facility: createFacilityScene(),
};

function canvasMode() {
  return visualPrefs.mode;
}

function personifiedScene() {
  const mode = canvasMode();
  if (mode === "story") return personified.facility;
  if (mode !== "scenario") return null;
  return personified[visualPrefs.scenario] ?? null;
}

function eachPersonified(fn) {
  Object.values(personified).forEach(fn);
}
let paintVisualBar = () => {};
let challenge = {
  active: false,
  attempted: false,
  revealed: false,
  lastMeasured: null,
  spec: null,
};
const arenaScoreboard = createArenaScoreboard();

const els = {
  canvas: $("sim-canvas"),
  graphRange: $("graph-range"),
  graphHeight: $("graph-height"),
  graphTheoryRange: $("graph-theory-range"),
  graphTheoryHeight: $("graph-theory-height"),
  panelLab: $("panel-lab"),
  panelTheory: $("panel-theory"),
  panelStory: $("panel-story"),
  tabLab: $("tab-btn-lab"),
  tabTheory: $("tab-btn-theory"),
  tabStory: $("tab-btn-story"),
  openTheory: $("open-theory"),
  angle: $("angle"),
  velocity: $("velocity"),
  gravity: $("gravity"),
  angleRead: $("angle-readout"),
  velRead: $("velocity-readout"),
  gRead: $("gravity-readout"),
  planetBackgrounds: $("planet-backgrounds"),
  launch: $("btn-launch"),
  pause: $("btn-pause"),
  reset: $("btn-reset"),
  record: $("btn-record"),
  clear: $("btn-clear"),
  autoRecord: $("auto-record"),
  identityToggle: $("toggle-identity"),
  trialBody: $("trial-body"),
  challengeToggle: $("challenge-toggle"),
  challengeBody: $("challenge-body"),
  challengeQ: $("challenge-q"),
  challengeGivens: $("challenge-givens"),
  challengeGoal: $("challenge-goal"),
  challengeUnknown: $("challenge-unknown"),
  challengeFeedback: $("challenge-feedback"),
  reveal: $("btn-reveal"),
  newTarget: $("btn-new-target"),
  debugToggle: $("debug-toggle"),
  debugLine: $("debug-line"),
  fbd: $("fbd-canvas"),
  step: $("btn-step"),
  check: $("btn-check"),
  vectors: $("toggle-vectors"),
  net: $("toggle-net"),
  velocityToggle: $("toggle-velocity"),
  accel: $("toggle-accel"),
};

const visualHost = $("visual-mode-host");
if (visualHost) visualHost.innerHTML = visualModeMarkup(visualPrefs);
setScenarioMuted(visualPrefs.muted);
setScenarioVolume(visualPrefs.volume);

const cameraHost = $("camera-host");
if (cameraHost && !cameraHost.querySelector("[data-camera]")) {
  cameraHost.innerHTML = cameraModeControls(1);
}

const camera = bindCameraMode(document, {
  objectCount: 1,
  rangeForLock() {
    const g = Math.max(ui.g, 0.01);
    const maxR = Math.max((ui.v0 * ui.v0) / g, 8);
    return { lo: -2, hi: maxR * 1.12 };
  },
  onChange(mode) {
    if (mode === CAMERA.STATIONARY) {
      const g = Math.max(ui.g, 0.01);
      yLock = { lo: 0, hi: Math.max((ui.v0 * ui.v0) / (2 * g), 4) * 1.2 };
    } else {
      yLock = null;
    }
    drawAll();
  },
});

const download = bindDownload(document, {
  filename: "ap-physics-1-1-5-trials",
  getTable() {
    return {
      title: "AP Physics 1 — 1.5 Vectors and Motion in Two Dimensions",
      columns: [
        "Trial",
        "Angle (deg)",
        "Velocity (m/s)",
        "Gravity (m/s²)",
        "Time (s)",
        "Max height (m)",
        "Range (m)",
      ],
      rows: trials.map((t) => [t.id, t.angleDeg, t.v0, t.g, t.time, t.maxHeight, t.range]),
    };
  },
});
bindFullscreen($("btn-fullscreen"));
bindSceneHudRedraw(drawAll);

function fmt(n, digits) {
  if (!Number.isFinite(n)) return "—";
  return n.toFixed(digits);
}

function paramsMatch(a, b) {
  return a.v0 === b.v0 && a.angleDeg === b.angleDeg && a.g === b.g;
}

function flightLocked() {
  return sim.isRunning || (sim.landed && sim.trajectory.length > 1);
}

function planetChips() {
  return document.querySelectorAll(".chip[data-planet]");
}

function decoratePlanetChips() {
  for (const chip of planetChips()) {
    const id = chip.dataset.planet;
    if (!id) continue;
    const theme = planetChipStyle(id);
    if (theme) chip.setAttribute("style", theme);
    chip.classList.add("planet-chip");
    if (chip.querySelector(".planet-icon")) continue;
    chip.insertAdjacentHTML("afterbegin", planetIcon(id));
  }
}

decoratePlanetChips();

function currentScene() {
  return sceneForGravity({ planetId, backgroundsOn: planetBackgrounds });
}

function syncPlanetChips() {
  for (const chip of planetChips()) {
    chip.classList.toggle("active", chip.dataset.planet === planetId);
  }
}

function syncReadouts() {
  const planet = planetById(planetId);
  els.angleRead.textContent = `${ui.angleDeg}°`;
  els.velRead.textContent = `${ui.v0} m/s`;
  els.gRead.textContent = planet
    ? `${ui.g.toFixed(1)} m/s² · ${planet.name}`
    : `${ui.g.toFixed(1)} m/s²`;
  for (const chip of document.querySelectorAll(".chip[data-angle]")) {
    chip.classList.toggle("active", Number(chip.dataset.angle) === ui.angleDeg);
  }
  syncPlanetChips();
  syncScenarioChips();
}

function setControlsEnabled() {
  const spec = challenge.active ? challenge.spec : null;
  const unknown = spec?.unknown;
  els.angle.disabled = Boolean(spec && unknown !== "angleDeg");
  els.velocity.disabled = Boolean(spec && unknown !== "v0");
  els.gravity.disabled = Boolean(spec && unknown !== "g");
  for (const chip of document.querySelectorAll(".chip[data-angle]")) {
    chip.disabled = els.angle.disabled;
  }
  for (const chip of planetChips()) {
    chip.disabled = els.gravity.disabled;
  }
  for (const chip of document.querySelectorAll("[data-scenario]")) {
    chip.disabled = Boolean(spec);
  }
}

function updateLive() {
  $("m-t").textContent = `${fmt(sim.t, 2)} s`;
  $("m-x").textContent = `${fmt(sim.x, 1)} m`;
  $("m-y").textContent = `${fmt(Math.max(0, sim.y), 1)} m`;
  $("m-vx").textContent = `${fmt(sim.vx, 1)} m/s`;
  $("m-vy").textContent = `${fmt(sim.vy, 1)} m/s`;
  $("m-speed").textContent = `${fmt(sim.speed, 1)} m/s`;

  if (sim.landed) {
    $("m-tof").textContent = `${fmt(sim.measuredTimeOfFlight, 2)} s`;
    $("m-hmax").textContent = `${fmt(sim.measuredMaxHeight, 1)} m`;
    $("m-range").textContent = `${fmt(sim.measuredRange, 1)} m`;
  } else {
    $("m-tof").textContent = "—";
    $("m-hmax").textContent = "—";
    $("m-range").textContent = "—";
  }

  if (debugMode) {
    const report = analyzeLaunch({ v0: sim.v0, angleDeg: sim.angleDeg, g: sim.g });
    const a = report.analytical;
    const s = report.simulated;
    els.debugLine.hidden = false;
    els.debugLine.textContent =
      `Equations  T=${fmt(a.timeOfFlight, 2)} s  H=${fmt(a.maxHeight, 2)} m  R=${fmt(a.range, 2)} m   ·   ` +
      `Simulated  T=${fmt(s.timeOfFlight, 2)} s  H=${fmt(s.maxHeight, 2)} m  R=${fmt(s.range, 2)} m`;
  } else {
    els.debugLine.hidden = true;
  }
}

function refreshPredicted() {
  predicted = predictedTrajectory(ui);
  if (flightLocked() && !paramsMatch(sim, ui)) {
    ghost = predictedTrajectory(ui);
  } else {
    ghost = [];
  }
}

function cameraLock() {
  const opts = camera.options();
  if (opts.mode !== CAMERA.STATIONARY) return null;
  return {
    lo: opts.lockLo,
    hi: opts.lockHi,
    yLo: yLock?.lo,
    yHi: yLock?.hi,
  };
}

function simFrame() {
  return {
    sim,
    pending: ui,
    predicted,
    ghost,
    challenge,
    scoreboard: arenaScoreboard.snapshot(),
    scene: currentScene(),
    planetId,
    cameraMode: camera.mode,
    cameraLock: cameraLock(),
    showForces,
    showVelocity,
    showAccel,
    showNet,
  };
}

function scenarioActive() {
  return Boolean(personifiedScene());
}

function drawSim() {
  if (activeTab !== "lab") return;
  const scene = currentScene();
  els.canvas.style.background = scene.skyBottom;
  if (scenarioActive()) {
    personifiedScene().render(els.canvas, simFrame());
  } else {
    renderSimulation(els.canvas, {
      sim,
      pending: ui,
      predicted,
      ghost,
      challenge: challenge.active ? { ...challenge.spec, active: true } : { active: false },
      scene,
      cameraMode: camera.mode,
      cameraLock: cameraLock(),
      showForces,
      showVelocity,
      showAccel,
      showNet,
    });
  }
  renderFbd(els.fbd, { sim, showNet });
}

function identityLaunch() {
  if (trials.length) {
    const { v0, g } = trials[0];
    if (g > 0 && trials.every((t) => t.v0 === v0 && t.g === g)) return { v0, g };
  }
  return { v0: ui.v0, g: ui.g };
}

function drawCharts() {
  if (activeTab === "lab") {
    const show = Boolean(els.identityToggle?.checked);
    const params = identityLaunch();
    const gOk = params.g > 0;
    renderTrialGraphs({
      rangeCanvas: els.graphRange,
      heightCanvas: els.graphHeight,
      trials,
      rangeIdentity:
        show && gOk
          ? { yOfX: (deg) => analytical(params.v0, deg, params.g).range, label: "R = v₀² sin(2θ) / g" }
          : null,
      heightIdentity:
        show && gOk
          ? { yOfX: (deg) => analytical(params.v0, deg, params.g).maxHeight, label: "H = v₀² sin²θ / (2g)" }
          : null,
    });
    return;
  }
  const curve = sweepAngles({ v0: THEORY_EXAMPLE.v0, g: THEORY_EXAMPLE.g, stepDeg: 1 }).points;
  renderTheoryGraphs({
    rangeCanvas: els.graphTheoryRange,
    heightCanvas: els.graphTheoryHeight,
    curve,
  });
}

function drawAll() {
  drawSim();
  drawCharts();
}

function renderTrials() {
  if (els.clear) els.clear.hidden = trials.length === 0;
  if (!trials.length) {
    els.trialBody.innerHTML =
      '<tr class="empty-row"><td colspan="7">No trials yet. Launch, then record a trial to start a data table.</td></tr>';
    download.sync();
    return;
  }
  const maxRange = Math.max(...trials.map((t) => t.range));
  els.trialBody.innerHTML = trials
    .map((t) => {
      const best = t.range === maxRange && maxRange > 0 ? "best" : "";
      return `<tr class="${best}">
        <td>${t.id}</td>
        <td>${t.angleDeg}°</td>
        <td>${t.v0} m/s</td>
        <td>${t.g.toFixed(1)}</td>
        <td>${fmt(t.time, 2)} s</td>
        <td>${fmt(t.maxHeight, 1)} m</td>
        <td>${fmt(t.range, 1)} m</td>
      </tr>`;
    })
    .join("");
  download.sync();
}

function syncScenarioChips() {
  scenarioId = matchingScenario();
  for (const chip of document.querySelectorAll("[data-scenario]")) {
    chip.classList.toggle("active", chip.dataset.scenario === scenarioId);
  }
}

function matchingScenario() {
  for (const [id, spec] of Object.entries(SCENARIOS)) {
    const planet = planetById(spec.planet);
    const g = planet?.g;
    if (
      ui.angleDeg === spec.angleDeg &&
      ui.v0 === spec.v0 &&
      Number.isFinite(g) &&
      Math.abs(ui.g - g) < 0.05 &&
      planetId === spec.planet
    ) {
      return id;
    }
  }
  return "custom";
}

function applyScenario(id) {
  if (els.angle.disabled && els.velocity.disabled && els.gravity.disabled) return;
  const spec = SCENARIOS[id];
  scenarioId = spec ? id : "custom";
  if (spec) {
    if (!els.angle.disabled) {
      ui.angleDeg = spec.angleDeg;
      els.angle.value = String(spec.angleDeg);
    }
    if (!els.velocity.disabled) {
      ui.v0 = spec.v0;
      els.velocity.value = String(spec.v0);
    }
    if (!els.gravity.disabled && spec.planet) {
      setPlanet(spec.planet);
      return;
    }
  }
  applyUiFromSliders();
}

function labSnapshot(extra = {}) {
  return {
    simulationId: "1-5",
    angleDeg: ui.angleDeg,
    v0: ui.v0,
    g: ui.g,
    trialCount: trials.length,
    running: Boolean(sim?.isRunning && !sim.landed),
    landed: Boolean(sim?.landed),
    ...extra,
  };
}

function applyUiFromSliders() {
  const before = { angleDeg: ui.angleDeg, v0: ui.v0, g: ui.g };
  const angle = Number(els.angle.value);
  const v0 = Number(els.velocity.value);
  const g = Number(els.gravity.value);
  if (Number.isFinite(angle)) ui.angleDeg = clamp(angle, 0, 90);
  if (Number.isFinite(v0) && els.velocity.value !== "") ui.v0 = clamp(v0, 1, 50);
  if (Number.isFinite(g) && els.gravity.value !== "") ui.g = clamp(g, 0.6, 25);
  const selected = planetById(planetId);
  if (selected && Math.abs(ui.g - selected.g) > 0.05) planetId = null;
  if (!sim.isRunning && !sim.landed && sim.t === 0) {
    sim = createLaunchState(ui);
  }
  syncReadouts();
  refreshPredicted();
  updateLive();
  drawAll();
  if (ui.angleDeg !== before.angleDeg) labBus.emit(LAB_EVENTS.LAUNCH_ANGLE_CHANGED, labSnapshot());
  if (ui.v0 !== before.v0) labBus.emit(LAB_EVENTS.LAUNCH_SPEED_CHANGED, labSnapshot());
  if (ui.g !== before.g) labBus.emit(LAB_EVENTS.GRAVITY_CHANGED, labSnapshot());
}

function setPlanet(id) {
  if (els.gravity.disabled) return;
  const planet = planetById(id);
  if (!planet) return;
  planetId = planet.id;
  els.gravity.value = String(planet.g);
  applyUiFromSliders();
}

function firePhysicsLaunch() {
  sim = startLaunch(createLaunchState(ui));
  acc = 0;
  setButtonLabel(els.pause, "Pause");
  refreshPredicted();
  updateLive();
  drawAll();
  labBus.emit(LAB_EVENTS.PROJECTILE_LAUNCHED, labSnapshot());
}

function doLaunch() {
  unlockScenarioAudio();
  if (scenarioActive()) {
    sim = createLaunchState(ui);
    acc = 0;
    personifiedScene().cueLaunch({
      vertical: Number(ui.angleDeg) === 90,
      challengeActive: Boolean(challenge.active),
      onRelease: firePhysicsLaunch,
    });
    setButtonLabel(els.pause, "Pause");
    refreshPredicted();
    updateLive();
    drawAll();
    return;
  }
  firePhysicsLaunch();
}

function doPause() {
  if (scenarioActive() && personifiedScene().isCinematic()) {
    const paused = personifiedScene().togglePause();
    setButtonLabel(els.pause, paused ? "Resume" : "Pause");
    return;
  }
  if (!sim.isRunning || sim.landed) return;
  if (sim.isPaused) {
    resumeSim(sim);
    setButtonLabel(els.pause, "Pause");
  } else {
    pauseSim(sim);
    setButtonLabel(els.pause, "Resume");
  }
}

function pauseButtonLabel() {
  if (scenarioActive() && personifiedScene().isCinematic()) {
    return personifiedScene().isPaused() ? "Resume" : "Pause";
  }
  return sim.isPaused ? "Resume" : "Pause";
}

function doStep() {
  if (sim.landed) return;
  unlockScenarioAudio();
  if (scenarioActive() && personifiedScene().isCinematic()) personifiedScene().skipToPhysics();
  else if (!sim.isRunning) firePhysicsLaunch();
  sim.isPaused = false;
  const n = Math.max(1, Math.round(0.1 / Math.max(sim.dt, 0.001)));
  for (let i = 0; i < n && sim.isRunning && !sim.landed; i += 1) step(sim);
  if (sim.landed) onLanded();
  else pauseSim(sim);
  setButtonLabel(els.pause, pauseButtonLabel());
  updateLive();
  drawAll();
}

function doCheck() {
  if (!challenge.active || !challenge.spec) {
    els.challengeFeedback.className = "feedback";
    els.challengeFeedback.textContent = "Turn on Challenge Mode, then launch and check.";
    return;
  }
  if (!sim.landed) {
    els.challengeFeedback.className = "feedback";
    els.challengeFeedback.textContent = "Launch first, then check against the target.";
    return;
  }
  challenge.attempted = true;
  challenge.lastMeasured = measuredGoal(sim, challenge.spec.goalKey);
  const err = rangeError(challenge.lastMeasured, challenge.spec.goalValue);
  const close = err.abs <= goalTolerance(challenge.spec.goalKey, challenge.spec.goalValue);
  if (!arenaScoreboard.graded) {
    const applied = arenaScoreboard.grade(close);
    if (applied.applied && scenarioActive() && visualPrefs.scenario === "basketball") {
      personified.basketball.notifyGrade?.(close);
    }
  }
  describeChallengeFeedback();
  drawAll();
}

function doReset() {
  hushScenarioAudio();
  eachPersonified((scene) => scene.reset());
  sim = createLaunchState(ui);
  acc = 0;
  setButtonLabel(els.pause, "Pause");
  refreshPredicted();
  updateLive();
  drawAll();
  labBus.emit(LAB_EVENTS.EXPERIMENT_RESET, labSnapshot());
}

function applyVisualMode(prefs) {
  unlockScenarioAudio();
  setScenarioMuted(prefs.muted);
  setScenarioVolume(prefs.volume);
  storyViewTransient = false;
  if (prefs.mode === "classic" || prefs.mode === "scenario") {
    lastLabVisualMode = prefs.mode;
  }
  if (activeTab !== "lab") showTab("lab");
  if (prefs.mode === "classic") {
    eachPersonified((scene) => {
      if (scene.isCinematic()) scene.reset();
    });
  } else if ((prefs.mode === "scenario" || prefs.mode === "story") && !sim.isRunning && !sim.landed) {
    eachPersonified((scene) => scene.reset());
  }
  drawAll();
}

function enterStoryView({ persist } = {}) {
  if (visualPrefs.mode !== "story") {
    storyViewTransient = !persist;
    visualPrefs.mode = "story";
    if (persist) saveVisualPrefs(visualPrefs);
    paintVisualBar();
  } else if (persist) {
    storyViewTransient = false;
    saveVisualPrefs(visualPrefs);
  }
}

function restoreLabVisualIfTransient() {
  if (!storyViewTransient) return;
  storyViewTransient = false;
  visualPrefs.mode = lastLabVisualMode === "classic" ? "classic" : "scenario";
  paintVisualBar();
}

function pushTrial({ angleDeg, v0, g, time, maxHeight, range }) {
  trials.push({
    id: trials.length + 1,
    angleDeg,
    v0,
    g,
    time,
    maxHeight,
    range,
  });
  renderTrials();
  drawCharts();
  labBus.emit(LAB_EVENTS.TRIAL_RECORDED, labSnapshot({ range, time, maxHeight }));
}

function recordTrial() {
  const report = analyzeLaunch({ v0: ui.v0, angleDeg: ui.angleDeg, g: ui.g });
  const useFlight = sim.landed && paramsMatch(sim, ui);
  pushTrial({
    angleDeg: ui.angleDeg,
    v0: ui.v0,
    g: ui.g,
    time: useFlight ? sim.measuredTimeOfFlight : report.simulated.timeOfFlight,
    maxHeight: useFlight ? sim.measuredMaxHeight : report.simulated.maxHeight,
    range: useFlight ? sim.measuredRange : report.simulated.range,
  });
}

function recordLandedTrial(state) {
  pushTrial({
    angleDeg: state.angleDeg,
    v0: state.v0,
    g: state.g,
    time: state.measuredTimeOfFlight,
    maxHeight: state.measuredMaxHeight,
    range: state.measuredRange,
  });
}

function clearTrials() {
  trials = [];
  renderTrials();
  drawCharts();
}

function setAngle(value) {
  if (els.angle.disabled) return;
  els.angle.value = String(value);
  applyUiFromSliders();
}

function goalDigits(goalKey) {
  return goalKey === "timeOfFlight" ? 2 : 1;
}

function formatSolution(spec) {
  if (spec.unknown === "angleDeg") {
    return spec.solution.map((a) => `${a.toFixed(1)}°`).join(" or ");
  }
  if (spec.unknown === "v0") return `${fmt(spec.solution[0], 1)} m/s`;
  return `${fmt(spec.solution[0], 1)} m/s²`;
}

function renderChallengeCard() {
  const spec = challenge.spec;
  if (!spec) return;
  els.challengeQ.textContent = spec.prompt;
  const givenRows = [];
  if (spec.givens.v0 != null) givenRows.push(["Initial speed v₀", `${spec.givens.v0} m/s`]);
  if (spec.givens.angleDeg != null) givenRows.push(["Launch angle θ", `${spec.givens.angleDeg}°`]);
  if (spec.givens.g != null) givenRows.push(["Gravity g", `${spec.givens.g.toFixed(1)} m/s²`]);
  els.challengeGivens.innerHTML = givenRows
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
    .join("");
  els.challengeGoal.textContent = `Target ${spec.goalLabel}: ${fmt(spec.goalValue, goalDigits(spec.goalKey))} ${spec.goalUnit}`;
  els.challengeUnknown.textContent = `Solve for ${spec.unknownLabel}. Only that slider is unlocked.`;
}

function describeChallengeFeedback() {
  const spec = challenge.spec;
  if (!spec || !challenge.attempted) {
    els.challengeFeedback.className = "feedback";
    els.challengeFeedback.textContent = "The solution stays hidden until you launch.";
    els.reveal.disabled = true;
    return;
  }
  const err = rangeError(challenge.lastMeasured, spec.goalValue);
  const close = err.abs <= goalTolerance(spec.goalKey, spec.goalValue);
  els.challengeFeedback.className = `feedback ${close ? "hit" : "miss"}`;
  const digits = goalDigits(spec.goalKey);
  let text = `Yours: ${fmt(challenge.lastMeasured, digits)} ${spec.goalUnit}. Target: ${fmt(spec.goalValue, digits)} ${spec.goalUnit}. Difference: ${fmt(err.abs, digits)} ${spec.goalUnit}.`;
  if (close) text += " Close enough.";
  else if (spec.type === "angle-range") text += " Complementary angles can produce the same range.";
  if (challenge.revealed) text += ` Answer: ${formatSolution(spec)}.`;
  els.challengeFeedback.textContent = text;
  els.reveal.disabled = false;
}

function applyChallengeGivens(spec) {
  if (spec.givens.v0 != null) {
    ui.v0 = spec.givens.v0;
    els.velocity.value = String(ui.v0);
  }
  if (spec.givens.angleDeg != null) {
    ui.angleDeg = spec.givens.angleDeg;
    els.angle.value = String(ui.angleDeg);
  }
  if (spec.givens.g != null) {
    ui.g = spec.givens.g;
    els.gravity.value = String(ui.g);
    planetId = null;
  }
  if (spec.unknown === "angleDeg") {
    ui.angleDeg = spec.secrets.angleDeg >= 45 ? 25 : 65;
    els.angle.value = String(ui.angleDeg);
  } else if (spec.unknown === "v0") {
    ui.v0 = spec.secrets.v0 >= 25 ? 12 : 36;
    els.velocity.value = String(ui.v0);
  } else if (spec.unknown === "g") {
    ui.g = spec.secrets.g >= 10 ? 5.0 : 14.0;
    els.gravity.value = String(ui.g);
    planetId = null;
  }
}

function loadChallenge(spec) {
  challenge.spec = spec;
  challenge.attempted = false;
  challenge.revealed = false;
  challenge.lastMeasured = null;
  arenaScoreboard.beginQuestion(challengeQuestionKey(spec, String(Date.now())));
  applyChallengeGivens(spec);
  renderChallengeCard();
  describeChallengeFeedback();
  setControlsEnabled();
  syncReadouts();
  doReset();
}

function newChallenge() {
  loadChallenge(generateChallenge());
}

function setChallenge(on) {
  challenge.active = on;
  els.challengeBody.hidden = !on;
  if (on) newChallenge();
  else {
    challenge.spec = null;
    arenaScoreboard.reset();
    setControlsEnabled();
    syncReadouts();
    refreshPredicted();
    drawAll();
  }
}

function onLanded() {
  labBus.emit(
    LAB_EVENTS.PROJECTILE_LANDED,
    labSnapshot({
      range: sim.measuredRange,
      time: sim.measuredTimeOfFlight,
      maxHeight: sim.measuredMaxHeight,
    }),
  );
  if (autoRecord) recordLandedTrial(sim);
  if (challenge.active && challenge.spec) {
    challenge.attempted = true;
    challenge.lastMeasured = measuredGoal(sim, challenge.spec.goalKey);
    describeChallengeFeedback();
  }
  if (scenarioActive()) personifiedScene().notifyLanded(simFrame());
}

bindTheoryVisuals(document);

function showTab(name) {
  activeTab = name;
  const lab = name === "lab";
  const theory = name === "theory";
  const story = name === "story";
  els.panelLab.hidden = !lab;
  els.panelTheory.hidden = !theory;
  if (els.panelStory) els.panelStory.hidden = !story;
  els.tabLab.classList.toggle("active", lab);
  els.tabTheory.classList.toggle("active", theory);
  els.tabStory?.classList.toggle("active", story);
  els.tabLab.setAttribute("aria-selected", String(lab));
  els.tabTheory.setAttribute("aria-selected", String(theory));
  els.tabStory?.setAttribute("aria-selected", String(story));
  const visualHostEl = $("visual-mode-host");
  if (visualHostEl) visualHostEl.hidden = !lab;
  requestAnimationFrame(() => {
    drawAll();
  });
}

els.angle.addEventListener("input", applyUiFromSliders);
els.velocity.addEventListener("input", applyUiFromSliders);
els.gravity.addEventListener("input", applyUiFromSliders);
els.launch.addEventListener("click", doLaunch);
els.pause.addEventListener("click", doPause);
els.step?.addEventListener("click", doStep);
els.check?.addEventListener("click", doCheck);
bindResetButtons(document, doReset);
els.record.addEventListener("click", recordTrial);
els.clear.addEventListener("click", clearTrials);
els.autoRecord.addEventListener("change", () => {
  autoRecord = els.autoRecord.checked;
});
els.vectors?.addEventListener("change", () => {
  showForces = Boolean(els.vectors.checked);
  drawAll();
});
els.net?.addEventListener("change", () => {
  showNet = Boolean(els.net.checked);
  drawAll();
});
els.velocityToggle?.addEventListener("change", () => {
  showVelocity = Boolean(els.velocityToggle.checked);
  drawAll();
});
els.accel?.addEventListener("change", () => {
  showAccel = Boolean(els.accel.checked);
  drawAll();
});
for (const chip of document.querySelectorAll("[data-scenario]")) {
  chip.addEventListener("click", () => applyScenario(chip.dataset.scenario));
}
for (const chip of document.querySelectorAll("[data-speed]")) {
  chip.addEventListener("click", () => {
    playback = Number(chip.dataset.speed) || 1;
    document.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.speed) === playback);
    });
  });
}
els.identityToggle?.addEventListener("change", () => drawCharts());
els.challengeToggle.addEventListener("change", () => setChallenge(els.challengeToggle.checked));
els.reveal.addEventListener("click", () => {
  if (!challenge.attempted) return;
  challenge.revealed = true;
  describeChallengeFeedback();
});
els.newTarget.addEventListener("click", () => {
  if (challenge.active) newChallenge();
});
els.debugToggle.addEventListener("change", () => {
  debugMode = els.debugToggle.checked;
  updateLive();
});
els.tabLab.addEventListener("click", () => showTab("lab"));
els.tabTheory.addEventListener("click", () => showTab("theory"));
els.tabStory?.addEventListener("click", () => showTab("story"));
els.openTheory.addEventListener("click", () => showTab("theory"));

for (const chip of document.querySelectorAll(".chip[data-angle]")) {
  chip.addEventListener("click", () => setAngle(Number(chip.dataset.angle)));
}
for (const chip of planetChips()) {
  chip.addEventListener("click", () => setPlanet(chip.dataset.planet));
}
els.planetBackgrounds?.addEventListener("change", () => {
  planetBackgrounds = Boolean(els.planetBackgrounds.checked);
  drawAll();
});

window.addEventListener("pointerdown", () => unlockScenarioAudio(), { once: true });
window.addEventListener("keydown", (event) => {
  if (activeTab !== "lab") return;
  if (event.target.matches("input, textarea, button")) return;
  if (event.code === "Space") {
    event.preventDefault();
    if (scenarioActive() && personifiedScene().isCinematic()) doPause();
    else if (sim.isRunning && !sim.landed) doPause();
    else doLaunch();
  }
  if (event.key === "r" || event.key === "R") doReset();
});

let acc = 0;
let last = performance.now();
let wasRunning = false;

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const sceneDt = dt * playback;
  const freezeScene =
    (sim.isRunning && sim.isPaused) ||
    (scenarioActive() && personifiedScene().isCinematic() && personifiedScene().isPaused());
  if (scenarioActive() && !freezeScene) personifiedScene().tick(sceneDt, simFrame());
  if (sim.isRunning && !sim.isPaused) {
    acc += dt * playback;
    while (acc >= sim.dt && sim.isRunning && !sim.isPaused) {
      step(sim);
      acc -= sim.dt;
    }
    wasRunning = true;
  }
  const cinematicPlaying =
    scenarioActive() && personifiedScene().isCinematic() && !personifiedScene().isPaused();
  setStagePlaying(cinematicPlaying || (sim.isRunning && !sim.isPaused && !sim.landed));
  if (wasRunning && sim.landed) {
    wasRunning = false;
    acc = 0;
    onLanded();
  }
  updateLive();
  setButtonLabel(els.pause, pauseButtonLabel());
  drawSim();
  requestAnimationFrame(tick);
}

const resize = new ResizeObserver((entries) => {
  for (const entry of entries) {
    if (entry.target === els.canvas || entry.target === els.fbd) drawSim();
    else drawCharts();
  }
});
resize.observe(els.canvas);
if (els.fbd) resize.observe(els.fbd);
resize.observe(els.graphRange);
resize.observe(els.graphHeight);
resize.observe(els.graphTheoryRange);
resize.observe(els.graphTheoryHeight);

paintVisualBar = bindVisualModeBar(document, { prefs: visualPrefs, onChange: applyVisualMode });
labBus.on(LAB_EVENTS.STORY_AWAITS_LAB, (detail = {}) => {
  enterStoryView({ persist: false });
  const params = detail.params || {};
  let changed = false;
  if (els.angle && !els.angle.disabled && Number.isFinite(Number(params.angleDeg))) {
    els.angle.value = String(params.angleDeg);
    changed = true;
  }
  if (els.velocity && !els.velocity.disabled && Number.isFinite(Number(params.v0))) {
    els.velocity.value = String(params.v0);
    changed = true;
  }
  if (els.gravity && !els.gravity.disabled && Number.isFinite(Number(params.g))) {
    els.gravity.value = String(params.g);
    changed = true;
  }
  if (changed) applyUiFromSliders();
  if (activeTab !== "lab") showTab("lab");
  else drawAll();
});
labBus.on(LAB_EVENTS.STORY_RESUMES, () => {
  restoreLabVisualIfTransient();
});

const pageRoot = document.getElementById("page-root") || document.body;
bindSimEvents(pageRoot, labBus);
bindLearningTutorial(pageRoot, { simulationId: "1-5", bus: labBus });
bindVnLab(pageRoot, { bus: labBus });
decorateActionButtons(document);
syncReadouts();
updateLive();
renderTrials();
requestAnimationFrame(tick);
