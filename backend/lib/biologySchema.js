/**
 * Creates the biology_* tables and fills them with the built-in content.
 * Run only by scripts/create_biology_tables.mjs, never at startup. Additive: no other table is touched, and a row
 * that an owner has edited (`updated_by` is set) is never overwritten.
 */
import crypto from "crypto";
import fs from "fs/promises";
import { ORGANS, DISEASES } from "../biology/data/anatomy.js";
import { BODY_SYSTEMS, CATEGORIES, LEVELS, TOPICS } from "../biology/data/core.js";
import { LAB_EXPERIMENTS, TEMPLATES } from "../biology/data/experiments.js";
import { INFECTIONS } from "../biology/data/infections.js";
import { INSTRUMENTS } from "../biology/data/instruments.js";
import { ORGANISMS } from "../biology/data/organisms.js";
import { SPECIMENS } from "../biology/data/specimens.js";
import { MICROSCOPES, STAINS } from "../biology/data/staining.js";
import * as scope from "../biology/engines/microscopeEngine.js";

const FILES = ["010_biology_lab.sql", "011_biology_catalogue.sql"];
const MANIFEST = JSON.parse(await fs.readFile(new URL("../biology/data/modelManifest.json", import.meta.url), "utf8")).models;
const sha1 = (v) => crypto.createHash("sha1").update(JSON.stringify(v)).digest("hex");
const J = (v) => (v === undefined || v === null ? null : JSON.stringify(v));
const label = (s) => s.replace(/_Context$/, "").replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");

export async function applyBiologySchema(conn) {
  for (const file of FILES) {
    const sql = (await fs.readFile(new URL(`../database/schema/${file}`, import.meta.url), "utf8")).replace(/^\s*--.*$/gm, "");
    for (const statement of sql.split(/;\s*(?:\r?\n|$)/).map((s) => s.trim()).filter(Boolean)) {
      if (!/^CREATE TABLE IF NOT EXISTS `biology_/.test(statement)) throw new Error(`Unexpected statement in ${file}: ${statement.slice(0, 60)}`);
      await conn.query(statement);
    }
  }
}
const insertRows = async (conn, table, rows) => {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  for (let i = 0; i < rows.length; i += 200) await conn.query(`INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES ?`, [rows.slice(i, i + 200).map((r) => cols.map((c) => r[c] ?? null))]);
};

/** Writes new and changed built-in rows. Returns the id of every slug and the items whose child rows must be rewritten. */
async function seed(conn, table, items, toRow, key = "slug") {
  const read = async () => (await conn.query(`SELECT id, \`${key}\` AS k, seed_hash, updated_by FROM \`${table}\``))[0];
  const before = new Map((await read()).map((r) => [r.k, r])), changed = [];
  for (const item of items) {
    const row = toRow(item), hash = sha1([row, item]), old = before.get(row[key]);
    if (old && (old.updated_by || old.seed_hash === hash)) continue;
    changed.push(item);
    const full = { ...row, seed_hash: hash }, cols = Object.keys(full);
    if (old) await conn.query(`UPDATE \`${table}\` SET ${cols.map((c) => `\`${c}\` = ?`).join(", ")} WHERE id = ?`, [...cols.map((c) => full[c]), old.id]);
    else await conn.query(`INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`, cols.map((c) => full[c]));
  }
  const id = new Map((await read()).map((r) => [r.k, r.id]));
  return { id: (slug) => { if (slug == null) return null; const v = id.get(slug); if (!v) throw new Error(`${table}: ${slug} is missing`); return v; }, changed };
}
const clear = (conn, table, column, ids) => (ids.length ? conn.query(`DELETE FROM \`${table}\` WHERE \`${column}\` IN (?)`, [ids]) : null);
/** Replaces the child rows of the changed parents. */
async function children(conn, table, column, parents, idOf, rowsOf) {
  await clear(conn, table, column, parents.map(idOf));
  await insertRows(conn, table, parents.flatMap((p) => rowsOf(p).map((r) => ({ [column]: idOf(p), ...r }))));
}

export async function seedBiology(conn) {
  const stats = {}, note = (name, s) => { stats[name] = s.changed.length; return s; };
  const levels = note("levels", await seed(conn, "biology_learning_levels", LEVELS, (l) => ({ slug: l.slug, name: l.name, description: l.description, display_order: LEVELS.indexOf(l) + 1 })));
  const cats = note("categories", await seed(conn, "biology_categories", CATEGORIES, (c) => ({ slug: c.slug, name: c.name, description: c.description, icon: c.icon ?? null, display_order: CATEGORIES.indexOf(c) + 1 })));
  // Parents are linked after all rows exist.
  for (const c of cats.changed) await conn.query("UPDATE biology_categories SET parent_id = ? WHERE id = ?", [cats.id(c.parent), cats.id(c.slug)]);

  // ---- 3D models: supplied GLB files, and generated models described by parameters ----
  const model = (slug, name, type, metadata, extra = {}) => ({ slug, name, type, metadata, ...extra });
  const organModel = (o) => {
    const s = o.source, file = s.type === "glb" ? s.file : s.type === "body" ? "body/male.glb" : null, info = MANIFEST.find((m) => m.file === file);
    return model(`organ-${o.id}`, o.name, "organ", { ...s, illustrative: s.type === "micro" }, file ? { url: `/glb_biology/${file}`, size: info?.bytes, compression: info?.compression, meshes: s.type === "glb" && !s.only ? info?.meshes : null, organ: o } : { organ: o });
  };
  const list = [
    ...ORGANISMS.map((o) => model(`organism-${o.slug}`, o.name, o.type, { ...o.model, illustrative: true })),
    ...ORGANS.map(organModel),
    ...INSTRUMENTS.map((i) => model(`instrument-${i.id}`, i.name, "instrument", { builder: "instrument", id: i.id, illustrative: true })),
    model("microscope-compound", "Compound light microscope", "microscope", { builder: "microscope", illustrative: true }),
  ];
  const models = note("models", await seed(conn, "biology_3d_models", list, (m) => ({ model_slug: m.slug, model_name: m.name, model_type: m.type, file_url: m.url ?? null, file_format: m.url ? "glb" : "procedural", file_size: m.size ?? null, compression_type: m.compression ?? null, metadata: J(m.metadata) }), "model_slug"));
  await children(conn, "biology_model_layers", "model_id", models.changed, (m) => models.id(m.slug), (m) => [...new Set(m.meshes || [])].map((name, i) => ({ layer_name: label(name).slice(0, 120), mesh_names: J([name]), display_order: i })).filter((r, i, a) => a.findIndex((x) => x.layer_name === r.layer_name) === i));

  // ---- Microorganisms and cells ----
  const infections = new Map(INFECTIONS.map((d) => [d.slug, d])), organDisease = new Map(DISEASES.map((d) => [d.id, d]));
  const merged = [...new Set([...organDisease.keys(), ...infections.keys()])].map((slug) => ({ slug, organ: organDisease.get(slug) || null, infection: infections.get(slug) || null }));
  const diseases = note("diseases", await seed(conn, "biology_diseases", merged, ({ slug, organ: o, infection: i }) => ({
    slug, name: o?.name ?? i.name, disease_category: i ? i.category : o.system, description: o?.summary ?? i.description, symptoms_overview: J(o?.symptoms ?? i.symptoms), transmission_overview: i?.spread ?? null,
    pathophysiology: i?.mechanism ?? `${o.visible} Causes: ${o.causes.join("; ")}.`, diagnostic_concepts: i?.diagnosis ?? null, prevention: i?.prevention ?? null,
  })));
  const organisms = note("organisms", await seed(conn, "biology_organisms", ORGANISMS, (o) => ({
    slug: o.slug, category_id: cats.id(o.category), level_id: levels.id(o.level), scientific_name: o.name, common_name: o.common || null, organism_type: o.type, morphology: o.morphology, shape: o.model.form || o.model.shape || o.model.kind || null, gram_reaction: o.gram || null,
    size_description: o.size, classification: (o.tax || []).filter(Boolean).join(" › ").slice(0, 300) || null, description: o.description, characteristics: J(o.characteristics), habitat: o.habitat || null, educational_notes: [o.note, o.cycle && `Life cycle: ${o.cycle.map((c) => (typeof c === "string" ? c : c.name || c[0])).join(" → ")}`].filter(Boolean).join("\n") || null, display_order: o.order,
  })));
  const orgId = (o) => organisms.id(o.slug);
  await children(conn, "biology_taxonomy", "organism_id", organisms.changed.filter((o) => o.taxonomy), orgId, (o) => [Object.fromEntries(["domain", "kingdom", "phylum", "class_name", "order_name", "family", "genus", "species"].map((k) => [k, o.taxonomy[k] || null]))]);
  await children(conn, "biology_organism_structures", "organism_id", organisms.changed, orgId, (o) => o.structures.map((s, i) => ({ structure_name: s.name, scientific_description: s.description, biological_function: s.fn, mesh_name: s.mesh, position: s.internal ? "internal" : "external", display_order: i })));
  await children(conn, "biology_organism_diseases", "organism_id", organisms.changed, orgId, (o) => o.diseases.map((d) => ({ disease_id: diseases.id(d), relationship_type: o.type === "blood-cell" || o.category.endsWith("blood-cells") ? "associated" : "cause" })));
  await children(conn, "biology_organism_models", "organism_id", organisms.changed, orgId, (o) => [{ model_id: models.id(`organism-${o.slug}`), representation_type: "whole-organism", is_primary: 1, display_order: 0 }]);

  // ---- Anatomy ----
  const systems = note("systems", await seed(conn, "biology_body_systems", BODY_SYSTEMS, (s) => ({ slug: s.slug, name: s.name, description: s.description, model_id: models.id(`organ-${s.organs[0] ?? ORGANS.find((o) => o.system === s.slug).id}`), display_order: BODY_SYSTEMS.indexOf(s) + 1 })));
  const organs = note("organs", await seed(conn, "biology_organs", ORGANS, (o) => ({ slug: o.id, body_system_id: systems.id(o.system), name: o.name, description: o.summary, function: o.fn, anatomy_details: J({ facts: o.facts, note: o.note ?? null, source: o.source, alsoIn: BODY_SYSTEMS.filter((s) => s.organs.includes(o.id)).map((s) => s.slug) }), model_id: models.id(`organ-${o.id}`), display_order: ORGANS.indexOf(o) + 1 })));
  const orgn = (o) => organs.id(o.id);
  await children(conn, "biology_anatomical_structures", "organ_id", organs.changed, orgn, (o) => o.structures.map((s, i) => ({ structure_name: s.name, description: s.text, annotation_position: J(s.at ? { at: s.at, normal: s.normal ?? null } : null), display_order: i })));
  await children(conn, "biology_model_annotations", "model_id", organs.changed, (o) => models.id(`organ-${o.id}`), (o) => o.structures.filter((s) => s.at).map((s, i) => ({ annotation_name: s.name, position_x: s.at[0], position_y: s.at[1], position_z: s.at[2], description: s.text, display_order: i })));
  await conn.query("UPDATE biology_model_annotations a JOIN biology_organs o ON o.model_id = a.model_id JOIN biology_anatomical_structures s ON s.organ_id = o.id AND s.structure_name = a.annotation_name SET a.structure_id = s.id WHERE a.structure_id IS NULL");
  const sick = diseases.changed.filter((d) => d.organ), disId = (d) => diseases.id(d.slug);
  await children(conn, "biology_disease_states", "disease_id", sick, disId, ({ organ: d }) => [{ organ_id: organs.id(d.organ), disease_model_id: models.id(`organ-${d.organ}`), visual_configuration: J({ fx: d.fx, focus: d.focus, affected: d.affected }), pathology_description: d.visible, baseline_state: J({ signs: d.signs }) }]);
  await children(conn, "biology_disease_models", "disease_id", sick, disId, ({ organ: d }) => [{ model_id: models.id(`organ-${d.organ}`), organ_id: organs.id(d.organ), visual_effect_config: J(d.fx), display_order: 0 }]);

  // ---- Laboratory equipment and specimens ----
  const instruments = note("instruments", await seed(conn, "biology_instruments", INSTRUMENTS, (i) => ({ slug: i.id, name: i.name, instrument_category: i.group, description: i.handling, purpose: i.purpose, components: J(i.components), model_id: models.id(`instrument-${i.id}`), animation_config: J(i.demo), safety_notes: "Virtual instrument for education only.", display_order: INSTRUMENTS.indexOf(i) + 1 })));
  const stains = note("stainingMethods", await seed(conn, "biology_staining_methods", STAINS, (s) => ({ slug: s.slug, name: s.name, description: s.description, scientific_principle: s.principle, staining_category: s.category, colour_configuration: J({ ...s.colours, specimens: s.specimens }), educational_notes: s.notes, display_order: STAINS.indexOf(s) + 1 })));
  await children(conn, "biology_staining_steps", "staining_method_id", stains.changed, (s) => stains.id(s.slug), (s) => s.steps.map((p) => ({ step_number: p.number, title: p.title, description: p.text, visual_configuration: J({ stage: p.id, reagentColour: p.reagent }), expected_observation: p.text })));
  note("microscopes", await seed(conn, "biology_microscopes", MICROSCOPES, (m) => ({ slug: m.slug, name: m.name, microscope_type: m.type, model_id: models.id("microscope-compound"), eyepiece_magnification: m.eyepiece, objective_configuration: J(scope.OBJECTIVES), lighting_configuration: J({ lamp: scope.defaults.lamp, iris: scope.defaults.iris }), focus_configuration: J({ rangeUm: scope.RANGE, travelUm: scope.TRAVEL }), settings: J({ fieldNumberMm: scope.FIELD_NUMBER }) })));
  const CATEGORY = { bacteria: "bacteria", fungus: "fungi", parasite: "parasites", blood: "blood-cell-laboratory", platelets: "platelets", tissue: "histology", plant: "human-cells", animal: "human-cells", "microbial-structures": "bacteria" };
  const specimens = note("specimens", await seed(conn, "biology_specimens", SPECIMENS, (s) => ({ slug: s.slug, name: s.name, specimen_type: s.type, category_id: cats.id(CATEGORY[s.type]), organism_id: organisms.id(s.organism ?? null), blood_cell_type: s.cell ?? null, description: s.description, magnification_config: J([40, 100, 400, 1000]), staining_method_id: stains.id(s.stain), specimen_config: J(s.field), display_order: SPECIMENS.indexOf(s) + 1 })));
  await children(conn, "biology_specimen_observations", "specimen_id", specimens.changed, (s) => specimens.id(s.slug), (s) => Object.entries(s.seen).map(([m, text], i) => ({ magnification: Number(m), observation_description: text, display_order: i })));

  // ---- Topics, templates and experiments ----
  const topics = note("topics", await seed(conn, "biology_topics", TOPICS, (t) => ({ slug: t.slug, title: t.title, category_id: cats.id(t.category), level_id: levels.id(t.level), description: t.theory.split(". ")[0].replace(/\.?$/, "."), learning_objectives: J(t.objectives), theory: t.theory, safety_notes: t.safety, link_config: J({ links: t.links, observation: t.observation }), display_order: t.order })));
  const templates = note("templates", await seed(conn, "biology_simulation_templates", TEMPLATES, (t) => ({ slug: t.slug, name: t.name, simulation_type: t.slug, description: t.description, engine_type: t.engine, default_configuration: J(Object.fromEntries(t.params.map((p) => [p.name, p.value]))) })));
  await children(conn, "biology_simulation_parameters", "template_id", templates.changed, (t) => templates.id(t.slug), (t) => t.params.map((p) => ({ parameter_name: p.name, parameter_type: p.type, default_value: String(p.value), min_value: p.min ?? null, max_value: p.max ?? null, configuration: J(p.unit ? { unit: p.unit } : null) })));
  const topicOf = (e) => TOPICS.find((t) => t.links.some((l) => l.id === e.slug))?.slug ?? null;
  const exps = note("experiments", await seed(conn, "biology_experiments", LAB_EXPERIMENTS, (e) => ({
    slug: e.slug, experiment_code: e.code, title: e.title, category_id: cats.id(e.category), topic_id: topics.id(topicOf(e)), level_id: levels.id(e.level), short_description: e.summary, detailed_description: e.summary, theory: e.theory, learning_objectives: J(e.objectives), safety_notes: e.safety,
    estimated_duration: e.minutes, difficulty: LEVELS.findIndex((l) => l.slug === e.level) + 1, simulation_type: e.type, display_order: e.order,
  })));
  const expId = (e) => exps.id(e.slug);
  await children(conn, "biology_experiment_steps", "experiment_id", exps.changed, expId, (e) => e.steps.map((s, i) => ({ step_number: i + 1, title: s.title, instruction: s.instruction, expected_observation: s.expected, interaction_type: s.event ? "simulation" : "confirm", interaction_config: J(s.event ? { event: s.event } : null), display_order: i + 1 })));
  await children(conn, "biology_experiment_simulations", "experiment_id", exps.changed, expId, (e) => [{ template_id: templates.id(e.type), configuration: J(e.config) }]);
  await children(conn, "biology_experiment_organisms", "experiment_id", exps.changed, expId, (e) => [...new Set(e.organisms)].map((o) => ({ organism_id: organisms.id(o), relationship_type: "studied" })));
  // Procedure supplies such as swabs are materials, because they are not instruments of the tray.
  const isInstrument = (id) => INSTRUMENTS.some((i) => i.id === id);
  await children(conn, "biology_experiment_instruments", "experiment_id", exps.changed, expId, (e) => [...new Set(e.instruments)].filter(isInstrument).map((i, n) => ({ instrument_id: instruments.id(i), display_order: n })));
  await children(conn, "biology_experiment_materials", "experiment_id", exps.changed, expId, (e) => [...e.materials, ...e.instruments.filter((i) => !isInstrument(i)).map((i) => i.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()))].map((m, n) => ({ material_name: m, material_type: "virtual", display_order: n })));
  await children(conn, "biology_experiment_models", "experiment_id", exps.changed, expId, (e) => [...new Set([...(e.config.organisms || []).map((o) => `organism-${o}`), ...(e.config.organ && ORGANS.some((o) => o.id === e.config.organ) ? [`organ-${e.config.organ}`] : []), ...(e.type === "microscopy" ? ["microscope-compound"] : [])])].map((m, n) => ({ model_id: models.id(m), model_role: n ? "comparison" : "main", display_order: n })));
  return stats;
}

/** Creates the tables, then seeds inside one transaction. CREATE TABLE commits by itself in MySQL, so it runs first. */
export async function installBiology(pool, { schemaOnly = false } = {}) {
  const conn = await pool.getConnection();
  try {
    await applyBiologySchema(conn);
    if (schemaOnly) return {};
    await conn.beginTransaction();
    try { const stats = await seedBiology(conn); await conn.commit(); return stats; }
    catch (e) { await conn.rollback(); throw e; }
  } finally { conn.release(); }
}
