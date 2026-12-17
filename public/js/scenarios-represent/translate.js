/**
 * Representation translation & graph construction for Simulation 1.3.
 * Grading uses physical features (sign, spacing trend, turning point), not pixels.
 */

import { evaluateAt, formatSigned } from "../../../lib/kinematics1d.js";

export const TRANSLATE_TASKS = [
  {
    id: "graph-to-diagram",
    label: "Graph → Motion diagram",
    prompt: "A v(t) graph is a horizontal line above zero. Place the dots that match it.",
    kind: "diagram",
    answer: { trend: "even", direction: 1 },
    hint: "Equal time and constant v mean equal spacing in the positive direction.",
  },
  {
    id: "diagram-to-graph",
    label: "Motion diagram → Graph",
    prompt: "Dots spread farther apart while still moving right. Which v(t) matches?",
    kind: "choice",
    choices: [
      { id: "const", label: "Horizontal v(t) above zero" },
      { id: "up", label: "v(t) increasing from zero" },
      { id: "down", label: "v(t) decreasing toward zero" },
    ],
    answer: "up",
    hint: "Spreading dots mean |v| is increasing. From rest that is a = +.",
  },
  {
    id: "narrative-to-graph",
    label: "Narrative → Graph",
    prompt: "The sprinter bursts from the blocks, reaches top speed, then coasts across the finish.",
    kind: "choice",
    choices: [
      { id: "piece", label: "a > 0, then a = 0 (v rises then levels)" },
      { id: "const", label: "a = 0 for the whole race" },
      { id: "rev", label: "a < 0 the whole time, reversing before the tape" },
    ],
    answer: "piece",
    hint: "Burst then coast is piecewise a: positive, then zero. v(t) is a ramp then a plateau.",
  },
  {
    id: "graph-to-narrative",
    label: "Graph → Narrative",
    prompt: "On v(t), the curve crosses zero going down. What happened in that interval?",
    kind: "choice",
    choices: [
      { id: "turn", label: "The object reached a turning point and reversed" },
      { id: "stop", label: "The object stayed at rest with a = 0" },
      { id: "left", label: "Negative a always means it was already moving left" },
    ],
    answer: "turn",
    hint: "v = 0 with a ≠ 0 is a turning point, not a parked object.",
  },
  {
    id: "equation-to-graph",
    label: "Equation ↔ Graph",
    prompt: "x(t) = 4t. Which pair (v₀, a) matches?",
    kind: "choice",
    choices: [
      { id: "v4", label: "v₀ = +4 m/s, a = 0" },
      { id: "a2", label: "v₀ = 0, a = +2 m/s²" },
      { id: "neg", label: "v₀ = −4 m/s, a = 0" },
    ],
    answer: "v4",
    hint: "x = x₀ + v₀ t + ½ a t². A straight line through the origin is constant v = slope.",
  },
  {
    id: "builder",
    label: "Graph builder",
    prompt: "Sketch v(t) for moving right and slowing down: start positive, slope negative, may cross zero.",
    kind: "builder",
    answer: { startSign: 1, slopeSign: -1, mayCross: true },
    hint: "Positive intercept, negative slope. If it crosses the t-axis, that is the turnaround.",
  },
];

export function gradeTranslate(task, response) {
  if (!task) return { ok: false, detail: "No task." };
  if (task.kind === "choice") {
    const ok = response === task.answer;
    return { ok, detail: ok ? "Matches the physical story." : task.hint };
  }
  if (task.kind === "diagram") {
    const trend = response?.trend;
    const direction = response?.direction;
    const ok = trend === task.answer.trend && Math.sign(direction || 0) === task.answer.direction;
    return { ok, detail: ok ? "Spacing and direction match constant +v." : task.hint };
  }
  if (task.kind === "builder") {
    const start = Math.sign(response?.startY || 0);
    const slope = Math.sign(response?.slope || 0);
    const ok = start === task.answer.startSign && slope === task.answer.slopeSign;
    return { ok, detail: ok ? "Slope sign and intercept match slowing while moving right." : task.hint };
  }
  return { ok: false, detail: task.hint };
}

export function sampleEquation(x0, v0, a, t) {
  return evaluateAt({ initialPosition: x0, initialVelocity: v0, acceleration: a }, t);
}

export function translateMarkup() {
  const chips = TRANSLATE_TASKS.map(
    (task, i) =>
      `<button type="button" class="chip${i === 0 ? " active" : ""}" data-translate="${task.id}">${task.label}</button>`,
  ).join("");
  return `
    <section class="lab-bottom translate-panel" id="translate-panel">
      <div class="card-head">
        <h2>Translate &amp; Build</h2>
      </div>
      <div class="presets" role="tablist" aria-label="Translation tasks">${chips}</div>
      <p class="caption" id="translate-prompt">${TRANSLATE_TASKS[0].prompt}</p>
      <div id="translate-body"></div>
      <p id="translate-feedback" class="feedback">Choose an option, then check.</p>
      <div class="challenge-actions">
        <button type="button" class="btn primary" id="btn-translate-check">Check translation</button>
      </div>
    </section>
  `;
}

function renderBody(root, task) {
  const host = root.querySelector("#translate-body");
  if (!host) return;
  if (task.kind === "choice") {
    host.innerHTML = task.choices
      .map(
        (choice) =>
          `<label class="translate-choice"><input type="radio" name="translate-choice" value="${choice.id}" /> ${choice.label}</label>`,
      )
      .join("");
    return;
  }
  if (task.kind === "diagram") {
    host.innerHTML = `
      <div class="presets" role="group" aria-label="Dot spacing">
        <button type="button" class="chip" data-trend="even">Even spacing</button>
        <button type="button" class="chip" data-trend="spread">Spreading</button>
        <button type="button" class="chip" data-trend="crowd">Crowding</button>
      </div>
      <div class="presets" role="group" aria-label="Direction">
        <button type="button" class="chip" data-dir="1">Moving right</button>
        <button type="button" class="chip" data-dir="-1">Moving left</button>
      </div>`;
    return;
  }
  host.innerHTML = `
    <div class="nudge-row">
      <label class="pos-input">v at t = 0
        <input id="builder-start" type="number" step="1" value="6" />
        <span>m/s</span>
      </label>
      <label class="pos-input">Slope of v(t)
        <input id="builder-slope" type="number" step="1" value="-2" />
        <span>m/s²</span>
      </label>
    </div>
    <p class="caption">Use slope sign and intercept, not a pixel-perfect sketch. Live lab graphs still come from the shared engine.</p>
  `;
}

export function bindTranslatePanel(root) {
  let task = TRANSLATE_TASKS[0];
  const prompt = root.querySelector("#translate-prompt");
  const feedback = root.querySelector("#translate-feedback");
  const body = root.querySelector("#translate-body");
  renderBody(root, task);

  function response() {
    if (task.kind === "choice") {
      return root.querySelector("input[name='translate-choice']:checked")?.value;
    }
    if (task.kind === "diagram") {
      const trend = body.querySelector("[data-trend].active")?.dataset.trend;
      const direction = Number(body.querySelector("[data-dir].active")?.dataset.dir);
      return { trend, direction };
    }
    return {
      startY: Number(root.querySelector("#builder-start")?.value),
      slope: Number(root.querySelector("#builder-slope")?.value),
    };
  }

  root.querySelectorAll("[data-translate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      task = TRANSLATE_TASKS.find((item) => item.id === btn.dataset.translate) || task;
      root.querySelectorAll("[data-translate]").forEach((el) => el.classList.toggle("active", el === btn));
      if (prompt) prompt.textContent = task.prompt;
      if (feedback) {
        feedback.className = "feedback";
        feedback.textContent = "Choose an option, then check.";
      }
      renderBody(root, task);
    });
  });
  body?.addEventListener("click", (event) => {
    const trend = event.target.closest("[data-trend]");
    const dir = event.target.closest("[data-dir]");
    if (trend) {
      body.querySelectorAll("[data-trend]").forEach((el) => el.classList.toggle("active", el === trend));
    }
    if (dir) {
      body.querySelectorAll("[data-dir]").forEach((el) => el.classList.toggle("active", el === dir));
    }
  });
  root.querySelector("#btn-translate-check")?.addEventListener("click", () => {
    const result = gradeTranslate(task, response());
    if (!feedback) return;
    feedback.className = `feedback ${result.ok ? "hit" : "miss"}`;
    feedback.textContent = result.ok ? `Correct. ${result.detail}` : result.detail;
  });
  void formatSigned;
  return {
    task: () => task,
  };
}
