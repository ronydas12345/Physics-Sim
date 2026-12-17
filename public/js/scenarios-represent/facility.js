/**
 * Story-mode sensor bay for Simulation 1.3.
 * Reuses the track stadium so Story and Scenario share one physics picture.
 */

import { createTrackScene } from "./track.js";

export function createFacilityScene() {
  const track = createTrackScene();
  return {
    id: "facility",
    domain: track.domain,
    reset() {
      track.reset();
    },
    tick(dt, state) {
      track.tick?.(dt, state);
    },
    flavorPrompt: track.flavorPrompt,
    draw(ctx, view, frame) {
      track.draw(ctx, view, frame);
    },
  };
}
