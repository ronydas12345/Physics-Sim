/**
 * Facility-rails launch machine. Physics stays in lib/projectile.js.
 */

export function createFacilityMachine({ playSound } = {}) {
  const state = { recoil: 0, flash: 0, clock: 0 };

  return {
    state,
    reset() {
      state.recoil = 0;
      state.flash = 0;
    },
    cueLaunch({ onRelease } = {}) {
      state.recoil = 1;
      state.flash = 1;
      playSound?.("charge");
      onRelease?.();
    },
    skipToPhysics() {},
    togglePause() {
      return false;
    },
    isPaused() {
      return false;
    },
    isCinematic() {
      return false;
    },
    tick(dt) {
      state.clock += dt;
      state.recoil = Math.max(0, state.recoil - dt * 2.8);
      state.flash = Math.max(0, state.flash - dt * 3.4);
    },
    phase() {
      return "idle";
    },
  };
}
