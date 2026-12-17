/**
 * Indoor palettes for Simulation 1.1 scenery. Position physics does not use g.
 */

import { isGasGiant, planetById } from "../../../lib/planets.js";

export function indoorTheme(planetId = "earth") {
  const planet = planetById(planetId) || planetById("earth");
  const id = planet.id;
  const earth = id === "earth";
  const moon = id === "moon";
  const mars = id === "mars";
  const venus = id === "venus";
  const gas = isGasGiant(id);
  const gLabel = `${(planet.g / 9.8).toFixed(2)}g`;
  const base = {
    id,
    name: planet.name,
    earth,
    moon,
    mars,
    venus,
    gas,
    suits: !earth,
    gLabel,
    mutedInk: "#6e7882",
    ink: "#1e242b",
    foreInk: "#1e242b",
    skyTop: planet.skyTop,
    skyBottom: planet.skyBottom,
  };

  if (moon) {
    return {
      ...base,
      skyTop: "#090d16",
      skyBottom: "#090d16",
      plaster: "#cfd6de",
      wainscot: "#8a94a0",
      dado: "#d4a017",
      baseboard: "#3b424a",
      floor: "#8a94a0",
      ceiling: "#a8b2bc",
      crown: "#38bdf8",
      molding: "#4a5562",
      windowGlass: "rgba(56, 189, 248, 0.22)",
      led: "#eef4f8",
      ledBevel: "#9aa6b0",
      lockers: "#4a5c6e",
      oak: "#7a8694",
      oakDark: "#5c6670",
      brick: "#8a94a0",
      steel: "#c5ccd4",
      factoryRoof: "#3d4650",
      factoryWall: "#8a94a0",
      factoryFloor: "#6d737c",
      hazard: "#d4a017",
      conveyor: "#6d7782",
      machine: "#5c6670",
      cargo: "canister",
      pallet: "metal",
      visor: "#38bdf8",
    };
  }

  if (mars) {
    return {
      ...base,
      skyTop: "#c97a4b",
      skyBottom: "#8f4726",
      plaster: "#d6b8a6",
      wainscot: "#c4a090",
      dado: "#8c5a3c",
      baseboard: "#6a3a28",
      floor: "#b08968",
      ceiling: "#c4a090",
      crown: "#c45c26",
      molding: "#7c4a32",
      windowGlass: "rgba(232, 180, 120, 0.28)",
      led: "#f3d7b0",
      ledBevel: "#a87858",
      lockers: "#7a5344",
      oak: "#8a5c40",
      oakDark: "#6a4030",
      brick: "#9a5a3c",
      steel: "#c4a090",
      factoryRoof: "#6a3a28",
      factoryWall: "#d6b8a6",
      factoryFloor: "#8a3d22",
      hazard: "#d4a017",
      conveyor: "#8a6a58",
      machine: "#7a5344",
      cargo: "canister",
      pallet: "metal",
      visor: "#f59e0b",
      rustDust: "rgba(154, 68, 34, 0.25)",
    };
  }

  if (gas || venus) {
    const gold = venus ? "#bfa34a" : "#c89d66";
    return {
      ...base,
      skyTop: venus ? "#bfa34a" : "#c89d66",
      skyBottom: venus ? "#e6d48a" : "#e8d4a8",
      plaster: "#d4c8b0",
      wainscot: "#b8a888",
      dado: "#8a7348",
      baseboard: "#4a4240",
      floor: "#c4b496",
      ceiling: "#c8bca0",
      crown: gold,
      molding: "#6a5c48",
      windowGlass: "rgba(232, 210, 150, 0.3)",
      led: "#f4ead0",
      ledBevel: "#a09070",
      lockers: "#6d5c48",
      oak: "#8a7348",
      oakDark: "#6a5438",
      brick: "#b8a070",
      steel: "#c5ccd4",
      factoryRoof: "#5c5248",
      factoryWall: "#c8bca0",
      factoryFloor: "#a09070",
      hazard: "#d4a017",
      conveyor: "#8a7a62",
      machine: "#6d5c48",
      cargo: "canister",
      pallet: "metal",
      visor: "#f59e0b",
      ribs: true,
    };
  }

  return {
    ...base,
    plaster: "#e6dfd3",
    wainscot: "#cfc5b6",
    dado: "#8c7f70",
    baseboard: "#3b424a",
    floor: "#b8afa2",
    ceiling: "#c7d0d6",
    crown: "#4a5562",
    molding: "#4a5562",
    windowGlass: "rgba(160, 200, 220, 0.35)",
    led: "#eef4f8",
    ledBevel: "#9aa6b0",
    lockers: "#36648b",
    oak: "#7c4a2d",
    oakDark: "#5c341c",
    brick: "#cfc5b6",
    steel: "#c5ccd4",
    factoryRoof: "#49525c",
    factoryWall: "#8a939c",
    factoryFloor: "#8f969c",
    hazard: "#e6c31a",
    conveyor: "#6d7782",
    machine: "#4a5058",
    cargo: "cardboard",
    pallet: "wood",
    visor: "#f59e0b",
  };
}
