/**
 * Booster Separation — orbital staging reskin for Simulation 2.1.
 * Layer 0 is a clean docking-style starfield plus a clipped Mars disc
 * (polar ice caps preserved). Decorative only: x_CM / v_CM still come from
 * snapshot(). Cold-gas puffs are visualOnly and never write kinematics.
 */

import { OVERSCAN_PX, bleedX, fillBleed, withHeroIsolation } from "../scenarios/layers.js";
import {
  SKINS,
  createParallaxCache,
  drawActors,
  drawContactShadow,
  drawCoordinateRuler,
  drawHud,
  hash01,
  paint,
  paintCachedBackdrop,
  roundRect,
  strokeHeroContour,
  worldToX,
} from "./draw.js";
import { HERO_INK, HERO_STROKE, massScale } from "./worlds.js";

const SKIN = SKINS.booster;
const AERO = "#e2e5e9";
const SLATE = "#94a3b8";
const GUNMETAL = "#4b5563";
const COLLAR = "#334155";
const KAPTON = "#d97706";
const BELL_DARK = "#1e293b";
const FAIRING = "#f8fafc";
const FAIRING_SEAM = "#cbd5e1";
const TRIM_BLUE = "#1d4ed8";

export const STAGE_A = Object.freeze({ w: 96, h: 36 });
export const STAGE_B = Object.freeze({ w: 88, h: 34 });
export const PARTICLE_CAP = 140;
export const MAX_REF_SPEED = 8;
export const PUFF_SPEED = Object.freeze({ min: 18, max: 65 });
export const PUFF_ALPHA = Object.freeze({ min: 0.18, max: 0.62 });

/** Top-right Mars globe (docking Earth was a bottom-left limb). */
export const MARS_R = 152;
export const MARS_CX_INSET = 98;
export const MARS_CY = 90;

export function marsPose(cssW) {
  return { cx: cssW - MARS_CX_INSET, cy: MARS_CY, r: MARS_R };
}

function clamp01(n) {
  return Math.max(0, Math.min(1, n));
}

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function drawStarfield(ctx, view) {
  ctx.fillStyle = "#060913";
  fillBleed(ctx, view, 0, view.cssH);
  for (let i = 0; i < 180; i += 1) {
    const x = -OVERSCAN_PX + hash01(i + 2) * (view.cssW + OVERSCAN_PX * 2);
    const y = hash01(i + 9) * view.cssH;
    const mag = 0.55 + hash01(i + 21) * 1.35;
    ctx.fillStyle = i % 11 === 0 ? "#fde68a" : i % 7 === 0 ? "#bae6fd" : "#f8fafc";
    ctx.beginPath();
    ctx.arc(x, y, mag, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDetailedOrbitalMars(ctx, width, height) {
  void height;
  const { cx, cy, r } = marsPose(width);
  const struct = "#181c22";

  ctx.save();

  // 1. Thin dusty CO2 atmosphere (peach, not Rayleigh blue)
  const atmoGrad = ctx.createRadialGradient(cx, cy, r - 5, cx, cy, r + 18);
  atmoGrad.addColorStop(0, "rgba(253, 186, 116, 0.72)");
  atmoGrad.addColorStop(0.32, "rgba(251, 146, 60, 0.38)");
  atmoGrad.addColorStop(0.7, "rgba(234, 88, 12, 0.12)");
  atmoGrad.addColorStop(1, "rgba(154, 52, 18, 0)");
  ctx.fillStyle = atmoGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 18, 0, Math.PI * 2);
  ctx.fill();

  // 2. Clip strictly to the planetary sphere
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // 3. Rust surface (sunlit upper-left limb -> night lower-right)
  const surface = ctx.createRadialGradient(cx - r * 0.52, cy + r * 0.18, r * 0.08, cx, cy, r * 1.05);
  surface.addColorStop(0, "#c97a4b");
  surface.addColorStop(0.34, "#a34828");
  surface.addColorStop(0.72, "#8f4225");
  surface.addColorStop(1, "#431407");
  ctx.fillStyle = surface;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  const drawAlbedo = (buildPath, fill, edge = "rgba(69, 10, 10, 0.38)") => {
    ctx.save();
    buildPath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = edge;
    ctx.stroke();
    ctx.restore();
  };

  // 4. Dark northern lowlands (Acidalia / Vastitas)
  drawAlbedo(() => {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy - r * 0.08);
    ctx.bezierCurveTo(cx - r * 0.28, cy - r * 0.22, cx + r * 0.08, cy - r * 0.18, cx + r * 0.22, cy + r * 0.02);
    ctx.bezierCurveTo(cx + r * 0.12, cy + r * 0.18, cx - r * 0.18, cy + r * 0.16, cx - r * 0.48, cy + r * 0.08);
    ctx.bezierCurveTo(cx - r * 0.62, cy + r * 0.02, cx - r * 0.66, cy - r * 0.02, cx - r * 0.55, cy - r * 0.08);
    ctx.closePath();
  }, "#7c2d12", "rgba(67, 20, 7, 0.45)");

  // 5. Southern highlands
  drawAlbedo(() => {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.42, cy + r * 0.12);
    ctx.bezierCurveTo(cx - r * 0.08, cy + r * 0.04, cx + r * 0.28, cy + r * 0.16, cx + r * 0.38, cy + r * 0.42);
    ctx.bezierCurveTo(cx + r * 0.22, cy + r * 0.68, cx - r * 0.18, cy + r * 0.72, cx - r * 0.48, cy + r * 0.48);
    ctx.bezierCurveTo(cx - r * 0.58, cy + r * 0.32, cx - r * 0.55, cy + r * 0.18, cx - r * 0.42, cy + r * 0.12);
    ctx.closePath();
  }, "#d97706", "rgba(146, 64, 14, 0.35)");

  // 6. Tharsis bulge + Olympus Mons shield volcano
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.18, cy + r * 0.16, r * 0.2, r * 0.14, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#a34828";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.24, cy + r * 0.1, r * 0.085, r * 0.065, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = "#8f4225";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - r * 0.26, cy + r * 0.08, r * 0.018, 0, Math.PI * 2);
  ctx.fillStyle = "#431407";
  ctx.fill();
  ctx.restore();

  // 7. Valles Marineris canyon scar
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(67, 20, 7, 0.88)";
  ctx.lineWidth = r * 0.038;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.12, cy + r * 0.06);
  ctx.bezierCurveTo(cx + r * 0.08, cy + r * 0.02, cx + r * 0.22, cy + r * 0.12, cx + r * 0.32, cy + r * 0.2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(120, 53, 15, 0.55)";
  ctx.lineWidth = r * 0.016;
  ctx.stroke();
  ctx.restore();

  // 8. Hellas-like impact basin
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.12, cy + r * 0.38, r * 0.12, r * 0.09, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(201, 122, 75, 0.75)";
  ctx.fill();
  ctx.strokeStyle = "rgba(67, 20, 7, 0.4)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // 9. Dust-storm ribbons (ochre, not white)
  ctx.save();
  ctx.lineCap = "round";
  const dust = (pts, widthPx, alpha) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    ctx.strokeStyle = `rgba(253, 186, 116, ${alpha})`;
    ctx.lineWidth = widthPx;
    ctx.stroke();
  };
  dust(
    [
      [cx - r * 0.62, cy + r * 0.08],
      [cx - r * 0.28, cy - r * 0.04],
      [cx + r * 0.08, cy + r * 0.08],
      [cx + r * 0.38, cy + r * 0.18],
    ],
    r * 0.05,
    0.28,
  );
  dust(
    [
      [cx - r * 0.4, cy + r * 0.28],
      [cx - r * 0.08, cy + r * 0.34],
      [cx + r * 0.18, cy + r * 0.3],
      [cx + r * 0.4, cy + r * 0.4],
    ],
    r * 0.03,
    0.22,
  );
  ctx.restore();

  // 10. Terminator (night side toward lower-right)
  const termGrad = ctx.createRadialGradient(cx - r * 0.42, cy - r * 0.18, r * 0.28, cx + r * 0.12, cy + r * 0.22, r * 1.08);
  termGrad.addColorStop(0, "rgba(15, 6, 8, 0)");
  termGrad.addColorStop(0.52, "rgba(15, 6, 8, 0.18)");
  termGrad.addColorStop(0.82, "rgba(15, 6, 8, 0.62)");
  termGrad.addColorStop(1, "rgba(15, 6, 8, 0.86)");
  ctx.fillStyle = termGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Polar ice cap — on the visible upper-left disk, after the terminator
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.32, cy - r * 0.36, r * 0.4, r * 0.26, -0.55, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.36, cy - r * 0.42, r * 0.22, r * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = "#e0f2fe";
  ctx.fill();
  ctx.fillStyle = "rgba(248, 250, 252, 0.92)";
  for (let i = 0; i < 8; i += 1) {
    const a = -1.2 + i * 0.36;
    ctx.beginPath();
    ctx.ellipse(
      cx - r * 0.32 + Math.cos(a) * r * 0.28,
      cy - r * 0.36 + Math.sin(a) * r * 0.16,
      r * 0.068,
      r * 0.04,
      a,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();

  // Residual south polar ice
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.04, cy + r * 0.72, r * 0.14, r * 0.08, 0.18, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(224, 242, 254, 0.92)";
  ctx.fill();
  ctx.restore();

  // Limb specular (pale orange, not cyan)
  ctx.strokeStyle = "rgba(254, 215, 170, 0.78)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  // Moons sit outside the clip
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx - r * 1.12, cy + r * 0.38, 5.2, 3.6, 0.4, 0, Math.PI * 2);
  paint(ctx, "#94a3b8", struct, 1.2);
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.92, cy + r * 0.62, 3.1, 2.3, -0.3, 0, Math.PI * 2);
  paint(ctx, "#64748b", struct, 1);
  ctx.restore();
}

function drawSky(ctx, view) {
  drawStarfield(ctx, view);
  drawDetailedOrbitalMars(ctx, view.cssW, view.cssH);
}

function drawMid() {
  // Layer 1 stays empty so the starfield is not cluttered with satellites.
}

function drawTrack(ctx, view, layout) {
  const { x0, x1 } = bleedX(view);
  ctx.fillStyle = "rgba(6, 9, 19, 0.38)";
  fillBleed(ctx, view, layout.apronTop, view.cssH - layout.apronTop);

  ctx.save();
  ctx.strokeStyle = "rgba(226, 229, 233, 0.2)";
  ctx.lineWidth = 1.3;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(x0, layout.railMid);
  ctx.lineTo(x1, layout.railMid);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  drawCoordinateRuler(ctx, view, layout, {
    ink: "#cbd5e1",
    strip: "rgba(6, 9, 19, 0.62)",
  });
}

function hullPathA(ctx, L, H) {
  const bell = L * 0.16;
  ctx.beginPath();
  ctx.moveTo(-L / 2 + bell, -H * 0.46);
  ctx.lineTo(L * 0.34, -H * 0.5);
  ctx.lineTo(L * 0.42, -H * 0.38);
  ctx.lineTo(L / 2, -H * 0.28);
  ctx.lineTo(L / 2, H * 0.28);
  ctx.lineTo(L * 0.42, H * 0.38);
  ctx.lineTo(L * 0.34, H * 0.5);
  ctx.lineTo(-L / 2 + bell, H * 0.46);
  ctx.closePath();
}

function hullPathB(ctx, L, H) {
  ctx.beginPath();
  ctx.moveTo(-L / 2 + 8, -H * 0.34);
  ctx.lineTo(-L * 0.12, -H * 0.5);
  ctx.lineTo(L * 0.18, -H * 0.48);
  ctx.quadraticCurveTo(L / 2 + 6, 0, L * 0.18, H * 0.48);
  ctx.lineTo(-L * 0.12, H * 0.5);
  ctx.lineTo(-L / 2 + 8, H * 0.34);
  ctx.closePath();
}

function drawGridFin(ctx, x, y, s, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(flip * 0.12);
  roundRect(ctx, -6 * s, -2.2 * s, 14 * s, 8.4 * s, 1.2);
  paint(ctx, GUNMETAL, HERO_INK, HERO_STROKE);
  ctx.strokeStyle = SLATE;
  ctx.lineWidth = 0.85;
  for (let i = 1; i <= 2; i += 1) {
    const gx = -6 * s + (14 * s * i) / 3;
    ctx.beginPath();
    ctx.moveTo(gx, -1.4 * s);
    ctx.lineTo(gx, 5.4 * s);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-4.2 * s, 1.8 * s);
  ctx.lineTo(6.4 * s, 1.8 * s);
  ctx.stroke();
  ctx.restore();
}

function drawBooster(ctx, x, y, mass, face) {
  const s = massScale(mass);
  const L = STAGE_A.w * s;
  const H = STAGE_A.h * s;
  drawContactShadow(ctx, x, y + H * 0.42, L * 0.4, 3.2);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);

  drawGridFin(ctx, -L * 0.28, -H * 0.62, s, -1);
  drawGridFin(ctx, -L * 0.28, H * 0.62, s, 1);

  ctx.save();
  ctx.fillStyle = BELL_DARK;
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = HERO_STROKE;
  ctx.beginPath();
  ctx.moveTo(-L / 2 + L * 0.16, -H * 0.26);
  ctx.lineTo(-L / 2 - 3 * s, -H * 0.5);
  ctx.quadraticCurveTo(-L / 2 - 10 * s, 0, -L / 2 - 3 * s, H * 0.5);
  ctx.lineTo(-L / 2 + L * 0.16, H * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = GUNMETAL;
  ctx.beginPath();
  ctx.moveTo(-L / 2 + L * 0.1, -H * 0.16);
  ctx.lineTo(-L / 2 - 1 * s, -H * 0.28);
  ctx.quadraticCurveTo(-L / 2 - 5 * s, 0, -L / 2 - 1 * s, H * 0.28);
  ctx.lineTo(-L / 2 + L * 0.1, H * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  withHeroIsolation(ctx, () => {
    hullPathA(ctx, L, H);
    ctx.fillStyle = AERO;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  ctx.strokeStyle = SLATE;
  ctx.lineWidth = 1.4;
  for (const t of [-0.22, 0.02, 0.24]) {
    const rx = L * t;
    ctx.beginPath();
    ctx.moveTo(rx, -H * 0.46);
    ctx.lineTo(rx, H * 0.46);
    ctx.stroke();
  }

  roundRect(ctx, L * 0.3, -H * 0.42, L * 0.12, H * 0.84, 2);
  paint(ctx, COLLAR, HERO_INK, 1.6);
  roundRect(ctx, L * 0.4, -H * 0.34, L * 0.08, H * 0.68, 1.6);
  paint(ctx, KAPTON, HERO_INK, 1.4);

  ctx.save();
  ctx.translate(L * 0.02, 1);
  ctx.scale(face, 1);
  ctx.font = `700 ${Math.max(6.5, 7.2 * s)}px IBM Plex Mono, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(51, 65, 85, 0.82)";
  ctx.fillText("STAGE 1", 0, 0);
  ctx.restore();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-L * 0.28, -H * 0.42);
  ctx.lineTo(L * 0.38, -H * 0.36);
  ctx.stroke();

  ctx.restore();
  return { L, H, sepDir: face };
}

function drawCapsule(ctx, x, y, mass, face) {
  const s = massScale(mass);
  const L = STAGE_B.w * s;
  const H = STAGE_B.h * s;
  drawContactShadow(ctx, x, y + H * 0.4, L * 0.36, 3);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);

  ctx.save();
  ctx.fillStyle = GUNMETAL;
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = HERO_STROKE;
  ctx.beginPath();
  ctx.moveTo(-L / 2 + 9 * s, -H * 0.2);
  ctx.lineTo(-L / 2 - 2 * s, -H * 0.36);
  ctx.quadraticCurveTo(-L / 2 - 8 * s, 0, -L / 2 - 2 * s, H * 0.36);
  ctx.lineTo(-L / 2 + 9 * s, H * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  withHeroIsolation(ctx, () => {
    hullPathB(ctx, L, H);
    ctx.fillStyle = FAIRING;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  roundRect(ctx, -L * 0.38, -H * 0.3, L * 0.1, H * 0.6, 1.5);
  paint(ctx, KAPTON, HERO_INK, 1.4);
  roundRect(ctx, -L * 0.26, -H * 0.42, L * 0.08, H * 0.84, 1.4);
  paint(ctx, COLLAR, HERO_INK, 1.5);

  ctx.save();
  ctx.strokeStyle = FAIRING_SEAM;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(-L * 0.12, -H * 0.46);
  ctx.quadraticCurveTo(L * 0.22, 0, -L * 0.12, H * 0.46);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = TRIM_BLUE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-L * 0.08, -H * 0.44);
  ctx.lineTo(-L * 0.08, H * 0.44);
  ctx.stroke();
  ctx.strokeStyle = COLLAR;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-L * 0.04, -H * 0.42);
  ctx.lineTo(-L * 0.04, H * 0.42);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-L * 0.18, -H * 0.4);
  ctx.quadraticCurveTo(L * 0.2, -H * 0.52, L * 0.42, -H * 0.12);
  ctx.stroke();

  ctx.restore();
  return { L, H, sepDir: -face };
}

function intensityFromSnap(snap) {
  return clamp01(Math.abs(snap.A.v - snap.B.v) / MAX_REF_SPEED);
}

function snapSig(snap) {
  return [snap.time, snap.A.x, snap.A.v, snap.B.x, snap.B.v, snap.A.mass, snap.B.mass].join("|");
}

function emitPuff(fx, x, y, ux, uy, intensity) {
  const speed = PUFF_SPEED.min + intensity * (PUFF_SPEED.max - PUFF_SPEED.min);
  const jitter = rand(-0.18, 0.18);
  const cs = Math.cos(jitter);
  const sn = Math.sin(jitter);
  const vx = (ux * cs - uy * sn) * speed * rand(0.82, 1.12);
  const vy = (ux * sn + uy * cs) * speed * rand(0.82, 1.12);
  const maxLife = rand(0.38, 0.72);
  fx.particles.push({
    x,
    y,
    vx,
    vy,
    r: rand(2.4, 4.2),
    grow: rand(10, 18),
    life: maxLife * rand(0.55, 1),
    maxLife,
    alpha: PUFF_ALPHA.min + intensity * (PUFF_ALPHA.max - PUFF_ALPHA.min),
  });
  if (fx.particles.length > PARTICLE_CAP) fx.particles.splice(0, fx.particles.length - PARTICLE_CAP);
}

function emitFromStage(fx, x, y, metrics, intensity, count) {
  const cant = (30 + rand(0, 15)) * (Math.PI / 180);
  const along = -metrics.sepDir;
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const ux = along * Math.cos(cant);
    const uy = side * Math.sin(cant);
    emitPuff(
      fx,
      x + metrics.sepDir * metrics.L * 0.46,
      y + side * metrics.H * 0.22,
      ux,
      uy,
      intensity,
    );
  }
}

function stepColdGas(fx, snap, dt, stages) {
  // visualOnly: true — must never modify position, velocity, acceleration, momentum, or x_CM.
  void fx.visualOnly;
  const sig = snapSig(snap);
  if (fx.lastSig && (snap.time + 1e-9 < fx.lastTime || (snap.time === 0 && sig !== fx.lastSig))) {
    fx.burst = 1;
  }
  fx.lastTime = snap.time;
  fx.lastSig = sig;

  const intensity = clamp01(Math.max(intensityFromSnap(snap), fx.burst));
  fx.burst = Math.max(0, fx.burst - dt / 0.46);

  const spawn = intensity > 0.03 ? intensity * 32 * dt : 0;
  let n = Math.floor(spawn);
  if (Math.random() < spawn - n) n += 1;
  if (fx.burst > 0.65) n += 8;
  for (let i = 0; i < n; i += 1) {
    const stage = stages[i % stages.length];
    emitFromStage(fx, stage.x, stage.y, stage.metrics, intensity, 1);
  }

  fx.particles = fx.particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.r += p.grow * dt;
    p.life -= dt;
    return p.life > 0;
  });
  if (fx.particles.length > PARTICLE_CAP) fx.particles.splice(0, fx.particles.length - PARTICLE_CAP);
}

function drawColdGas(ctx, particles) {
  for (const p of particles) {
    const t = clamp01(p.life / p.maxLife);
    const alpha = p.alpha * t;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(226, 232, 240, ${alpha})`);
    g.addColorStop(0.55, `rgba(203, 213, 225, ${alpha * 0.45})`);
    g.addColorStop(1, "rgba(148, 163, 184, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createBoosterScene() {
  const cache = createParallaxCache();
  const fx = {
    visualOnly: true,
    particles: [],
    burst: 0,
    lastStamp: 0,
    lastTime: 0,
    lastSig: "",
  };
  return {
    id: "booster",
    cache,
    reset() {
      fx.burst = 1;
    },
    draw(ctx, view, frame) {
      const layout = view.layout;
      const snap = frame.snap;
      paintCachedBackdrop(ctx, view, cache, snap, "booster", drawSky, drawMid);
      drawTrack(ctx, view, layout);
      const now = typeof performance !== "undefined" ? performance.now() : 0;
      const dt = fx.lastStamp ? Math.min(0.05, Math.max(0, (now - fx.lastStamp) / 1000)) : 1 / 60;
      fx.lastStamp = now;
      const face = snap.A.x <= snap.B.x ? 1 : -1;
      const y = layout.railMid;
      const xA = worldToX(snap.A.x, view);
      const xB = worldToX(snap.B.x, view);
      const stages = [
        { x: xA, y, metrics: { L: STAGE_A.w * massScale(snap.A.mass), H: STAGE_A.h * massScale(snap.A.mass), sepDir: face } },
        { x: xB, y, metrics: { L: STAGE_B.w * massScale(snap.B.mass), H: STAGE_B.h * massScale(snap.B.mass), sepDir: -face } },
      ];
      stepColdGas(fx, snap, dt, stages);
      drawActors(ctx, view, layout, frame, SKIN, (c, slots) => {
        drawBooster(c, slots.xA, y, slots.snap.A.mass, face);
        drawCapsule(c, slots.xB, y, slots.snap.B.mass, face);
        drawColdGas(c, fx.particles);
      });
      drawHud(ctx, view, layout, frame, SKIN);
      void OVERSCAN_PX;
    },
  };
}
