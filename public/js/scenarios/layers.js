/**
 * Shared 4-layer scene depth: sky, midground, near context, foreground physics, HUD.
 * Layer translation tracks the entity's world displacement so follow-camera
 * motion still separates planes.
 *
 * Paint every parallax layer with bleedX / worldOverscan (or worldTicks) so
 * follow-camera and layer translation never expose empty canvas at the edges.
 * Indoor labs use INDOOR_LAYER + INDOOR_AMP (subtle). Outdoor projectile labs
 * (1.5) keep LAYER. One-dimensional kinematics scenes use KIN_LAYER:
 * 0.08 / 0.22 / 0.45 / 0, locked to physics displacement only.
 */

export const LAYER = Object.freeze({
  SKY: 0.22,
  FAR: 0.22,
  MID: 0.48,
  NEAR: 0.78,
  FORE: 1,
  HUD: 0,
});

/** Quieter depths for indoor / small-scale scenes (hallway, factory, lab). */
export const INDOOR_LAYER = Object.freeze({
  SKY: 0.08,
  FAR: 0.08,
  MID: 0.16,
  NEAR: 0.26,
  FORE: 1,
  HUD: 0,
});

/** Strict physics-proportional depths for 1D / kinematics scenarios. */
export const KIN_LAYER = Object.freeze({
  SKY: 0.08,
  FAR: 0.08,
  MID: 0.22,
  NEAR: 0.45,
  FORE: 0,
  HUD: 0,
});

export const OVERSCAN_PX = 650;
export const OVERSCAN_M = 16;
export const OUTDOOR_AMP = 10;
export const INDOOR_AMP = 3;

export const MUTED_INK = "#6e7882";
export const FORE_INK = "#1e242b";
export const BADGE_OUTLINE = "#2b323b";
export const HAZE = "rgba(203, 218, 230, 0.42)";
export const MID_STROKE = "rgba(51, 65, 85, 0.35)";
export const NEAR_STROKE = "#475569";
export const SCENERY_INK = "#475569";
export const SCENERY_STROKE = 1.25;
export const SCENERY_HAZE = "rgba(219, 232, 244, 0.22)";
export const HERO_RIM = "rgba(255, 255, 255, 0.85)";

export function driftX(time = 0, amp = OUTDOOR_AMP) {
  return Math.sin(time * 0.0004) * amp;
}

/**
 * Horizontal shift for a parallax plane.
 * Strictly `-(currentPx - originPx) * factor`. Wall-clock `time` / `amp`
 * are accepted for call-site compatibility but never applied here — isolated
 * ambient motion (clouds, background cars) must be drawn by the scene itself.
 */
export function layerOffset(view, entityPixelX, factor, time = 0, amp = 0, centerPixelX) {
  void time;
  void amp;
  const fallback = (view?.cssW || 0) / 2;
  const origin = Number.isFinite(centerPixelX)
    ? centerPixelX
    : Number.isFinite(view?.originX)
      ? view.originX
      : fallback;
  const entity = Number.isFinite(entityPixelX) ? entityPixelX : origin;
  const dx = (origin - entity) * factor;
  return dx === 0 ? 0 : dx;
}

export function frameTime(frame) {
  if (!frame) return Date.now();
  if (typeof frame.now === "number" && Number.isFinite(frame.now)) return frame.now;
  if (frame.now instanceof Date && !Number.isNaN(frame.now.getTime())) return frame.now.getTime();
  if (typeof frame.clock === "number") return frame.clock * 1000;
  return Date.now();
}

export function bleedX(view, extraPx = OVERSCAN_PX) {
  const cssW = view?.cssW || 0;
  return { x0: -extraPx, x1: cssW + extraPx, w: cssW + extraPx * 2, extra: extraPx };
}

export function worldOverscan(view, extraM = OVERSCAN_M) {
  const lo = (Number.isFinite(view?.min) ? view.min : -12) - extraM;
  const hi = (Number.isFinite(view?.max) ? view.max : 12) + extraM;
  return { lo: Math.min(-26, lo), hi: Math.max(28, hi) };
}

/**
 * World-x samples covering the overscan span, aligned to `origin`.
 * Use this to tile wall bays, columns, windows, and trees past the axis ends.
 */
export function worldTicks(view, step, extraM = OVERSCAN_M, origin = 0) {
  const { lo, hi } = worldOverscan(view, extraM);
  const p = Math.max(0.05, Number(step) || 1);
  const start = origin + Math.ceil((lo - origin) / p) * p;
  const ticks = [];
  for (let wx = start; wx <= hi + 1e-6; wx += p) ticks.push(wx);
  return ticks;
}

export function eachWorldTick(view, step, fn, extraM = OVERSCAN_M, origin = 0) {
  for (const wx of worldTicks(view, step, extraM, origin)) fn(wx);
}

export function withLayer(
  ctx,
  view,
  { entityX, factor = LAYER.FAR, time = 0, amp = 0, centerX, blur = 0, opacity = 1, saturate } = {},
  draw,
) {
  const dx = layerOffset(view, entityX, factor, time, amp, centerX);
  ctx.save();
  const filters = [];
  if (blur > 0) filters.push(`blur(${blur}px)`);
  if (Number.isFinite(saturate)) filters.push(`saturate(${saturate})`);
  if (filters.length) ctx.filter = filters.join(" ");
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * opacity;
  ctx.translate(dx, 0);
  draw(dx);
  ctx.filter = "none";
  ctx.globalAlpha = prevAlpha;
  ctx.restore();
  return dx;
}

function tryLayerBuffer(pixelW, pixelH) {
  const w = Math.max(1, Math.ceil(pixelW));
  const h = Math.max(1, Math.ceil(pixelH));
  try {
    if (typeof OffscreenCanvas === "function") {
      const canvas = new OffscreenCanvas(w, h);
      if (canvas.getContext("2d")) return canvas;
    }
  } catch {
    /* fall through */
  }
  try {
    if (typeof document !== "undefined" && document.createElement) {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      if (canvas.getContext("2d")) return canvas;
    }
  } catch {
    /* Node tests without a canvas */
  }
  return null;
}

/** Slot cache for blurred far/mid planes. Rebuild on resize or planet change. */
export function createParallaxCache() {
  return { slots: Object.create(null) };
}

export function ensureCachedLayer(cache, slot, view, opts, paint) {
  if (!cache || !view) return null;
  const extra = Number.isFinite(opts?.extraPx) ? opts.extraPx : OVERSCAN_PX;
  const dpr = view.dpr || 1;
  const cssW = view.cssW || 0;
  const cssH = view.cssH || 0;
  if (cssW < 2 || cssH < 2) return null;
  const key = [
    slot,
    Math.round(cssW),
    Math.round(cssH),
    dpr.toFixed(2),
    extra,
    opts?.blur || 0,
    Number.isFinite(opts?.saturate) ? opts.saturate : "",
    opts?.key || "",
  ].join("|");
  let buf = cache.slots[slot];
  if (buf && buf.key === key) return buf;
  const canvas = tryLayerBuffer((cssW + extra * 2) * dpr, cssH * dpr);
  if (!canvas) return null;
  const bctx = canvas.getContext("2d");
  bctx.setTransform(dpr, 0, 0, dpr, extra * dpr, 0);
  bctx.clearRect(-extra, 0, cssW + extra * 2, cssH);
  const filters = [];
  if (opts?.blur > 0) filters.push(`blur(${opts.blur}px)`);
  if (Number.isFinite(opts?.saturate)) filters.push(`saturate(${opts.saturate})`);
  if (filters.length) bctx.filter = filters.join(" ");
  paint(bctx);
  bctx.filter = "none";
  buf = { key, canvas, extra, cssW: cssW + extra * 2, cssH };
  cache.slots[slot] = buf;
  return buf;
}

export function blitCachedLayer(ctx, buf, dx, opacity = 1) {
  if (!buf?.canvas) return;
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.drawImage(buf.canvas, -buf.extra + dx, 0, buf.cssW, buf.cssH);
  ctx.restore();
}

/**
 * Positive-modulo wrap for a looping tile.
 * `offsetX` is camera travel * layer factor; blit starts at `x = -ox`.
 */
export function wrapTileOffset(offsetX, tileW) {
  const w = Math.max(1, Number(tileW) || 1);
  const x = Number(offsetX) || 0;
  return ((x % w) + w) % w;
}

/** Fixed-width looping tile. Rebuilds when tile size, dpr, or key change. */
export function ensureLoopTile(cache, slot, view, { tileW, tileH, key } = {}, paint) {
  if (!cache || !view) return null;
  const dpr = view.dpr || 1;
  const w = Math.max(1, Math.round(Number(tileW) || 0));
  const h = Math.max(1, Math.round(Number(tileH) || 0));
  if (w < 2 || h < 2) return null;
  const cacheKey = [slot, w, h, dpr.toFixed(2), key || ""].join("|");
  let buf = cache.slots[slot];
  if (buf && buf.key === cacheKey) return buf;
  const canvas = tryLayerBuffer(w * dpr, h * dpr);
  if (!canvas) return null;
  const bctx = canvas.getContext("2d");
  bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bctx.clearRect(0, 0, w, h);
  paint(bctx, w, h);
  buf = { key: cacheKey, canvas, cssW: w, cssH: h };
  cache.slots[slot] = buf;
  return buf;
}

export function blitLoopingTiles(ctx, buf, { offsetX = 0, canvasW = 0, destY = 0, destH } = {}) {
  if (!buf?.canvas) return;
  const tileW = buf.cssW;
  const tileH = destH ?? buf.cssH;
  const ox = wrapTileOffset(offsetX, tileW);
  for (let x = -ox; x < canvasW; x += tileW) {
    ctx.drawImage(buf.canvas, x, destY, tileW, tileH);
  }
}

/**
 * Blur far/mid planes once into an OffscreenCanvas, then blit.
 * Falls back to an unblurred live paint when a buffer cannot be created.
 */
export function withCachedLayer(ctx, view, cache, slot, opts, paint) {
  const {
    entityX,
    factor = LAYER.FAR,
    time = 0,
    amp = 0,
    centerX,
    opacity = 1,
  } = opts || {};
  const dx = layerOffset(view, entityX, factor, time, amp, centerX);
  const buf = ensureCachedLayer(cache, slot, view, opts, paint);
  if (buf) {
    blitCachedLayer(ctx, buf, dx, opacity);
    return dx;
  }
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.translate(dx, 0);
  paint(ctx);
  ctx.restore();
  return dx;
}

export function fillBleed(ctx, view, y, h, extraPx = OVERSCAN_PX) {
  const { x0, w } = bleedX(view, extraPx);
  ctx.fillRect(x0, y, w, h);
}

export function drawContactShadow(ctx, x, floorY, rx = 18, ry = 3) {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(x, floorY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function hazeScenery(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = SCENERY_HAZE;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

export function withHeroIsolation(ctx, draw) {
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.55)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;
  draw();
  ctx.restore();
}

export function strokeHeroRim(ctx) {
  ctx.save();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = HERO_RIM;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  const x0 = w < 0 ? x + w : x;
  const y0 = h < 0 ? y + h : y;
  const bw = Math.abs(w);
  const bh = Math.abs(h);
  ctx.beginPath();
  ctx.moveTo(x0 + rad, y0);
  ctx.arcTo(x0 + bw, y0, x0 + bw, y0 + bh, rad);
  ctx.arcTo(x0 + bw, y0 + bh, x0, y0 + bh, rad);
  ctx.arcTo(x0, y0 + bh, x0, y0, rad);
  ctx.arcTo(x0, y0, x0 + bw, y0, rad);
  ctx.closePath();
}

export function drawPlanetBadge(ctx, name, { x = 24, y = 16 } = {}) {
  if (!name) return;
  ctx.save();
  ctx.font = "700 12px Figtree, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const w = Math.max(48, ctx.measureText(name).width + 16);
  const h = 24;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = "rgba(244, 239, 230, 0.92)";
  ctx.strokeStyle = BADGE_OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1b2430";
  ctx.fillText(name, x + 8, y + h / 2);
  ctx.restore();
}
