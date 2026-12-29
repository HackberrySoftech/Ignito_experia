/**
 * /api/biology against the isolated schema vlab_biology_test: migration, seed, content, student records,
 * tenant isolation, owner administration and GLB upload.
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import multer from "multer";
import { prepareTestSchema, makePoolStrict, testConnection } from "../helpers/testDb.mjs";

const SCHEMA = "vlab_biology_test";
await prepareTestSchema(SCHEMA);
process.env.REDIS_URL = "redis://127.0.0.1:1";
process.env.REDIS_RETRY_AFTER_MS = "600000";
// Uploaded models are written below the working directory, so the test works in a temporary one.
const library = path.resolve(import.meta.dirname, "../../../vlab_admin/public/glb_biology"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bio-test-")), home = process.cwd();
process.chdir(tmp);
fs.mkdirSync("uploads");

const { default: pool } = await import("../../lib/mysql.js");
makePoolStrict(pool);
const { installBiology } = await import("../../lib/biologySchema.js");
const { BIOLOGY_ROUTES } = await import("../../handlers/biology.js");
const { RESOURCES } = await import("../../biology/services/resources.js");
const { expressRoute } = await import("../../lib/apigw.js");
const { signAccessToken } = await import("../../lib/jwt.js");
const { ENV } = await import("../../config/env.js");

let db, server, base;
const users = {}, OWNER = { "x-internal-service-token": ENV.internalServiceToken, "x-owner-id": "7" };
async function call(method, url, { as, owner, body, headers = {} } = {}) {
  const form = body instanceof FormData, res = await fetch(`${base}/api/biology${url}`, { method, headers: { ...(form ? {} : { "Content-Type": "application/json" }), ...(as ? { Authorization: `Bearer ${users[as]}` } : {}), ...(owner ? OWNER : {}), ...headers }, body: form ? body : body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() };
}
async function good(...args) { const r = await call(...args); assert.equal(r.status, 200, `${args[0]} ${args[1]}: ${JSON.stringify(r.body).slice(0, 300)}`); return r.body.data ?? r.body; }
const refused = async (status, ...args) => { const r = await call(...args); assert.equal(r.status, status, `${args[0]} ${args[1]}: ${JSON.stringify(r.body).slice(0, 300)}`); return r.body; };
const count = async (t) => (await db.query(`SELECT COUNT(*) AS n FROM \`biology_${t}\``))[0][0].n;

before(async () => {
  db = await testConnection(SCHEMA);
  for (const [name, role, tenantId] of [["asha", "STUDENT", "uni-a"], ["ben", "STUDENT", "uni-a"], ["chen", "STUDENT", "uni-b"], ["admin", "TENANT_ADMIN", "uni-a"]]) {
    const [r] = await db.query("INSERT INTO `Users` SET ?", [{ FullName: name, Email: `${name}@example.test`, Role: role, TenantId: tenantId }]);
    users[name] = signAccessToken({ userId: r.insertId, role, tenantId, name });
    users[`${name}Id`] = r.insertId;
  }
  // The same student number signed in for another tenant.
  users.moved = signAccessToken({ userId: users.ashaId, role: "STUDENT", tenantId: "uni-b", name: "asha" });
  const app = express();
  app.use(express.json({ limit: "5mb" }));
  app.use(multer({ dest: path.join(tmp, "uploads") }).any());
  for (const r of BIOLOGY_ROUTES) expressRoute(app, r, "/api");
  await new Promise((r) => { server = app.listen(0, "127.0.0.1", r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server?.close(); await db?.end(); await pool.end(); process.chdir(home); fs.rmSync(tmp, { recursive: true, force: true }); });

test("without the tables the API answers 503 with a clear code", async () => {
  for (const url of ["/organisms", "/sessions", "/progress"]) assert.match(JSON.stringify(await refused(503, "GET", url, { as: "asha" })), /not set up/);
});
test("migration only adds biology tables, and a second seed changes nothing", async () => {
  const others = async () => (await db.query("SELECT table_name AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name NOT LIKE 'biology%' ORDER BY 1"))[0].map((r) => r.n).join();
  const before_ = await others(), first = await installBiology(pool);
  assert.equal(first.organisms, 93); assert.equal(first.topics, 64); assert.equal(first.experiments, 62);
  const n = await Promise.all(["organisms", "organism_structures", "experiment_steps", "model_layers"].map(count));
  assert.ok(Object.values(await installBiology(pool)).every((v) => v === 0));
  assert.deepEqual(await Promise.all(["organisms", "organism_structures", "experiment_steps", "model_layers"].map(count)), n);
  assert.equal(await others(), before_);
});
test("content: categories, filters, search, paging and detail", async () => {
  const { categories } = await good("GET", "/categories", { as: "asha" });
  assert.deepEqual(categories.filter((c) => !c.parent).map((c) => c.slug), ["human-anatomy", "microbiology", "blood-cell-laboratory", "virtual-microscopy", "experiments", "medical-operations"]);
  const bacteria = await good("GET", "/organisms?category=bacteria&limit=200", { as: "asha" });
  assert.equal(bacteria.total, 31); assert.ok(bacteria.items.every((o) => o.organismType === "bacterium" && o.metadata.builder === "bacterium"));
  assert.equal((await good("GET", "/organisms?q=coli&gram=Gram-negative", { as: "asha" })).items[0].slug, "escherichia-coli");
  const page = await good("GET", "/organisms?limit=10&page=2", { as: "asha" });
  assert.equal(page.items.length, 10); assert.equal(page.total, 93);
  const { organism } = await good("GET", "/organisms/escherichia-coli", { as: "asha" });
  assert.equal(organism.taxonomy.genus, "Escherichia"); assert.ok(organism.structures.some((s) => s.mesh === "flagella" && s.position === "external")); assert.ok(organism.diseases.some((d) => d.slug === "uti")); assert.ok(organism.related.length && organism.experiments.length && organism.specimens.length);
  const { structures } = await good("GET", `/organisms/${organism.id}/structures`, { as: "asha" });
  assert.equal(structures.length, organism.structures.length);
  assert.equal((await good("GET", "/systems", { as: "asha" })).systems.length, 12);
  assert.ok((await good("GET", "/systems/endocrine", { as: "asha" })).system.organs.some((o) => o.slug === "pancreas"));
  const { organ } = await good("GET", "/organs/heart", { as: "asha" });
  assert.ok(organ.annotations.length > 5 && organ.diseases.length > 2 && organ.fileUrl === "/glb_biology/heart.glb");
  const { disease } = await good("GET", "/diseases/tuberculosis", { as: "asha" });
  assert.ok(disease.states[0].organ === "lungs" && disease.organisms[0].slug === "mycobacterium-tuberculosis");
  const { experiment } = await good("GET", "/experiments/gram-staining", { as: "asha" });
  assert.equal(experiment.simulation.template, "staining"); assert.equal(experiment.simulation.configuration.method, "gram"); assert.ok(experiment.steps.length >= 4);
  assert.equal((await good("GET", "/staining-methods/gram", { as: "asha" })).method.steps.length, 5);
  assert.equal((await good("GET", "/topics?level=beginner", { as: "asha" })).total, 20);
  assert.equal((await good("GET", "/topics?level=intermediate", { as: "asha" })).total, 25);
  assert.equal((await good("GET", "/topics?level=expert", { as: "asha" })).total, 19);
  for (const url of ["/levels", "/organs", "/diseases", "/models?type=organ", "/models/organ-heart", "/microscopes", "/specimens?type=blood", "/specimens/smear-sickle", "/instruments", "/instruments/scalpel", "/categories/bacteria", "/topics/pcr", "/experiments/pcr/steps", "/search?q=heart", "/staining-methods"]) await good("GET", url, { as: "asha" });
  for (const url of ["/organisms/none", "/organs/none", "/diseases/none", "/experiments/none", "/models/99999", "/categories/none"]) await refused(404, "GET", url, { as: "asha" });
});
test("content needs a sign-in, and odd query values cannot reach the SQL", async () => {
  await refused(401, "GET", "/organisms");
  assert.equal((await good("GET", "/organisms?type[organism_type]=virus&q=%25", { as: "asha" })).total, 0);
  assert.equal((await good("GET", "/organisms?type[organism_type]=virus", { as: "asha" })).total, 93);
  await good("GET", "/organisms?q=%27%20OR%201%3D1--", { as: "asha" });
});
test("laboratory sessions belong to one student in one tenant", async () => {
  const { session } = await good("POST", "/session/start", { as: "asha", body: { experiment: "gram-staining", student_id: users.benId, userId: users.benId } });
  const [[row]] = await db.query("SELECT student_id, tenant_id FROM biology_sessions WHERE id = ?", [session.id]);
  assert.deepEqual([row.student_id, row.tenant_id], [users.ashaId, "uni-a"]);
  await good("POST", "/session/action", { as: "asha", body: { sessionId: session.id, action: "stain", instrument: "pipette", target: "smear", data: { reagent: "primary" }, state: { stage: 1 } } });
  for (const as of ["ben", "chen", "moved"]) await refused(404, "POST", "/session/action", { as, body: { sessionId: session.id, action: "stain" } });
  await good("POST", "/session/action", { as: "asha", body: { sessionId: session.id, action: "complete" } });
  await refused(400, "POST", "/session/action", { as: "asha", body: { sessionId: session.id, action: "stain" } });
  const reset = (await good("POST", "/session/reset", { as: "asha", body: { sessionId: session.id } })).session;
  assert.deepEqual([reset.status, reset.currentState, reset.completedAt], ["active", null, null]);
  await refused(400, "POST", "/session/action", { as: "asha", body: { sessionId: session.id, action: "x y" } });
  await refused(403, "POST", "/session/start", { as: "admin", body: { experiment: "pcr" } });
  await refused(404, "POST", "/session/start", { as: "asha", body: { experiment: "none" } });
});
test("reaction runs the stomach model on the stored state", async () => {
  const { session } = await good("POST", "/session/start", { as: "asha", body: { experiment: "gastric-acidity" } });
  const a = (await good("POST", "/reaction/apply", { as: "asha", body: { sessionId: session.id, material: "magnesium", seconds: 20, state: { gastric: { ph: 14 } } } })).reaction;
  assert.ok(a.before < 2 && a.ph > 3.5 && a.co2Ml === 0);
  const b = (await good("POST", "/reaction/apply", { as: "asha", body: { sessionId: session.id, material: "water", seconds: 5 } })).reaction;
  assert.ok(Math.abs(b.before - a.ph) < 0.01);
  for (const material of ["bleach", "constructor"]) await refused(400, "POST", "/reaction/apply", { as: "asha", body: { material } });
});
test("observations, progress, saved cases and favourites stay private", async () => {
  const { session } = await good("POST", "/session/start", { as: "asha", body: { experiment: "observe-blood-cells" } });
  const { observation } = await good("POST", "/observations", { as: "asha", body: { sessionId: session.id, specimen: "smear-normal", notes: "Many red cells", data: { magnification: 400 } } });
  assert.equal((await good("GET", `/observations/${session.id}`, { as: "asha" })).observations[0].observationData.magnification, 400);
  await refused(404, "GET", `/observations/${session.id}`, { as: "ben" }); await refused(404, "DELETE", `/observations/${observation.id}`, { as: "ben" });
  assert.equal((await good("GET", "/observations", { as: "chen" })).observations.length, 0);
  await refused(400, "POST", "/observations", { as: "asha", body: { sessionId: session.id } });

  await good("POST", "/progress/start", { as: "asha", body: { experiment: "pcr" } });
  assert.equal((await good("PUT", "/progress", { as: "asha", body: { experiment: "pcr", step: 2, completedSteps: 2 } })).progress[0].percent, 40);
  const done = (await good("PUT", "/progress", { as: "asha", body: { experiment: "pcr", step: 5 } })).progress[0];
  assert.deepEqual([done.percent, done.status, Boolean(done.completedAt)], [100, "completed", true]);
  const again = (await good("PUT", "/progress", { as: "asha", body: { experiment: "pcr", step: 1 } })).progress[0];
  assert.deepEqual([again.percent, again.status, again.currentStep], [100, "completed", 1]);
  await refused(400, "PUT", "/progress", { as: "asha", body: { experiment: "pcr", step: 99 } });
  assert.equal((await good("GET", "/progress", { as: "ben" })).progress.length, 0);

  const { sessions } = await good("POST", "/saved", { as: "asha", body: { moduleId: "gram-staining", name: "My stain", state: { params: {} } } });
  assert.equal((await good("GET", `/sessions/${sessions[0].id}`, { as: "asha" })).session.moduleId, "gram-staining");
  await refused(404, "GET", `/saved/${sessions[0].id}`, { as: "ben" }); await refused(404, "DELETE", `/saved/${sessions[0].id}`, { as: "ben" });
  await refused(400, "POST", "/saved", { as: "asha", body: { moduleId: "not-there", name: "x", state: {} } });
  await good("DELETE", `/saved/${sessions[0].id}`, { as: "asha" });

  assert.equal((await good("POST", "/favourites", { as: "asha", body: { type: "organism", slug: "hiv" } })).favourites[0].slug, "hiv");
  await good("POST", "/favourites", { as: "asha", body: { type: "organism", slug: "hiv" } });
  assert.equal((await good("GET", "/favourites", { as: "asha" })).favourites.length, 1);
  assert.equal((await good("GET", "/favourites", { as: "ben" })).favourites.length, 0);
  await refused(400, "POST", "/favourites", { as: "asha", body: { type: "constructor", slug: "hiv" } });
  assert.equal((await good("DELETE", "/favourites/organism/hiv", { as: "asha" })).favourites.length, 0);
});
test("owner administration needs the service token, and every content type can be listed", async () => {
  await refused(401, "GET", "/admin/meta"); await refused(401, "GET", "/admin/organisms", { as: "admin" }); await refused(401, "POST", "/admin/organisms", { as: "asha", body: {} });
  await refused(401, "GET", "/admin/meta", { headers: { ...OWNER, "x-internal-service-token": "wrong" } });
  const meta = await good("GET", "/admin/meta", { owner: true });
  assert.equal(Object.keys(meta.resources).length, Object.keys(RESOURCES).length);
  for (const key of Object.keys(RESOURCES)) { const r = await good("GET", `/admin/${key}?limit=5`, { owner: true }); if (r.items[0]) await good("GET", `/admin/${key}/${r.items[0].id}`, { owner: true }); await good("GET", `/admin/options/${key}`, { owner: true }); }
  for (const s of meta.sections) for (const i of s.items) assert.ok((await good("GET", `/admin/${i.resource}?${new URLSearchParams(i.filter)}`, { owner: true })).total > 0, i.name);
  await refused(404, "GET", "/admin/users", { owner: true }); await refused(404, "GET", "/admin/constructor", { owner: true });
});
test("owner can add an organism, edit it, unpublish it, and the seed keeps the edits", async () => {
  const category = (await good("GET", "/admin/categories?slug=bacilli", { owner: true })).items[0];
  const base_ = { scientific_name: "Lactobacillus acidophilus", slug: "lactobacillus-acidophilus", category_id: category.id, organism_type: "bacterium", characteristics: ["Harmless"] };
  for (const bad of [{ ...base_, slug: "Bad Slug" }, { ...base_, category_id: 99999 }, { ...base_, organism_type: "alien" }, { ...base_, scientific_name: "" }, { ...base_, scientific_name: "x".repeat(300) }, { ...base_, characteristics: "no json" }, { ...base_, thumbnail_url: "javascript:alert(1)" }]) await refused(400, "POST", "/admin/organisms", { owner: true, body: bad });
  const { item } = await good("POST", "/admin/organisms", { owner: true, body: base_ });
  await refused(409, "POST", "/admin/organisms", { owner: true, body: base_ });
  await good("POST", "/admin/organism-structures", { owner: true, body: { organism_id: item.id, structure_name: "Cell wall", mesh_name: "wall" } });
  assert.equal((await good("GET", "/organisms/lactobacillus-acidophilus", { as: "asha" })).organism.structures.length, 1);
  assert.equal((await good("DELETE", `/admin/organisms/${item.id}`, { owner: true })).removed.deactivated, true);
  await refused(404, "GET", "/organisms/lactobacillus-acidophilus", { as: "asha" });

  const gram = (await good("GET", "/admin/experiments?slug=gram-staining", { owner: true })).items[0], step = (await good("GET", `/admin/experiment-steps?experiment_id=${gram.id}`, { owner: true })).items[0];
  await good("PUT", `/admin/experiment-steps/${step.id}`, { owner: true, body: { title: "Changed by owner" } });
  await good("PUT", `/admin/experiments/${gram.id}`, { owner: true, body: { status: "inactive" } });
  await refused(404, "GET", "/experiments/gram-staining", { as: "asha" });
  await db.query("UPDATE biology_experiments SET seed_hash = 'old' WHERE slug IN ('gram-staining', 'pcr')");
  assert.equal((await installBiology(pool)).experiments, 1);
  assert.equal((await good("GET", `/admin/experiment-steps/${step.id}`, { owner: true })).item.title, "Changed by owner");
  await good("PUT", `/admin/experiments/${gram.id}`, { owner: true, body: { status: "active" } });
  await refused(400, "PUT", `/admin/experiments/${gram.id}`, { owner: true, body: { simulation_type: "docker" } });
});
test("owner can upload a GLB, map it to an organism, and bad files leave nothing behind", async () => {
  const file = (name, bytes) => { const f = new FormData(); f.append("file", new Blob([bytes]), name); f.append("name", "Test organ"); return f; };
  const liver = fs.readFileSync(path.join(library, "liver.glb"));
  const { model, warnings } = await good("POST", "/admin/model-file", { owner: true, body: file("liver.glb", liver) });
  assert.ok(Array.isArray(warnings) && model.metadata.meshes.length === 4 && fs.existsSync(path.join(tmp, model.file_url)));
  assert.equal((await good("GET", `/admin/layers?model_id=${model.id}`, { owner: true })).total, 4);
  const coli = (await good("GET", "/admin/organisms?slug=escherichia-coli", { owner: true })).items[0];
  await good("POST", "/admin/organism-models", { owner: true, body: { organism_id: coli.id, model_id: model.id, representation_type: "whole-organism", is_primary: true } });
  const { organism } = await good("GET", "/organisms/escherichia-coli", { as: "asha" });
  assert.equal(organism.fileUrl, model.file_url); assert.equal(organism.models.filter((m) => m.isPrimary).length, 1);
  await good("POST", "/admin/annotations", { owner: true, body: { model_id: model.id, annotation_name: "Tip", mesh_name: "Liver_LeftLobe", position_x: 0.5, position_y: 0, position_z: 0.25 } });
  assert.equal((await good("GET", `/models/${model.id}`, { as: "asha" })).model.annotations[0].x, 0.5);
  const files = () => fs.readdirSync(path.join(tmp, "uploads"), { recursive: true }).length, n = files(), rows = await count("3d_models");
  await refused(400, "POST", "/admin/model-file", { owner: true, body: file("fake.glb", Buffer.from("<script>")) });
  await refused(400, "POST", "/admin/model-file", { owner: true, body: file("model.html", liver) });
  await refused(400, "POST", "/admin/model-file", { owner: true, body: file("cut.glb", liver.subarray(0, 5000)) });
  await refused(401, "POST", "/admin/model-file", { as: "asha", body: file("liver.glb", liver) });
  assert.equal(files(), n); assert.equal(await count("3d_models"), rows);
});
