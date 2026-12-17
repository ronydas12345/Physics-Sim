/** Named demonstration backgrounds. Canvas paints the facility; CSS is a dusk fallback. */
export const BACKGROUNDS = Object.freeze([
  "facility-exterior",
  "facility-interior",
  "control-room",
  "testing-area",
  "simulation-focus",
  "closing",
]);

export function backgroundMarkup(id = BACKGROUNDS[0]) {
  const bg = BACKGROUNDS.includes(id) ? id : BACKGROUNDS[0];
  return `
    <div class="vn-background" data-vn-bg data-bg="${bg}" data-canvas="on">
      <canvas class="vn-scene-canvas" data-vn-scene-canvas aria-hidden="true"></canvas>
      <div class="vn-bg-sky" aria-hidden="true"></div>
      <div class="vn-bg-mid" aria-hidden="true"></div>
      <div class="vn-bg-fore" aria-hidden="true"></div>
    </div>`;
}
