/**
 * Scenario / Classic selector for Simulation 2.2 Forces and Free-Body Diagrams.
 */

export const VISUAL_MODE_KEY = "ap1-visual-mode:2-2";

export const PERSONIFIED_SCENARIOS = Object.freeze([
  { id: "clawbot", label: "VEX Clawbot", ready: true, physics: "pushed-box" },
  { id: "maglev", label: "Maglev Train", ready: true, physics: "balanced-horizontal" },
  { id: "gym", label: "Gym Mats", ready: true, physics: "box-with-friction" },
]);

const DEFAULTS = Object.freeze({
  mode: "scenario",
  scenario: "clawbot",
});

export function loadVisualPrefs(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(VISUAL_MODE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const scenario = PERSONIFIED_SCENARIOS.some((item) => item.id === parsed.scenario && item.ready)
      ? parsed.scenario
      : DEFAULTS.scenario;
    const mode = parsed.mode === "classic" ? "classic" : "scenario";
    return { mode, scenario };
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
    ["classic", "Classic"],
  ]
    .map(
      ([id, label]) =>
        `<button type="button" class="visual-mode-pill${prefs.mode === id ? " active" : ""}" data-visual-mode="${id}" role="tab" aria-selected="${prefs.mode === id}">${label}</button>`,
    )
    .join("");
  const options = PERSONIFIED_SCENARIOS.map((item) => {
    const selected = item.id === prefs.scenario ? " selected" : "";
    return `<option value="${item.id}"${selected}>${item.label}</option>`;
  }).join("");
  const hidePick = prefs.mode === "scenario" ? "" : " hidden";
  return `
    <div class="visual-mode-bar" id="visual-mode-bar">
      <div class="visual-mode-group" role="tablist" aria-label="Visual presentation">
        ${pills}
      </div>
      <label class="visual-scenario-pick"${hidePick}>
        <span class="sr-only">Illustrated scenario</span>
        <select id="personified-scenario" aria-label="Illustrated scenario">${options}</select>
      </label>
    </div>
  `;
}

export function bindVisualModeBar(root, { prefs, onChange } = {}) {
  const bar = root.querySelector("#visual-mode-bar");
  if (!bar) return () => {};
  const pick = bar.querySelector("#personified-scenario");
  const pickWrap = bar.querySelector(".visual-scenario-pick");

  function paint() {
    for (const btn of bar.querySelectorAll("[data-visual-mode]")) {
      const on = btn.dataset.visualMode === prefs.mode;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    }
    if (pickWrap) pickWrap.hidden = prefs.mode !== "scenario";
    if (pick) pick.value = prefs.scenario;
  }

  function emit() {
    saveVisualPrefs(prefs);
    paint();
    onChange?.(prefs);
  }

  bar.querySelectorAll("[data-visual-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      prefs.mode = btn.dataset.visualMode === "classic" ? "classic" : "scenario";
      emit();
    });
  });
  pick?.addEventListener("change", () => {
    prefs.scenario = pick.value;
    emit();
  });
  paint();
  return paint;
}
