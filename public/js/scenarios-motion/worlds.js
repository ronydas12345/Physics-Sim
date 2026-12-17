/**
 * Planet-specific palettes for Simulation 1.2 scenery.
 * Horizontal kinematics do not change with g; only the artwork does.
 */

import {
  GAS_GIANT_IDS,
  isGasGiant,
  planetById,
  treesOnPlanet,
} from "../../../lib/planets.js";

export function motionWorld(planetId = "earth") {
  const planet = planetById(planetId) || planetById("earth");
  const id = planet.id;
  const earth = id === "earth";
  const gas = isGasGiant(id);
  const moon = id === "moon";
  const mars = id === "mars";
  return {
    id,
    name: planet.name,
    skyTop: planet.skyTop,
    skyBottom: planet.skyBottom,
    ground: planet.ground,
    groundDark: planet.groundDark,
    soil: planet.soil,
    ink: planet.ink,
    earth,
    gas,
    moon,
    mars,
    mercury: id === "mercury",
    venus: id === "venus",
    suits: !earth,
    trees: treesOnPlanet(id),
    craters: moon || mars || id === "mercury",
    fog: gas,
    flag: moon,
    indoorGlass: !earth,
    asphalt: earth ? "#3a3f46" : gas ? "#2a3344" : moon ? "#6d737c" : mars ? "#8a3d22" : planet.groundDark,
    asphaltLine: earth ? "#d8c27a" : "#d7e0e6",
    metal: earth ? "#8aa0b0" : "#c5d0d8",
    habitat: gas ? "#1a2430" : "#f4f1ea",
    accent: gas ? "#3d7ab5" : "#c45c26",
    glass: earth ? "rgba(170, 210, 230, 0.55)" : "rgba(180, 220, 240, 0.42)",
  };
}

export function worldIds() {
  return ["moon", "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"];
}

export { GAS_GIANT_IDS, isGasGiant, treesOnPlanet };
