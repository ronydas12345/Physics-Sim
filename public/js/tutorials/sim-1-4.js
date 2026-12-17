import {
  action,
  compare,
  derive,
  explain,
  formula,
  hint,
  howToUse,
  observe,
  predict,
  section,
  text,
} from "./helpers.js";

export const tutorials = {
  howToUseLab: howToUse(
    "The same motion is described from different inertial observers. Switching the frame never rewrites the event.",
    [
      section("frame", "Observer reference frame", "[aria-label=\"Observer reference frame\"]", [
        text("Ground, Walkway, and Passenger (or Shore / Water / Ferry, or Station / Craft / Inertial Grid) are ways to report the same world velocities. Objects do not jump when you switch."),
      ]),
      section("scene", "Scenarios", "visual-mode-host", [
        text("Airport Walkway is 1D Galilean addition. River Ferry is a 2D tip-to-tail triangle. Docking Bay is relative closing velocity. Station velocity, masses, and initial positions are inputs, not locked constants."),
      ]),
      section("rel-v", "Relative velocity", "values", [
        text("v_PG = v_PW + v_WG. In any frame, apparent velocity is v_ground − v_observer."),
      ]),
      section("graphs", "Graphs", "graphs", [
        text("x(t) slope and v(t) height update the instant you change the observer. a(t) stays zero because these frames are inertial."),
      ]),
      section("play", "Playback", "play", [
        text("Play runs the shared clock. Pause and switch frames to compare descriptions of the same instant."),
        explain("Guided Lab matches the visual you opened it from. Classic / FBD is theoretical. Scenario explains the walkway, ferry, and docking bay. Story uses the facility voice."),
      ]),
    ],
  ),
  guidedLab: {
    title: "Guided Lab · Scenario",
    jumps: [
      { sectionId: "derive", label: "Walkway addition" },
      { sectionId: "river", label: "Ferry triangle" },
      { sectionId: "dock", label: "Docking bay" },
    ],
    sections: [
      section("same-event", "Same concourse, three observers", "visual-mode-host", [
        action("Stay in Scenario view. Open Airport Walkway. Set v_PW = +1.5 m/s, v_WG = +2.0 m/s, and a staff speed v_OG you can read."),
        predict("pred-rel", "From the ground, how fast is the passenger moving? How fast relative to the belt?"),
        action("Play, then switch to Walkway Frame and read the passenger’s apparent velocity."),
        hint("Subtract the observer’s ground velocity. Walkway frame: v_PG − v_WG = v_PW. Staff keep walking at v_OG relative to the tiles."),
      ]),
      section("derive", "The walkway chain in this hallway", "airport-controls", [
        observe("obs-3", "With v_PW = 1.5 m/s and v_WG = 2.0 m/s, what ground speed did you measure?"),
        predict("pred-how", "How did 3.5 m/s arise from 1.5 m/s and 2.0 m/s on this belt?"),
        derive("d-rel", [
          "The passenger’s walk is measured relative to the moving sidewalk.",
          "The sidewalk already moves 2.0 m/s relative to the concourse tiles.",
          "Walking 1.5 m/s on that belt adds, so v_PG = v_PW + v_WG.",
        ]),
        formula("v<sub>PG</sub> = v<sub>PW</sub> + v<sub>WG</sub>"),
      ]),
      section("frame", "Pause the airport and change who is watching", "[aria-label=\"Observer reference frame\"]", [
        action("Pause at some t > 0. Click Ground Frame, then Walkway Frame, then Passenger Frame without touching the sliders."),
        observe("obs-frame", "Did the traveler teleport, or did only the x(t) slope and v(t) line change?"),
        explain("The event is the same hallway. In the passenger frame x(t) is flat because you are riding along."),
      ]),
      section("river", "Aim the ferry through a real current", "ferry-controls", [
        action("Open River Ferry. Set boat speed, heading, current, and the boat’s starting (x, y). Head straight east with a nonzero current."),
        predict("pred-drift", "Where on the east bank does the ferry land, and how long does the crossing take?"),
        formula("t = W / v<sub>BW,⊥</sub> and Δy = v<sub>WS</sub> · t"),
        action("Click Crab for zero drift and watch the heading become θ = arcsin(v_WS / v_BW)."),
        compare("pred-drift", "Zero-drift landing sits at y = 0 m on the east gauge"),
      ]),
      section("dock", "Close on a moving station", "docking-controls", [
        action("Open Docking Bay. Type the station’s inertial velocity v_SG,x — it is not locked at +2 m/s. Set craft velocity, both masses, and turn Allow collision on."),
        formula("v<sub>CS</sub> = v<sub>CG</sub> − v<sub>SG</sub> · v<sub>CM</sub> = (m_C v_CG + m_S v_SG) / (m_C + m_S)"),
        predict("pred-safe", "If v_CG,x = 2.8 m/s and v_SG,x = 2.0 m/s, is the closing speed inside the 1.0 m/s capture limit? What is v_CM?"),
        action("Play through contact. The capture light should come on. Both vehicles then share v_CM; the center-of-mass marker keeps the same velocity it had before the stick."),
        explain("SAFE CAPTURE is about relative approach. Allow collision is a perfectly inelastic capture: the light is the docked state, and v_CM does not jump."),
      ]),
    ],
  },
  guidedLabClassic: {
    title: "Guided Lab · Classic",
    jumps: [
      { sectionId: "transform", label: "Galilean transform" },
      { sectionId: "compose", label: "Relative velocity" },
      { sectionId: "invariants", label: "Invariants" },
    ],
    sections: [
      section("define", "Velocity is defined relative to an inertial origin", "classic-controls", [
        text("In an inertial frame S, each particle has a velocity v measured against that origin. There is no absolute rest. A number such as “+3.5 m/s” is incomplete until the observer is named."),
        action("Set two constant velocities v_A and v_B, and two initial positions, on the 1D track."),
        predict("pred-c-frame", "If S is inertial and both accelerations are zero, what is a_A and a_B in S?"),
        explain("Constant velocity in S means a = 0. Galilean frames related by a constant boost remain inertial, so acceleration stays zero after a change of observer."),
      ]),
      section("transform", "The Galilean boost", "values", [
        text("Let S′ move at constant velocity v_O relative to S. The Galilean transformation of velocity is v′ = v − v_O. Positions in S′ are x′ = x − v_O t (origins coinciding at t = 0). Time is shared: t′ = t."),
        formula("v′ = v − v<sub>O</sub>"),
        action("Play, pause at t > 0, and switch the observer frame without changing v_A or v_B."),
        observe("obs-c-boost", "Which quantities jumped: the world event, or only the reported slope of x(t) and height of v(t)?"),
        hint("The particles do not teleport. Only the decomposition relative to the new origin changes."),
      ]),
      section("compose", "Relative velocity as a difference", "graphs", [
        text("The velocity of A relative to B is the difference of their velocities in the same inertial frame: v_{A/B} = v_A − v_B. Composition of collinear boosts is ordinary addition: v_{A/C} = v_{A/B} + v_{B/C}."),
        formula("v<sub>A/B</sub> = v<sub>A</sub> − v<sub>B</sub>"),
        predict("pred-c-rel", "If v_A = +5.0 m/s and v_B = +2.0 m/s in S, what is v_{A/B}? What is v_{B/A}?"),
        derive("d-c-rel", [
          "Both v_A and v_B are already expressed in one inertial frame S.",
          "The relative velocity is their difference, not a new dynamical law.",
          "Reversing the pair flips the sign: v_{B/A} = −v_{A/B}.",
        ]),
        explain("The same algebra is v_PG = v_PW + v_WG on a walkway and v_CS = v_CG − v_SG at a docking ring. Classic view isolates the algebra from the scenery."),
      ]),
      section("graphs", "x(t) slope is the apparent velocity", "graphs", [
        action("With a ≠ 0 forbidden, confirm that each x(t) trace is a straight line whose slope equals the velocity reported in the current frame."),
        observe("obs-c-slope", "When you boost to the frame of A, what is the slope of A’s x(t)? Of B’s?"),
        explain("In A’s rest frame, A’s worldline is horizontal. B’s slope is v_{B/A}. The v(t) graph is a horizontal line that jumps only if you change the observer, never because a force appeared."),
      ]),
      section("invariants", "What a change of inertial frame cannot alter", "[aria-label=\"Observer reference frame\"]", [
        text("Under a Galilean boost, time intervals are invariant and relative acceleration remains zero. Meeting events keep the same coordinate time. Only the numerical split of a velocity among observers changes."),
        predict("pred-c-inv", "If two particles meet at t = 4.0 s in S, at what time do they meet in S′?"),
        compare("pred-c-inv", "The meeting is still at t = 4.0 s. Δt is unchanged."),
        explain("If a later experiment overlays a walkway, a river, or a docking ring, the same invariants apply. The scenery is a representation; the transform is not."),
      ]),
    ],
  },
  guidedLabStory: {
    title: "Guided Lab · Story",
    jumps: [
      { sectionId: "name-observer", label: "Name the observer" },
      { sectionId: "chain", label: "The chain" },
      { sectionId: "dock-story", label: "The ring" },
    ],
    sections: [
      section("brief", "Mara’s rule before anyone presses Play", "visual-mode-host", [
        text("Mara: if you change the observer, the event does not jump. Only the description changes. Time intervals stay put. Relative acceleration stays zero."),
        action("Keep Story visual mode. You are in the facility reconstruction — concourse, river, docking corridor — with that rule pinned."),
        predict("pred-s-rule", "In one sentence, what is allowed to change when Elias switches frames, and what is not?"),
        hint("Velocities relative to the new observer may change. The meeting time and a_rel = 0 may not."),
      ]),
      section("name-observer", "Elias wants the subscript first", "[aria-label=\"Observer reference frame\"]", [
        text("Elias: Ground, walkway, passenger. Shore, water, ferry. Station, craft, inertial grid. Subtract the observer’s ground velocity. That is the whole transform."),
        action("Play a few seconds, pause, and click through the three observers without touching the velocity inputs."),
        observe("obs-s-frame", "Did anyone in the reconstruction teleport, or did only the reported velocity change?"),
        explain("Mara will not accept a speed with no observer named. Write v with a subscript before you add or subtract."),
      ]),
      section("chain", "Tip-to-tail on the concourse", "values", [
        text("Elias: teal is the walk on the belt. Amber is the belt on the ground. Crimson is the passenger on the ground. No extra physics."),
        action("On the airport reconstruction, set v_PW and v_WG, then read v_PG."),
        predict("pred-s-add", "If the walk is +1.5 m/s on the belt and the belt is +2.0 m/s on the tiles, what does Mara expect for the passenger relative to the building?"),
        formula("v<sub>PG</sub> = v<sub>PW</sub> + v<sub>WG</sub>"),
        derive("d-s-add", [
          "Both pieces were measured in inertial frames.",
          "The belt already moves relative to the building.",
          "The walk adds on that belt. The crimson resultant is the chain, not a new force.",
        ]),
      ]),
      section("river-story", "The river that can sit still", "play", [
        text("Elias: water frame — observer velocity equals the current. Buoys sit still. Shores scroll at −v_WS. Galilean, not a magic river."),
        action("Open the ferry reconstruction. Head east with a current, then switch to the water frame."),
        observe("obs-s-river", "In the water frame, what is at rest, and what is scrolling?"),
        explain("Mara: the crossing time is still W / v_BW,⊥. Changing who is at rest does not rewrite when the hull meets the east bank."),
      ]),
      section("dock-story", "Soft capture at the ring", "docking-controls", [
        text("Mara: closing speed is v_CS = v_CG − v_SG. The station’s inertial velocity is an input. If you allow collision, contact is a perfectly inelastic stick. The light means they share v_CM. The center of mass never jumped."),
        action("Set the station velocity yourself. Arm Allow collision. Play through the ring."),
        predict("pred-s-dock", "After the light comes on, how do the craft’s velocity, the station’s velocity, and v_CM compare?"),
        compare("pred-s-dock", "All three match. The capture light is on. v_CM is the same as before contact."),
        explain("Elias: high closing speed is the same algebra with a larger v_CS. The light is not a new force. It is the docked state."),
      ]),
    ],
  },
};
