import { CAVE_HEIGHTS, CAVE_MASS, DAM_MASS, G_WORLDS, elasticPE, gravitationalPE } from "../../../lib/potential.js";

export const SCENARIO_DEFAULTS = Object.freeze({
  cave: {
    environment: "gravity",
    gravityConfig: "platform",
    experiment: "height-ug",
    mass: 25,
    height: 8,
    href: 4,
    g: 9.8,
  },
  slingshot: {
    environment: "elastic",
    gravityConfig: "platform",
    experiment: "spring-x",
    k: 100,
    x: -0.2,
    springMass: 2,
  },
  dam: {
    environment: "gravity",
    gravityConfig: "platform",
    experiment: "height-ug",
    mass: 10000,
    height: 18,
    href: 0,
    g: 9.8,
  },
});

export function snapCaveHeight(h) {
  let best = CAVE_HEIGHTS[0];
  let dist = Infinity;
  for (const step of CAVE_HEIGHTS) {
    const d = Math.abs(h - step);
    if (d < dist) {
      dist = d;
      best = step;
    }
  }
  return best;
}

export function massBoundsFor(scenario) {
  if (scenario === "cave") return CAVE_MASS;
  if (scenario === "dam") return DAM_MASS;
  return { min: 0.5, max: 20 };
}

export function heightBoundsFor(scenario) {
  if (scenario === "cave") return { min: 0, max: 12 };
  if (scenario === "dam") return { min: 0, max: 30 };
  return { min: 0, max: 20 };
}

export function applyScenarioDefaults(state, scenario) {
  const next = SCENARIO_DEFAULTS[scenario] || SCENARIO_DEFAULTS.cave;
  Object.assign(state, next);
  state.displayHeight = state.height;
  state.displayX = state.x;
  state.running = false;
  state.done = false;
  state.time = 0;
  return state;
}

export function gWorldId(g) {
  const hit = G_WORLDS.find((w) => Math.abs(w.g - g) < 0.15);
  return hit?.id || "earth";
}

export function caveExplain(live) {
  const dh = live.displayHeight - live.href;
  if (dh > 0.05) {
    return `The crate is above h₀, so (h − h₀) is positive and U_g = ${live.Ug.toFixed(0)} J. Moving h₀ shifts U_g but not ΔU_g between ledges.`;
  }
  if (dh < -0.05) {
    return `Raising h₀ above the crate makes (h − h₀) negative, so U_g < 0, while ΔU_g between ledges stays constant.`;
  }
  return `h = h₀, so U_g = 0 J at this datum. The physical height of the crate has not changed.`;
}

export function slingExplain(live) {
  const mag = Math.abs(live.displayX);
  if (mag < 0.01) return `x = 0 is equilibrium. The band is unstretched, so U_s = 0. Elastic energy is stored configuration, not a force.`;
  return `U_s = ½k x² = ${live.Us.toFixed(2)} J. The same |x| on either side of equilibrium stores the same energy.`;
}

export const CHALLENGE_TEXT = Object.freeze({
  cave: "Set the crate on the 8 m ridge so U_g = +1,960 J (try h₀ = 0, m = 25 kg).",
  slingshot: "Double the stored energy without changing k.",
  dam: "Configure the parcel to store 2.45 MJ relative to the river base.",
});

export const STORY_CAPTION = Object.freeze({
  cave: "U_g is configuration energy from a chosen datum — not a force lifting the crate.",
  slingshot: "U_s lives in the stretched band. Equal |x| stores equal energy.",
  dam: "The highlighted water stores mg(h − h₀). The river datum is a choice.",
});

export function extrasMarkup(scenario, state) {
  if (scenario === "cave") {
    const worlds = G_WORLDS.map(
      (w) =>
        `<button type="button" class="chip${Math.abs(state.g - w.g) < 0.15 ? " active" : ""}" data-g-world="${w.id}">${w.label} ${w.g}</button>`,
    ).join("");
    const plats = CAVE_HEIGHTS.map(
      (h) =>
        `<button type="button" class="chip${Math.abs(state.height - h) < 0.1 ? " active" : ""}" data-cave-h="${h}">h = ${h} m</button>`,
    ).join("");
    return `
      <div class="control-head"><span>Cave ledges & g</span></div>
      <div class="presets" role="group" aria-label="Crate height">${plats}</div>
      <div class="presets" role="group" aria-label="Gravitational field">${worlds}</div>
      <label class="switch light"><input id="cave-compare" type="checkbox" /> Compare positions A/B</label>
    `;
  }
  if (scenario === "slingshot") {
    const xs = [-0.4, -0.2, 0, 0.2, 0.4].map(
      (x) =>
        `<button type="button" class="chip${Math.abs(state.x - x) < 0.01 ? " active" : ""}" data-sling-x="${x}">x = ${x.toFixed(2)} m</button>`,
    ).join("");
    return `
      <div class="control-head"><span>Slingshot x & release</span></div>
      <div class="presets" role="group" aria-label="Displacement presets">${xs}</div>
      <button type="button" class="btn" id="sling-release">Test Release</button>
    `;
  }
  const worlds = G_WORLDS.map(
    (w) =>
      `<button type="button" class="chip${Math.abs(state.g - w.g) < 0.15 ? " active" : ""}" data-g-world="${w.id}">${w.label} ${w.g}</button>`,
  ).join("");
  return `
    <div class="control-head"><span>Dam datum & g</span></div>
    <div class="presets" role="group" aria-label="Reference height presets">
      <button type="button" class="chip" data-dam-href="0">River base h₀ = 0</button>
      <button type="button" class="chip" data-dam-href="15">Mid-dam</button>
      <button type="button" class="chip" data-dam-href="surface">Reservoir surface</button>
    </div>
    <div class="presets" role="group" aria-label="Gravitational field">${worlds}</div>
    <button type="button" class="btn" id="dam-pin">Pin config A</button>
  `;
}

export function evaluateScenarioGoal(scenario, state) {
  if (scenario === "cave") {
    const ug = gravitationalPE(state.mass, state.g, state.height, state.href);
    const ok = Math.abs(state.height - 8) < 0.15 && Math.abs(ug - 1960) < 50;
    return {
      ok,
      feedback: ok ? "U_g = 1,960 J on the 8 m ridge. Changing h₀ would shift U_g, not the ledge height." : "",
    };
  }
  if (scenario === "slingshot") {
    const us = elasticPE(state.k, state.x);
    const ok = Math.abs(state.k - 100) < 0.5 && us >= 3.9;
    return {
      ok,
      feedback: ok ? "Doubling U_s at fixed k requires |x| → |x|√2, because U_s ∝ x²." : "",
    };
  }
  const ug = gravitationalPE(state.mass, state.g, state.height, state.href);
  const ok = Math.abs(state.href) < 0.2 && Math.abs(ug - 2.45e6) < 8e4;
  return {
    ok,
    feedback: ok ? "2.45 MJ stored relative to the river. U_g = mg(h − h₀) with h₀ at the base." : "",
  };
}

export function damExplain(live) {
  const dh = live.displayHeight - live.href;
  if (dh <= 0) return `The parcel’s center of mass is at or below h₀, so U_g ≤ 0 relative to this datum.`;
  return `U_g = mg(h − h₀) scales with both water mass and elevation. Doubling m or doubling (h − h₀) doubles U_g.`;
}
