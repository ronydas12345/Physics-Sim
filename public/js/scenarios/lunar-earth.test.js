import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const src = fs.readFileSync(new URL("./lunar-earth.js", import.meta.url), "utf8");
const motionDrawSrc = fs.readFileSync(new URL("../scenarios-motion/draw.js", import.meta.url), "utf8");

test("lunar sky Earth is a 40px disc high and right", () => {
  assert.match(src, /export const LUNAR_EARTH_RADIUS = 20/);
  assert.match(src, /view\.cssW \* 0\.84/);
  assert.match(src, /0\.14/);
  assert.match(src, /ctx\.arc\(cx, cy, r, 0, Math\.PI \* 2\)/);
  assert.match(src, /ctx\.clip\(\)/);
});

test("lunar sky Earth is a right-lit crescent with coastal land and a hairline rim", () => {
  assert.match(src, /#1d4ed8/);
  assert.match(src, /#4d7c0f/);
  assert.match(src, /#b45309/);
  assert.match(src, /rgba\(255, 255, 255, 0\.45\)/);
  assert.match(src, /lineWidth = 2/);
  assert.match(src, /lineCap = "round"/);
  assert.match(src, /rgba\(6, 9, 19, 0\.92\)/);
  assert.match(src, /rgba\(125, 211, 252, 0\.55\)/);
  assert.match(src, /lineWidth = 1/);
  assert.match(src, /-Math\.PI \/ 2, Math\.PI \/ 2/);
  assert.equal(src.includes("#1e3a8a"), false);
  assert.equal(src.includes("#3f6212"), false);
  assert.equal(src.includes("1.45"), false);
  assert.equal(src.includes("shadowBlur"), false);
});

test("motion moon worlds reuse the shared lunar Earth", () => {
  assert.match(motionDrawSrc, /from "\.\.\/scenarios\/lunar-earth\.js"/);
  assert.match(motionDrawSrc, /drawEarthFromMoon\(ctx, view\)/);
});
