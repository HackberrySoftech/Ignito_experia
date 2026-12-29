import test, { mock } from "node:test";
import assert from "node:assert/strict";

const rows = [];
let missingTable = false;
mock.module("../../biology/repositories/sessionRepository.js", {
  namedExports: {
    list: async (u) => { if (missingTable) throw Object.assign(new Error("no table"), { code: "ER_NO_SUCH_TABLE" }); return rows.filter((r) => r.userId === u); },
    get: async (u, id) => rows.find((r) => r.userId === u && r.id === id) || null,
    save: async (s) => { rows.push({ id: rows.length + 1, ...s }); },
    remove: async (u, id) => { const i = rows.findIndex((r) => r.userId === u && r.id === id); if (i < 0) return false; rows.splice(i, 1); return true; },
  },
});
const sessions = await import("../../biology/services/sessionService.js");
const { isBiologyVirtualRow } = await import("../../biology/services/catalogue.js");
const { MODULES } = await import("../../biology/data/modules.js");
const { INSTRUMENTS, findTool } = await import("../../biology/data/instruments.js");
const { PROCEDURES } = await import("../../biology/data/operations.js");
const gastric = await import("../../biology/engines/gastric.js");
const cardiac = await import("../../biology/engines/cardiac.js");
const lung = await import("../../biology/engines/respiratory.js");
const renal = await import("../../biology/engines/renal.js");
const neuron = await import("../../biology/engines/neuron.js");
const proc = await import("../../biology/engines/procedure.js");
const circulation = await import("../../biology/engines/circulation.js");

const run = (m, s, p, seconds) => { for (let i = 0; i < seconds * 60; i++) m.step(s, { ...m.defaults, ...p }, 1 / 60); return s; };

test("sessions: saved, listed and read only by their owner", async () => {
  await sessions.saveSession({ userId: 1, tenantId: "T" }, { moduleId: "heart-function", name: " AF run ", state: { params: {} } });
  assert.equal((await sessions.listSessions(1))[0].name, "AF run");
  assert.equal((await sessions.listSessions(2)).length, 0);
  await assert.rejects(sessions.getSession(2, 1), { statusCode: 404 });
  await assert.rejects(sessions.deleteSession(2, 1), { statusCode: 404 });
  await sessions.deleteSession(1, 1);
  assert.equal((await sessions.listSessions(1)).length, 0);
});
test("sessions: invalid input is refused and a missing table gives a clear 503", async () => {
  for (const bad of [{ moduleId: "nope", name: "x", state: {} }, { moduleId: "heart-function", name: " ", state: {} }, { moduleId: "heart-function", name: "x", state: [] }, { moduleId: "heart-function", name: "x", state: { a: "x".repeat(sessions.MAX_STATE_BYTES) } }]) {
    assert.throws(() => sessions.normalizeSession(bad), { statusCode: 400 });
  }
  missingTable = true;
  await assert.rejects(sessions.listSessions(1), { statusCode: 503 });
  missingTable = false;
});
test("catalogue: only container-free biology labs open the simulation", () => {
  assert.equal(isBiologyVirtualRow({ labCode: "bio-1", title: "Biology Lab", runtimeType: "ide" }), true);
  assert.equal(isBiologyVirtualRow({ labCode: "Microbiology", title: "Microbiology", runtimeType: "ide", taskDefinition: "" }), false); // its own lab: it must not hide the Human Biology card
  assert.equal(isBiologyVirtualRow({ labCode: "bio-1", title: "Biology Lab", runtimeType: "jupyter", taskDefinition: "td:1" }), false);
  assert.equal(isBiologyVirtualRow({ labCode: "chem", title: "Chemistry" }), false);
});
test("procedures: every step uses a known tool and every operation can be completed", () => {
  for (const m of MODULES.filter((x) => x.kind === "operation")) {
    const s = proc.createProcedure();
    for (const step of PROCEDURES[m.id]) {
      assert.ok(findTool(step.tool), `${m.id}: ${step.tool}`);
      assert.equal(proc.applyTool(s, m.id, step.tool === "scalpel" ? "drill" : "scalpel", step.target).ok, false);
      assert.equal(proc.applyTool(s, m.id, step.tool, step.target).ok, true);
      while (s.running) proc.stepProcedure(s, m.id, 0.1);
    }
    assert.equal(s.finished, true);
    assert.equal(proc.accuracy(s), 0.5);
  }
  assert.equal(new Set(INSTRUMENTS.map((i) => i.id)).size, 25);
});
test("gastric: each remedy behaves according to its chemistry", () => {
  const after = (id, sec) => { const s = gastric.create(); gastric.add(s, id); return run(gastric, s, { secretion: "off" }, sec); };
  const eno = after("eno", 20), antacid = after("antacid", 20), milk = after("milk", 5), water = after("water", 5);
  assert.ok(eno.ph > 5.5 && eno.co2 > 400, `ENO ${eno.ph} ${eno.co2}`);
  assert.ok(antacid.ph > 3.5 && antacid.ph < 7 && antacid.co2 === 0, `antacid ${antacid.ph}`);
  assert.ok(milk.ph > 2.5 && milk.ph < 6, `milk ${milk.ph}`);
  assert.ok(water.ph > 1.6 && water.ph < 1.85, `water ${water.ph}`);
  assert.ok(eno.irritation < 0.4);
});
test("heart: rhythms give plausible output and only VF is shockable", () => {
  const s = run(cardiac, cardiac.create(), {}, 15);
  assert.ok(Math.abs(cardiac.cardiacOutput(s) - 5) < 0.8 && s.sys > 100 && s.sys < 135 && s.dia > 60 && s.dia < 90);
  const vf = run(cardiac, cardiac.create(), { rhythm: "vfib" }, 20);
  assert.ok(cardiac.cardiacOutput(vf) === 0 && vf.sys < 25);
  assert.equal(cardiac.shock(vf, { rhythm: "sinus" }).ok, false);
  assert.equal(cardiac.shock(vf, { rhythm: "vfib" }).rhythm, "sinus");
});
test("lungs: healthy values are normal, and shunt responds poorly to oxygen", () => {
  const n = run(lung, lung.create(), {}, 60);
  assert.ok(n.spo2 > 95 && Math.abs(n.paco2 - 40) < 5 && Math.abs(n.tv - 0.5) < 0.1);
  const o2 = (condition) => run(lung, lung.create(), { condition, fio2: 60 }, 60).spo2;
  assert.ok(o2("pneumonia") < o2("fibrosis") - 2);
});
test("kidney: autoregulation, ADH and glucose threshold", () => {
  const f = (p) => renal.filtration({ ...renal.defaults, ...p });
  assert.ok(Math.abs(f({}).gfr - 125) < 2 && Math.abs(f({ map: 150 }).gfr - 125) < 15);
  assert.equal(f({ map: 45 }).gfr, 0);
  assert.ok(f({ adh: 0 }).flow > 10 * f({ adh: 1 }).flow);
  assert.ok(f({ glucose: 95 }).glucoseLost === 0 && f({ glucose: 400 }).glucoseLost > 0 && f({ glucose: 400 }).flow > f({}).flow);
});
test("neuron: all-or-none threshold and channel blockers", () => {
  const spikes = (p) => { const s = run(neuron, neuron.create(), p, 1); neuron.stimulate(s); return run(neuron, s, p, 4).spikes; };
  assert.deepEqual([spikes({ stimulus: 2 }), spikes({ stimulus: 12 }), spikes({ stimulus: 12, drug: "ttx" })], [0, 1, 0]);
});
test("circulation: exercise raises output and sends it to muscle", () => {
  const r = circulation.haemodynamics(0), x = circulation.haemodynamics(1);
  assert.ok(r.output > 5 && r.output < 6 && x.output > 15 && x.venousSat < r.venousSat);
  assert.ok(x.flows.find((f) => f.id === "muscle").flow / x.output > r.flows.find((f) => f.id === "muscle").flow / r.output);
});
test("labs: human and microbiology content stay apart", async () => {
  const L = await import("../../biology/data/labs.js");
  const e = (slug, category) => L.experimentLab({ slug, category });
  assert.deepEqual([e("heart-function", "physiology"), e("blood-smear-examination", "blood-cell-laboratory"), e("appendectomy", "surgery"), e("advanced-immunology", "diagnostics")], Array(4).fill("human"));
  assert.deepEqual([e("gram-staining", "staining"), e("growth-curve", "culture"), e("pcr", "molecular"), e("observe-plant-cells", "histology")], Array(4).fill("micro"));
  assert.equal(e("intro-microscope", "virtual-microscopy"), "both");
  assert.equal(L.organismLab({ slug: "neutrophil", organismType: "blood-cell" }), "human");
  for (const organismType of ["bacterium", "virus", "fungus", "protozoan", "helminth"]) assert.equal(L.organismLab({ slug: "x", organismType }), "micro");
  for (const v of ["body", "organs", "diseases", "blood", "operations"]) assert.ok(L.viewInLab(v, "human") && !L.viewInLab(v, "micro"), v);
  assert.ok(L.viewInLab("staining", "micro") && !L.viewInLab("staining", "human"));
  assert.ok(INSTRUMENTS.every((i) => ["human", "micro", "both"].includes(L.instrumentLab(i))));
});
