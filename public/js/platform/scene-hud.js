/**
 * Scene-canvas information boxes (telemetry / objective cards) start hidden.
 * An eye-icon toggle on the stage sets documentElement.dataset.sceneHud.
 * Node draw tests have no document, so they still paint the cards.
 */

const redraws = new Set();

export function isSceneHudOpen() {
  if (typeof document === "undefined") return true;
  return document.documentElement.dataset.sceneHud === "on";
}

export function onSceneHudChange(fn) {
  if (typeof fn !== "function") return () => {};
  redraws.add(fn);
  return () => redraws.delete(fn);
}

export function setSceneHudOpen(on) {
  const next = Boolean(on);
  if (typeof document !== "undefined") document.documentElement.dataset.sceneHud = next ? "on" : "off";
  redraws.forEach((fn) => {
    try {
      fn(next);
    } catch {
      /* paint errors stay in the lab */
    }
  });
  return next;
}
