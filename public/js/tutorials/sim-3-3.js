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
    "This lab stores energy in two held configurations: a mass at height h, and a spring displaced from equilibrium. Ug = mg(h − href). Us = ½kx². Potential energy is a scalar, so it never appears as a force arrow.",
    [
      section("envs", "Choose an environment", "environment-selector", [
        text("Gravitational is an object on a platform or incline. Elastic is a mass on a horizontal spring. Compare systems puts both on screen so you can match stored energy."),
        action("Open Gravitational, then Elastic, then Compare systems."),
      ]),
      section("gravity-vars", "Set mass, height, g, and the zero", "height-control", [
        text("Mass, height, and g are independent. The h = 0 control is the reference height, not the floor. Ug uses the difference h − href."),
        predict("pred-href-howto", "If you raise the h = 0 line without moving the object, should Ug increase, decrease, or stay the same?"),
      ]),
      section("setup", "Platform or incline", "gravity-config", [
        text("Both setups use the same vertical height in Ug = mgh. The incline only changes the force diagram, not the formula."),
      ]),
      section("spring-vars", "Set k, x, and the attached mass", "spring-constant-control", [
        text("x is measured from the dashed equilibrium line. Positive is extension, negative is compression. Mass does not enter Us."),
        action("Switch to Elastic and try x = +0.50 m, then x = −0.50 m."),
      ]),
      section("meter", "Read the energy meter", "energy-meter", [
        text("The meter and the equation panel substitute the current numbers. Units are joules. A negative Ug means the object is below your chosen zero."),
      ]),
      section("equation", "Watch the live equation", "equation-display", [
        text("Every slider rewrite is substituted immediately. Compare the algebraic form with the numbers before you record a trial."),
      ]),
      section("landscape", "Read the energy landscape", "energy-landscape", [
        text("Gravity is a straight line versus height. A spring is a parabola versus displacement, with its minimum at x = 0. The marker is the current configuration."),
        explain("Play scans that landscape. The object is still held; this is not free fall and not oscillation."),
      ]),
      section("fbd", "Classic / FBD view", "fbd", [
        text("Force vectors show Fg, N, and Fs. They update with mass, g, k, and x. Potential energy is not a force, so it is never drawn as an arrow."),
      ]),
      section("graphs", "Record trials", "graph-panel", [
        text("Investigations lock one relationship: mass vs Ug, height vs Ug, x vs Us, k vs Us, or matching the two systems. Record, then turn on Show exact identity."),
      ]),
      section("playback", "Play, pause, and reset", "playback-controls", [
        text("Play moves the configuration along the landscape so you can watch U change. Reset restores the current numbers. Record stores a trial."),
      ]),
    ],
  ),
  guidedLab: {
    title: "Guided Lab",
    jumps: [
      { sectionId: "exp1", label: "Mass vs Ug" },
      { sectionId: "exp1b", label: "Slope" },
      { sectionId: "exp2", label: "Height vs Ug" },
      { sectionId: "exp2b", label: "Reference" },
      { sectionId: "exp3", label: "Spring x" },
      { sectionId: "exp3b", label: "Double x" },
      { sectionId: "exp4", label: "Spring k" },
      { sectionId: "exp5", label: "Compare" },
      { sectionId: "scalar", label: "Scalar vs force" },
      { sectionId: "final", label: "Explain" },
    ],
    sections: [
      section("exp1", "Experiment 1 — mass at fixed height", "[data-experiment=\"mass-ug\"]", [
        text("Keep height, g, and the reference fixed. Only mass should change."),
        action("Open 1 · Mass vs Ug. Confirm h = 5 m and href = 0."),
        predict("pred-mass-dir", "If you increase mass at this height, what should happen to Ug?"),
        predict("pred-mass-shape", "Is Ug vs m a line, a parabola, or a horizontal line?"),
      ]),
      section("exp1b", "Observe the linear mass relationship", "mass-control", [
        action("Set m = 1 kg, record; m = 2 kg, record; m = 4 kg, record."),
        observe("obs-mass", "What Ug values did you get, and how did they scale with mass?"),
        compare("pred-mass-dir", "Ug increased in proportion to mass."),
        compare("pred-mass-shape", "A line through the origin with slope g h."),
        explain("Ug = mgh at href = 0. With h and g fixed, mass is the only variable, so the graph is linear. Doubling mass doubles stored energy."),
        choice("chk-mass", "At fixed h, doubling mass doubles Ug because", [
          { id: "linear", label: "Ug is proportional to m" },
          { id: "quad", label: "Ug depends on m²" },
          { id: "force", label: "The object’s weight arrow got longer, and that arrow is the energy" },
        ]),
      ]),
      section("exp2", "Experiment 2 — height at fixed mass", "[data-experiment=\"height-ug\"]", [
        text("Keep mass and g fixed. Change height, then move the reference."),
        action("Open 2 · Height vs Ug. m = 2 kg, g = 9.8 m/s²."),
        predict("pred-h-dir", "If you raise the object from 5 m to 10 m with href = 0, what happens to Ug?"),
        predict("pred-h-shape", "What shape should Ug vs h have?"),
      ]),
      section("exp2b", "Investigate the reference height", "reference-control", [
        action("Record h = 0, 5, and 10 m with href = 0. Then set href = 5 m and read Ug at h = 5 m and h = 10 m."),
        observe("obs-href", "What happened to Ug when you moved h = 0 up to 5 m without moving the object?"),
        compare("pred-h-dir", "Ug doubled from 98 J to 196 J."),
        compare("pred-h-shape", "A line. Slope is mg. The reference shifts the intercept."),
        explain("Ug = mg(h − href). Raising the object increases Ug. Raising the zero decreases Ug even if the object never moved. The physical height did not change; the bookkeeping did."),
        choice("chk-href", "An object sits at 8 m. You move h = 0 from the ground up to 8 m. Ug becomes", [
          { id: "zero", label: "0 J, because height is now measured from the object" },
          { id: "same", label: "The same as before, because the object did not move" },
          { id: "neg", label: "Negative, because the object is now below the new zero" },
        ]),
      ]),
      section("exp3", "Experiment 3 — spring displacement", "[data-experiment=\"spring-x\"]", [
        text("Keep k fixed. Change x, including both signs."),
        action("Open 3 · Spring x. k = 100 N/m."),
        predict("pred-even", "If Us is 8 J at x = +0.40 m, what is Us at x = −0.40 m?"),
        predict("pred-quad", "If you double x from 0.40 m to 0.80 m, does Us double or quadruple?"),
      ]),
      section("exp3b", "Compression, extension, and x²", "displacement-control", [
        action("Set x = +0.40 m, record. Set x = −0.40 m, record. Set x = +0.80 m, record."),
        observe("obs-x", "Compare the three Us values. Did the signs of x matter? Did doubling x quadruple Us?"),
        compare("pred-even", "Also 8 J. Us depends on x²."),
        compare("pred-quad", "It quadruples. ½k(2x)² = 4 × ½kx²."),
        explain("Displacement is from equilibrium. The spring force reverses with the sign of x, but stored energy does not. Energy is a scalar."),
        choice("chk-x", "Why does doubling displacement quadruple Us?", [
          { id: "x2", label: "Us = ½kx², so x → 2x sends x² → 4x²" },
          { id: "k2", label: "The spring constant secretly doubles when you pull farther" },
          { id: "lin", label: "Energy is always linear in whatever you change" },
        ]),
      ]),
      section("exp4", "Experiment 4 — spring constant", "[data-experiment=\"spring-k\"]", [
        text("Keep displacement fixed. Change k."),
        action("Open 4 · Spring k. Leave x at 0.40 m. Try k = 50, 100, and 200 N/m."),
        predict("pred-k", "If you double k at fixed x, what happens to Us?"),
        observe("obs-k", "Record the three k values. How did Us scale?"),
        compare("pred-k", "Us doubles. Us is linear in k at fixed x."),
        explain("Us = ½kx². With x fixed, k is the remaining factor. A stiffer spring stores more energy at the same stretch."),
        choice("chk-k", "At x = 0.50 m, raising k from 100 N/m to 200 N/m", [
          { id: "double", label: "Doubles Us from 12.5 J to 25 J" },
          { id: "quad", label: "Quadruples Us because energy is always quadratic" },
          { id: "same", label: "Leaves Us unchanged because x did not change" },
        ]),
      ]),
      section("exp5", "Experiment 5 — matching the two systems", "[data-experiment=\"compare\"]", [
        text("Gravitational and elastic potential energy are different formulas that can still equal the same number of joules."),
        action("Open 5 · Compare. Default: m = 2 kg, h = 5 m, k = 200 N/m, x = 0.70 m."),
        predict("pred-match", "Without calculating, which stored energy looks larger, Ug or Us?"),
        action("Adjust height or displacement until the status reads ENERGIES MATCH."),
        observe("obs-match", "What (m, h) and (k, x) pair did you find that stores the same energy?"),
        explain("Ug = 2 × 9.8 × 5 = 98 J. Us = ½(200)(0.70)² = 49 J at the default. One way to match is x ≈ 0.99 m at k = 200 N/m, or h = 2.5 m at the original x. Many configurations work."),
        choice("chk-match", "Equal potential energy means", [
          { id: "joules", label: "The two systems store the same number of joules, not that m = k or h = x" },
          { id: "samevar", label: "Mass must equal k and height must equal x" },
          { id: "force", label: "Fg and Fs have the same magnitude" },
        ]),
      ]),
      section("scalar", "Forces versus energy", "fbd", [
        text("Turn force vectors on. Change mass, then change k."),
        observe("obs-fbd", "Which arrows changed? Did any arrow represent Ug or Us?"),
        explain("Fg and N scale with weight. Fs scales with kx. None of those arrows is potential energy. U lives in the meter and on the landscape graph."),
        choice("chk-scalar", "Potential energy should be drawn on the FBD as", [
          { id: "never", label: "Nothing. Energy is not a force." },
          { id: "up", label: "An upward arrow labeled Ug" },
          { id: "along", label: "An arrow along the spring labeled Us" },
        ]),
      ]),
      section("final", "Put the relations in words", "equation-display", [
        predict("pred-final", "In one or two sentences, how is gravitational potential energy different from elastic potential energy, and when can they still be equal?"),
        hint("One is linear in height measured from a chosen zero. The other is quadratic in displacement from equilibrium. Both are scalars in joules."),
        explain("You can trade mass against height, or k against x, and still store the same energy. Releasing the object is a later lab: conservation of energy."),
      ]),
    ],
  },
};
