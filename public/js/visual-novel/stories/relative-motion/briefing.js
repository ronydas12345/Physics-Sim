/**
 * Simulation 1.4 Story tab. Galilean frames — same facility cast as 1.1–1.3.
 */

function miss(flag) {
  return {
    CONCEPT_MISUNDERSTANDING: { set: { [flag]: true }, add: { labErrors: 1 } },
    REPEATED_ERROR: { set: { [flag]: true }, add: { labErrors: 1 } },
  };
}

export const relativeMotionBriefingStory = {
  id: "relative-motion-briefing",
  title: "Who Is Moving?",
  start: "facility-interior",
  variables: {
    askedAdd: false,
    askedFrame: false,
    played: false,
    labErrors: 0,
    labHints: 0,
    missedFrame: false,
    missedAdd: false,
  },
  learning: {
    hint: { add: { labHints: 1 } },
    stages: {
      check: miss("missedAdd"),
      retry: miss("missedFrame"),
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
          text: "A concourse belt, a river ferry, and a docking corridor. Three places. One rule: velocities add when the frames are inertial.",
        },
        {
          speaker: "mara",
          expression: "neutral",
          position: "left",
          enter: "mara",
          text: "Mara. If you change the observer, the event does not jump. Only the description changes. Time intervals stay put. Relative acceleration stays zero.",
        },
        {
          speaker: "elias",
          expression: "focused",
          position: "right",
          enter: "elias",
          text: "Elias. Ground, walkway, passenger. Shore, water, ferry. Station, craft, inertial grid. Subtract the observer’s ground velocity. That is the whole transform.",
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
          text: "What should we pin down before we run the lab?",
          choices: [
            {
              id: "ask-add",
              label: "Ask how v_PG = v_PW + v_WG is a chain, not a new force.",
              speaker: "elias",
              expression: "amused",
              set: { askedAdd: true },
              reply: "Tip-to-tail. Teal is the walk on the belt. Amber is the belt on the ground. Crimson is the passenger on the ground. No extra physics.",
            },
            {
              id: "ask-frame",
              label: "Ask why x(t) changes slope when we switch frames.",
              speaker: "mara",
              expression: "thinking",
              set: { askedFrame: true },
              reply: "The slope is velocity relative to the observer. In the passenger frame that slope is zero. The person did not stop existing.",
            },
            {
              id: "ask-river",
              label: "Ask how a current can freeze while the banks move.",
              speaker: "elias",
              expression: "focused",
              reply: "Water frame: observer velocity equals the current. Buoys sit still. Shores scroll at −v_WS. Galilean, not a magic river.",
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
          text: "Clock running. Switch the observer while it plays. Watch the graphs pick up a slope the instant the frame moves.",
        },
        reset: {
          speaker: "mara",
          expression: "neutral",
          position: "center",
          text: "Reset restores the world velocities. The event is the same run from t = 0. Frames are still just descriptions.",
        },
        "record-trial": {
          speaker: "mara",
          expression: "thinking",
          position: "center",
          text: "Record one ground-frame trial and one walkway-frame trial of the same belt. The world numbers match. The graph slopes do not.",
        },
      },
      lines: [
        {
          speaker: "mara",
          expression: "thinking",
          position: "center",
          exit: "elias",
          waitFor: "play",
          text: "Open the lab. Play the walkway, then the ferry, then the docking bay. Come back when the first shared clock has run.",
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
          text: "If two observers disagree about a velocity, check their frames before you check their arithmetic.",
        },
        {
          speaker: "mara",
          expression: "neutral",
          position: "left",
          text: "v_AC = v_AB + v_BC. Write the subscripts. Then we can argue about forces.",
        },
      ],
    },
  },
};
