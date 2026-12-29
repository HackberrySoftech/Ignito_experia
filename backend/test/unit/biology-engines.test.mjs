import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../../biology/engines/index.js";
import { checkBiologyData } from "../../scripts/check-biology-data.mjs";
import { ORGANISMS } from "../../biology/data/organisms.js";
import { PROCEDURES } from "../../biology/data/operations.js";
import { LAB_EXPERIMENTS } from "../../biology/data/experiments.js";

const run = (engine, sim, p, seconds, dt = 0.05) => { for (let t = 0; t < seconds; t += dt) engine.step(sim, p, dt); return sim; };
const { microscopeEngine: scope, stainingEngine: stain, bloodCellEngine: blood, microbialGrowthEngine: growth, cultureEngine: culture, identificationEngine: id, molecularEngine: mol, diagnosticEngine: diag, experimentEngine: exp, microorganismEngine: org, procedureEngine: proc } = E;

test("catalogue data has no broken links, and every organism has its own 3D recipe", () => {
  assert.deepEqual(checkBiologyData().errors, []);
  assert.equal(new Set(ORGANISMS.map((o) => JSON.stringify(o.model))).size, ORGANISMS.length);
  assert.ok(ORGANISMS.every((o) => org.validModel(o.model)));
});
test("microscope: field, focus, oil and light respond like optics", () => {
  const s = scope.create(), p = { ...scope.defaults };
  assert.deepEqual([4, 10, 40, 100].map((objective) => scope.view(s, { ...p, objective }).fieldUm), [5000, 2000, 500, 200]);
  scope.placeSlide(s, "smear-normal");
  assert.equal(scope.view(s, { ...p, objective: 40 }).sharp, false);
  scope.focusBy(s, -60);
  assert.equal(scope.view(s, { ...p, objective: 40 }).sharp, true);
  assert.equal(scope.view(s, { ...p, objective: 100 }).focus, "Needs oil");
  s.oil = true;
  assert.equal(scope.view(s, { ...p, objective: 100 }).sharp, true);
  assert.ok(scope.view(s, { ...p, lamp: 0.1 }).brightness < scope.view(s, p).brightness);
  scope.moveBy(s, 9999, 0); assert.equal(s.x, scope.TRAVEL);
  assert.equal(scope.capture(s, { ...p, objective: 40 }, "x").magnification, 400);
});
test("stains separate wall types, spores and capsules, and refuse a wrong order", () => {
  const last = (m, t) => stain.appearance(m, stain.METHODS[m].length - 1, t);
  assert.notEqual(last("gram", { gram: "pos" }).cell, last("gram", { gram: "neg" }).cell);
  assert.notEqual(last("acid-fast", { gram: "myco" }).cell, last("acid-fast", { gram: "pos" }).cell);
  assert.ok(last("endospore", { spore: true }).spore); assert.equal(last("endospore", { spore: false }).spore, null);
  const s = stain.create(), p = { method: "gram" };
  assert.match(stain.applyReagent(s, p, "counter"), /Next is Crystal violet/);
  for (const r of ["primary", "mordant", "decolour", "counter"]) { assert.equal(stain.applyReagent(s, p, r), null); run(stain, s, p, 3); }
  assert.ok(s.events.stained && stain.finished(s, p));
});
test("growth runs through all phases and stops outside the limits", () => {
  const s = growth.create(), p = { ...growth.defaults }; s.started = true; run(growth, s, p, 60);
  for (const e of ["lag", "log", "stationary", "death"]) assert.ok(s.events[e], e);
  assert.ok(Math.abs(growth.doublingMinutes(growth.maxRate(p)) - 20) < 3);
  assert.equal(growth.maxRate({ ...p, temperature: 60 }), 0); assert.ok(growth.maxRate({ ...p, strain: "thermophile", temperature: 60 }) > 1);
});
test("culture: selective media let the right isolates grow", () => {
  assert.equal(culture.colony("staphylococcus-aureus", "macconkey"), null);
  assert.ok(culture.colony("escherichia-coli", "macconkey") && culture.colony("candida-albicans", "sabouraud"));
  const s = culture.create(), p = { ...culture.defaults }; s.streaked = s.incubating = true; run(culture, s, p, 7);
  assert.equal(s.hours, 24); assert.equal(culture.growth(s, p), 1);
});
test("biochemical panel identifies every isolate, and sequences find their reference", () => {
  for (const u of id.UNKNOWN) {
    const done = Object.fromEntries(Object.keys(id.TESTS).map((t) => [t, id.result(u, t)])), hits = id.match(done).filter((m) => !m.conflicts.length);
    assert.deepEqual(hits.map((h) => h.id), [u]);
  }
  assert.equal(id.search(id.SAMPLES.s2.seq)[0].id, "ref-sa");
});
test("molecular engines", () => {
  const p = { ...mol.pcr.defaults }, s = mol.pcr.create(); s.running = true; run(mol.pcr, s, p, 60);
  assert.equal(s.cycle, 30); assert.ok(mol.pcr.ct(s) > 15 && mol.pcr.ct(s) < 26);
  assert.ok(mol.pcr.efficiency({ ...p, anneal: 72 }) < 0.2 && mol.pcr.specificity({ ...p, anneal: 45 }) < 1);
  const g = { ...mol.gel.defaults }, gs = { ...mol.gel.create(), minutes: 45 };
  assert.ok(mol.gel.position(500, gs, g) > mol.gel.position(5000, gs, g));
  assert.ok(Math.abs(mol.gel.estimate(mol.gel.position(1500, gs, g), gs, g) - 1500) < 15);
  const on = (extra) => { const l = mol.lac.create(), q = { ...mol.lac.defaults, ...extra }; run(mol.lac, l, q, 60); return l.enzyme; };
  assert.ok(on({ lactose: 10, glucose: 0 }) > 0.7 && on({ lactose: 0, glucose: 0 }) < 0.1 && on({ lactose: 10, glucose: 10 }) < 0.2);
  assert.equal(mol.translate("CCATGGCTTAA").protein.map((x) => x.amino).join(), "Met,Ala,Stop");
  assert.match(mol.mutationEffect("ATGGCTTAA", "ATGGCTTA"), /Frameshift/); assert.match(mol.mutationEffect("ATGGCTTAA", "ATGGCCTAA"), /Silent/);
  const t = (q) => { const x = mol.transfer.create(); x.running = true; run(mol.transfer, x, { ...mol.transfer.defaults, ...q }, 20); return x.gained; };
  assert.ok(t({}) > 50); assert.equal(t({ mode: "transformation", dnase: true }), 0);
});
test("diagnostics: zones, ELISA curve and agglutination", () => {
  const p = { ...diag.ast.defaults };
  assert.equal(diag.interpret(diag.zone("wild", "ampicillin", p), "ampicillin"), "S"); assert.equal(diag.interpret(diag.zone("esbl", "ampicillin", p), "ampicillin"), "R");
  assert.ok(diag.zone("wild", "ampicillin", { ...p, inoculum: 4 }) < diag.zone("wild", "ampicillin", p));
  const e = diag.elisa.defaults; assert.ok(Math.abs(diag.elisa.concentration(diag.elisa.od(340, e), e) - 340) < 1); assert.ok(diag.elisa.od(0, { washes: 0 }) > 1);
  assert.deepEqual(["A", "B", "D"].map((x) => diag.agglutination.reacts(x, { group: "B", rh: false })), [false, true, false]);
});
test("blood: the counted share approaches the sample, and a wrong name is not counted", () => {
  const s = blood.create(), p = { sample: "bacterial", goal: 400 };
  assert.equal(blood.classify(s, p, blood.WBC.find((w) => w !== blood.cellAt("bacterial", 0))).ok, false); assert.equal(blood.total(s), 0);
  for (let i = 0; i < 400; i++) blood.classify(s, p, blood.cellAt("bacterial", i));
  assert.ok(Math.abs(blood.percentages(s).neutrophil - 84) < 6); assert.ok(s.events.goal);
});
test("experiment steps complete from events or by hand", () => {
  const steps = [{ stepNumber: 1, interactionConfig: { event: "a" } }, { stepNumber: 2, interactionConfig: {} }];
  assert.equal(exp.progressOf(steps, {}, []).percent, 0); assert.equal(exp.progressOf(steps, { a: true }, []).current, 1);
  assert.ok(exp.progressOf(steps, { a: true }, [2]).complete);
});
test("every operation and examination can be finished, and its steps report the same events", () => {
  for (const [op, steps] of Object.entries(PROCEDURES)) {
    const s = proc.createProcedure();
    for (const q of steps) { assert.ok(proc.applyTool(s, op, q.tool, q.target).ok, `${op}/${q.id}`); for (let t = 0; t < q.seconds + 1; t += 0.1) proc.stepProcedure(s, op, 0.1); }
    assert.ok(s.finished, op);
    assert.deepEqual(LAB_EXPERIMENTS.find((x) => x.slug === op).steps.map((x) => x.event), steps.map((x) => x.id));
  }
});
