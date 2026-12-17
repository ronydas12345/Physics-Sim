/**
 * Story-mode proving-ground bay for Simulation 1.2.
 * Reuses the vehicle facility so Story and Scenario share one physics picture.
 */

import { createVehicleScene } from "./vehicle.js";

export function createBayScene() {
  const vehicle = createVehicleScene();
  return {
    id: "bay",
    reset() {
      vehicle.reset();
    },
    tick(dt, state) {
      vehicle.tick?.(dt, state);
    },
    flavorPrompt: vehicle.flavorPrompt,
    draw(ctx, view, frame) {
      vehicle.draw(ctx, view, frame);
    },
  };
}
