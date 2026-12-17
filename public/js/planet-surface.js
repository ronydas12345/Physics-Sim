/**
 * Shared ground treatment for planet scenes.
 * Identity lives in lib/planets.js; this file only paints floors.
 */

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function drawCraters(ctx, view, scene, seed) {
  const { cssW, cssH, originY } = view;
  const h = Math.max(8, cssH - originY);
  const count = Math.max(7, Math.round(cssW / 92));
  for (let i = 0; i < count; i += 1) {
    const u = hash(seed + i * 3.7);
    const v = hash(seed + i * 9.1);
    const cx = 18 + u * (cssW - 36);
    const cy = originY + 10 + v * (h - 16);
    const r = 7 + hash(seed + i * 5.3) * 16;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = scene.groundDark;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.12, cy - r * 0.08, r * 0.72, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fillStyle = scene.soil || scene.groundDark;
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = scene.ground;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.95, r * 0.38, 0, Math.PI * 0.15, Math.PI * 1.05);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawRockyDetail(ctx, view, scene, seed) {
  const { cssW, cssH, originY } = view;
  const h = Math.max(8, cssH - originY);
  ctx.strokeStyle = scene.groundDark;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 8; i += 1) {
    const x0 = hash(seed + i) * cssW;
    const y0 = originY + 6 + hash(seed + i * 2.2) * (h - 10);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + 18 + hash(seed + i * 4) * 28, y0 + (hash(seed + i * 6) - 0.5) * 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const pebbles = Math.max(14, Math.round(cssW / 36));
  for (let i = 0; i < pebbles; i += 1) {
    const x = 8 + hash(seed + i * 1.7) * (cssW - 16);
    const y = originY + 8 + hash(seed + i * 4.4) * (h - 12);
    ctx.beginPath();
    ctx.ellipse(x, y, 2.2 + hash(seed + i * 8) * 3.4, 1.2 + hash(seed + i * 3) * 1.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 ? scene.groundDark : scene.soil || scene.groundDark;
    ctx.globalAlpha = 0.55;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEarthTufts(ctx, view, scene) {
  const { cssW, originY } = view;
  ctx.fillStyle = scene.soil || scene.groundDark;
  ctx.globalAlpha = 0.28;
  for (let x = 10; x < cssW; x += 22) {
    ctx.fillRect(x, originY + 4, 9, 3);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = scene.groundDark;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < Math.ceil(cssW / 48); i += 1) {
    const x = 16 + i * 48 + hash(i * 2.1) * 10;
    ctx.beginPath();
    ctx.moveTo(x, originY + 2);
    ctx.lineTo(x - 2, originY - 5);
    ctx.moveTo(x + 3, originY + 2);
    ctx.lineTo(x + 5, originY - 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawGasFog(ctx, view, scene) {
  const { cssW, cssH, originY } = view;
  const haze = ctx.createLinearGradient(0, originY - 110, 0, cssH);
  haze.addColorStop(0, "rgba(255,255,255,0)");
  haze.addColorStop(0.38, "rgba(236, 244, 255, 0.16)");
  haze.addColorStop(0.58, "rgba(210, 224, 240, 0.28)");
  haze.addColorStop(1, "rgba(255,255,255,0.1)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, originY - 110, cssW, cssH - originY + 110);
  for (let i = 0; i < 6; i += 1) {
    const y = originY - 36 + i * 18 + hash(i * 3.3) * 10;
    ctx.beginPath();
    ctx.ellipse(cssW * (0.12 + hash(i * 2.1) * 0.76), y, 90 + hash(i) * 70, 10 + hash(i * 4) * 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.16)" : "rgba(180, 210, 230, 0.14)";
    ctx.fill();
  }
}

export function drawPlanetFloor(ctx, view, scene, kind) {
  if (!ctx || !view || kind === "lab" || !kind) return;
  if (kind === "gas") {
    drawGasFog(ctx, view, scene);
    return;
  }
  if (kind === "crater") {
    drawCraters(ctx, view, scene, 11);
    return;
  }
  if (kind === "earth") {
    drawEarthTufts(ctx, view, scene);
    return;
  }
  drawRockyDetail(ctx, view, scene, 19);
}
