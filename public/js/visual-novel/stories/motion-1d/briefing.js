/**
 * Simulation 1.2 Story tab. Same facility cast as The Incomplete Report and the 1.1 corridor briefing.
 */

function miss(flag) {
  return {
    CONCEPT_MISUNDERSTANDING: { set: { [flag]: true }, add: { labErrors: 1 } },
    REPEATED_ERROR: { set: { [flag]: true }, add: { labErrors: 1 } },
  };
}

export const motion1dBriefingStory = {
  id: "motion-1d-briefing",
  title: "The Proving Clock",
  start: "facility-interior",
  variables: {
    askedSigns: false,
    askedAverage: false,
    played: false,
    labErrors: 0,
    labHints: 0,
    missedAccel: false,
    missedAverage: false,
  },
  learning: {
    hint: { add: { labHints: 1 } },
    stages: {
      check: miss("missedAccel"),
      retry: miss("missedAccel"),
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
          text: "The same experimental facility. After the corridor baseline, the proving ground is instrumented for time — not just where something is, but how that where is changing.",
        },
        {
          speaker: "mara",
          expression: "neutral",
          position: "left",
          enter: "mara",
          text: "Mara. Position was the first lab. This one is the clock. Displacement over time is velocity. Velocity over time is acceleration.",
        },
        {
          speaker: "elias",
          expression: "focused",
          position: "right",
          enter: "elias",
          text: "Elias. Car, skater, or coaster — one horizontal coordinate. The picture is not a second physics engine.",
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
          text: "What do you want on the record before we run?",
          choices: [
            {
              id: "ask-signs",
              label: "Ask whether negative acceleration means moving left.",
              speaker: "elias",
              expression: "amused",
              set: { askedSigns: true },
              reply: "No. Negative a means velocity is becoming more negative. The vehicle can still be going right while slowing down.",
            },
            {
              id: "ask-average",
              label: "Ask how average velocity depends on the interval.",
              speaker: "mara",
              expression: "thinking",
              set: { askedAverage: true },
              reply: "v_avg is Δx over that Δt. Shrink the window and the average approaches the instantaneous readout.",
            },
            {
              id: "ask-lab",
              label: "Ask which control actually advances the clock.",
              speaker: "elias",
              expression: "focused",
              reply: "Play, Pause, and Step share one stepper. Graphs, telemetry, and the car all read that time. Reset returns to the initial conditions, not a new model.",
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
          text: "The clock is running. Watch whether v and a share a sign. Same signs: speeding up. Opposite: slowing down.",
        },
        reset: {
          speaker: "mara",
          expression: "neutral",
          position: "center",
          text: "Reset restores x₀, v₀, and a. Recorded trials stay. The proving ground does not forget a run you saved.",
        },
        "record-trial": {
          speaker: "mara",
          expression: "thinking",
          position: "center",
          text: "Keep two runs with different a. Average velocity is not the same as the speedometer at the end.",
        },
      },
      lines: [
        {
          speaker: "mara",
          expression: "thinking",
          position: "center",
          exit: "elias",
          waitFor: "play",
          text: "Open the lab. Play one run — vehicle, ice, or coaster, same numbers — then come back. I will wait for that first clock.",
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
          text: "Zero velocity is allowed with nonzero acceleration. That is the turnaround, not a broken sensor.",
        },
        {
          speaker: "mara",
          expression: "neutral",
          position: "left",
          text: "Keep the signs honest. When we go back to the launcher, the same ideas split into two axes.",
        },
      ],
    },
  },
};
