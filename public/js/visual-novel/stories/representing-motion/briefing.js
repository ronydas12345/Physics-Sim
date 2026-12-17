/**
 * Simulation 1.3 Story tab. Same facility cast as 1.1 and 1.2 briefings.
 */

function miss(flag) {
  return {
    CONCEPT_MISUNDERSTANDING: { set: { [flag]: true }, add: { labErrors: 1 } },
    REPEATED_ERROR: { set: { [flag]: true }, add: { labErrors: 1 } },
  };
}

export const representingMotionBriefingStory = {
  id: "representing-motion-briefing",
  title: "The Split Clock",
  start: "facility-interior",
  variables: {
    askedArea: false,
    askedTangent: false,
    played: false,
    labErrors: 0,
    labHints: 0,
    missedArea: false,
    missedDiagram: false,
  },
  learning: {
    hint: { add: { labHints: 1 } },
    stages: {
      check: miss("missedArea"),
      retry: miss("missedDiagram"),
    },
  },
  events: {
    play: { set: { played: true } },
    pause: {},
    reset: {},
    "record-trial": {},
  },
  characters: {
    mara: {
      name: "Mara",
      role: "Research lead",
      position: "left",
      expressions: ["neutral", "thinking", "concerned", "serious", "surprised"],
    },
    elias: {
      name: "Elias",
      role: "Experimental engineer",
      position: "right",
      expressions: ["neutral", "focused", "confused", "concerned", "amused"],
    },
  },
  scenes: {
    "facility-interior": {
      background: "facility-interior",
      transition: "fade",
      checkpoint: "arrival",
      cast: [],
      next: "testing-area",
      lines: [
        {
          speaker: null,
          text: "A timing discrepancy. The stadium clock, the robotics log, and a roadside radar do not agree on the same run. The pictures of the motion have to be translated — not redrawn as new physics.",
        },
        {
          speaker: "mara",
          expression: "neutral",
          position: "left",
          enter: "mara",
          text: "Mara. One motion. Dots, x(t), v(t), a(t), a table, and a sentence. If they disagree, a sensor is lying or we are.",
        },
        {
          speaker: "elias",
          expression: "focused",
          position: "right",
          enter: "elias",
          text: "Elias. Security frames are a motion diagram with bad Δt. Signed area under v is displacement. Crossing v = 0 is a turn, not a parked object.",
        },
      ],
    },
    "testing-area": {
      background: "testing-area",
      transition: "fade",
      checkpoint: "decision",
      cast: ["mara", "elias"],
      next: "simulation-focus",
      lines: [
        {
          speaker: "mara",
          expression: "serious",
          position: "left",
          text: "What do you want on the record before we reconstruct the run?",
          choices: [
            {
              id: "ask-area",
              label: "Ask how signed area under v(t) differs from distance.",
              speaker: "elias",
              expression: "amused",
              set: { askedArea: true },
              reply: "Teal above the axis is positive Δx. Coral below is negative Δx. Add the unsigned pieces if you want how far the feet actually traveled.",
            },
            {
              id: "ask-tangent",
              label: "Ask what the tangent on x(t) is telling us.",
              speaker: "mara",
              expression: "thinking",
              set: { askedTangent: true },
              reply: "The tangent slope is instantaneous velocity. The secant between t₁ and t₂ is only average velocity for that window.",
            },
            {
              id: "ask-diagram",
              label: "Ask why return-path dots sit on a second row.",
              speaker: "elias",
              expression: "focused",
              reply: "Equal time can land on the same x twice. We offset the inbound row so the U-turn is visible instead of stacking.",
            },
          ],
        },
      ],
    },
    "simulation-focus": {
      background: "simulation-focus",
      transition: "fade",
      checkpoint: "lab",
      cast: ["mara"],
      next: "closing",
      on: {
        play: {
          speaker: "elias",
          expression: "focused",
          position: "right",
          enter: "elias",
          text: "Clock running. Watch the dots, the three graphs, and the table — they are the same history.",
        },
        reset: {
          speaker: "mara",
          expression: "neutral",
          position: "center",
          text: "Reset restores x₀, v₀, and a. The recorded log stays. The discrepancy does not vanish because we rewound the sprite.",
        },
        "record-trial": {
          speaker: "mara",
          expression: "thinking",
          position: "center",
          text: "Keep one constant-v run and one reversing run. Distance and displacement will disagree only on the second.",
        },
      },
      lines: [
        {
          speaker: "mara",
          expression: "thinking",
          position: "center",
          exit: "elias",
          waitFor: "play",
          text: "Open the lab. Play one reconstruction — track, robot, or corridor — then come back. I will wait for that first shared clock.",
        },
      ],
    },
    closing: {
      background: "closing",
      transition: "fade",
      checkpoint: "close",
      cast: ["mara", "elias"],
      lines: [
        {
          speaker: "elias",
          expression: "amused",
          position: "right",
          text: "If the radar speed and the slope of x(t) disagree, believe the shared engine, then audit the sensor.",
        },
        {
          speaker: "mara",
          expression: "neutral",
          position: "left",
          text: "Translate, do not memorize shapes. Next we will argue about who is moving when two clocks share a hallway.",
        },
      ],
    },
  },
};
