/**
 * Scenario / Classic / Story selector for Simulation 1.2.
 * Dedicated storage key so 1.1 and 1.5 prefs are not overwritten.
 */

export const VISUAL_MODE_KEY = "ap1-visual-mode:1-2";

export const PERSONIFIED_SCENARIOS = Object.freeze([
  { id: "vehicle", label: "Racer Test", ready: true },
  { id: "hockey", label: "Hockey Rink", ready: true },
  { id: "coaster", label: "Roller Coaster Testing", ready: true },
]);

const DEFAULTS = Object.freeze({
  mode: "scenario",
  scenario: "vehicle",
  muted: false,
  volume: 0.55,
});

function speakerIcon() {
  return `<svg class="visual-audio-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 9.5v5h3.4L12 19V5L7.4 9.5H4z"/>
    <path class="audio-waves" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.4 9.1a4.4 4.4 0 0 1 0 5.8M18.4 6.8a7.4 7.4 0 0 1 0 10.4"/>
    <path class="audio-slash" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5 19 19 5"/>
  </svg>`;
}

export function loadVisualPrefs(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(VISUAL_MODE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const scenario = PERSONIFIED_SCENARIOS.some((item) => item.id === parsed.scenario && item.ready)
      ? parsed.scenario
      : DEFAULTS.scenario;
    const mode = parsed.mode === "classic" || parsed.mode === "story" ? parsed.mode : "scenario";
    return {
      mode,
      scenario,
      muted: Boolean(parsed.muted),
      volume: Number.isFinite(parsed.volume) ? Math.min(1, Math.max(0, parsed.volume)) : DEFAULTS.volume,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveVisualPrefs(prefs, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(VISUAL_MODE_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore quota */
  }
}

export function visualModeMarkup(prefs = DEFAULTS) {
  const pills = [
    ["scenario", "Scenario"],
    ["classic", "Classic / FBD"],
    ["story", "Story"],
  ]
    .map(
      ([id, label]) =>
        `<button type="button" class="visual-mode-pill${prefs.mode === id ? " active" : ""}" data-visual-mode="${id}" role="tab" aria-selected="${prefs.mode === id}">${label}</button>`,
    )
    .join("");
  const options = PERSONIFIED_SCENARIOS.map((item) => {
    const soon = item.ready ? "" : " (soon)";
    const selected = item.id === prefs.scenario ? " selected" : "";
    const disabled = item.ready ? "" : " disabled";
    return `<option value="${item.id}"${selected}${disabled}>${item.label}${soon}</option>`;
  }).join("");
  const hidePick = prefs.mode === "scenario" ? "" : " hidden";
  const hideStory = prefs.mode === "story" ? "" : " hidden";
  return `
    <div class="visual-mode-bar" id="visual-mode-bar">
      <div class="visual-mode-group" role="tablist" aria-label="Visual presentation">
        ${pills}
      </div>
      <label class="visual-scenario-pick"${hidePick}>
        <span class="sr-only">Illustrated scenario</span>
        <select id="personified-scenario" aria-label="Illustrated scenario">${options}</select>
      </label>
      <p class="visual-story-label"${hideStory}>Facility proving ground</p>
      <div class="visual-audio-cluster">
      <button type="button" class="visual-audio-toggle" id="scenario-mute" aria-pressed="${prefs.muted}" aria-label="${prefs.muted ? "Unmute scene audio" : "Mute scene audio"}" title="${prefs.muted ? "Unmute" : "Mute"}">${speakerIcon()}</button>
      <label class="visual-audio visual-volume">
        <span class="sr-only">Scene volume</span>
        <input type="range" id="scenario-volume" min="0" max="100" step="1" value="${Math.round(prefs.volume * 100)}" aria-label="Scene volume" />
      </label>
      </div>
    </div>
  `;
}

export function bindVisualModeBar(root, { prefs, onChange } = {}) {
  const bar = root.querySelector("#visual-mode-bar");
  if (!bar) return () => {};
  const pick = bar.querySelector("#personified-scenario");
  const mute = bar.querySelector("#scenario-mute");
  const volume = bar.querySelector("#scenario-volume");
  const pickWrap = bar.querySelector(".visual-scenario-pick");
  const storyLabel = bar.querySelector(".visual-story-label");
  const audioCluster = bar.querySelector(".visual-audio-cluster");

  function paint() {
    for (const btn of bar.querySelectorAll("[data-visual-mode]")) {
      const on = btn.dataset.visualMode === prefs.mode;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    }
    if (pickWrap) pickWrap.hidden = prefs.mode !== "scenario";
    if (storyLabel) storyLabel.hidden = prefs.mode !== "story";
    if (pick) pick.value = prefs.scenario;
    if (mute) {
      mute.setAttribute("aria-pressed", String(Boolean(prefs.muted)));
      mute.setAttribute("aria-label", prefs.muted ? "Unmute scene audio" : "Mute scene audio");
      mute.title = prefs.muted ? "Unmute" : "Mute";
    }
    audioCluster?.classList.toggle("is-muted", Boolean(prefs.muted));
    if (volume) volume.value = String(Math.round(prefs.volume * 100));
  }

  bar.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-visual-mode]");
    if (!btn) return;
    prefs.mode = btn.dataset.visualMode;
    saveVisualPrefs(prefs);
    paint();
    onChange?.(prefs);
  });
  pick?.addEventListener("change", () => {
    prefs.scenario = pick.value;
    saveVisualPrefs(prefs);
    onChange?.(prefs);
  });
  mute?.addEventListener("click", () => {
    prefs.muted = !prefs.muted;
    saveVisualPrefs(prefs);
    paint();
    onChange?.(prefs);
  });
  volume?.addEventListener("input", () => {
    prefs.volume = Number(volume.value) / 100;
    if (prefs.muted && prefs.volume > 0) prefs.muted = false;
    saveVisualPrefs(prefs);
    paint();
    onChange?.(prefs);
  });
  paint();
  return paint;
}
