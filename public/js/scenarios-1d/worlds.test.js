import assert from "node:assert/strict";
import test from "node:test";
import { indoorTheme } from "./worlds.js";

test("indoor themes keep station coordinates out of the palette", () => {
  const earth = indoorTheme("earth");
  const moon = indoorTheme("moon");
  const mars = indoorTheme("mars");
  const jupiter = indoorTheme("jupiter");
  assert.equal(earth.suits, false);
  assert.equal(moon.suits, true);
  assert.equal(mars.suits, true);
  assert.equal(jupiter.ribs, true);
  assert.equal(moon.skyTop, "#090d16");
  assert.match(moon.gLabel, /0\.16/);
  assert.match(mars.gLabel, /0\.38/);
  assert.equal(moon.cargo, "canister");
  assert.equal(earth.cargo, "cardboard");
});
