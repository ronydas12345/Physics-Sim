/**
 * Annotated derivations for Theory cards that are not starting identities.
 * Variable spans reuse S so the expander matches the formula colors.
 */

import { S, derive } from "./theory-visuals.js";

export const DERIVES = {
  distanceDisplacement: derive(
    "Distance and displacement are built from the same list of positions. Distance refuses to let steps cancel; displacement keeps the sign, so outbound and return can wipe each other out.",
    [
      {
        eq: `${S.dx()}<sub>i</sub> = ${S.x()}<sub>i</sub> − ${S.x()}<sub>i−1</sub>`,
        note: "Each step is just the change in position. The sign of Δx_i is the direction of that step on your chosen axis.",
      },
      {
        eq: `${S.dx()} = ${S.x()}<sub>f</sub> − ${S.x()}<sub>i</sub> = Σ ${S.dx()}<sub>i</sub>`,
        note: "Displacement is the net shortcut. Adding signed steps is the same as jumping from the first position to the last.",
      },
      {
        eq: `${S.d()} = Σ |${S.dx()}<sub>i</sub>|`,
        note: "Distance adds the length of every step. Absolute value throws the sign away, so a return trip still counts as extra meters of path.",
      },
    ],
  ),

  dGeDx: derive(
    "A signed sum cannot beat the sum of sizes. That is why the point on a D-vs-Δx plot always sits on or above the V.",
    [
      {
        eq: `|Σ ${S.dx()}<sub>i</sub>| ≤ Σ |${S.dx()}<sub>i</sub>|`,
        note: "Triangle inequality: opposite signs cancel in the left-hand sum and never cancel on the right.",
      },
      {
        eq: `|${S.dx()}| = |Σ ${S.dx()}<sub>i</sub>|`,
        note: "The left side is the size of the net shortcut — displacement’s magnitude.",
      },
      {
        eq: `${S.d()} = Σ |${S.dx()}<sub>i</sub>|`,
        note: "The right side is the whole path. Equality holds only when every step points the same way.",
      },
    ],
  ),

  vEqualsV0At: derive(
    "If acceleration does not change, velocity is a straight-line function of time. The formula is the definition of constant a, solved for v.",
    [
      {
        eq: `${S.a()} = (${S.v()} − ${S.v("v₀")}) / ${S.t()}`,
        note: "Acceleration is the change in velocity per elapsed time. Constant a means this ratio is the same for any interval that starts at t = 0.",
      },
      {
        eq: `${S.v()} − ${S.v("v₀")} = ${S.a()} ${S.t()}`,
        note: "Multiply both sides by t. You may pull a out of the interval only because it is not changing.",
      },
      {
        eq: `${S.v()} = ${S.v("v₀")} + ${S.a()} ${S.t()}`,
        note: "Add v₀. This is the equation of a straight line on a v-vs-t graph: intercept v₀, slope a.",
      },
    ],
  ),

  xFromVtArea: derive(
    "Position is the accumulated area under v vs. t. For constant a the graph is a trapezoid: a rectangle from the starting velocity plus a triangle from the change.",
    [
      {
        eq: `${S.v()}(${S.t()}) = ${S.v("v₀")} + ${S.a()} ${S.t()}`,
        note: "Start from constant-a velocity. The v-vs-t graph is a straight line.",
      },
      {
        eq: `${S.dx()} = area = ${S.v("v₀")}${S.t()} + ½ (${S.a()}${S.t()})${S.t()}`,
        note: "Rectangle of height v₀ plus triangle of height a t. Area under v is displacement because v = dx/dt.",
      },
      {
        eq: `${S.x()} = ${S.x("x₀")} + ${S.v("v₀")}${S.t()} + ½ ${S.a()}${S.t()}²`,
        note: "Add the starting position. The t² term is the extra distance (or the shortfall) from speeding up (or slowing down).",
      },
    ],
  ),

  motionSpacing: derive(
    "A motion diagram is a clock with a fixed tick. The gap between dots is how far the object moved during one equal interval, so it is a picture of speed.",
    [
      {
        eq: `${S.dx()} = ${S.v()} ${S.t("Δt")} &nbsp; (one tick)`,
        note: "In one frame, displacement is velocity times the time between dots. The lab uses a fixed Δt, usually 0.50 s.",
      },
      {
        eq: `spacing = |${S.dx()}| = |${S.v()}| ${S.t("Δt")}`,
        note: "The drawn gap is a length, so it tracks speed, not signed velocity. Wider gaps mean faster motion in that interval.",
      },
      {
        eq: `spacing ∝ ${S.v("speed")} &nbsp; when ${S.t("Δt")} is fixed`,
        note: "Because every tick lasts the same time, comparing gaps is comparing speeds. Unequal Δt would make this comparison unfair.",
      },
    ],
  ),

  slopesAndArea: derive(
    "x(t), v(t), and a(t) are not three independent stories. Slope reads a rate of change; area undoes that rate and recovers the original quantity.",
    [
      {
        eq: `${S.v()} = ${S.dx()} / ${S.t("Δt")}`,
        note: "Velocity is how position changes with time — the slope of x vs. t. On a curve, a small Δt gives the tangent (instantaneous v).",
      },
      {
        eq: `${S.a()} = ${S.v("Δv")} / ${S.t("Δt")}`,
        note: "Acceleration is how velocity changes with time — the slope of v vs. t. Constant slope means constant a.",
      },
      {
        eq: `${S.dx()} = area under ${S.v()}(${S.t()})`,
        note: "Area undoes slope. Adding v Δt strips recovers the net change in x, including negative area when v is negative.",
      },
    ],
  ),

  galileanWalkway: derive(
    "Relative velocity is a comparison of two motions. Adding a walk on a belt to the belt’s motion relative to the floor is how the passenger moves relative to the floor.",
    [
      {
        eq: `${S.v("v")}<sub>PG</sub> ≡ how ${S.x("P")} moves as seen from ${S.x("G")}`,
        note: "Write the observer in the subscript. P = passenger, W = walkway, G = ground. The last letter is who is treated as still.",
      },
      {
        eq: `${S.x("P")} vs ${S.x("G")} = (${S.x("P")} vs ${S.x("W")}) + (${S.x("W")} vs ${S.x("G")})`,
        note: "The walkway is the middle frame. In a time Δt the passenger’s ground displacement is the walking displacement plus the belt’s displacement.",
      },
      {
        eq: `${S.v("v")}<sub>PG</sub> = ${S.v("v")}<sub>PW</sub> + ${S.a("v")}<sub>WG</sub>`,
        note: "Divide by Δt. This Galilean sum is for inertial frames at everyday speeds — it is not a new force law.",
      },
    ],
  ),

  riverTriangle: derive(
    "The same addition as the walkway, drawn as a vector triangle. The current is a middle frame: water relative to shore.",
    [
      {
        eq: `${S.v("v")}<sub>BS</sub> = displacement of boat vs shore / ${S.t("Δt")}`,
        note: "Shore is the observer you usually care about: where the boat actually goes.",
      },
      {
        eq: `${S.v("v")}<sub>BW</sub> + ${S.a("v")}<sub>WS</sub> = ${S.v("v")}<sub>BS</sub>`,
        note: "Tip-to-tail: point the boat-through-water vector, then add the water’s drift. Their resultant is the path vs shore.",
      },
      {
        eq: `heading ≠ course when ${S.a("v")}<sub>WS</sub> ≠ 0`,
        note: "The boat’s nose can point upstream while the path vs shore is still across. The formula already contains that mismatch.",
      },
    ],
  ),

  dockingRel: derive(
    "Closing speed is a difference of two inertial velocities. Subtracting puts you in the station’s frame without changing any physics.",
    [
      {
        eq: `${S.v("v")}<sub>CG</sub> = craft vs inertial grid`,
        note: "G is an inertial background. Both craft and station already have velocities in that grid.",
      },
      {
        eq: `${S.v("v")}<sub>CS</sub> = ${S.v("v")}<sub>CG</sub> − ${S.a("v")}<sub>SG</sub>`,
        note: "Object vs observer is object-vs-grid minus observer-vs-grid. The minus sign is the same Galilean relation as v_PG = v_PW + v_WG, rearranged.",
      },
      {
        eq: `safe capture when |${S.v("v")}<sub>CS</sub>| is small`,
        note: "The lab’s 1.0 m/s limit is a statement about this relative speed, not about either inertial number by itself.",
      },
    ],
  ),

  sameVTwoFrames: derive(
    "Every velocity in a new inertial frame is the old velocity minus the observer’s velocity. Accelerations (and time intervals) stay the same.",
    [
      {
        eq: `${S.v("v")}<sub>i,O</sub> = ${S.v("v")}<sub>i</sub> − ${S.v("v")}<sub>O</sub>`,
        note: "Subtract the observer’s ground velocity from each object’s ground velocity. That is the definition of “as seen by O.”",
      },
      {
        eq: `${S.a("a")}<sub>i,O</sub> = ${S.a("a")}<sub>i</sub>`,
        note: "If O moves at constant velocity, d(v_O)/dt = 0, so accelerations are frame-invariant. That is why F = ma can be used in any inertial frame.",
      },
      {
        eq: `same event, different ${S.v("v")} numbers`,
        note: "The walkway frame can make the belt’s velocity zero. The passenger’s walking velocity is then the whole story — not because the walk changed.",
      },
    ],
  ),

  centerOfMass: derive(
    "The center of mass is the mass-weighted average position. Heavier pieces pull the average toward themselves the same way a weighted grade pulls a mean.",
    [
      {
        eq: `${S.x("x")}<sub>CM</sub> = (${S.m()}<sub>A</sub> ${S.x()}<sub>A</sub> + ${S.m()}<sub>B</sub> ${S.x()}<sub>B</sub>) / (${S.m()}<sub>A</sub> + ${S.m()}<sub>B</sub>)`,
        note: "Two-body version. Each position is multiplied by its mass so a 2 kg object at +1 m counts twice a 1 kg object at +1 m.",
      },
      {
        eq: `${S.x("x")}<sub>CM</sub> = Σ ${S.m()}<sub>i</sub> ${S.x()}<sub>i</sub> / Σ ${S.m()}<sub>i</sub>`,
        note: "The same average for any number of pieces. The denominator is the system mass M.",
      },
      {
        eq: `if ${S.m()}<sub>B</sub> ≫ ${S.m()}<sub>A</sub>, then ${S.x("x")}<sub>CM</sub> → ${S.x()}<sub>B</sub>`,
        note: "A much heavier B pins the diamond near B. Internal rearrangements that keep the weights the same leave x_CM put.",
      },
    ],
  ),

  fextMacm: derive(
    "Newton’s second law for a system is the second law for the center of mass. Internal pairs cancel before they can move the diamond.",
    [
      {
        eq: `Σ ${S.f("F")}<sub>on i</sub> = ${S.m()}<sub>i</sub> ${S.a()}<sub>i</sub> &nbsp; (each piece)`,
        note: "Write F = ma for every object in the system, including forces from other objects in the system.",
      },
      {
        eq: `Σ ${S.f("F")}<sub>int</sub> + Σ ${S.f("F")}<sub>ext</sub> = Σ ${S.m()}<sub>i</sub> ${S.a()}<sub>i</sub>`,
        note: "Split the forces. Internal pairs are equal-and-opposite by the third law, so Σ F_int = 0.",
      },
      {
        eq: `${S.f("F")}<sub>ext</sub> = ${S.m("M")} ${S.a("a")}<sub>CM</sub>`,
        note: "The mass-weighted acceleration of the pieces is exactly a_CM. Only leftover external force moves the system as a whole.",
      },
    ],
  ),

  equalFUnequalA: derive(
    "A third-law pair is equal force, not equal acceleration. Each object still uses its own mass in F = ma.",
    [
      {
        eq: `${S.f("F")}<sub>A on B</sub> = − ${S.v("F")}<sub>B on A</sub> = ${S.f("F")}`,
        note: "The interaction is one number F with opposite directions. That is the third law, used as a starting identity here.",
      },
      {
        eq: `${S.a()}<sub>B</sub> = ${S.f("F")} / ${S.m()}<sub>B</sub>, &nbsp; ${S.a()}<sub>A</sub> = ${S.f("F")} / ${S.m()}<sub>A</sub>`,
        note: "Each object’s acceleration uses only the force on that object and that object’s mass.",
      },
      {
        eq: `${S.a()}<sub>A</sub> / ${S.a()}<sub>B</sub> = ${S.m()}<sub>B</sub> / ${S.m()}<sub>A</sub>`,
        note: "The lighter object accelerates more. Equal force never implied equal motion.",
      },
    ],
  ),

  firstLawChain: derive(
    "The first law is the second law at zero leftover force. Constant velocity (including rest) is what remains when a = 0.",
    [
      {
        eq: `${S.a()} = ${S.f("F")}<sub>net</sub> / ${S.m()}`,
        note: "Start from the second law. Mass is not zero, so a and F_net are zero together.",
      },
      {
        eq: `Σ${S.f("F")} = 0 ⇒ ${S.a()} = 0`,
        note: "No leftover force means velocity is not changing. Large forces that cancel still count as F_net = 0.",
      },
      {
        eq: `${S.v()}(${S.t()}) = ${S.v("v₀")} + 0 · ${S.t()} = ${S.v("v₀")}`,
        note: "Integrate constant a = 0. The object keeps whatever velocity it already had — including v₀ = 0 (sitting still).",
      },
    ],
  ),

  gFromGravity: derive(
    "The apple and Earth share one gravitational force. Surface g is that force per kilogram of the apple, which is why g falls as 1/r².",
    [
      {
        eq: `${S.f("F")}<sub>g</sub> = G ${S.m("M")} ${S.m("m")} / ${S.r()}²`,
        note: "Newton’s law of gravitation. M is the source (Earth), m is the test mass (apple). The pair is equal and opposite.",
      },
      {
        eq: `${S.a()}<sub>apple</sub> = ${S.f("F")}<sub>g</sub> / ${S.m("m")} = G ${S.m("M")} / ${S.r()}²`,
        note: "Cancel m. The apple’s acceleration does not depend on the apple’s mass — that leftover is g.",
      },
      {
        eq: `${S.a()}<sub>Earth</sub> = ${S.f("F")}<sub>g</sub> / ${S.m("M")} ≪ ${S.g()}`,
        note: "Same force, huge M, tiny acceleration. Equal F_g never meant equal a.",
      },
    ],
  ),

  staticKinetic: derive(
    "Static friction is a matching force with a ceiling. Kinetic friction is a size, not a match, once sliding has started.",
    [
      {
        eq: `${S.f("F")}<sub>net,x</sub> = ${S.f("F")}<sub>app</sub> − ${S.v("f")}<sub>s</sub> = 0 &nbsp; (stuck)`,
        note: "While the block does not slide, a_x = 0, so static friction equals the push. It is not “μ N” yet — it is whatever it takes, up to a max.",
      },
      {
        eq: `${S.v("f")}<sub>s,max</sub> = ${S.mu("μ")}<sub>s</sub> ${S.n()}`,
        note: "The ceiling is proportional to how hard the surfaces press. μ_s is a property of the pair of materials, not a force.",
      },
      {
        eq: `${S.a("f")}<sub>k</sub> = ${S.mu("μ")}<sub>k</sub> ${S.n()} &nbsp; (sliding)`,
        note: "Once sliding starts, friction no longer tracks F_app. Kinetic friction has a roughly constant size, usually less than the old maximum.",
      },
    ],
  ),

  fnetAppFriction: derive(
    "Horizontal leftover force is still what Newton’s second law uses. Friction is one term in that sum, not a replacement for ma.",
    [
      {
        eq: `Σ ${S.f("F")}<sub>x</sub> = ${S.f("F")}<sub>app</sub> − ${S.a("f")}`,
        note: "Choose + along the push. Friction opposes the impending or actual slide, so it enters with a minus.",
      },
      {
        eq: `${S.f("F")}<sub>net</sub> = ${S.m()} ${S.a()}`,
        note: "The second law does not care whether the leftover came from a push, friction, or both.",
      },
      {
        eq: `${S.a()} = (${S.f("F")}<sub>app</sub> − ${S.a("f")}<sub>k</sub>) / ${S.m()} &nbsp; (sliding)`,
        note: "While stuck, the leftover is zero so a = 0. While sliding, f is f_k and a follows this line vs F_app.",
      },
    ],
  ),

  periodSpring: derive(
    "An ideal spring makes acceleration proportional to −x. That is simple harmonic motion, whose period depends on k and m but not on amplitude.",
    [
      {
        eq: `${S.f("F")}<sub>s</sub> = −${S.k("k")} ${S.x()} = ${S.m()} ${S.a()}`,
        note: "Hooke’s law plus Newton’s second law. The minus says the force (and a) always point toward x = 0.",
      },
      {
        eq: `${S.a()} = −(${S.k("k")} / ${S.m()}) ${S.x()} = −ω² ${S.x()}`,
        note: "SHM is defined by a = −ω² x. Matching coefficients gives ω² = k/m.",
      },
      {
        eq: `${S.t("T")} = 2π / ω = 2π √(${S.m()} / ${S.k("k")})`,
        note: "Period is one full cycle of the sinusoid. Larger m is more sluggish; larger k snaps back faster. Amplitude cancels.",
      },
    ],
  ),

  centripetalA: derive(
    "Uniform circular motion keeps speed while the direction of v keeps turning. That turning is an acceleration of size v²/r toward the center.",
    [
      {
        eq: `|Δ${S.v()}| / ${S.v()} = Δs / ${S.r()}`,
        note: "In a short time the velocity vector and the position vector sweep the same small angle. Similar triangles relate |Δv| to the arc Δs.",
      },
      {
        eq: `|Δ${S.v()}| = ${S.v()} (Δs / ${S.r()})`,
        note: "Solve for the change in velocity. Δs is how far the object traveled along the circle.",
      },
      {
        eq: `${S.a("a")}<sub>c</sub> = |Δ${S.v()}| / ${S.t("Δt")} = ${S.v()}² / ${S.r()}`,
        note: "Divide by Δt and use v = Δs/Δt. The direction of Δv is toward the center, so a_c is centripetal.",
      },
    ],
  ),

  centripetalF: derive(
    "Centripetal acceleration is still a. The inward leftover force is m v²/r — supplied by tension, gravity, friction, or a combination, never by a separate “centripetal force” species.",
    [
      {
        eq: `${S.a("a")}<sub>c</sub> = ${S.v()}² / ${S.r()}`,
        note: "Geometry of turning at speed v on a circle of radius r. Mass has not entered yet.",
      },
      {
        eq: `${S.f("F")}<sub>net,inward</sub> = ${S.m()} ${S.a("a")}<sub>c</sub>`,
        note: "Newton’s second law. Whatever real forces you drew on the FBD, their inward leftover must equal this.",
      },
      {
        eq: `${S.f("F")}<sub>net,inward</sub> = ${S.m()} ${S.v()}² / ${S.r()}`,
        note: "Substitute a_c. Doubling v quadruples the required leftover force; mass scales the force, not a_c.",
      },
    ],
  ),

  workEnergy: derive(
    "Net work is the leftover energy transfer along the displacement. For a constant net force it is exactly the change in ½mv².",
    [
      {
        eq: `${S.w("W")}<sub>net</sub> = ${S.f("F")}<sub>net</sub> ${S.d("d")} = ${S.m()} ${S.a()} ${S.dx()}`,
        note: "Along a straight line with constant F_net, work is F_net times displacement. Replace F_net with ma.",
      },
      {
        eq: `${S.v()}² = ${S.v("v₀")}² + 2 ${S.a()} ${S.dx()}`,
        note: "Constant-a kinematics, solved for a Δx. This identity is what lets you eliminate a and Δx together.",
      },
      {
        eq: `${S.w("W")}<sub>net</sub> = ½ ${S.m()} ${S.v()}² − ½ ${S.m()} ${S.v("v₀")}² = Δ${S.k()}`,
        note: "Substitute a Δx. Kinetic energy is the name of ½mv² so that this statement reads W_net = ΔK.",
      },
    ],
  ),

  workIntegral: derive(
    "When F_x changes with x, one F times the whole trip is the wrong area. Slice the path, add F_x Δx, and the sum becomes the integral.",
    [
      {
        eq: `Δ${S.w()} ≈ ${S.f("F")}<sub>x</sub>(${S.x()}) Δ${S.x()}`,
        note: "On a tiny interval F_x is almost constant, so the ordinary W = F d formula is legal again. The sign of F_x is the sign of that slice of work.",
      },
      {
        eq: `${S.w()} ≈ Σ ${S.f("F")}<sub>x</sub> Δ${S.x()}`,
        note: "Add the slices. Graphically this is Riemann-sum area under F_x vs. x — above the axis positive, below negative.",
      },
      {
        eq: `${S.w()} = ∫ ${S.f("F")}<sub>x</sub>(${S.x()}) d${S.x()}`,
        note: "The continuous limit of that sum. You still only integrate the component along the path.",
      },
    ],
  ),

  signedAreaDk: derive(
    "Positive area speeds the object up; negative area slows it down. Their algebraic sum is still the work–energy theorem.",
    [
      {
        eq: `${S.w("W")}₊ = area where ${S.f("F")}<sub>x</sub> > 0`,
        note: "Force along the displacement adds kinetic energy. That region sits above the x-axis.",
      },
      {
        eq: `${S.a("W")}₋ = area where ${S.f("F")}<sub>x</sub> < 0`,
        note: "Force against the displacement removes kinetic energy. That region sits below the axis and enters with a minus.",
      },
      {
        eq: `${S.w("W")}<sub>net</sub> = ${S.w("W")}₊ + ${S.a("W")}₋ = Δ${S.k()}`,
        note: "Zero leftover area means ΔK = 0, not “the object is at rest.” It can still be moving with its original speed.",
      },
    ],
  ),

  ugMgh: derive(
    "Gravitational potential energy is the work you store by lifting against a constant mg. The zero of U is a choice of height, not a physical switch.",
    [
      {
        eq: `${S.w("W")}<sub>by you</sub> = ${S.f("F")}<sub>you</sub> Δ${S.x("h")} = ${S.m()} ${S.g()} (${S.x("h")} − ${S.x("h")}<sub>0</sub>)`,
        note: "Slow lift: you apply mg upward through a height change. That work is the energy stored in the gravitational configuration.",
      },
      {
        eq: `${S.u("U")}<sub>g</sub> ≡ ${S.m()} ${S.g()} (${S.x("h")} − ${S.x("h")}<sub>0</sub>)`,
        note: "Name that stored work U_g. Shifting h₀ adds a constant to every U_g; differences ΔU_g do not care about the constant.",
      },
      {
        eq: `Δ${S.u("U")}<sub>g</sub> = −${S.w("W")}<sub>by gravity</sub>`,
        note: "Gravity does negative work on the way up and positive work on the way down. Potential energy is how we keep that bookkeeping without tracking W_g every time.",
      },
    ],
  ),

  usHalfKx2: derive(
    "Elastic potential energy is the work you store by stretching or compressing an ideal spring. Because F_s grows with x, the area is a triangle, not a rectangle.",
    [
      {
        eq: `${S.f("F")}<sub>you</sub> = ${S.k("k")} ${S.x()}`,
        note: "To hold the spring at displacement x you match Hooke’s law. The force you apply is not constant — it rises as you pull.",
      },
      {
        eq: `${S.w("W")}<sub>by you</sub> = ∫₀ˣ ${S.k("k")} ${S.x()}′ d${S.x()}′ = ½ ${S.k("k")} ${S.x()}²`,
        note: "Area under a straight F-vs-x line from 0 to x is a triangle of height kx and base x. That area is the stored energy.",
      },
      {
        eq: `${S.u("U")}<sub>s</sub> = ½ ${S.k("k")} ${S.x()}²`,
        note: "Same value for +x and −x because x². The zero is required to be the unstretched equilibrium, unlike U_g.",
      },
    ],
  ),

  energyConservation: derive(
    "When only gravity and ideal springs act, kinetic and potential energy trade. Their sum is mechanical energy, and that total does not change.",
    [
      {
        eq: `${S.k()} = ½ ${S.m()} ${S.v()}²`,
        note: "Kinetic energy is never negative. It is largest where the object is fastest — the bottom of a drop or the release of a spring.",
      },
      {
        eq: `${S.u("U")}<sub>g</sub> = ${S.m()} ${S.g()} ${S.x("h")}, &nbsp; ${S.u("U")}<sub>s</sub> = ½ ${S.k("k")} ${S.x()}²`,
        note: "Gravitational energy uses height above a chosen zero. Elastic energy uses displacement from the unstretched length.",
      },
      {
        eq: `${S.k()} + ${S.u("U")}<sub>g</sub> + ${S.u("U")}<sub>s</sub> = E<sub>mech</sub> = constant`,
        note: "Frictionless track, undamped swing, ice launch: mechanical energy is the conserved total. Nonconservative work is the next story.",
      },
    ],
  ),

  ethFkD: derive(
    "Kinetic friction and damping do not delete joules. They convert mechanical energy into thermal energy, so the books still add up.",
    [
      {
        eq: `${S.w("W")}<sub>f</sub> = −${S.f("f")}<sub>k</sub> ${S.d("d")} = −${S.mu("μ")}<sub>k</sub> ${S.n()} ${S.d("d")}`,
        note: "Kinetic friction opposes the displacement, so this work is negative. That is energy leaving the mechanical accounts.",
      },
      {
        eq: `Δ${S.u("E")}<sub>th</sub> = ${S.f("f")}<sub>k</sub> ${S.d("d")}`,
        note: "Name the missing mechanical energy E_th. It accumulates; it is never allowed to go negative or to vanish from the total.",
      },
      {
        eq: `${S.k()} + ${S.u("U")} + ${S.u("E")}<sub>th</sub> = E<sub>total</sub> = constant`,
        note: "Including thermal energy restores conservation. A smaller apex or a damped swing is evidence of E_th, not of destroyed energy.",
      },
    ],
  ),

  projectileSplit: derive(
    "A launch velocity is one vector. Gravity has no horizontal component, so the x-motion is constant-v while the y-motion is constant-a.",
    [
      {
        eq: `${S.v("v")}<sub>x</sub> = ${S.v("v₀")} cos${S.th()}, &nbsp; ${S.v("v")}<sub>y0</sub> = ${S.v("v₀")} sin${S.th()}`,
        note: "Resolve the launch speed into components. θ is measured from the horizontal, so cosine is the adjacent (x) part.",
      },
      {
        eq: `${S.a("a")}<sub>x</sub> = 0, &nbsp; ${S.a("a")}<sub>y</sub> = −${S.g()}`,
        note: "No horizontal force (ignore air). Vertical leftover force is weight, so a_y is −g if +y is up.",
      },
      {
        eq: `${S.v("v")}<sub>x</sub> = constant, &nbsp; ${S.v("v")}<sub>y</sub> = ${S.v("v₀")} sin${S.th()} − ${S.g()}${S.t()}`,
        note: "Apply v = v₀ + at on each axis separately. The two motions share a clock t but never mix into one 2-D acceleration.",
      },
    ],
  ),

  projectileRange: derive(
    "On flat ground the projectile lands when y returns to zero. Range is the horizontal motion during that flight time. The double-angle identity is why 45° is the peak and why 30° and 60° match.",
    [
      {
        eq: `${S.x("y")}(${S.t()}) = (${S.v("v₀")} sin${S.th()})${S.t()} − ½ ${S.g()}${S.t()}² = 0`,
        note: "Landing on the launch height. Factor t: t = 0 is launch; the other root is the flight time.",
      },
      {
        eq: `${S.t("T")} = 2 ${S.v("v₀")} sin${S.th()} / ${S.g()}`,
        note: "Time to go up and come down. Larger v_y0 means a longer hang time.",
      },
      {
        eq: `${S.d("R")} = ${S.v("v")}<sub>x</sub> ${S.t("T")} = ${S.v("v₀")}² (2 sin${S.th()} cos${S.th()}) / ${S.g()}`,
        note: "Horizontal velocity never changes, so range is v_x times the flight time.",
      },
      {
        eq: `${S.d("R")} = ${S.v("v₀")}² sin(2${S.th()}) / ${S.g()}`,
        note: "Trig identity 2 sinθ cosθ = sin(2θ). sin(2θ) peaks at 45° and has the same value at 30° and 60°.",
      },
      {
        eq: `${S.k("H")} = (${S.v("v₀")} sin${S.th()})² / (2 ${S.g()})`,
        note: "At the peak v_y = 0. Use v² = v₀² + 2aΔy with a = −g, or take y(T/2). Height keeps rising toward 90°.",
      },
    ],
  ),
};
