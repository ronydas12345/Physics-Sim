import { tutorials as t11 } from "./sim-1-1.js";
import { tutorials as t12 } from "./sim-1-2.js";
import { tutorials as t13 } from "./sim-1-3.js";
import { tutorials as t14 } from "./sim-1-4.js";
import { tutorials as t21 } from "./sim-2-1.js";
import { tutorials as t22 } from "./sim-2-2.js";
import { tutorials as t23 } from "./sim-2-3.js";
import { tutorials as t24 } from "./sim-2-4.js";
import { tutorials as t25 } from "./sim-2-5.js";
import { tutorials as t26 } from "./sim-2-6.js";
import { tutorials as t27 } from "./sim-2-7.js";
import { tutorials as t28 } from "./sim-2-8.js";
import { tutorials as t29 } from "./sim-2-9.js";
import { tutorials as t31 } from "./sim-3-1.js";
import { tutorials as t32 } from "./sim-3-2.js";
import { tutorials as t33 } from "./sim-3-3.js";
import { tutorials as t34 } from "./sim-3-4.js";

const REGISTRY = {
  "1-1": t11,
  "1-2": t12,
  "1-3": t13,
  "1-4": t14,
  "2-1": t21,
  "2-2": t22,
  "2-3": t23,
  "2-4": t24,
  "2-5": t25,
  "2-6": t26,
  "2-7": t27,
  "2-8": t28,
  "2-9": t29,
  "3-1": t31,
  "3-2": t32,
  "3-3": t33,
  "3-4": t34,
};

export function getTutorials(simulationId) {
  return REGISTRY[simulationId] || null;
}

export function listedSimulationIds() {
  return Object.keys(REGISTRY);
}
