/**
 * Simulation 3.4 — Conservation of energy.
 * Scenario reskins (Coaster Crest, Spacesuit Swing, Orbital Carrier Catapult) read KE, Ug, Us, Eth, Etotal from snapshot().
 */

import {
  DT,
  PLAYBACK_SPEEDS,
  PRESETS,
  applyPreset,
  createState,
  evaluateChallenge,
  formatSigned,
  formatUnsigned,
  generateChallenge,
  historySeries,
  reset as resetState,
  setModel,
  snapshot,
  stepTo,
  teacherReport,
} from "/lib/conservation.js";
import { challengeQuestionKey, createArenaScoreboard } from "/lib/challenge-scoreboard.js";
import { planetById } from "/lib/planets.js";
import { renderTimeSeries, renderXYScatter, timeAtPointer } from "../graphs.js";
import { CAMERA } from "/lib/camera.js";
import {
  bindCameraMode,
  bindDownload,
  bindFullscreen,
  bindIdentityToggle,
  bindLabTabs,
  bindResetButtons,
  bindSceneHudRedraw,
  bindTeacher,
  bindChallenge,
  createTrialBook,
  setStagePlaying,
} from "../platform/lab-kit.js";
import { bindTutorial } from "../platform/tutorial.js";
import {
  createEnergyView,
  coasterToPx,
  drawClassicSchematic,
  ENERGY_COLOR,
  pendulumToPx,
  sledToPx,
} from "../scenarios-energy/draw.js";
import { createCoasterScene } from "../scenarios-energy/coaster.js";
import { createPendulumScene } from "../scenarios-energy/pendulum.js";
import { createSledScene } from "../scenarios-energy/sled.js";
import {
  hushEnergySceneAudio,
  playEnergySceneSound,
  setEnergySceneAmbience,
  setEnergySceneMuted,
  setEnergySceneVolume,
  syncEnergySceneLoop,
  unlockEnergySceneAudio,
} from "../scenarios-energy/audio.js";
import {
  PERSONIFIED_SCENARIOS,
  bindVisualModeBar,
  loadVisualPrefs,
  saveVisualPrefs,
  visualModeMarkup,
} from "../scenarios-energy/visual-mode.js";

const COLOR = {
  KE: ENERGY_COLOR.KE,
  Ug: ENERGY_COLOR.Ug,
  Us: ENERGY_COLOR.Us,
  Eth: ENERGY_COLOR.Eth,
  total: "#0f172a",
  mech: "#0f766e",
};

function fillEnergyBar(el, value, total) {
  if (!el) return;
  const pct = total > 1e-9 ? Math.max(0, Math.min(100, (100 * value) / total)) : 0;
  el.style.flex = `${Math.max(pct, value > 0.02 ? 0.4 : 0)} 1 0`;
  el.style.display = value > 0.02 ? "block" : "none";
  el.title = formatUnsigned(value, "J");
}

function drawPie(canvas, snap) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const css = 140;
  canvas.width = Math.round(css * dpr);
  canvas.height = Math.round(css * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, css, css);
  const parts = [
    [snap.KE, COLOR.KE],
    [snap.Ug, COLOR.Ug],
    [snap.Us, COLOR.Us],
    [snap.Eth, COLOR.Eth],
  ];
  const total = Math.max(snap.Etotal, 1e-9);
  let a0 = -Math.PI / 2;
  const cx = 70;
  const cy = 70;
  parts.forEach(([val, color]) => {
    const slice = (val / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 54, a0, a0 + slice);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    a0 += slice;
  });
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
}

export function mountConservationEnergy(root) {
  const canvas = root.querySelector("#axis-canvas");
  const visualHost = root.querySelector("#visual-mode-host");
  const visualPrefs = loadVisualPrefs();
  try {
    const qs = new URLSearchParams(window.location.search);
    const qScene = qs.get("scenario");
    if (PERSONIFIED_SCENARIOS.some((item) => item.id === qScene && item.ready)) {
      visualPrefs.mode = "scenario";
      visualPrefs.scenario = qScene;
      saveVisualPrefs(visualPrefs);
    }
    if (qs.get("mode") === "classic") visualPrefs.mode = "classic";
  } catch {
    /* ignore */
  }
  if (visualHost) visualHost.innerHTML = visualModeMarkup(visualPrefs);
  setEnergySceneMuted(visualPrefs.muted);
  setEnergySceneVolume(visualPrefs.volume);

  const scenes = {
    coaster: createCoasterScene(),
    pendulum: createPendulumScene(),
    sled: createSledScene(),
  };

  let state = createState({ model: visualPrefs.scenario === "classic" ? "coaster" : visualPrefs.scenario });
  let identityOn = () => false;
  let running = false;
  let raf = 0;
  let lastStamp = 0;
  let carry = 0;
  let playback = 1;
  let autoRecord = false;
  let activeTab = "lab";
  const scoreboard = createArenaScoreboard();
  const camRig = { x: 0, y: 0, followX: 0, followY: 0 };
  let lastCamStamp = 0;
  let camera;

  function resetCamera() {
    camRig.x = 0;
    camRig.y = 0;
    camRig.followX = 0;
    camRig.followY = 0;
    lastCamStamp = 0;
  }

  function entityScreen(view, snap) {
    if (snap.model === "pendulum") {
      const p = pendulumToPx(snap.theta, snap.length, view);
      return { x: p.bobX, y: p.bobY };
    }
    if (snap.model === "sled") {
      const p = sledToPx(snap.x, view);
      return { x: p.x, y: p.y };
    }
    const p = coasterToPx(snap.x, snap.h, view);
    return { x: p.x, y: p.y };
  }

  function stepCamera(view, snap) {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const dt = lastCamStamp ? Math.min(0.05, (now - lastCamStamp) / 1000) : 1 / 60;
    lastCamStamp = now;
    const mode = camera.mode;
    const ent = entityScreen(view, snap);
    const targetX = ent.x - view.cssW / 2;
    const targetY = snap.model === "pendulum" ? (ent.y - view.cssH * 0.55) * 0.35 : 0;
    const clamp = (v, m) => Math.max(-m, Math.min(m, v));
    const maxX = view.cssW * 0.28;
    const maxY = view.cssH * 0.12;
    if (mode === CAMERA.ORIGIN) {
      camRig.followX = 0;
      camRig.followY = 0;
      camRig.x = 0;
      camRig.y = 0;
      return;
    }
    if (mode === CAMERA.FOLLOW) {
      const k = running ? 1 - Math.exp(-Math.max(dt, 1 / 120) / 0.22) : 1;
      camRig.followX += (clamp(targetX, maxX) - camRig.followX) * k;
      camRig.followY += (clamp(targetY, maxY) - camRig.followY) * k;
      camRig.x = camRig.followX;
      camRig.y = camRig.followY;
      return;
    }
    if (mode === CAMERA.STATIONARY) return;
  }

  function cameraPack() {
    const mode = camera.mode;
    return {
      mode,
      offsetX: mode === CAMERA.ORIGIN ? 0 : camRig.x,
      offsetY: mode === CAMERA.ORIGIN ? 0 : camRig.y,
      parallaxX: mode === CAMERA.FOLLOW ? camRig.followX : 0,
    };
  }

  const graphEnergy = root.querySelector("#graph-xt");
  const graphMech = root.querySelector("#graph-vt");
  const graphRange = root.querySelector("#graph-range");
  const graphHeight = root.querySelector("#graph-height");
  const trialBody = root.querySelector("#trial-body");
  const pieCanvas = root.querySelector("#energy-pie");

  const trials = createTrialBook({
    columns: 11,
    renderRow: (t) => `<tr>
      <td>${t.id}</td>
      <td>${t.model}</td>
      <td>${formatUnsigned(t.time, "s")}</td>
      <td>${formatUnsigned(t.mass, "kg")}</td>
      <td>${formatUnsigned(t.KE, "J")}</td>
      <td>${formatSigned(t.Ug, "J")}</td>
      <td>${formatUnsigned(t.Us, "J")}</td>
      <td>${formatUnsigned(t.Eth, "J")}</td>
      <td>${formatUnsigned(t.Etotal, "J")}</td>
      <td>${formatUnsigned(t.h, "m")}</td>
      <td>${formatSigned(t.v, "m/s")}</td>
    </tr>`,
    onChange() {
      trials.render(trialBody);
      drawCharts();
      download.sync();
    },
  });

  function illustrated() {
    return visualPrefs.mode === "scenario";
  }

  function sceneId() {
    return scenes[visualPrefs.scenario] ? visualPrefs.scenario : "coaster";
  }

  function trialSnapshot() {
    const snap = snapshot(state);
    return {
      model: snap.model,
      time: snap.time,
      mass: snap.mass,
      KE: snap.KE,
      Ug: snap.Ug,
      Us: snap.Us,
      Eth: snap.Eth,
      Etotal: snap.Etotal,
      Emech: snap.Emech,
      h: snap.h,
      v: snap.v,
      mu: snap.mu,
    };
  }

  function syncStage() {
    const on = illustrated() && activeTab === "lab";
    root.querySelector(".energy-stage")?.classList.toggle("scenario-stage", on);
    canvas?.setAttribute(
      "aria-label",
      on ? `${sceneId()} conservation of energy scene` : "Energy conservation schematic",
    );
    if (on && !visualPrefs.muted) setEnergySceneAmbience(sceneId());
    else setEnergySceneAmbience("");
  }

  function paramsFromUi() {
    const num = (id, fallback) => {
      const n = Number(root.querySelector(id)?.value);
      return Number.isFinite(n) ? n : fallback;
    };
    return {
      ...state,
      mass: num("#mass-input", state.mass),
      g: num("#g-input", state.g),
      hStart: num("#height-input", state.hStart),
      curvature: num("#curve-input", state.curvature),
      mu: num("#mu-input", state.mu),
      length: num("#length-input", state.length),
      theta0: num("#theta-input", state.theta0),
      damping: num("#damp-input", state.damping),
      k: num("#k-input", state.k),
      x0: num("#x0-input", state.x0),
      duration: num("#duration-input", state.duration),
      showVectors: root.querySelector("#toggle-vectors")?.checked !== false,
      showPie: root.querySelector("#toggle-pie")?.checked === true,
    };
  }

  function applyFromUi() {
    if (running) return;
    state = createState({ ...paramsFromUi(), model: state.model, preset: state.preset, planetId: state.planetId });
    paint();
  }

  function syncModelChrome() {
    const model = state.model;
    root.querySelectorAll("[data-model]").forEach((btn) => btn.classList.toggle("active", btn.dataset.model === model));
    root.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.hidden = PRESETS.find((p) => p.id === btn.dataset.preset)?.model !== model;
      btn.classList.toggle("active", btn.dataset.preset === state.preset);
    });
    root.querySelector("#coaster-controls")?.toggleAttribute("hidden", model !== "coaster");
    root.querySelector("#pendulum-controls")?.toggleAttribute("hidden", model !== "pendulum");
    root.querySelector("#sled-controls")?.toggleAttribute("hidden", model !== "sled");
    root.querySelector("#mu-control")?.toggleAttribute("hidden", model === "pendulum");
    root.querySelector("#damp-control")?.toggleAttribute("hidden", model !== "pendulum");
  }

  function syncInputs() {
    const setVal = (id, value) => {
      const el = root.querySelector(id);
      if (el && document.activeElement !== el) el.value = String(value);
    };
    setVal("#mass-input", state.mass);
    setVal("#g-input", state.g);
    setVal("#height-input", state.hStart);
    setVal("#curve-input", state.curvature);
    setVal("#mu-input", state.mu);
    setVal("#length-input", state.length);
    setVal("#theta-input", state.theta0);
    setVal("#damp-input", state.damping);
    setVal("#k-input", state.k);
    setVal("#x0-input", state.x0);
    setVal("#duration-input", state.duration);
    const vec = root.querySelector("#toggle-vectors");
    if (vec) vec.checked = state.showVectors !== false;
    const pie = root.querySelector("#toggle-pie");
    if (pie) pie.checked = Boolean(state.showPie);
    PLAYBACK_SPEEDS.forEach((speed) => {
      root.querySelector(`[data-speed="${speed}"]`)?.classList.toggle("active", speed === playback);
    });
    root.querySelectorAll("[data-planet]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.planet === (state.planetId || "earth"));
    });
    const busy = running;
    root.querySelector("#btn-play").disabled = busy;
    root.querySelector("#btn-pause").disabled = !busy;
    root.querySelector("#btn-step").disabled = busy;
    syncModelChrome();
    setStagePlaying(busy, root);
  }

  function syncReadouts() {
    const snap = snapshot(state);
    const total = Math.max(snap.Etotal, 1e-9);
    fillEnergyBar(root.querySelector("#bar-ke"), snap.KE, total);
    fillEnergyBar(root.querySelector("#bar-ug"), snap.Ug, total);
    fillEnergyBar(root.querySelector("#bar-us"), snap.Us, total);
    fillEnergyBar(root.querySelector("#bar-eth"), snap.Eth, total);
    const meterLabel = root.querySelector("#energy-meter-label");
    if (meterLabel) meterLabel.textContent = formatUnsigned(snap.Etotal, "J");
    const setText = (id, text) => {
      const el = root.querySelector(id);
      if (el) el.textContent = text;
    };
    setText("#read-ke", formatUnsigned(snap.KE, "J"));
    setText("#read-ug", formatSigned(snap.Ug, "J"));
    setText("#read-us", formatUnsigned(snap.Us, "J"));
    setText("#read-eth", formatUnsigned(snap.Eth, "J"));
    setText("#read-etot", formatUnsigned(snap.Etotal, "J"));
    setText("#read-emech", formatUnsigned(snap.Emech, "J"));
    setText("#read-h", formatUnsigned(snap.h, "m"));
    setText("#read-v", formatSigned(snap.v, "m/s"));
    setText("#read-m", formatUnsigned(snap.mass, "kg"));
    setText("#read-g", formatUnsigned(snap.g, "m/s²"));
    setText("#read-fx", formatSigned(snap.Fx, "N"));
    setText("#read-fy", formatSigned(snap.Fy, "N"));
    setText("#read-fnet", formatUnsigned(snap.Fnet, "N"));
    setText("#read-fangle", formatSigned(snap.fAngleDeg, "°"));
    const status = root.querySelector("#eq-status");
    const label = root.querySelector("#eq-label");
    const net = root.querySelector("#eq-net");
    const detail = root.querySelector("#eq-detail");
    if (status) {
      status.classList.toggle("is-eq", snap.conserved);
      status.classList.toggle("is-uneq", !snap.conserved);
    }
    if (label) label.textContent = snap.conserved ? "E_TOTAL CONSERVED" : "CHECK BOOKKEEPING";
    if (net) net.textContent = `ΔE = ${formatSigned(snap.drift, "J")}`;
    if (detail) {
      detail.textContent = snap.mechLost
        ? "Mechanical energy fell. That missing energy is in Eth — it was not destroyed."
        : "KE + Ug + Us + Eth is constant. With μk = 0 and no damping, Eth stays 0.";
    }
    const eq = root.querySelector("#equation-display");
    if (eq) {
      eq.innerHTML =
        "E<sub>total</sub> = KE + U<sub>g</sub> + U<sub>s</sub> + E<sub>th</sub> = " +
        `${formatUnsigned(snap.KE, "J")} + ${formatSigned(snap.Ug, "J")} + ${formatUnsigned(snap.Us, "J")} + ${formatUnsigned(snap.Eth, "J")}`;
    }
    const pieWrap = root.querySelector("#energy-pie-wrap");
    if (pieWrap) pieWrap.hidden = !state.showPie;
    if (state.showPie) drawPie(pieCanvas, snap);
    const score = root.querySelector("#arena-score");
    if (score) {
      const board = scoreboard.snapshot();
      score.textContent = `HOME +${board.home} · AWAY +${board.away}`;
    }
    teacher.refresh();
  }

  function paint() {
    syncStage();
    const view = createEnergyView(canvas);
    const snap = snapshot(state);
    if (camera) {
      stepCamera(view, snap);
      view.camera = cameraPack();
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.cssW, view.cssH);
    const frame = { snap, scoreboard: scoreboard.snapshot() };
    if (illustrated()) scenes[sceneId()].draw(ctx, view, frame);
    else drawClassicSchematic(ctx, view, snap);
    syncInputs();
    syncReadouts();
    drawCharts();
  }

  function drawCharts() {
    const hist = historySeries(state);
    const snap = snapshot(state);
    renderTimeSeries(graphEnergy, hist, {
      duration: state.duration,
      now: state.time,
      xLabel: "t (s)",
      yLabel: "E (J)",
      series: [
        { yKey: "KE", color: COLOR.KE, label: "KE" },
        { yKey: "Ug", color: COLOR.Ug, label: "Ug" },
        { yKey: "Us", color: COLOR.Us, label: "Us" },
        { yKey: "Eth", color: COLOR.Eth, label: "Eth" },
        { yKey: "Etotal", color: COLOR.total, label: "E" },
      ],
    });
    renderTimeSeries(graphMech, hist, {
      duration: state.duration,
      now: state.time,
      xLabel: "t (s)",
      yLabel: "E (J)",
      series: [
        { yKey: "Emech", color: COLOR.mech, label: "E_mech" },
        { yKey: "Eth", color: COLOR.Eth, label: "Eth" },
      ],
    });
    const rows = trials.list();
    renderXYScatter(graphRange, rows, {
      xKey: "Eth",
      yKey: "Emech",
      xLabel: "Eth (J)",
      yLabel: "E_mech (J)",
      identity: identityOn()
        ? { yOfX: (eth) => Math.max(0, snap.E0 - eth), label: "E_mech = E₀ − Eth" }
        : null,
    });
    renderXYScatter(graphHeight, rows, {
      xKey: "h",
      yKey: "KE",
      xLabel: "h (m)",
      yLabel: "KE (J)",
    });
  }

  identityOn = bindIdentityToggle(root, () => drawCharts());
  const teacher = bindTeacher(root, (on, line) => {
    if (!on) {
      line.hidden = true;
      return;
    }
    line.hidden = false;
    line.textContent = teacherReport(state);
  });

  function stopLoop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastStamp = 0;
    carry = 0;
    syncEnergySceneLoop(sceneId(), { playing: false });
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
      const next = Math.min(state.time + DT, state.duration);
      stepTo(state, next);
      carry -= DT;
      if (state.done || state.time >= state.duration - 1e-12) {
        finishRun();
        return;
      }
    }
    if (illustrated()) {
      syncEnergySceneLoop(sceneId(), { playing: true, snap: snapshot(state) });
    }
    paint();
    raf = requestAnimationFrame(tick);
  }

  function play() {
    if (running) return;
    unlockEnergySceneAudio();
    if (state.done || state.time >= state.duration - 1e-9) state = resetState(state);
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
    if (autoRecord && state.time > 1e-9) trials.record(trialSnapshot());
    stopLoop();
    state = resetState(state);
    Object.values(scenes).forEach((scene) => scene.reset?.());
    resetCamera();
    paint();
  }

  function describeCard(host, spec) {
    host.querySelector("#challenge-q").textContent = spec.prompt;
    host.querySelector("#challenge-givens").innerHTML = spec.givens
      .map((row) => `<div><dt>${row.label}</dt><dd>${row.value}</dd></div>`)
      .join("");
    host.querySelector("#challenge-goal").textContent = `Target: ${spec.goalLabel}`;
    host.querySelector("#challenge-unknown").textContent = `Find ${spec.unknownLabel}.`;
  }

  function describeFeedback(host, challengeState) {
    const reveal = host.querySelector("#btn-reveal");
    const feedback = host.querySelector("#challenge-feedback");
    reveal.disabled = !challengeState.attempted;
    if (!challengeState.last) {
      feedback.textContent = "Predict first. The solution stays hidden until you check.";
      return;
    }
    if (challengeState.revealed) {
      feedback.textContent = challengeState.spec.solutionHint;
      return;
    }
    feedback.textContent = challengeState.last.ok
      ? "That matches conservation of energy."
      : "Not yet. Use KE + Ug + Us + Eth, then check again.";
  }

  const challenge = bindChallenge(root, {
    generate: generateChallenge,
    apply(spec) {
      if (!spec) return;
      stopLoop();
      state = createState({ ...spec.params, planetId: state.planetId });
      visualPrefs.scenario = state.model;
      saveVisualPrefs(visualPrefs);
      refreshVisual?.();
      paint();
    },
    describeCard,
    describeFeedback,
    onQuestion(spec) {
      scoreboard.beginQuestion(challengeQuestionKey(spec, String(Date.now())));
    },
    onGrade(ok) {
      scoreboard.grade(ok);
      playEnergySceneSound(ok ? "grade-ok" : "grade-miss");
      paint();
    },
  });

  const download = bindDownload(root, {
    filename: "ap-physics-1-3-4-trials",
    getTable() {
      return {
        title: "AP Physics 1 — 3.4 Conservation of Energy",
        columns: ["Trial", "model", "t (s)", "m (kg)", "KE (J)", "Ug (J)", "Us (J)", "Eth (J)", "E (J)", "h (m)", "v (m/s)"],
        rows: trials.list().map((t) => [t.id, t.model, t.time, t.mass, t.KE, t.Ug, t.Us, t.Eth, t.Etotal, t.h, t.v]),
      };
    },
  });

  camera = bindCameraMode(root, {
    objectCount: 1,
    rangeForLock() {
      return { lo: camRig.x, hi: camRig.x + 1 };
    },
    onChange() {
      if (camera?.mode === CAMERA.ORIGIN) resetCamera();
      paint();
    },
  });

  const refreshVisual = bindVisualModeBar(root, {
    prefs: visualPrefs,
    onChange(prefs) {
      unlockEnergySceneAudio();
      setEnergySceneMuted(prefs.muted);
      setEnergySceneVolume(prefs.volume);
      stopLoop();
      if (illustrated()) state = setModel(state, sceneId());
      paint();
    },
  });

  bindLabTabs(root, (name) => {
    activeTab = name;
    syncStage();
    requestAnimationFrame(() => {
      paint();
      drawCharts();
    });
  });
  bindResetButtons(root, onReset);
  const unbindFullscreen = bindFullscreen(root.querySelector("#btn-fullscreen"));
  const unbindHud = bindSceneHudRedraw(paint);
  const unbindTutorial = bindTutorial(root, { simulationId: "3-4" });

  root.querySelector("#btn-play").addEventListener("click", play);
  root.querySelector("#btn-pause").addEventListener("click", pause);
  root.querySelector("#btn-step").addEventListener("click", () => {
    if (running) return;
    stepTo(state, Math.min(state.time + 0.1, state.duration));
    paint();
  });
  root.querySelector("#btn-check").addEventListener("click", () => {
    if (challenge.state.active && challenge.state.spec) {
      challenge.markAttempt(evaluateChallenge(snapshot(state), challenge.state.spec));
    }
    if (autoRecord && state.time > 1e-9) trials.record(trialSnapshot());
  });
  root.querySelectorAll("[data-model]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopLoop();
      state = setModel(state, btn.dataset.model);
      resetCamera();
      visualPrefs.scenario = state.model;
      saveVisualPrefs(visualPrefs);
      refreshVisual?.();
      paint();
    });
  });
  root.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopLoop();
      state = applyPreset(state, btn.dataset.preset);
      visualPrefs.scenario = state.model;
      saveVisualPrefs(visualPrefs);
      refreshVisual?.();
      paint();
    });
  });
  root.querySelectorAll("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playback = Number(btn.dataset.speed);
      syncInputs();
    });
  });
  root.querySelectorAll("[data-planet]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const planet = planetById(btn.dataset.planet);
      if (!planet) return;
      stopLoop();
      state = createState({ ...paramsFromUi(), model: state.model, planetId: planet.id, g: planet.g });
      paint();
    });
  });
  [
    "#mass-input",
    "#g-input",
    "#height-input",
    "#curve-input",
    "#mu-input",
    "#length-input",
    "#theta-input",
    "#damp-input",
    "#k-input",
    "#x0-input",
    "#duration-input",
  ].forEach((id) => {
    root.querySelector(id)?.addEventListener("change", applyFromUi);
  });
  root.querySelector("#toggle-vectors")?.addEventListener("change", (event) => {
    state.showVectors = event.target.checked;
    paint();
  });
  root.querySelector("#toggle-pie")?.addEventListener("change", (event) => {
    state.showPie = event.target.checked;
    paint();
  });
  root.querySelector("#auto-record")?.addEventListener("change", (event) => {
    autoRecord = event.target.checked;
  });
  root.querySelector("#btn-record")?.addEventListener("click", () => trials.record(trialSnapshot()));
  root.querySelector("#btn-clear")?.addEventListener("click", () => trials.clear());
  [graphEnergy, graphMech].forEach((el) => {
    el?.addEventListener("click", (event) => {
      if (running) return;
      stopLoop();
      state = resetState(state);
      stepTo(state, timeAtPointer(event.currentTarget, event, state.duration));
      paint();
    });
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
  window.addEventListener("pointerdown", () => unlockEnergySceneAudio(), { once: true });
  const onResize = () => paint();
  window.addEventListener("resize", onResize);
  paint();

  return () => {
    stopLoop();
    hushEnergySceneAudio();
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    unbindFullscreen?.();
    unbindHud?.();
    unbindTutorial?.();
  };
}
