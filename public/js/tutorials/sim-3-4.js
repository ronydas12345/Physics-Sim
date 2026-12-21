import {
  action,
  choice,
  compare,
  explain,
  hint,
  howToUse,
  observe,
  predict,
  section,
  text,
} from "./helpers.js";

export const tutorials = {
  howToUseLab: howToUse(
    "This lab conserves energy: KE + Ug + Us + Eth is the total. Coaster Crest, Spacesuit Swing, and Orbital Carrier Catapult are visual reskins of the same identities. Friction and damping fill Eth; they do not destroy joules.",
    [
      section("scene", "Read the scene", "axis-canvas", [
        text("The object, track, cable, or spring follow the live solver. Height, speed, and energy tags are not captions — they are the current state."),
      ]),
      section("models", "Choose a scenario", "scenario-selector", [
        text("Coaster Crest trades Ug and KE along a track. Spacesuit Swing swings Ug ↔ KE. Orbital Carrier Catapult stores Us in the shuttle stroke and can dump KE into Eth."),
        action("Open Coaster Crest, then Spacesuit Swing, then Orbital Carrier Catapult."),
      ]),
      section("mass", "Set mass, g, and duration", "mass-control", [
        text("Mass scales KE and Ug. g is the environment’s gravity. Duration is how long Play will run."),
      ]),
      section("height", "Coaster starting height", "height-control", [
        text("Start h and curvature set the track. μk in the mass row heats the track: frictionless returns to the same height."),
        predict("pred-mu-howto", "If μk is zero, should the other-side apex match the start height?"),
      ]),
      section("pendulum", "Pendulum length and angle", "length-control", [
        text("Cable length and release angle set the swing. Damping raises Eth. Zero damping keeps Eth at 0."),
      ]),
      section("spring", "Sled spring and compression", "spring-constant-control", [
        text("k and x₀ store Us = ½kx² in the catapult stroke. Ice launch keeps μk = 0. Arrestor bed converts KE into Eth along the deck."),
      ]),
      section("meter", "Read the joule inspector", "energy-meter", [
        text("The stacked bar and the numbers are the same KE, Ug, Us, Eth, and E_total the solver just computed."),
      ]),
      section("equation", "Watch the live equation", "equation-display", [
        text("E_total = KE + Ug + Us + Eth substitutes the current joules. The conservation indicator watches drift from E₀."),
      ]),
      section("graphs", "Graphs and trials", "graph-panel", [
        text("Energy vs time shows the trade. E_mech and Eth show dissipation. Record trials, then turn on Show exact identity."),
      ]),
      section("playback", "Play, pause, and reset", "playback-controls", [
        text("Play releases the object. Pause freezes the state. Reset restores the current sliders. Record stores a trial."),
      ]),
    ],
  ),
  guidedLab: {
    title: "Guided Lab",
    jumps: [
      { sectionId: "crest", label: "Frictionless crest" },
      { sectionId: "rough", label: "Rough track" },
      { sectionId: "swing", label: "Pendulum" },
      { sectionId: "launch", label: "Spring launch" },
      { sectionId: "arrestor", label: "Arrestor bed" },
      { sectionId: "books", label: "The books" },
    ],
    sections: [
      section("crest", "Experiment 1 — frictionless crest", "scenario-selector", [
        text("Mechanical energy should return as height on the far side."),
        action("Open Coaster Crest and Frictionless crest. Confirm μk = 0."),
        predict("pred-apex", "If the cart starts at 6 m with μk = 0, about how high should the far-side apex be?"),
      ]),
      section("crest-run", "Watch Ug become KE", "height-control", [
        action("Play a full run. Pause near the bottom, then again near the far apex."),
        observe("obs-apex", "What happened to Ug at the bottom, and did the far-side height match the start?"),
        compare("pred-apex", "About 6 m. Ug became KE and then Ug again."),
        explain("With μk = 0 there is no Eth. E_total is E_mech, so the cart must climb back to the same height."),
        choice("chk-frictionless", "On a frictionless track the far-side apex matches the start because", [
          { id: "emech", label: "E_mech is conserved, so Ug can return" },
          { id: "force", label: "A hidden upward force restores the height" },
          { id: "lost", label: "Energy is destroyed at the bottom and magically replaced" },
        ]),
      ]),
      section("rough", "Experiment 2 — rough track", "mu-control", [
        action("Open Rough track, or set μk = 0.12, then Play."),
        predict("pred-eth", "Should Eth stay 0, or should it rise as the cart travels?"),
        observe("obs-eth", "Did the far-side apex fall short, and did Eth grow?"),
        compare("pred-eth", "Eth rises. Mechanical energy is smaller; the total still adds up."),
        explain("Kinetic friction does negative mechanical work. That missing energy is Eth, not a hole in conservation."),
        choice("chk-eth", "Nonzero μk caps the apex because", [
          { id: "eth", label: "Some E_mech became Eth = fk d" },
          { id: "g", label: "g secretly increased on the way up" },
          { id: "destroy", label: "Energy was destroyed, so E_total fell" },
        ]),
      ]),
      section("swing", "Experiment 3 — gantry pendulum", "length-control", [
        action("Open Spacesuit Swing and Undamped swing. Play, then try Damped swing."),
        predict("pred-damp", "With damping = 0, should Eth stay 0 for the whole swing?"),
        observe("obs-damp", "Compare Eth on the undamped run with the damped run."),
        compare("pred-damp", "Undamped Eth stays 0. Damping fills Eth and shrinks the arc."),
        explain("h = L(1 − cosθ). At the bottom Ug is smallest and KE is largest. Damping is a nonconservative drain into Eth."),
        hint("Zero damping is the control. Turn damping on only after you have seen a clean Ug ↔ KE trade."),
      ]),
      section("launch", "Experiment 4 — ice launch", "spring-constant-control", [
        action("Open Orbital Carrier Catapult and Ice launch. Confirm μk = 0. Play through the catapult stroke."),
        predict("pred-us", "When the spring reaches x = 0 on ice, what should Us have become?"),
        observe("obs-us", "Read Us and KE just after the jet leaves the shuttle."),
        compare("pred-us", "Us became KE. Eth stayed near 0."),
        explain("Us = ½kx² while compressed. On ice there is no fk, so that stored energy is the launch KE."),
        choice("chk-us", "Us → KE on ice because", [
          { id: "hooke", label: "The spring does work until x = 0, and μk = 0 so Eth stays 0" },
          { id: "mass", label: "Mass cancels, so energy does not depend on k" },
          { id: "heat", label: "The spring always dumps energy as heat" },
        ]),
      ]),
      section("arrestor", "Experiment 5 — arrestor bed", "displacement-control", [
        action("Open Arrestor bed (μk > 0) and Play until the sled stops."),
        predict("pred-stop", "Should the sled travel forever, or should KE become Eth over a finite distance?"),
        observe("obs-stop", "When v ≈ 0, how do Us, KE, and Eth compare to the original Us?"),
        compare("pred-stop", "It stops. ΔEth = fk d accounts for the launch energy."),
        explain("After x = 0 the spring is out of the problem. Remaining KE is removed by kinetic friction: Eth = μk mg d."),
      ]),
      section("books", "The conservation indicator", "physics-readouts", [
        action("Toggle the pie chart if you want a second view of the same four energies. Record a frictionless trial and a dissipative trial."),
        observe("obs-total", "Did E_total stay near E₀ on both runs, even when E_mech fell?"),
        explain("The indicator watches KE + Ug + Us + Eth. If mechanical energy fell, look at Eth before you claim energy was destroyed."),
        choice("chk-total", "E_total is constant because", [
          { id: "sum", label: "Eth is included, so dissipated energy still counts" },
          { id: "ignore", label: "We ignore friction in every model" },
          { id: "approx", label: "The animation fakes a constant total with a caption" },
        ]),
      ]),
    ],
  },
};
