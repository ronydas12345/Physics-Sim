/**
 * Orbital Carrier Catapult — Us → KE stroke and KE → Eth dissipation reskin for 3.4.
 * Catapult shuttle stroke is live x; k, μk, and energies stay in snapshot().
 * Cold-gas puffs reuse the 2.1 booster particle system (visualOnly).
 */

import { formatSigned, formatUnsigned } from "../../../lib/conservation.js";
import {
  ENERGY_COLOR,
  HERO_INK,
  HERO_STROKE,
  HUD_SAFE_X,
  MID_STROKE,
  MID_STROKE_W,
  TELEMETRY,
  bleedX,
  createParallaxCache,
  drawArrow,
  drawCalloutLeaders,
  drawContactShadow,
  drawEnergyHud,
  drawForceComponents,
  drawHudLane,
  drawUnmirroredLabels,
  energyHorizonOf,
  fillBleed,
  hash01,
  paint,
  paintCachedBackdrop,
  paintEnergySky,
  roundRect,
  scorebugRect,
  shiftLabels,
  sledToPx,
  strokeHeroContour,
  toScreen,
  withHeroIsolation,
  withSceneCamera,
} from "./draw.js";
import { massScale } from "./worlds.js";

export const PARTICLE_CAP = 140;
export const PUFF_SPEED = Object.freeze({ min: 18, max: 65 });
export const PUFF_ALPHA = Object.freeze({ min: 0.18, max: 0.62 });
const MAX_STEAM = PARTICLE_CAP;
const SLOT_END = 0.08;
const BOW_X = 6.35;
const ARRESTOR_X = Object.freeze([2.05, 3.25, 4.45, 5.65]);
const JET_W = 112;
const JET_H = 36;
const PLUME_CAP = 36;

function deckTopY(view) {
  return sledToPx(0, view).y;
}

function flyT(snap) {
  if (snap.x <= BOW_X) return 0;
  return Math.min(1, (snap.x - BOW_X) / 1.55);
}

function onDeck(snap) {
  return flyT(snap) < 0.08;
}

function pegWorldX(snap) {
  return Math.min(BOW_X, Math.max(snap.x0 ?? -0.3, snap.x));
}

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function clamp01(n) {
  return Math.max(0, Math.min(1, n));
}

function aeroFill(family) {
  if (family === "earth") return { skin: "#cbd5e1", shade: "#64748b", ink: HERO_INK };
  return { skin: "#e2e5e9", shade: "#4b5563", ink: "#181c22" };
}

function drawSky(ctx, view, snap) {
  const hz = energyHorizonOf(snap);
  paintEnergySky(ctx, view, snap, "sled");
  const { x0, x1 } = bleedX(view);
  if (hz.family === "earth") {
    const horizon = view.cssH * 0.5;
    ctx.save();
    ctx.strokeStyle = "rgba(45, 212, 191, 0.22)";
    ctx.lineWidth = MID_STROKE_W;
    for (let i = 0; i < 5; i += 1) {
      const y = horizon + 8 + i * 10;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      for (let x = x0; x < x1; x += 64) {
        ctx.quadraticCurveTo(x + 22, y + (hash01(x * 0.04 + i) - 0.5) * 5, x + 64, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (hz.family !== "ice") return;
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.15;
  for (let x = x0 + 36; x < x1; x += 84) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, view.cssH);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSafetyNet(ctx, x0, x1, y) {
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  for (let x = x0; x < x1; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10, y - 11);
    ctx.moveTo(x + 10, y);
    ctx.lineTo(x, y - 11);
    ctx.stroke();
  }
  ctx.restore();
}

function drawIsland(ctx, view, y) {
  const ix = view.cssW * 0.66;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = MID_STROKE;
  ctx.lineWidth = MID_STROKE_W;

  ctx.beginPath();
  ctx.moveTo(ix - 8, y);
  ctx.lineTo(ix + 18, y - 58);
  ctx.lineTo(ix + 108, y - 64);
  ctx.lineTo(ix + 132, y - 18);
  ctx.lineTo(ix + 124, y);
  ctx.closePath();
  paint(ctx, "#4b5563", "#334155", MID_STROKE_W);

  ctx.beginPath();
  ctx.moveTo(ix + 28, y - 58);
  ctx.lineTo(ix + 40, y - 102);
  ctx.lineTo(ix + 96, y - 108);
  ctx.lineTo(ix + 108, y - 64);
  ctx.closePath();
  paint(ctx, "#64748b", "#334155", MID_STROKE_W);

  ctx.beginPath();
  ctx.moveTo(ix + 44, y - 102);
  ctx.lineTo(ix + 52, y - 128);
  ctx.lineTo(ix + 88, y - 132);
  ctx.lineTo(ix + 94, y - 106);
  ctx.closePath();
  paint(ctx, "#94a3b8", "#1e293b", MID_STROKE_W);

  ctx.fillStyle = "#0f172a";
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(ix + 56 + i * 8, y - 124, 5, 9);
  }
  ctx.fillStyle = "#38bdf8";
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(ix + 56 + i * 8, y - 124, 5, 9);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#1e293b";
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(ix + 36 + i * 14, y - 48, 9, 6);
  }

  const mastX = ix + 72;
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(mastX, y - 132);
  ctx.lineTo(mastX + 10, y - 176);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mastX - 10, y - 158);
  ctx.lineTo(mastX + 22, y - 164);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(mastX + 12, y - 180, 11, 4.5, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = "#cbd5e1";
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  drawSafetyNet(ctx, ix - 6, ix + 128, y - 2);
  ctx.restore();
}

function drawSuperstructure(ctx, view, snap) {
  void snap;
  const y = deckTopY(view);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
  ctx.lineWidth = MID_STROKE_W;
  ctx.beginPath();
  ctx.moveTo(x0, y - 10);
  ctx.lineTo(x1, y - 10);
  ctx.stroke();
  drawSafetyNet(ctx, x0 + 40, view.cssW * 0.58, y - 8);
  drawIsland(ctx, view, y);
  ctx.restore();
}

function drawDeck(ctx, view, snap) {
  const y = deckTopY(view);
  const { x0, x1 } = bleedX(view);

  const hull = ctx.createLinearGradient(0, y + 8, 0, view.cssH);
  hull.addColorStop(0, "#1e293b");
  hull.addColorStop(1, "#0f172a");
  ctx.fillStyle = hull;
  fillBleed(ctx, view, y + 8, view.cssH - (y + 8));

  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const yy = y + 22 + i * 16;
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.lineTo(x1, yy);
    ctx.stroke();
  }
  ctx.restore();

  const bow = sledToPx(7.55, view);
  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.moveTo(bow.x, y - 4);
  ctx.lineTo(bow.x + 38, y + 12);
  ctx.lineTo(bow.x + 72, view.cssH);
  ctx.lineTo(x1, view.cssH);
  ctx.lineTo(x1, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const deck = ctx.createLinearGradient(0, y - 6, 0, y + 14);
  deck.addColorStop(0, "#475569");
  deck.addColorStop(1, "#334155");
  ctx.fillStyle = deck;
  fillBleed(ctx, view, y - 6, 22);
  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
  ctx.lineWidth = 1;
  for (let x = x0; x < x1; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + 18, y + 16);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(226, 232, 240, 0.18)";
  ctx.beginPath();
  ctx.moveTo(x0, y - 6);
  ctx.lineTo(x1, y - 6);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(sledToPx(-0.55, view).x, y + 4);
  ctx.lineTo(sledToPx(7.1, view).x, y + 4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const slotA = sledToPx(-0.58, view);
  const slotB = sledToPx(7.15, view);
  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(slotA.x, y + 8, slotB.x - slotA.x, 7);
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(slotA.x, y + 8, slotB.x - slotA.x, 7);
  if (snap.Us > 0.05) {
    ctx.globalAlpha = Math.min(0.55, 0.18 + (snap.Us / Math.max(snap.E0, 1)) * 0.55);
    ctx.strokeStyle = ENERGY_COLOR.Us;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(slotA.x, y + 11.5);
    ctx.lineTo(sledToPx(pegWorldX(snap), view).x, y + 11.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (snap.mu > 0.01) drawArrestorCables(ctx, view, snap);
}

function drawArrestorCables(ctx, view, snap) {
  const y = deckTopY(view);
  const { x0, x1 } = bleedX(view);
  ctx.save();
  for (let i = 0; i < ARRESTOR_X.length; i += 1) {
    const wx = ARRESTOR_X[i];
    const p = sledToPx(wx, view);
    const caught = onDeck(snap) && Math.abs(snap.x - wx) < 0.42 && snap.alongV > 0.04;
    const lift = caught ? 9 : 0;
    const left = Math.max(x0 + 8, p.x - 90);
    const right = Math.min(x1 - 8, p.x + 90);
    ctx.strokeStyle = caught ? "#e2e8f0" : "#1e293b";
    ctx.lineWidth = caught ? 3.2 : 2.6;
    ctx.beginPath();
    ctx.moveTo(left, y - 6);
    ctx.lineTo(p.x - 10, y + 10 - lift);
    ctx.lineTo(p.x + 10, y + 10 - lift);
    ctx.lineTo(right, y - 6);
    ctx.stroke();
    ctx.strokeStyle = caught ? "#f8fafc" : "#64748b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, y - 8);
    ctx.lineTo(p.x - 10, y + 8 - lift);
    ctx.lineTo(p.x + 10, y + 8 - lift);
    ctx.lineTo(right, y - 8);
    ctx.stroke();
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.4;
    for (const ox of [left - p.x, right - p.x]) {
      roundRect(ctx, p.x + ox - 7, y - 12, 14, 12, 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPeg(ctx, view, snap) {
  const p = sledToPx(pegWorldX(snap), view);
  const y = deckTopY(view);
  const coupled = onDeck(snap);
  ctx.save();
  roundRect(ctx, p.x - 6, y + (coupled ? 2 : 8), 12, coupled ? 14 : 8, 1.5);
  paint(ctx, coupled ? "#eab308" : "#64748b", HERO_INK, 1.4);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(p.x - 2.5, y + (coupled ? 4 : 10), 5, coupled ? 8 : 4);
  ctx.restore();
  return { x: p.x, y: y + 8 };
}

function resetFx(fx) {
  fx.particles.length = 0;
  fx.burst = 0;
  fx.lastStamp = 0;
  fx.lastT = 0;
  fx.lastSig = "";
}

function snapSig(snap) {
  return [snap.time, snap.x, snap.alongV, snap.Us, snap.mu].join("|");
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

function stepCatapultGas(fx, snap, view, jet) {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  const dt = fx.lastStamp ? Math.min(0.05, Math.max(0, (now - fx.lastStamp) / 1000)) : 1 / 60;
  fx.lastStamp = now;
  const sig = snapSig(snap);
  if (fx.lastSig && (snap.time + 1e-9 < fx.lastT || (snap.time === 0 && sig !== fx.lastSig))) {
    fx.burst = 1;
  }
  if (fx.lastT && snap.x > SLOT_END && fx.lastX <= SLOT_END) fx.burst = 1;
  fx.lastT = snap.time;
  fx.lastX = snap.x;
  fx.lastSig = sig;

  const stroking = onDeck(snap) && (snap.Us > 0.04 || Math.abs(snap.alongV) > 0.05);
  const intensity = clamp01(Math.max(stroking ? Math.min(1, Math.abs(snap.alongV) / 8 + snap.Us / Math.max(snap.E0, 1)) : 0, fx.burst));
  fx.burst = Math.max(0, fx.burst - dt / 0.46);
  const spawn = intensity > 0.03 ? intensity * 32 * dt : 0;
  let n = Math.floor(spawn);
  if (Math.random() < spawn - n) n += 1;
  if (fx.burst > 0.65) n += 8;
  const peg = sledToPx(pegWorldX(snap), view);
  const y = deckTopY(view);
  for (let i = 0; i < n; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const cant = (30 + rand(0, 15)) * (Math.PI / 180);
    emitPuff(fx, peg.x - 6, y + 6, -Math.cos(cant), side * Math.sin(cant), intensity);
    if (jet) emitPuff(fx, jet.x - 48 * jet.s, jet.y + 2 * jet.s, -0.92, side * 0.22, intensity * 0.85);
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

function drawPlume(ctx, s, speed) {
  const v = Math.abs(speed);
  if (v < 0.04) return;
  const len = Math.min(PLUME_CAP, 8 + v * 3.2);
  ctx.save();
  ctx.globalAlpha = 0.28 + Math.min(0.32, v / 18);
  for (const oy of [-2.6, 2.4]) {
    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.moveTo(-52 * s, oy * s);
    ctx.lineTo(-52 * s - len, oy * s);
    ctx.lineTo(-52 * s, (oy + 2.2) * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.moveTo(-52 * s, oy * s);
    ctx.lineTo(-52 * s - len * 0.55, (oy + 0.4) * s);
    ctx.lineTo(-52 * s, (oy + 1.2) * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawOleo(ctx, x, s, down, localDeckY) {
  const wheelR = 3.1 * s;
  const foot = down ? localDeckY - wheelR : 10 * s;
  ctx.save();
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, 8 * s);
  ctx.lineTo(x - 1.2 * s, (8 * s + foot) / 2);
  ctx.lineTo(x, foot);
  ctx.stroke();
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, 8 * s);
  ctx.lineTo(x, foot - 2 * s);
  ctx.stroke();
  if (down) {
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(x, foot, wheelR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = HERO_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawLaunchBar(ctx, hookX, hookY, pegX, pegY, coupled) {
  if (!coupled) return;
  ctx.save();
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(hookX, hookY);
  ctx.lineTo(pegX, pegY);
  ctx.stroke();
  ctx.fillStyle = "#eab308";
  ctx.strokeStyle = HERO_INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(hookX, hookY, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawJet(ctx, snap, view) {
  const s = massScale(snap.mass);
  const p = sledToPx(snap.x, view);
  const fly = flyT(snap);
  const lift = fly * 28;
  const rot = -fly * 0.16;
  const deck = deckTopY(view);
  const belly = 9 * s;
  const oleo = 11 * s;
  const wheelR = 3.1 * s;
  const gearDown = fly < 0.12;
  const px = p.x;
  const py = deck - belly - (gearDown ? oleo + wheelR : 5 * s) - lift;
  const localDeck = deck - py;
  const pal = aeroFill(energyHorizonOf(snap).family);
  if (fly < 0.85) drawContactShadow(ctx, px, deck + 6, 34 * s * (1 - fly * 0.55), 3.4 * (1 - fly));

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(rot);
  drawPlume(ctx, s, snap.alongV);

  drawOleo(ctx, 28 * s, s, gearDown, localDeck);
  drawOleo(ctx, -2 * s, s, gearDown, localDeck);
  drawOleo(ctx, 10 * s, s, gearDown, localDeck);

  withHeroIsolation(ctx, () => {
    const skin = ctx.createLinearGradient(-54 * s, -8 * s, 58 * s, 8 * s);
    skin.addColorStop(0, pal.shade);
    skin.addColorStop(0.42, pal.skin);
    skin.addColorStop(1, pal.shade);
    ctx.beginPath();
    ctx.moveTo(58 * s, 0);
    ctx.lineTo(50 * s, -3.6 * s);
    ctx.lineTo(24 * s, -7.2 * s);
    ctx.lineTo(-6 * s, -8 * s);
    ctx.lineTo(-38 * s, -7 * s);
    ctx.lineTo(-54 * s, -3.2 * s);
    ctx.lineTo(-54 * s, 3.6 * s);
    ctx.lineTo(-36 * s, 8.2 * s);
    ctx.lineTo(10 * s, 9 * s);
    ctx.lineTo(38 * s, 5.2 * s);
    ctx.lineTo(54 * s, 2.2 * s);
    ctx.closePath();
    ctx.fillStyle = skin;
    ctx.fill();
    strokeHeroContour(ctx);
  });

  ctx.fillStyle = pal.shade;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(36 * s, 1 * s);
  ctx.lineTo(18 * s, 3 * s);
  ctx.lineTo(22 * s, 7.5 * s);
  ctx.lineTo(42 * s, 3.4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(8 * s, 2 * s);
  ctx.lineTo(-22 * s, 3.2 * s);
  ctx.lineTo(-8 * s, 14 * s);
  ctx.lineTo(22 * s, 6.5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6 * s, 5.5 * s);
  ctx.lineTo(-18 * s, 6 * s);
  ctx.stroke();
  for (const hx of [-14, -4, 6]) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(hx * s, 8.2 * s, 2.2 * s, 2.4 * s);
  }

  ctx.beginPath();
  ctx.moveTo(-48 * s, -2.4 * s);
  ctx.lineTo(-56 * s, -1.2 * s);
  ctx.lineTo(-56 * s, 3.2 * s);
  ctx.lineTo(-48 * s, 4.2 * s);
  ctx.closePath();
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#475569";
  ctx.fillRect(-54.6 * s, -1.6 * s, 5.2 * s, 2.2 * s);
  ctx.fillRect(-54.6 * s, 1.4 * s, 5.2 * s, 2.2 * s);

  // Canted twin tails on the faceted interceptor, anchored into the dorsal spine.
  for (const tail of [
    { root: -40, tipX: -48, tipY: -18, fill: "#334155" },
    { root: -28, tipX: -18, tipY: -18, fill: "#475569" },
  ]) {
    ctx.beginPath();
    ctx.moveTo(tail.root * s, -7 * s);
    ctx.lineTo(tail.tipX * s, tail.tipY * s);
    ctx.lineTo((tail.root + 10) * s, -6 * s);
    ctx.closePath();
    ctx.fillStyle = tail.fill;
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(18 * s, -7.4 * s);
  ctx.lineTo(8 * s, -6.6 * s);
  ctx.lineTo(10 * s, -2.8 * s);
  ctx.lineTo(24 * s, -3.4 * s);
  ctx.closePath();
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.stroke();
  const glass = ctx.createLinearGradient(10 * s, -7 * s, 24 * s, -2 * s);
  glass.addColorStop(0, "#0284c7");
  glass.addColorStop(1, "#38bdf8");
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(17.2 * s, -6.8 * s);
  ctx.lineTo(9.4 * s, -6.1 * s);
  ctx.lineTo(11.2 * s, -3.4 * s);
  ctx.lineTo(22.8 * s, -3.8 * s);
  ctx.closePath();
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(248, 250, 252, 0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12 * s, -6.2 * s);
  ctx.lineTo(21 * s, -4.4 * s);
  ctx.stroke();

  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(58 * s, 0);
  ctx.lineTo(63 * s, -0.6 * s);
  ctx.stroke();

  ctx.strokeStyle = "rgba(15, 23, 42, 0.4)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-30 * s, -6.4 * s);
  ctx.lineTo(46 * s, -2.4 * s);
  ctx.moveTo(-24 * s, 4.2 * s);
  ctx.lineTo(28 * s, 4.6 * s);
  ctx.moveTo(-8 * s, -7.4 * s);
  ctx.lineTo(-8 * s, 7.6 * s);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-36 * s, -7.6 * s);
  ctx.lineTo(50 * s, -3.2 * s);
  ctx.stroke();
  ctx.fillStyle = "#d97706";
  ctx.fillRect(50 * s, -1.4 * s, 6 * s, 2.6 * s);
  ctx.restore();

  const hook = {
    x: px + Math.cos(rot) * 28 * s - Math.sin(rot) * (belly + 2 * s),
    y: py + Math.sin(rot) * 28 * s + Math.cos(rot) * (belly + 2 * s),
  };
  if (snap.showVectors && Math.abs(snap.alongV) > 0.05) {
    const len = 18 + Math.min(50, Math.abs(snap.alongV) * 8);
    drawArrow(ctx, px, py - 28, px + Math.sign(snap.alongV) * len, py - 28, ENERGY_COLOR.KE, 2.4);
  }
  if (snap.showVectors && snap.mu > 0 && Math.abs(snap.alongV) > 0.05 && snap.x >= 0 && fly < 0.4) {
    const fkLen = 16 + Math.min(36, snap.mu * 80);
    drawArrow(ctx, px, deck + 16, px - Math.sign(snap.alongV) * fkLen, deck + 16, ENERGY_COLOR.Eth, 2.2);
  }
  return { x: px, y: py, deck, lift, fly, s, hook, noseX: px + 56 * s, noseY: py - 2 * s };
}

function laneForceLabels(view, jet, labels) {
  if (!labels.length) return [];
  const nose = toScreen(view, jet.noseX, jet.noseY);
  const board = scorebugRect(view);
  let x = nose.x + 44;
  let y = nose.y - 18;
  if (x < HUD_SAFE_X + 8) x = HUD_SAFE_X + 8;
  if (x > view.cssW - 140) x = nose.x - 118;
  const stacked = labels.map((lab, i) => {
    const item = {
      ...lab,
      x,
      y: y + i * (16 + 6),
      align: x >= nose.x ? "left" : "right",
      from: { x: nose.x, y: nose.y },
    };
    const w = 88;
    const box = { x: item.align === "right" ? item.x - w : item.x, y: item.y - 8, w, h: 16 };
    if (box.x < TELEMETRY.x + TELEMETRY.w + 8 && box.y < TELEMETRY.maxY) {
      item.x = TELEMETRY.x + TELEMETRY.w + 16;
    }
    if (board && box.x + box.w > board.x - 8 && box.y + box.h > board.y - 8) {
      item.y = board.y - 18 - (labels.length - 1 - i) * 22;
    }
    return item;
  });
  return stacked;
}

export function createSledScene() {
  const cache = createParallaxCache();
  const fx = { visualOnly: true, particles: [], burst: 0, lastStamp: 0, lastT: 0, lastX: 0, lastSig: "" };
  return {
    id: "sled",
    cache,
    reset() {
      resetFx(fx);
    },
    draw(ctx, view, frame) {
      const snap = frame.snap;
      const hz = energyHorizonOf(snap);
      paintCachedBackdrop(
        ctx,
        view,
        cache,
        `sled-${hz.family}-${hz.planetId}-${hz.g.toFixed(1)}`,
        sledToPx(snap.x, view).x,
        (bctx, v) => drawSky(bctx, v, snap),
        (bctx, v) => drawSuperstructure(bctx, v, snap),
      );
      let peg;
      let jet;
      const forceLabels = [];
      withSceneCamera(ctx, view, () => {
        drawDeck(ctx, view, snap);
        peg = drawPeg(ctx, view, snap);
        jet = drawJet(ctx, snap, view);
        drawLaunchBar(ctx, jet.hook.x, jet.hook.y, peg.x, peg.y, onDeck(snap));
        stepCatapultGas(fx, snap, view, jet);
        drawColdGas(ctx, fx.particles);
        const s = jet.s;
        forceLabels.push(...drawForceComponents(ctx, jet.x, jet.y, snap, { halfW: JET_W * 0.32 * s, halfH: JET_H * 0.28 * s }));
      });
      drawHudLane(ctx, view, [
        { text: `Us ${formatUnsigned(snap.Us, "J")}`, stroke: ENERGY_COLOR.Us },
        { text: `KE ${formatUnsigned(snap.KE, "J")}`, stroke: ENERGY_COLOR.KE },
        { text: `Eth ${formatUnsigned(snap.Eth, "J")}`, stroke: ENERGY_COLOR.Eth },
        { text: `v ${formatSigned(snap.alongV, "m/s")}`, stroke: ENERGY_COLOR.KE },
        { text: `x ${formatSigned(snap.x, "m")}`, stroke: ENERGY_COLOR.Us },
      ]);
      const callouts = laneForceLabels(view, jet, shiftLabels(view, forceLabels));
      drawCalloutLeaders(ctx, view, callouts);
      drawUnmirroredLabels(ctx, view, callouts);
      drawEnergyHud(ctx, view, snap, "Orbital Carrier Catapult", frame.scoreboard);
      void HERO_STROKE;
      void MAX_STEAM;
      void JET_H;
    },
  };
}
