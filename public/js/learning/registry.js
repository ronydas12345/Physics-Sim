import { projectileRangeTutorial } from "./tutorials/projectile-motion.js";
import { platformLearningTutorials } from "./tutorials/catalog.js";
import { quietVectorLabs } from "./tutorials/quiet-vector-labs.js";

const ALL = [projectileRangeTutorial, ...quietVectorLabs, ...platformLearningTutorials];

const BY_ID = Object.fromEntries(ALL.map((def) => [def.id, def]));
const BY_SIM = {};
for (const def of ALL) {
  if (!BY_SIM[def.simulationId]) BY_SIM[def.simulationId] = def;
}

export function getLearningTutorial(simulationId) {
  return BY_SIM[simulationId] || null;
}

export function getLearningTutorialById(id) {
  return BY_ID[id] || null;
}

export function listLearningTutorials() {
  return ALL.slice();
}
