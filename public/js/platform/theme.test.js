import assert from "node:assert/strict";
import test from "node:test";
import { THEMES, distinctPlotColors, normalizeTheme, plotColor, plotPalette, themeCanvas, themeVar } from "./theme.js";

test("appearance settings include arcade comic, arcade dark, beige, light, dark, and high contrast", () => {
  assert.deepEqual(
    THEMES.map((theme) => theme.id),
    ["arcade", "arcade-dark", "beige", "light", "dark", "contrast"],
  );
});

test("unknown appearance falls back to arcade", () => {
  assert.equal(normalizeTheme("arcade"), "arcade");
  assert.equal(normalizeTheme("arcade-dark"), "arcade-dark");
  assert.equal(normalizeTheme("beige"), "beige");
  assert.equal(normalizeTheme("dark"), "dark");
  assert.equal(normalizeTheme("contrast"), "contrast");
  assert.equal(normalizeTheme("neon"), "arcade");
  assert.equal(normalizeTheme(""), "arcade");
});

test("theme canvas colors fall back without a document", () => {
  assert.equal(themeVar("--field-bg", "#ffffff"), "#ffffff");
  assert.equal(themeCanvas().fill, "#ffffff");
  assert.equal(themeCanvas().ink, "#1b2430");
  assert.equal(themeCanvas().teal, "#12c4d4");
  assert.equal(themeCanvas().accent, "#ff6b12");
});

test("plot colors follow the equation-variable palette", () => {
  const pal = themeCanvas();
  assert.equal(plotColor("velocity"), pal.teal);
  assert.equal(plotColor("acceleration"), pal.accent);
  assert.equal(plotColor("distance"), pal.teal);
  assert.equal(plotColor("W_net"), pal.ok);
  assert.equal(plotColor("ΔK"), pal.check);
  assert.equal(plotColor("position"), pal.x);
  assert.equal(plotColor("xA", "x_A"), pal.accent);
  assert.equal(plotColor("xB", "x_B"), pal.teal);
  assert.equal(plotColor("xCM"), pal.check);
  assert.equal(plotColor("Fnety"), pal.teal);
});

test("energy and component series resolve to different strokes", () => {
  const pal = plotPalette();
  assert.equal(plotColor("KE"), pal.ke);
  assert.equal(plotColor("Ug"), pal.ug);
  assert.equal(plotColor("Us"), pal.us);
  assert.equal(plotColor("Eth"), pal.eth);
  assert.equal(plotColor("Emech"), pal.mech);
  assert.equal(plotColor("Etotal"), pal.total);
  const energy = ["KE", "Ug", "Us", "Eth", "Etotal", "Emech"].map((key) => plotColor(key));
  assert.equal(new Set(energy).size, energy.length);
  assert.notEqual(plotColor("vx"), plotColor("vy"));
  assert.notEqual(plotColor("ax"), plotColor("ay"));
  assert.notEqual(plotColor("xA"), plotColor("xB"));
  assert.notEqual(plotColor("xB"), plotColor("xCM"));
  assert.notEqual(plotColor("xA"), plotColor("xCM"));
  assert.equal(plotColor("xCM"), plotPalette().CM);
  assert.equal(plotColor("vCM"), plotPalette().CM);
  assert.notEqual(pal.identity, pal.w);
});

test("distinctPlotColors remaps collisions on one graph", () => {
  const same = "#12c4d4";
  const [a, b, c] = distinctPlotColors([same, same, same]);
  assert.equal(a, same);
  assert.notEqual(b, a);
  assert.notEqual(c, a);
  assert.notEqual(c, b);
  const unique = ["#f59e0b", "#2563eb", "#7c3aed", "#b45309", "#0f172a"];
  assert.deepEqual(distinctPlotColors(unique), unique);
});
