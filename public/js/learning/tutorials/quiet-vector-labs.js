/**
 * Five guided labs for The Quiet Vector. Each is a focused 1.5 path.
 * The free-explore 1-5 Learning path stays projectileRangeTutorial.
 */

import { adaptiveTutorial } from "./factory.js";

export const PROJECTILE_STORY_ADAPTER = Object.freeze({
  simulationId: "1-5",
  controls: ["angle", "velocity", "gravity", "btn-launch"],
  measurements: ["range", "timeOfFlight", "maxHeight"],
  events: ["launch", "land", "record-trial", "angle", "speed", "gravity"],
});

const iface = {
  title: "Find the launch controls",
  instruction: "Angle, speed, and gravity sit under the launcher. Launch is in the playback bar.",
  explanation: "Hold unused knobs still. The story asked for one controlled test, not a random sweep.",
  highlight: "angle",
};

export const quietVectorCh1Tutorial = adaptiveTutorial({
  id: "1-5-ch1-vectors",
  simulationId: "1-5",
  title: "Vector components",
  objectives: [
    "Resolve a launch velocity into horizontal and vertical components.",
    "Identify which component gravity changes in flight.",
  ],
  adapter: PROJECTILE_STORY_ADAPTER,
  intro: {
    title: "The shot is two numbers",
    instruction: "A launch velocity is not one arrow in the air. It is vx = v0 cosθ and vy = v0 sinθ.",
    explanation: "Mara needs those two components before anyone argues about hang time or range.",
    highlight: "simulation-canvas",
  },
  interface: iface,
  action: {
    title: "Launch a known shot",
    instruction: "Set the angle near 30°, press Launch, and watch the split: the ball moves out and up at once.",
    explanation: "Keep speed and gravity as they are. This is a component reading, not a range contest.",
    highlight: "btn-launch",
    requiredAction: "launch",
    hints: ["Launch sits in the playback bar.", "30° is a readable split of vx and vy.", "Watch that the path curves while the horizontal motion stays even."],
    supportTitle: "What you are measuring",
    supportInstruction: "vx and vy are set at launch. Only vy changes afterward.",
    supportExplanation: "The curve is those two motions drawn together. Gravity does not take vx.",
  },
  observe: {
    title: "Read the split",
    instruction: "Find range, hang time, and height. Range is the horizontal story. Height is the vertical story.",
    explanation: "If vx changed in flight, the range readout would not match v0 cosθ × time.",
    highlight: "final-metrics",
  },
  check: {
    title: "Which component does gravity change?",
    instruction: "While the ball is in the air, which velocity component does gravity change?",
    explanation: "Horizontal motion is uniform on this apparatus. Vertical motion is accelerated.",
    highlight: "final-metrics",
    question: {
      prompt: "While the ball is in the air, which velocity component does gravity change?",
      options: [
        { id: "vy", label: "Only the vertical component", correct: true },
        { id: "vx", label: "Only the horizontal component" },
        { id: "both", label: "Both components equally" },
      ],
      feedbackCorrect: "vx stays constant. Gravity changes vy.",
      feedbackWrong: "There is no horizontal force in flight. Gravity acts vertically.",
    },
    hints: ["Air resistance is off.", "Gravity is vertical.", "vx = v0 cosθ does not include g."],
  },
  support: {
    title: "Two independent motions",
    instruction: "vx = v0 cosθ stays constant. vy = v0 sinθ − g t.",
    explanation: "The investigation starts here. If someone reports only an arc, they mixed the two numbers.",
    highlight: "simulation-canvas",
  },
  retry: {
    title: "Check the components again",
    instruction: "If gravity doubled, which of these would stay the same on a given launch?",
    explanation: "vx does not depend on g. Hang time and height do.",
    highlight: "final-metrics",
    question: {
      prompt: "If gravity doubled, which of these would stay the same on a given launch?",
      options: [
        { id: "vx", label: "The horizontal velocity", correct: true },
        { id: "t", label: "Time of flight" },
        { id: "h", label: "Maximum height" },
      ],
      feedbackCorrect: "vx is v0 cosθ. g is not in that piece.",
      feedbackWrong: "Hang time and height both depend on g. vx does not.",
    },
    hints: ["vx = v0 cosθ.", "Time of flight shrinks if g grows.", "Height also shrinks if g grows."],
  },
  extension: {
    title: "Name the two numbers",
    instruction: "Record this trial if auto-record is off. Those two components are the first page of the notebook.",
    explanation: "Closing this panel does not reset the rails. Return to the story with the split in hand.",
    highlight: "btn-record",
  },
  summary: {
    title: "Components recorded",
    instruction: "vx is constant in flight. Gravity only takes vy.",
    explanation: "Return to the story. The unexplained event still has to be rebuilt from this split.",
  },
});

export const quietVectorCh2Tutorial = adaptiveTutorial({
  id: "1-5-ch2-hv",
  simulationId: "1-5",
  title: "Horizontal and vertical motion",
  objectives: [
    "Relate hang time to vertical motion.",
    "Relate range to horizontal velocity and hang time together.",
  ],
  adapter: PROJECTILE_STORY_ADAPTER,
  intro: {
    title: "Two witnesses, two stories",
    instruction: "One report says the shot hung in the air. Another says it covered ground. Those are not the same measurement.",
    explanation: "Hang time is vertical. Range is vx times that time. They can disagree without anyone lying.",
    highlight: "simulation-canvas",
  },
  interface: iface,
  action: {
    title: "Launch and read both clocks",
    instruction: "Launch near 30°. Read Time of Flight and the landing range together.",
    explanation: "Do not credit range to hang time alone. The horizontal speed is the other factor.",
    highlight: "btn-launch",
    requiredAction: "launch",
    hints: ["Launch, then look at Time of Flight and range.", "Height and hang time are vertical.", "Range needs vx as well."],
    supportTitle: "Range is a product",
    supportInstruction: "On flat ground, range is approximately vx × hang time.",
    supportExplanation: "A long hang with a small vx can match a short hang with a large vx.",
  },
  observe: {
    title: "Compare the two stories",
    instruction: "Which readout is hang time? Which is range? Which is maximum height?",
    explanation: "A steeper shot hangs longer and goes higher. It does not automatically go farther.",
    highlight: "final-metrics",
  },
  check: {
    title: "What sets hang time?",
    instruction: "On this apparatus, hang time is set by which motion?",
    explanation: "The ball returns to the rails when the vertical motion finishes.",
    highlight: "final-metrics",
    question: {
      prompt: "On flat ground, hang time is determined by which motion?",
      options: [
        { id: "vert", label: "The vertical motion only", correct: true },
        { id: "horiz", label: "The horizontal motion only" },
        { id: "both", label: "Whichever component is larger" },
      ],
      feedbackCorrect: "The ball lands when vy has done its round trip. vx does not make it land.",
      feedbackWrong: "Horizontal motion carries the ball sideways. It does not decide when the ball hits the ground.",
    },
    hints: ["Landing is a vertical event.", "vx can be large while hang time is short.", "Height and hang time rise together toward 90°."],
  },
  support: {
    title: "Independent axes",
    instruction: "vy decides hang time. vx × hang time decides range.",
    explanation: "That is why two observers can describe the same launch differently.",
    highlight: "simulation-canvas",
  },
  retry: {
    title: "Range is not hang time",
    instruction: "Two launches have the same hang time. What else must match before their ranges match?",
    explanation: "Same time in the air is not enough if vx differs.",
    highlight: "final-metrics",
    question: {
      prompt: "Two launches have the same hang time. What else must match before their ranges match?",
      options: [
        { id: "vx", label: "Horizontal velocity", correct: true },
        { id: "vy0", label: "Only the initial vertical velocity — vx never matters" },
        { id: "nothing", label: "Nothing else; hang time is range" },
      ],
      feedbackCorrect: "Range is vx times the time in the air.",
      feedbackWrong: "Hang time is the clock. vx is how much ground that clock buys.",
    },
    hints: ["Range ≈ vx × t.", "Same t with half vx is half the range.", "Steeper shots trade vx for hang time."],
  },
  extension: {
    title: "Change only the angle",
    instruction: "Keep speed and gravity fixed. Change the angle and launch again. Watch hang time and range move differently.",
    explanation: "This is the conflict in the file: one number went up while the other did not.",
    highlight: "angle",
  },
  summary: {
    title: "Two motions recorded",
    instruction: "Hang time is vertical. Range is horizontal speed times that time.",
    explanation: "Return to the story. The two witness reports can both be partial.",
  },
});

export const quietVectorCh3Tutorial = adaptiveTutorial({
  id: "1-5-ch3-complement",
  simulationId: "1-5",
  title: "Complementary angles",
  objectives: [
    "Test that complementary angles can share a range.",
    "State the conditions required for that identity.",
  ],
  adapter: PROJECTILE_STORY_ADAPTER,
  intro: {
    title: "30° versus 60°",
    instruction: "Two archived launches claim the same landing. One lists 30°. One lists 60°. That is possible — under conditions.",
    explanation: "Equal range is not automatic. You will name the conditions, then test the pair.",
    highlight: "simulation-canvas",
  },
  interface: iface,
  action: {
    title: "Record a 30° baseline",
    instruction: "Set about 30°, keep speed and gravity fixed, launch, and read the range.",
    explanation: "The 60° comparison only means something if this shot is a controlled baseline.",
    highlight: "btn-launch",
    requiredAction: "launch",
    hints: ["Use 30° as the first member of the pair.", "Do not change speed or gravity.", "Read the range after landing."],
    supportTitle: "A fair pair",
    supportInstruction: "Both members of a complementary pair must share launch speed, landing height, and no drag.",
    supportExplanation: "If those fail, 30° and 60° should not be expected to match.",
  },
  observe: {
    title: "Read range, height, and time",
    instruction: "Note range, maximum height, and hang time for this 30° shot.",
    explanation: "A 60° shot at the same speed should match range, not height.",
    highlight: "final-metrics",
  },
  check: {
    title: "When do complementary angles match?",
    instruction: "On this apparatus, 30° and 60° share a range only when which conditions hold?",
    explanation: "The identity is R = v0² sin(2θ) / g on flat ground with no drag.",
    highlight: "final-metrics",
    question: {
      prompt: "30° and 60° land equally far only when which set is true?",
      options: [
        { id: "cond", label: "Same launch speed, same launch and landing height, negligible air resistance", correct: true },
        { id: "any", label: "Any two angles that look steep and shallow" },
        { id: "height", label: "They always match, including maximum height" },
      ],
      feedbackCorrect: "sin(2θ) matches for complementary angles. Speed, g, and the flat landing have to stay put.",
      feedbackWrong: "Height does not follow the pair. Mixed speeds or a drop to a lower field also break the identity.",
    },
    hints: [
      "Range on flat ground depends on sin(2θ).",
      "sin(2×30°) = sin(2×60°).",
      "If v0, g, or the landing height change, the identity is not owed.",
    ],
  },
  support: {
    title: "The identity and its conditions",
    instruction: "R = v0² sin(2θ) / g when launch and landing heights match and drag is off.",
    explanation: "sin(2θ) = sin(180° − 2θ), so θ and 90° − θ share a range. 45° is the peak, not the only range. Height still belongs to the steeper shot.",
    highlight: "graphs",
  },
  retry: {
    title: "Check the pair again",
    instruction: "If a 30° launch and a 60° launch use the same speed on flat ground with no drag, how do their ranges compare?",
    explanation: "Hang time is larger at 60°, but vx is smaller. Those effects cancel in sin(2θ).",
    highlight: "final-metrics",
    question: {
      prompt: "Same speed, flat ground, no drag: how do 30° and 60° ranges compare?",
      options: [
        { id: "equal", label: "They match.", correct: true },
        { id: "sixty", label: "60° goes farther because it hangs longer." },
        { id: "thirty", label: "30° goes farther because vx is larger." },
      ],
      feedbackCorrect: "The two effects cancel. Complementary angles match under those conditions.",
      feedbackWrong: "One angle hangs longer; the other keeps a larger horizontal speed. They cancel only when speed, height, and drag match.",
    },
    hints: ["Hang time is larger at 60°, vx is smaller.", "Those cancel in sin(2θ).", "Height does not cancel."],
  },
  extension: {
    title: "Shoot the 60° member",
    instruction: "Keep the same speed and gravity. Launch near 60° and compare range to your 30° trial.",
    explanation: "If the ranges sit together, the archived pair is physically allowed. Height will not sit together.",
    highlight: "angle",
  },
  summary: {
    title: "Pair conditions recorded",
    instruction: "Complementary angles can share a range when speed, landing height, and drag match.",
    explanation: "Return to the story. Height still distinguishes the two reports.",
  },
});

export const quietVectorCh4Tutorial = adaptiveTutorial({
  id: "1-5-ch4-graphs",
  simulationId: "1-5",
  title: "Position and velocity graphs",
  objectives: [
    "Read x(t) as uniform horizontal motion.",
    "Read vertical velocity as a changing line.",
  ],
  adapter: PROJECTILE_STORY_ADAPTER,
  intro: {
    title: "The file is missing a graph",
    instruction: "The archive lists a landing and a time. It does not show x(t) or vy(t). Those graphs are the missing measurements.",
    explanation: "A straight x(t) is constant vx. A sloped vy(t) is gravity. You can recover both from a launch.",
    highlight: "graphs",
  },
  interface: {
    title: "Find the graphs",
    instruction: "Range vs. angle sits with the other plots. After a launch, read how the live motion is recorded.",
    explanation: "Your points are only the trials you ran. The identity overlay is the model, not the archive.",
    highlight: "graphs",
  },
  action: {
    title: "Launch and watch the record",
    instruction: "Launch once at a known angle. Then look at the graphs and the live readouts together.",
    explanation: "You are collecting the plot the original team never filed.",
    highlight: "btn-launch",
    requiredAction: "launch",
    hints: ["Launch, then look down at the graphs.", "x grows steadily if vx is constant.", "Vertical velocity should change sign at the peak."],
    supportTitle: "What a graph is for",
    supportInstruction: "A graph is a measurement, not a decoration.",
    supportExplanation: "If x(t) is not a straight line, vx was not constant — or the trial is incomplete.",
  },
  observe: {
    title: "Read x and v",
    instruction: "Find which display is range versus angle. Notice that complementary angles sit at the same height on that curve.",
    explanation: "Position-time for x should be linear. Velocity-time for y should be a line with slope −g.",
    highlight: "graphs",
  },
  check: {
    title: "What does a straight x(t) mean?",
    instruction: "A straight line on a horizontal position-versus-time graph means which statement?",
    explanation: "Uniform vx is the component result from Chapter 1, drawn as a graph.",
    highlight: "graphs",
    question: {
      prompt: "A straight x(t) graph means which of these?",
      options: [
        { id: "const", label: "Horizontal velocity is constant", correct: true },
        { id: "accel", label: "The ball is speeding up horizontally" },
        { id: "stop", label: "The ball has already landed" },
      ],
      feedbackCorrect: "Constant slope on x(t) is constant vx.",
      feedbackWrong: "A curve on x(t) would mean vx is changing. Landing is a vertical event.",
    },
    hints: ["Slope of x(t) is vx.", "Gravity does not change vx here.", "vy(t) is the graph that should slope."],
  },
  support: {
    title: "Two graphs, two axes",
    instruction: "x(t) is linear. vy(t) has slope −g and crosses zero at the peak.",
    explanation: "The missing page in the archive is these two plots. A single range number cannot replace them.",
    highlight: "graphs",
  },
  retry: {
    title: "Vertical velocity on a graph",
    instruction: "On a vy-versus-time graph for a launch that lands at the same height, what should you see at the peak?",
    explanation: "vy is zero at the top. It is not zero at launch.",
    highlight: "graphs",
    question: {
      prompt: "At the peak of the motion, vertical velocity is:",
      options: [
        { id: "zero", label: "Zero", correct: true },
        { id: "max", label: "A maximum equal to v0" },
        { id: "vx", label: "Equal to the horizontal velocity" },
      ],
      feedbackCorrect: "The ball is instantaneously still vertically. It is still moving horizontally.",
      feedbackWrong: "The peak is where vy = 0. vx is still v0 cosθ.",
    },
    hints: ["vy starts at v0 sinθ.", "Gravity reduces vy until it is zero.", "After the peak, vy is negative."],
  },
  extension: {
    title: "Keep a plotted trial",
    instruction: "Record the trial so the graph keeps the point. That is the page the archive lacked.",
    explanation: "The story will treat this plot as evidence, not as decoration.",
    highlight: "btn-record",
  },
  summary: {
    title: "Graphs filed",
    instruction: "x(t) linear means constant vx. vy(t) sloped means gravity.",
    explanation: "Return to the story. The incomplete measurements now have a plot.",
  },
});

export const quietVectorCh5Tutorial = adaptiveTutorial({
  id: "1-5-ch5-reconstruct",
  simulationId: "1-5",
  title: "Full projectile reconstruction",
  objectives: [
    "Combine components, hang time, complementary range, and graphs.",
    "Rebuild one launch from the recorded conditions.",
  ],
  adapter: PROJECTILE_STORY_ADAPTER,
  intro: {
    title: "One shot, all of the model",
    instruction: "The notebook now has components, hang time versus range, the 30°/60° conditions, and graphs. Rebuild one launch that could have produced the archive.",
    explanation: "You are not copying a missing recipe. You are applying the model you measured.",
    highlight: "simulation-canvas",
  },
  interface: iface,
  action: {
    title: "Run the reconstruction launch",
    instruction: "Choose an angle, keep a known speed and Earth g, and launch. Record range, time, and height.",
    explanation: "This is the verdict shot. The story will quote the numbers you actually measured.",
    highlight: "btn-launch",
    requiredAction: "launch",
    hints: ["Use the same speed you have been using.", "45° is the range peak, not a requirement.", "Record the trial after landing."],
    supportTitle: "What reconstruction means",
    supportInstruction: "A reconstruction names angle, speed, g, and the landing height.",
    supportExplanation: "If any of those is still missing, the archive is still incomplete — even if the curve looks pretty.",
  },
  observe: {
    title: "Collect the four numbers",
    instruction: "Read angle, range, hang time, and maximum height for this shot.",
    explanation: "Those four, plus the component split, are enough to stand up in the closing scene.",
    highlight: "final-metrics",
  },
  check: {
    title: "What must a reconstruction include?",
    instruction: "To reproduce a projectile independently, which set is required?",
    explanation: "A range without speed is not a recipe. A complementary pair without conditions is not a proof.",
    highlight: "final-metrics",
    question: {
      prompt: "A complete reconstruction of this apparatus must include:",
      options: [
        { id: "all", label: "Launch speed, angle, g, and equal launch/landing height (no drag)", correct: true },
        { id: "range", label: "Only the measured range" },
        { id: "angle", label: "Only the launch angle" },
      ],
      feedbackCorrect: "Those are the conditions the model actually uses.",
      feedbackWrong: "A single number cannot rebuild the shot. Complementary angles also need those conditions.",
    },
    hints: [
      "R = v0² sin(2θ) / g needs v0, θ, and g.",
      "The landing height has to match the launch height for that formula.",
      "Drag was off in every guided run.",
    ],
  },
  support: {
    title: "The full model",
    instruction: "vx = v0 cosθ, vy = v0 sinθ − g t, range on flat ground R = v0² sin(2θ) / g.",
    explanation: "Chapter 1 gave the split. Chapter 2 gave hang time. Chapter 3 gave the pair. Chapter 4 gave the graphs. This launch is all four.",
    highlight: "simulation-canvas",
  },
  retry: {
    title: "One more check",
    instruction: "If two reconstructions list complementary angles but different speeds, should their ranges match?",
    explanation: "The pair identity is not owed once speed differs.",
    highlight: "final-metrics",
    question: {
      prompt: "30° at 20 m/s versus 60° at 25 m/s, flat ground, no drag. Ranges:",
      options: [
        { id: "no", label: "Should not be expected to match", correct: true },
        { id: "yes", label: "Must match because the angles add to 90°" },
        { id: "height", label: "Must match in both range and height" },
      ],
      feedbackCorrect: "Complementary angles share a range only at the same speed (and the other conditions).",
      feedbackWrong: "The identity needs equal v0, equal landing height, and no drag — not just 30° and 60°.",
    },
    hints: ["R scales with v0².", "Different speeds break the pair.", "Height never followed the pair."],
  },
  extension: {
    title: "File the verdict trial",
    instruction: "Record this reconstruction so the notebook keeps the numbers.",
    explanation: "The closing scene will quote what you measured, not a generic ending.",
    highlight: "btn-record",
  },
  summary: {
    title: "Reconstruction filed",
    instruction: "You have a complete launch on this apparatus: angle, speed, g, and the measured landing.",
    explanation: "Return to the story for the verdict. Completing this path is not the same as closing the archive forever.",
  },
});

export const quietVectorLabs = [
  quietVectorCh1Tutorial,
  quietVectorCh2Tutorial,
  quietVectorCh3Tutorial,
  quietVectorCh4Tutorial,
  quietVectorCh5Tutorial,
];
