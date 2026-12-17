/**
 * Earth-only palettes for Simulation 1.3 scenery.
 * Horizontal 1D motion has gravity disabled — no planetary variants.
 */

export const TRACK_DOMAIN = Object.freeze({ min: 0, max: 50 });
export const LAB_DOMAIN = Object.freeze({ min: -8, max: 36 });
export const ROAD_DOMAIN = Object.freeze({ min: 0, max: 50 });

export function representWorld(kind = "track") {
  if (kind === "lab") {
    return {
      id: "lab",
      name: "Robotics Lab",
      skyTop: "#bae6fd",
      skyBottom: "#e2e8f0",
      ground: "#94a3b8",
      groundDark: "#64748b",
      ink: "#0f172a",
      surface: "#334155",
    };
  }
  if (kind === "traffic") {
    return {
      id: "traffic",
      name: "Traffic Corridor",
      skyTop: "#7eb6e2",
      skyBottom: "#cfe4f5",
      ground: "#333b44",
      groundDark: "#1e293b",
      ink: "#0f172a",
      surface: "#333b44",
    };
  }
  if (kind === "facility") {
    return {
      id: "facility",
      name: "Sensor Bay",
      skyTop: "#87bce4",
      skyBottom: "#d4e7f5",
      ground: "#334155",
      groundDark: "#1e293b",
      ink: "#0f172a",
      surface: "#475569",
    };
  }
  return {
    id: "track",
    name: "Championship Track",
    skyTop: "#87bce4",
    skyBottom: "#d4e7f5",
    ground: "#b84a39",
    groundDark: "#9e3c2d",
    ink: "#0f172a",
    surface: "#b84a39",
  };
}
