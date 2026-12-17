/**
 * Shared 1.1 scenario mapping. Physics stays in lib/vectors1d.js.
 * World x increases to the right. Displayed signs follow positiveRight.
 */

export const AXIS_MIN = -12;
export const AXIS_MAX = 12;

export const HALLWAY_PLACES = Object.freeze([
  { id: "stairs", label: "Stairwell", x: -11 },
  { id: "gym", label: "Gym", x: -9 },
  { id: "cafeteria", label: "Cafeteria", x: -7 },
  { id: "office", label: "Main office", x: -5 },
  { id: "library", label: "Library", x: -2.5 },
  { id: "lockers", label: "Lockers", x: 0 },
  { id: "fountain", label: "Fountain", x: 2 },
  { id: "trophy", label: "Trophy case", x: 4 },
  { id: "room-102", label: "Room 102", x: 6 },
  { id: "room-104", label: "Room 104", x: 8 },
  { id: "art", label: "Art studio", x: 10 },
  { id: "exit", label: "Exit", x: 12 },
]);

export const ROBOT_PLACES = Object.freeze([
  { id: "receiving", label: "Receiving", x: -11 },
  { id: "charge", label: "Charging", x: -8 },
  { id: "station-a", label: "Station A", x: -4 },
  { id: "aisle", label: "Aisle 3", x: -2 },
  { id: "hub", label: "Hub", x: 0 },
  { id: "parts", label: "Parts cage", x: 3 },
  { id: "station-b", label: "Station B", x: 6 },
  { id: "line", label: "Line 2", x: 8 },
  { id: "station-c", label: "Station C", x: 10 },
  { id: "shipping", label: "Shipping", x: 12 },
]);

export const TRAIN_PLACES = Object.freeze([
  { id: "south", label: "South Terminal", x: -11 },
  { id: "harbor", label: "Harbor", x: -8 },
  { id: "campus", label: "Campus Station", x: -5 },
  { id: "bridge", label: "Bridge Vista", x: -2.5 },
  { id: "central", label: "Central Station", x: 0 },
  { id: "park", label: "River Park", x: 4 },
  { id: "north", label: "North Station", x: 6 },
  { id: "ridge", label: "Ridge", x: 9 },
  { id: "terminal", label: "North Terminal", x: 12 },
]);

export const CORRIDOR_PLACES = Object.freeze([
  { id: "bay", label: "Testing bay", x: -10 },
  { id: "junction", label: "Junction", x: -6 },
  { id: "origin", label: "Origin mark", x: 0 },
  { id: "alcove", label: "Equipment", x: 4 },
  { id: "far-mark", label: "Far mark", x: 8 },
  { id: "control", label: "Control door", x: 11 },
]);

export const SCENARIO_PLACES = Object.freeze({
  hallway: HALLWAY_PLACES,
  robot: ROBOT_PLACES,
  train: TRAIN_PLACES,
  corridor: CORRIDOR_PLACES,
});

export function clampWorld(x) {
  return Math.min(AXIS_MAX, Math.max(AXIS_MIN, x));
}

export function displayedAt(state, worldX) {
  return state.positiveRight ? worldX : -worldX;
}

export function pathSegments(history) {
  const segs = [];
  if (!Array.isArray(history) || history.length < 2) return segs;
  for (let i = 1; i < history.length; i += 1) {
    const from = history[i - 1];
    const to = history[i];
    segs.push({ from, to, length: Math.abs(to - from) });
  }
  return segs;
}

export function pathLength(history) {
  return pathSegments(history).reduce((sum, seg) => sum + seg.length, 0);
}

/** Annotate path segments with screen direction and a downward lane on each reverse. */
export function pathLegs(history) {
  const segs = pathSegments(history);
  let lane = 0;
  let prevDir = 0;
  return segs.map((seg) => {
    const dir = Math.sign(seg.to - seg.from);
    if (prevDir !== 0 && dir !== 0 && dir !== prevDir) lane += 1;
    if (dir !== 0) prevDir = dir;
    return { from: seg.from, to: seg.to, length: seg.length, dir, lane, rightward: dir >= 0 };
  });
}

export function previousPosition(state) {
  const history = state?.history;
  if (!history?.length) return state?.currentPosition ?? 0;
  return history.length > 1 ? history[history.length - 2] : history[0];
}

export function nearestPlace(places, worldX, tolerance = 0.55) {
  let best = null;
  let bestDist = Infinity;
  for (const place of places || []) {
    const dist = Math.abs(place.x - worldX);
    if (dist < bestDist) {
      best = place;
      bestDist = dist;
    }
  }
  if (!best || bestDist > tolerance) return null;
  return { ...best, dist: bestDist };
}

export function placesFor(scenarioId) {
  return SCENARIO_PLACES[scenarioId] || HALLWAY_PLACES;
}

export function durationForMeters(dx) {
  return Math.min(1600, Math.max(240, Math.abs(dx) * 240));
}

export function createMotion(worldX = 0) {
  return {
    displayX: worldX,
    fromX: worldX,
    toX: worldX,
    start: 0,
    duration: 0,
    facing: 1,
    gait: 0,
    blink: 0,
    turning: false,
    turnT: 1,
    pendingFacing: 1,
    moving: false,
    arrived: false,
    reaction: 0,
    dragging: false,
    confused: 0,
  };
}

export function snapMotion(motion, worldX) {
  motion.displayX = worldX;
  motion.fromX = worldX;
  motion.toX = worldX;
  motion.moving = false;
  motion.turning = false;
  motion.dragging = false;
  motion.duration = 0;
  motion.turnT = 1;
}

export function followDrag(motion, worldX) {
  const dx = worldX - motion.displayX;
  if (Math.abs(dx) > 0.03) motion.facing = Math.sign(dx);
  motion.displayX = worldX;
  motion.fromX = worldX;
  motion.toX = worldX;
  motion.moving = true;
  motion.dragging = true;
  motion.turning = false;
  motion.turnT = 1;
}

export function travelTo(motion, worldX, nowMs) {
  const span = worldX - motion.displayX;
  if (Math.abs(span) < 0.02) {
    snapMotion(motion, worldX);
    return motion;
  }
  const dir = Math.sign(span);
  motion.dragging = false;
  motion.fromX = motion.displayX;
  motion.toX = worldX;
  motion.start = nowMs;
  motion.duration = durationForMeters(span);
  motion.pendingFacing = dir;
  motion.turning = dir !== 0 && dir !== motion.facing;
  motion.turnT = motion.turning ? 0 : 1;
  if (!motion.turning) motion.facing = dir;
  motion.moving = true;
  motion.arrived = false;
  return motion;
}

export function tickMotion(motion, nowMs, dt) {
  motion.blink += dt;
  if (motion.confused > 0) motion.confused = Math.max(0, motion.confused - dt);
  if (motion.dragging) {
    motion.gait += dt * 9;
    return motion;
  }
  if (motion.turning) {
    motion.turnT = Math.min(1, motion.turnT + dt / 0.28);
    if (motion.turnT >= 1) {
      motion.turning = false;
      motion.facing = motion.pendingFacing;
      motion.start = nowMs;
    }
    return motion;
  }
  if (!motion.moving) {
    motion.gait += dt * 1.35;
    if (motion.reaction > 0) motion.reaction = Math.max(0, motion.reaction - dt);
    return motion;
  }
  const u = motion.duration <= 0 ? 1 : Math.min(1, (nowMs - motion.start) / motion.duration);
  const eased = u * u * (3 - 2 * u);
  motion.displayX = motion.fromX + (motion.toX - motion.fromX) * eased;
  motion.gait += dt * 8.6;
  if (u >= 1) {
    motion.displayX = motion.toX;
    motion.moving = false;
    motion.arrived = true;
    motion.reaction = 0.48;
  }
  return motion;
}

export function consumeArrival(motion) {
  if (!motion.arrived) return false;
  motion.arrived = false;
  return true;
}

export function walkPhase(motion) {
  return motion.moving || motion.dragging ? Math.sin(motion.gait) : Math.sin(motion.gait * 0.35) * 0.12;
}

export function facingScale(motion) {
  if (!motion.turning) return motion.facing || 1;
  return (motion.facing || 1) * Math.cos(motion.turnT * Math.PI);
}

export function flavorChallengePrompt(spec, scenarioId) {
  if (!spec) return "";
  if (scenarioId === "hallway") {
    return spec.type === "round-trip"
      ? "Walk away from the lockers and return. Displacement should be zero; distance should not."
      : "Use the hallway. Finish at the target position with the required path length — not a single shortcut.";
  }
  if (scenarioId === "robot") {
    return spec.type === "round-trip"
      ? "Send the robot out from the hub and back so displacement is zero but distance matches the target."
      : "Deliver along the corridor so final position and total distance both match.";
  }
  if (scenarioId === "train") {
    return spec.type === "round-trip"
      ? "Leave Central Station and return. Net displacement is zero; the rails still accumulate distance."
      : "Run the train so it finishes at the target coordinate with the required distance along the track.";
  }
  if (scenarioId === "corridor") {
    return spec.type === "round-trip"
      ? "Walk out from the origin mark and return. Displacement should be zero; the corridor still records distance."
      : "Use the facility corridor. Finish at the target mark with the required path length — not a single shortcut.";
  }
  return spec.prompt;
}
