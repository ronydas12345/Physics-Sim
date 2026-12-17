/**
 * Earth as seen from the Moon: a small astronomical disc in the upper-right sky.
 * Shared by 1.5 drone/missile and every other moon-world Layer 0.
 */

export const LUNAR_EARTH_RADIUS = 20;

export function drawEarthFromMoon(ctx, view) {
  const cx = view.cssW * 0.84;
  const cy = (view.cssH ?? 400) * 0.14;
  const r = LUNAR_EARTH_RADIUS;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = "#1d4ed8";
  ctx.fill();

  ctx.fillStyle = "#4d7c0f";
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.46, cy - r * 0.58);
  ctx.bezierCurveTo(
    cx + r * 0.86,
    cy - r * 0.42,
    cx + r * 0.96,
    cy - r * 0.04,
    cx + r * 0.58,
    cy - r * 0.04,
  );
  ctx.bezierCurveTo(
    cx + r * 0.42,
    cy - r * 0.16,
    cx + r * 0.36,
    cy - r * 0.4,
    cx + r * 0.46,
    cy - r * 0.58,
  );
  ctx.fill();

  ctx.fillStyle = "#b45309";
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.5, cy + r * 0.08);
  ctx.bezierCurveTo(
    cx + r * 0.92,
    cy + r * 0.16,
    cx + r * 0.88,
    cy + r * 0.58,
    cx + r * 0.48,
    cy + r * 0.7,
  );
  ctx.bezierCurveTo(
    cx + r * 0.38,
    cy + r * 0.48,
    cx + r * 0.38,
    cy + r * 0.18,
    cx + r * 0.5,
    cy + r * 0.08,
  );
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.38, cy - r * 0.62);
  ctx.quadraticCurveTo(cx + r * 0.82, cy - r * 0.32, cx + r * 0.88, cy + r * 0.06);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.42, cy + r * 0.16);
  ctx.quadraticCurveTo(cx + r * 0.78, cy + r * 0.4, cx + r * 0.62, cy + r * 0.72);
  ctx.stroke();

  const term = ctx.createLinearGradient(cx + r * 0.12, cy, cx - r * 0.08, cy);
  term.addColorStop(0, "rgba(6, 9, 19, 0)");
  term.addColorStop(0.28, "rgba(6, 9, 19, 0)");
  term.addColorStop(0.46, "rgba(6, 9, 19, 0.55)");
  term.addColorStop(0.62, "rgba(6, 9, 19, 0.92)");
  term.addColorStop(1, "rgba(6, 9, 19, 0.92)");
  ctx.fillStyle = term;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2);
  ctx.strokeStyle = "rgba(125, 211, 252, 0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}
