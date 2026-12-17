import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const src = fs.readFileSync(new URL("./basketball.js", import.meta.url), "utf8");
const sceneSrc = src.slice(src.indexOf("export function createBasketballScene"));
const renderSrc = sceneSrc.slice(sceneSrc.indexOf("function render"), sceneSrc.indexOf("return {"));

test("stadium architecture is locked to the court (parallax 0)", () => {
  assert.match(src, /const STADIUM_PARALLAX = 0/);
  assert.match(renderSrc, /factor: STADIUM_PARALLAX/);
  assert.match(renderSrc, /amp: 0/);
  assert.equal(src.includes("factor: LAYER.FAR"), false);
  assert.equal(src.includes("factor: LAYER.MID"), false);
  assert.equal(renderSrc.includes("entityX: ball.x"), false);
});

test("crowd sits behind the court-side fascia and above the ads", () => {
  const back = renderSrc.indexOf("drawStadiumBack");
  const crowd = renderSrc.indexOf("drawCrowd");
  const fascia = renderSrc.indexOf("drawStadiumFascia");
  const court = renderSrc.indexOf("drawCourt");
  assert.ok(back > 0 && crowd > back && fascia > crowd && court > fascia);
  assert.match(src, /barrierWallTopY/);
  assert.match(src, /crowdMaxY = barrierWallTopY - 2/);
  assert.match(src, /y: Math\.min\(seatsTop \+ t \* seatsH, crowdMaxY\)/);
  assert.match(src, /\["PHYSICS", "RANGE", "SWISH", "LAB 1\.5"\]/);
});

test("stadium brick, bleachers, and fascia span past the canvas edges", () => {
  assert.match(src, /const STADIUM_BLEED = 20/);
  assert.match(src, /x0: -STADIUM_BLEED/);
  assert.match(src, /x1: cssW \+ STADIUM_BLEED/);
  assert.match(src, /ctx\.fillRect\(x0, wallTop, w, wallH\)/);
  assert.match(src, /ctx\.fillRect\(x0, barrierWallTopY, w, FASCIA_H\)/);
});

test("off-earth stadium walls stay opaque enough to read the scoreboard", () => {
  assert.match(src, /const OFF_EARTH_STADIUM_ALPHA = 0\.92/);
  assert.match(src, /function stadiumAlpha/);
  assert.equal(src.includes("globalAlpha = 0.42"), false);
  assert.equal(src.includes("function recedeBackdrop"), false);
  assert.match(src, /HOME \$\{board\.home/);
  assert.match(src, /#991b1b/);
  assert.match(src, /#1e3a8a/);
});

test("basketball sky is cached behind a court-locked stadium", () => {
  assert.match(src, /withCachedLayer/);
  assert.match(src, /createParallaxCache/);
  assert.match(src, /function drawCampusSkyline/);
  assert.match(src, /drawPlanetHorizon/);
  assert.match(src, /horizonFamily\(planetId\) !== "earth"/);
  assert.match(src, /function drawFloodlights/);
  assert.match(src, /function drawCumulus/);
  assert.match(src, /CIRRUS_DRIFT_PX_S = 0\.15/);
  assert.match(src, /function drawDomeRibs/);
  assert.equal(src.includes("rgba(255,255,255,0.28)"), false);
});
