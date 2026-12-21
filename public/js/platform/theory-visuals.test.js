import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  ANIMATION_IDS,
  derive,
  eqLines,
  eqVar,
  S,
  THEORY_GRAPHS,
  theoryDeriveMarkup,
  theoryPage,
  theoryVisual,
} from "./theory-visuals.js";
import { DERIVES } from "./theory-derives.js";

test("visual theory kit exposes looping concept animations", () => {
  assert.ok(ANIMATION_IDS.includes("distance-displacement"));
  assert.ok(ANIMATION_IDS.includes("work-cos-theta"));
  assert.ok(ANIMATION_IDS.includes("area-under-fx"));
  assert.ok(ANIMATION_IDS.includes("energy-trade"));
  assert.ok(ANIMATION_IDS.includes("eth-friction"));
  assert.ok(ANIMATION_IDS.length >= 20);
});

test("theoryPage emits canvases future labs can reuse", () => {
  const html = theoryPage({
    title: "Example identity",
    lead: "Watch the variable change.",
    cards: [
      {
        title: "Net force",
        anim: "f-ma",
        caption: "a grows with F and shrinks with m.",
        eq: eqLines(`${S.a()} = ${S.f()} / ${S.m()}`),
        vars: [eqVar("a", "a", "acceleration", "m/s²"), eqVar("f", "F", "net force", "N"), eqVar("m", "m", "mass", "kg")],
        derive: derive("Newton’s second law solved for a.", [
          { eq: `${S.f()} = ${S.m()} ${S.a()}`, note: "Start from the second law." },
          { eq: `${S.a()} = ${S.f()} / ${S.m()}`, note: "Divide by mass." },
        ]),
      },
    ],
    graphs: [{ id: "a-vs-fnet", title: "a vs. F_net", caption: "Slope is 1/m." }],
  });
  assert.match(html, /data-theory-anim="f-ma"/);
  assert.match(html, /Watch the idea, then return to the lab/);
  assert.match(html, /eq-display/);
  assert.match(html, /eq-sym-a/);
  assert.match(html, /eq-vars/);
  assert.match(html, /data-theory-graph="a-vs-fnet"/);
  assert.match(html, /theory-derive/);
  assert.match(html, /Show derivation/);
  assert.match(html, /eq-sym-a/);
  assert.match(html, /Start from the second law/);
  assert.equal(theoryVisual("hooke", "Fs = −kx").includes('data-theory-anim="hooke"'), true);
  assert.match(theoryDeriveMarkup(DERIVES.projectileRange), /sin\(2/);
  assert.match(theoryDeriveMarkup(DERIVES.projectileRange), /eq-sym-d/);
});

test("every non-fundamental derivation keeps color-coded variables and step notes", () => {
  const ids = Object.keys(DERIVES);
  assert.ok(ids.length >= 24);
  for (const id of ids) {
    const spec = DERIVES[id];
    assert.ok(spec.lead && spec.lead.length > 40, id);
    assert.ok(spec.steps.length >= 3, id);
    for (const step of spec.steps) {
      assert.match(step.eq, /eq-sym/, id);
      assert.ok(step.note && step.note.length > 20, id);
    }
  }
});

test("lab theory cards attach derivations; starting identities stay collapsed-free", () => {
  const pages = fs.readFileSync(new URL("./pages.js", import.meta.url), "utf8");
  const projectile = fs.readFileSync(new URL("../../projectile.html", import.meta.url), "utf8");
  assert.match(pages, /derive: DERIVES\.vEqualsV0At/);
  assert.match(pages, /derive: DERIVES\.workEnergy/);
  assert.match(pages, /derive: DERIVES\.ugMgh/);
  assert.equal((pages.match(/derive: DERIVES\./g) || []).length, 27);
  assert.match(projectile, /theory-derive/);
  assert.match(projectile, /sin\(2<span class="eq-sym eq-sym-th">θ<\/span>\)/);
});

test("identity graph catalog covers kinematics, forces, and energy", () => {
  for (const id of ["d-vs-dx", "v-vs-t", "a-vs-fnet", "w-vs-theta", "dk-vs-w", "range-vs-theta", "etotal-vs-t", "ke-vs-ug"]) {
    assert.equal(typeof THEORY_GRAPHS[id]?.yOfX, "function");
  }
  assert.equal(THEORY_GRAPHS["d-vs-dx"].yOfX(-4), 4);
  assert.equal(THEORY_GRAPHS["dk-vs-w"].yOfX(12), 12);
});

test("every shipped lab theory tab uses a microanimation", () => {
  const pages = fs.readFileSync(new URL("./pages.js", import.meta.url), "utf8");
  const projectile = fs.readFileSync(new URL("../../projectile.html", import.meta.url), "utf8");
  assert.equal((pages.match(/theoryPage\(/g) || []).length, 17);
  assert.match(pages, /anim: "/);
  assert.equal((pages.match(/graphs:/g) || []).length, 17);
  assert.match(pages, /vars:/);
  assert.match(projectile, /data-theory-anim="projectile-split"/);
  assert.match(projectile, /data-theory-anim="range-vs-angle"/);
  assert.match(projectile, /eq-display/);
  assert.match(projectile, /eq-vars/);
  assert.match(projectile, /id="graph-theory-range"/);
});
