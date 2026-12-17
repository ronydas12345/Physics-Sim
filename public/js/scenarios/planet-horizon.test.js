import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { horizonFamily } from "./planet-horizon.js";

const src = fs.readFileSync(new URL("./planet-horizon.js", import.meta.url), "utf8");
const droneSrc = fs.readFileSync(new URL("./drone.js", import.meta.url), "utf8");
const basketballSrc = fs.readFileSync(new URL("./basketball.js", import.meta.url), "utf8");
const missileSrc = fs.readFileSync(new URL("./missile.js", import.meta.url), "utf8");
const vehicleSrc = fs.readFileSync(new URL("../scenarios-motion/vehicle.js", import.meta.url), "utf8");
const coasterSrc = fs.readFileSync(new URL("../scenarios-motion/coaster.js", import.meta.url), "utf8");

test("horizon families map off-Earth worlds without treating them as Earth cities", () => {
  assert.equal(horizonFamily("earth"), "earth");
  assert.equal(horizonFamily(undefined), "earth");
  assert.equal(horizonFamily("custom"), "earth");
  assert.equal(horizonFamily("moon"), "airless");
  assert.equal(horizonFamily("mercury"), "airless");
  assert.equal(horizonFamily("mars"), "mars");
  assert.equal(horizonFamily("venus"), "venus");
  assert.equal(horizonFamily("jupiter"), "ice");
  assert.equal(horizonFamily("saturn"), "ice");
  assert.equal(horizonFamily("uranus"), "ice");
  assert.equal(horizonFamily("neptune"), "ice");
});

test("shared horizon paints crater rims, mesas, ice, and aerospace silhouettes", () => {
  assert.match(src, /export function drawPlanetHorizon/);
  assert.match(src, /HORIZON_ALPHA = 0\.46/);
  assert.match(src, /#5b6472/);
  assert.match(src, /#6b7280/);
  assert.match(src, /#8f4225/);
  assert.match(src, /#a34828/);
  assert.match(src, /#7c4a21/);
  assert.match(src, /#7dd3fc/);
  assert.match(src, /#e2e5e9/);
  assert.match(src, /#4b5563/);
  assert.match(src, /#d97706/);
  assert.match(src, /#d96b27/);
  assert.match(src, /#181c22/);
  assert.match(src, /function drawSolarFarm/);
  assert.match(src, /function drawDish/);
  assert.match(src, /function drawLander/);
  assert.match(src, /if \(lander\) drawLander/);
  assert.match(src, /function drawHab/);
  assert.match(src, /PARENT_PLANET_ALPHA = 0\.45/);
  assert.match(src, /from "\.\/lunar-earth\.js"/);
  assert.match(src, /planetId === "moon"\) drawEarthFromMoon/);
  assert.equal(src.includes("function drawCrescentEarth"), false);
});

test("drone and basketball use the shared horizon off Earth; missile does not", () => {
  assert.match(droneSrc, /drawPlanetHorizon/);
  assert.match(droneSrc, /horizonFamily\(frame\.planetId\) === "earth"/);
  assert.match(basketballSrc, /drawPlanetHorizon/);
  assert.match(basketballSrc, /horizonFamily\(planetId\) !== "earth"/);
  assert.equal(missileSrc.includes("drawPlanetHorizon"), false);
  assert.equal(missileSrc.includes("planet-horizon.js"), false);
  assert.match(vehicleSrc, /drawPlanetHorizon/);
  assert.match(coasterSrc, /drawPlanetHorizon/);
});
