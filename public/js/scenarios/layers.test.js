import assert from "node:assert/strict";
import test from "node:test";
import {
  INDOOR_AMP,
  INDOOR_LAYER,
  KIN_LAYER,
  LAYER,
  OUTDOOR_AMP,
  OVERSCAN_M,
  OVERSCAN_PX,
  bleedX,
  blitCachedLayer,
  blitLoopingTiles,
  createParallaxCache,
  driftX,
  ensureCachedLayer,
  ensureLoopTile,
  layerOffset,
  withCachedLayer,
  worldOverscan,
  worldTicks,
  wrapTileOffset,
} from "./layers.js";

test("layer planes are four distinct depths", () => {
  assert.equal(LAYER.SKY, 0.22);
  assert.equal(LAYER.FAR, 0.22);
  assert.equal(LAYER.MID, 0.48);
  assert.equal(LAYER.NEAR, 0.78);
  assert.equal(LAYER.FORE, 1);
  assert.equal(OVERSCAN_PX, 650);
  assert.equal(OVERSCAN_M, 16);
  assert.equal(OUTDOOR_AMP, 10);
  assert.equal(INDOOR_AMP, 3);
  assert.ok(INDOOR_LAYER.MID < LAYER.MID);
  assert.ok(INDOOR_LAYER.NEAR < LAYER.NEAR);
  assert.ok(INDOOR_AMP < OUTDOOR_AMP);
});

test("layerOffset follows world displacement against originX, not canvas center", () => {
  const view = { cssW: 800, originX: 200, scale: 20 };
  const entity = 400;
  const time = 0;
  assert.equal(layerOffset(view, entity, LAYER.FAR, time, OUTDOOR_AMP), -(entity - view.originX) * LAYER.FAR);
  assert.equal(layerOffset(view, view.originX, LAYER.MID, time, OUTDOOR_AMP), 0);
  const follow = { cssW: 800, originX: 160, scale: 20 };
  const parked = 400;
  assert.ok(Math.abs(layerOffset(follow, parked, LAYER.NEAR, 0, 0)) > 100);
});

test("layerOffset falls back to canvas center when originX is missing", () => {
  const view = { cssW: 800 };
  const center = 400;
  const entity = 500;
  assert.equal(layerOffset(view, entity, LAYER.FAR, 0, OUTDOOR_AMP), -(entity - center) * LAYER.FAR);
});

test("idle drift is a slow sine reserved for isolated ambient effects", () => {
  assert.ok(Math.abs(driftX(0, OUTDOOR_AMP)) < 1e-9);
  assert.ok(Math.abs(driftX(Math.PI / 0.0008, OUTDOOR_AMP) - OUTDOOR_AMP) < 0.2);
});

test("KIN_LAYER is physics-proportional 0.08 / 0.22 / 0.45 / 0", () => {
  assert.equal(KIN_LAYER.SKY, 0.08);
  assert.equal(KIN_LAYER.FAR, 0.08);
  assert.equal(KIN_LAYER.MID, 0.22);
  assert.equal(KIN_LAYER.NEAR, 0.45);
  assert.equal(KIN_LAYER.FORE, 0);
});

test("layerOffset ignores wall-clock time and stays still when displacement is zero", () => {
  const view = { cssW: 800, originX: 200, scale: 20 };
  const entity = 200;
  const a = layerOffset(view, entity, KIN_LAYER.MID, 0, OUTDOOR_AMP);
  const b = layerOffset(view, entity, KIN_LAYER.MID, 16_000, OUTDOOR_AMP);
  assert.equal(a, 0);
  assert.equal(b, 0);
  const moving = layerOffset(view, 400, KIN_LAYER.SKY, 50_000, OUTDOOR_AMP, 200);
  assert.equal(moving, -(400 - 200) * 0.08);
});

test("parallax cache rebuilds only when the key or canvas size changes", () => {
  const cache = createParallaxCache();
  assert.equal(typeof cache.slots, "object");
  const view = { cssW: 200, cssH: 80, dpr: 1, originX: 40 };
  let paints = 0;
  const paint = () => {
    paints += 1;
  };
  const a = ensureCachedLayer(cache, "far", view, { blur: 1.2, key: "earth" }, paint);
  const b = ensureCachedLayer(cache, "far", view, { blur: 1.2, key: "earth" }, paint);
  assert.equal(paints, a ? 1 : 0);
  if (a) {
    assert.equal(a, b);
    assert.equal(a.extra, OVERSCAN_PX);
    const moon = ensureCachedLayer(cache, "far", view, { blur: 1.2, key: "moon" }, paint);
    assert.equal(paints, 2);
    assert.notEqual(moon.key, a.key);
  }
  const dx = withCachedLayer(
    { save() {}, restore() {}, drawImage() {}, translate() {} },
    view,
    cache,
    "mid",
    { entityX: 40, factor: LAYER.FAR, time: 0, amp: 0, blur: 1.2, key: "earth" },
    paint,
  );
  assert.equal(dx, 0);
  blitCachedLayer({ save() {}, restore() {}, drawImage() {}, globalAlpha: 1 }, a, 0, 1);
});

test("looping tiles wrap with positive modulo and rebuild on size change", () => {
  assert.equal(wrapTileOffset(0, 1200), 0);
  assert.equal(wrapTileOffset(1200, 1200), 0);
  assert.equal(wrapTileOffset(100, 1200), 100);
  assert.equal(wrapTileOffset(-100, 1200), 1100);
  assert.equal(wrapTileOffset(2500, 960), 580);
  const cache = createParallaxCache();
  const view = { dpr: 1, cssW: 800, cssH: 200 };
  let paints = 0;
  const paint = () => {
    paints += 1;
  };
  const a = ensureLoopTile(cache, "far", view, { tileW: 1200, tileH: 80, key: "plaza" }, paint);
  const b = ensureLoopTile(cache, "far", view, { tileW: 1200, tileH: 80, key: "plaza" }, paint);
  assert.equal(paints, a ? 1 : 0);
  if (a) {
    assert.equal(a, b);
    assert.equal(a.cssW, 1200);
    assert.equal(a.cssH, 80);
    ensureLoopTile(cache, "far", view, { tileW: 1200, tileH: 90, key: "plaza" }, paint);
    assert.equal(paints, 2);
  }
  const draws = [];
  blitLoopingTiles(
    { drawImage(_img, x) { draws.push(x); } },
    a || { canvas: {}, cssW: 1200, cssH: 80 },
    { offsetX: 100, canvasW: 800, destY: 14, destH: 80 },
  );
  assert.equal(draws[0], -100);
  assert.ok(draws[draws.length - 1] + 1200 >= 800);
});

test("overscan bleed covers 650px past each canvas edge", () => {
  const span = bleedX({ cssW: 640 });
  assert.equal(span.x0, -650);
  assert.equal(span.x1, 1290);
  const world = worldOverscan({ min: -12, max: 12 });
  assert.ok(world.lo <= -26);
  assert.ok(world.hi >= 28);
  const follow = worldOverscan({ min: 4, max: 20 });
  assert.ok(follow.hi >= 28);
  const ticks = worldTicks({ min: 4, max: 20 }, 5, OVERSCAN_M, -10);
  assert.ok(ticks[0] <= -20);
  assert.ok(ticks[ticks.length - 1] >= 24);
  assert.ok(ticks.includes(-10) || ticks.some((x) => Math.abs(x + 10) < 1e-6));
});
