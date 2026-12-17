/**
 * Simulation 1.1 Story tab. Same facility cast as The Incomplete Report.
 * This briefing does not replace or rewrite that chapter — it is the 1D
 * corridor calibration that sits beside the launcher work.
 */

function miss(flag) {
  return {
    CONCEPT_MISUNDERSTANDING: { set: { [flag]: true }, add: { labErrors: 1 } },
    REPEATED_ERROR: { set: { [flag]: true }, add: { labErrors: 1 } },
  };
}

export const scalars1dBriefingStory = {
  id: "scalars-1d-briefing",
  title: "The Corridor Baseline",
  start: "facility-interior",
  variables: {
    askedDistance: false,
    askedSign: false,
    nudged: false,
    labErrors: 0,
    labHints: 0,
    missedPath: false,
    missedSign: false,
  },
  learning: {
    hint: { add: { labHints: 1 } },
    stages: {
      check: miss("missedPath"),
      retry: miss("missedPath"),
    },
  },
  events: {
    nudge: { set: { nudged: true } },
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
          text: "The same experimental facility. Before anyone touches the launcher, the corridor outside the testing bay is marked in meters.",
        },
        {
          speaker: "mara",
          expression: "neutral",
          position: "left",
          enter: "mara",
          text: "Mara. We still have the incomplete projectile report, but this lab is the one-dimensional baseline. Position on a line, then path versus shortcut.",
        },
        {
          speaker: "elias",
          expression: "focused",
          position: "right",
          enter: "elias",
          text: "Elias. If we cannot tell distance from displacement on the floor, we will misread range later.",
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
          text: "What do you want on the record first?",
          choices: [
            {
              id: "ask-distance",
              label: "Ask how distance can exceed displacement.",
              speaker: "elias",
              expression: "amused",
              set: { askedDistance: true },
              reply: "Walk out and back. The floor still took every meter. The shortcut from start to now can be zero.",
            },
            {
              id: "ask-sign",
              label: "Ask why the positive direction is a choice.",
              speaker: "mara",
              expression: "thinking",
              set: { askedSign: true },
              reply: "Plus and minus are a convention. Flip the arrow and the signs flip. The body in the hallway does not teleport.",
            },
            {
              id: "ask-lab",
              label: "Ask which control actually moves the object.",
              speaker: "elias",
              expression: "focused",
              reply: "Drag, type a position, or tap +1 m / −1 m. One gesture is one segment. The live numbers are the model; the picture only follows.",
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
        nudge: {
          speaker: "elias",
          expression: "focused",
          position: "right",
          enter: "elias",
          text: "That is one segment. Distance added its length. Displacement only cares where you are relative to the start.",
        },
        reset: {
          speaker: "mara",
          expression: "neutral",
          position: "center",
          text: "Reset clears the path, not the definitions. Origin, zero distance, empty history.",
        },
        "record-trial": {
          speaker: "mara",
          expression: "thinking",
          position: "center",
          text: "A recorded row belongs to you. Compare a one-way run with a reversal before you trust the identity.",
        },
      },
      lines: [
        {
          speaker: "mara",
          expression: "thinking",
          position: "center",
          exit: "elias",
          waitFor: "nudge",
          text: "Open the lab. Move once along the line — hallway, robot, or rails, same numbers — then come back. I will wait for that first segment.",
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
          text: "Distance never takes a minus sign. Displacement does, and it can vanish while the path is still long.",
        },
        {
          speaker: "mara",
          expression: "neutral",
          position: "left",
          text: "Keep that distinction. When we return to the launcher, range is a two-dimensional cousin of the same idea — a shortcut, not the path of the ball.",
        },
      ],
    },
  },
};
