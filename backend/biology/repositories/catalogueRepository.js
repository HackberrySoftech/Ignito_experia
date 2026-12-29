/** Published biology content. Only active rows are returned. */
import { like, one, rows, run } from "./sql.js";

/** Rows are addressed by numeric id or by slug. */
const by = (alias, key) => (/^\d+$/.test(String(key)) ? [`${alias}.id = ?`, Number(key)] : [`${alias}.slug = ?`, String(key)]);
/** Runs a filtered list with paging. `filters`: [condition, value] pairs; empty values are skipped. */
async function list({ select, from, where = [], filters = [], q, search = [], order, page = 1, limit = 100 }) {
  const cond = [...where], params = [];
  for (const [sql, value] of filters) if (value !== undefined && value !== null && value !== "") { cond.push(sql); params.push(value); }
  if (q && search.length) { cond.push(`(${search.map((c) => `${c} LIKE ?`).join(" OR ")})`); params.push(...search.map(() => like(q))); }
  const size = Math.min(200, Math.max(1, Number(limit) || 100)), at = Math.max(1, Math.floor(Number(page) || 1)), w = cond.length ? ` WHERE ${cond.join(" AND ")}` : "";
  const [{ n }] = await run(`SELECT COUNT(*) AS n FROM ${from}${w}`, params);
  return { items: await rows(`SELECT ${select} FROM ${from}${w} ORDER BY ${order} LIMIT ? OFFSET ?`, [...params, size, (at - 1) * size]), total: Number(n), page: at, limit: size };
}
/** A category and everything below it, so that "bacteria" also finds cocci and bacilli. */
async function branch(slug) {
  if (!slug) return null;
  const all = await run("SELECT id, parent_id, slug FROM biology_categories WHERE status = 'active'"), out = all.filter((c) => c.slug === slug).map((c) => c.id);
  for (let i = 0; i < out.length; i++) for (const c of all) if (c.parent_id === out[i] && !out.includes(c.id)) out.push(c.id);
  return out.length ? out : [0];
}

export const categories = () => rows(`SELECT c.id, c.parent_id, p.slug AS parent, c.slug, c.name, c.description, c.icon, c.thumbnail_url,
  (SELECT COUNT(*) FROM biology_organisms o WHERE o.category_id = c.id AND o.status = 'active') AS organisms,
  (SELECT COUNT(*) FROM biology_experiments e WHERE e.category_id = c.id AND e.status = 'active') AS experiments,
  (SELECT COUNT(*) FROM biology_topics t WHERE t.category_id = c.id AND t.status = 'active') AS topics
  FROM biology_categories c LEFT JOIN biology_categories p ON p.id = c.parent_id WHERE c.status = 'active' ORDER BY c.display_order, c.id`);
export const levels = () => rows(`SELECT l.id, l.slug, l.name, l.description,
  (SELECT COUNT(*) FROM biology_topics t WHERE t.level_id = l.id AND t.status = 'active') AS topics,
  (SELECT COUNT(*) FROM biology_experiments e WHERE e.level_id = l.id AND e.status = 'active') AS experiments
  FROM biology_learning_levels l WHERE l.status = 'active' ORDER BY l.display_order, l.id`);

const TOPIC = "biology_topics t JOIN biology_learning_levels l ON l.id = t.level_id LEFT JOIN biology_categories c ON c.id = t.category_id";
export async function topics({ level, category, q, page, limit }) {
  return list({ select: "t.id, t.slug, t.title, t.description, t.learning_objectives, t.link_config, t.thumbnail_url, l.slug AS level, c.slug AS category", from: TOPIC, where: ["t.status = 'active'", "l.status = 'active'"], filters: [["l.slug = ?", level], ["t.category_id IN (?)", await branch(category)]], q, search: ["t.title", "t.description", "t.theory"], order: "l.display_order, t.display_order, t.id", page, limit });
}
export const topic = (key) => { const [w, v] = by("t", key); return one(`SELECT t.*, l.slug AS level, c.slug AS category, c.name AS category_name FROM ${TOPIC} WHERE ${w} AND t.status = 'active'`, [v]); };

const ORGANISM = "biology_organisms o JOIN biology_categories c ON c.id = o.category_id LEFT JOIN biology_learning_levels l ON l.id = o.level_id LEFT JOIN biology_organism_models om ON om.organism_id = o.id AND om.is_primary = 1 AND om.representation_type = 'whole-organism' LEFT JOIN biology_3d_models m ON m.id = om.model_id AND m.status = 'active'";
const ORGANISM_FIELDS = "o.id, o.slug, o.scientific_name, o.common_name, o.organism_type, o.morphology, o.shape, o.gram_reaction, o.size_description, o.description, o.thumbnail_url, c.slug AS category, c.name AS category_name, l.slug AS level, m.id AS model_id, m.file_url, m.file_format, m.metadata, m.camera_config";
export async function organisms({ category, type, level, gram, q, page, limit }) {
  return list({ select: ORGANISM_FIELDS, from: ORGANISM, where: ["o.status = 'active'", "c.status = 'active'"], filters: [["o.category_id IN (?)", await branch(category)], ["o.organism_type = ?", type], ["l.slug = ?", level], ["o.gram_reaction = ?", gram]], q, search: ["o.scientific_name", "o.common_name", "o.morphology", "o.description", "o.gram_reaction"], order: "c.display_order, o.display_order, o.id", page, limit });
}
export const organismStructures = (id) => rows("SELECT id, structure_name AS name, scientific_description AS description, biological_function, mesh_name AS mesh, position FROM biology_organism_structures WHERE organism_id = ? ORDER BY display_order, id", [id]);
export async function organism(key) {
  const [w, v] = by("o", key);
  const o = await one(`SELECT ${ORGANISM_FIELDS}, o.category_id, o.classification, o.characteristics, o.habitat, o.educational_notes FROM ${ORGANISM} WHERE ${w} AND o.status = 'active' LIMIT 1`, [v]);
  if (!o) return null;
  const [taxonomy, structures, models, diseases, experiments, specimens, related] = await Promise.all([
    one("SELECT domain, kingdom, phylum, class_name, order_name, family, genus, species, subspecies FROM biology_taxonomy WHERE organism_id = ?", [o.id]),
    organismStructures(o.id),
    rows("SELECT m.id, m.model_name, m.file_url, m.file_format, m.metadata, m.camera_config, om.representation_type, om.is_primary FROM biology_organism_models om JOIN biology_3d_models m ON m.id = om.model_id WHERE om.organism_id = ? AND m.status = 'active' ORDER BY om.is_primary DESC, om.display_order", [o.id]),
    rows("SELECT d.slug, d.name, d.description, od.relationship_type FROM biology_organism_diseases od JOIN biology_diseases d ON d.id = od.disease_id WHERE od.organism_id = ? AND d.status = 'active' ORDER BY d.name", [o.id]),
    rows("SELECT e.slug, e.title, e.simulation_type FROM biology_experiment_organisms eo JOIN biology_experiments e ON e.id = eo.experiment_id WHERE eo.organism_id = ? AND e.status = 'active' ORDER BY e.display_order", [o.id]),
    rows("SELECT slug, name, description FROM biology_specimens WHERE organism_id = ? AND status = 'active' ORDER BY display_order", [o.id]),
    // Shared diseases count most, then the same category and wall type.
    rows(`SELECT o.slug, o.scientific_name, o.common_name, o.organism_type,
      (o.category_id = ?) * 3 + (o.gram_reaction <=> ? AND o.gram_reaction IS NOT NULL) + 2 * (SELECT COUNT(*) FROM biology_organism_diseases a JOIN biology_organism_diseases b ON a.disease_id = b.disease_id WHERE a.organism_id = o.id AND b.organism_id = ?) AS score
      FROM biology_organisms o WHERE o.id <> ? AND o.organism_type = ? AND o.status = 'active' ORDER BY score DESC, o.display_order LIMIT 6`, [o.categoryId, o.gramReaction, o.id, o.id, o.organismType]),
  ]);
  return { ...o, taxonomy, structures, models, diseases, experiments, specimens, related };
}

export const systems = () => rows("SELECT s.id, s.slug, s.name, s.description, s.thumbnail_url, (SELECT COUNT(*) FROM biology_organs o WHERE o.body_system_id = s.id AND o.status = 'active') AS organs FROM biology_body_systems s WHERE s.status = 'active' ORDER BY s.display_order, s.id");
export async function system(key) {
  const [w, v] = by("s", key), s = await one(`SELECT s.id, s.slug, s.name, s.description FROM biology_body_systems s WHERE ${w} AND s.status = 'active'`, [v]);
  return s && { ...s, organs: (await organs({ limit: 200 })).items.filter((o) => o.system === s.slug || o.anatomyDetails?.alsoIn?.includes(s.slug)) };
}
const ORGAN = "biology_organs o JOIN biology_body_systems s ON s.id = o.body_system_id LEFT JOIN biology_3d_models m ON m.id = o.model_id AND m.status = 'active'";
const ORGAN_FIELDS = "o.id, o.slug, o.name, o.description, o.function, o.anatomy_details, o.thumbnail_url, s.slug AS system, s.name AS system_name, m.id AS model_id, m.file_url, m.file_format, m.metadata, m.camera_config";
export const organs = ({ system: s, q, page, limit }) => list({ select: ORGAN_FIELDS, from: ORGAN, where: ["o.status = 'active'", "s.status = 'active'"], filters: [["s.slug = ?", s]], q, search: ["o.name", "o.description", "o.function"], order: "s.display_order, o.display_order, o.id", page, limit });
export const organStructures = (id) => rows("SELECT id, parent_structure_id, structure_name AS name, mesh_name AS mesh, description, `function` AS biological_function, anatomical_layer, annotation_position FROM biology_anatomical_structures WHERE organ_id = ? ORDER BY display_order, id", [id]);
export async function organ(key) {
  const [w, v] = by("o", key), o = await one(`SELECT ${ORGAN_FIELDS} FROM ${ORGAN} WHERE ${w} AND o.status = 'active'`, [v]);
  if (!o) return null;
  const [structures, layers, annotations, diseases, experiments] = await Promise.all([
    organStructures(o.id),
    rows("SELECT layer_name AS name, mesh_names, default_visibility FROM biology_model_layers WHERE model_id = ? ORDER BY display_order", [o.modelId]),
    rows("SELECT annotation_name AS name, mesh_name AS mesh, position_x AS x, position_y AS y, position_z AS z, description, `function` AS biological_function FROM biology_model_annotations WHERE model_id = ? ORDER BY display_order", [o.modelId]),
    rows("SELECT d.slug, d.name, d.description FROM biology_disease_states ds JOIN biology_diseases d ON d.id = ds.disease_id WHERE ds.organ_id = ? AND ds.status = 'active' AND d.status = 'active' ORDER BY d.name", [o.id]),
    rows("SELECT e.slug, e.title, e.simulation_type FROM biology_experiment_models em JOIN biology_experiments e ON e.id = em.experiment_id WHERE em.model_id = ? AND e.status = 'active' ORDER BY e.display_order", [o.modelId]),
  ]);
  return { ...o, structures, layers, annotations, diseases, experiments };
}

export const diseases = ({ category, q, page, limit }) => list({ select: "d.id, d.slug, d.name, d.disease_category, d.description, d.symptoms_overview, (SELECT o.slug FROM biology_disease_states ds JOIN biology_organs o ON o.id = ds.organ_id WHERE ds.disease_id = d.id AND ds.status = 'active' LIMIT 1) AS organ", from: "biology_diseases d", where: ["d.status = 'active'"], filters: [["d.disease_category = ?", category]], q, search: ["d.name", "d.description", "d.symptoms_overview"], order: "d.disease_category, d.name", page, limit });
export async function disease(key) {
  const [w, v] = by("d", key), d = await one(`SELECT d.* FROM biology_diseases d WHERE ${w} AND d.status = 'active'`, [v]);
  if (!d) return null;
  const [states, organisms_] = await Promise.all([
    rows("SELECT o.slug AS organ, o.name AS organ_name, ds.visual_configuration, ds.pathology_description, ds.baseline_state FROM biology_disease_states ds JOIN biology_organs o ON o.id = ds.organ_id WHERE ds.disease_id = ? AND ds.status = 'active' AND o.status = 'active'", [d.id]),
    rows("SELECT o.slug, o.scientific_name, o.common_name, o.organism_type, od.relationship_type FROM biology_organism_diseases od JOIN biology_organisms o ON o.id = od.organism_id WHERE od.disease_id = ? AND o.status = 'active' ORDER BY o.display_order", [d.id]),
  ]);
  return { ...d, states, organisms: organisms_ };
}

export const models = ({ type, q, page, limit }) => list({ select: "m.id, m.model_slug AS slug, m.model_name, m.model_type, m.file_url, m.file_format, m.file_size, m.compression_type, m.metadata, m.camera_config", from: "biology_3d_models m", where: ["m.status = 'active'"], filters: [["m.model_type = ?", type]], q, search: ["m.model_name"], order: "m.id", page, limit });
export async function model(key) {
  const id = /^\d+$/.test(String(key)), m = await one(`SELECT m.*, m.model_slug AS slug FROM biology_3d_models m WHERE ${id ? "m.id" : "m.model_slug"} = ? AND m.status = 'active'`, [key]);
  if (!m) return null;
  const [layers, animations, annotations] = await Promise.all([
    rows("SELECT layer_name AS name, mesh_names, default_visibility FROM biology_model_layers WHERE model_id = ? ORDER BY display_order", [m.id]),
    rows("SELECT animation_name AS name, animation_clip AS clip, description, playback_config FROM biology_model_animations WHERE model_id = ? ORDER BY id", [m.id]),
    rows("SELECT annotation_name AS name, mesh_name AS mesh, position_x AS x, position_y AS y, position_z AS z, description, `function` AS biological_function FROM biology_model_annotations WHERE model_id = ? ORDER BY display_order", [m.id]),
  ]);
  return { ...m, layers, animations, annotations };
}

const EXPERIMENT = "biology_experiments e JOIN biology_learning_levels l ON l.id = e.level_id JOIN biology_categories c ON c.id = e.category_id";
const EXPERIMENT_FIELDS = "e.id, e.slug, e.experiment_code AS code, e.title, e.short_description, e.estimated_duration, e.difficulty, e.simulation_type, e.thumbnail_url, l.slug AS level, c.slug AS category, c.name AS category_name";
export async function experiments({ level, category, type, q, page, limit }) {
  return list({ select: `${EXPERIMENT_FIELDS}, (SELECT COUNT(*) FROM biology_experiment_steps s WHERE s.experiment_id = e.id) AS steps, (SELECT configuration FROM biology_experiment_simulations x WHERE x.experiment_id = e.id) AS configuration`, from: EXPERIMENT, where: ["e.status = 'active'", "l.status = 'active'"], filters: [["l.slug = ?", level], ["e.category_id IN (?)", await branch(category)], ["e.simulation_type = ?", type]], q, search: ["e.title", "e.short_description", "e.theory"], order: "l.display_order, e.display_order, e.id", page, limit });
}
export const experimentSteps = (id) => rows("SELECT step_number, title, description, instruction, expected_observation, interaction_type, interaction_config FROM biology_experiment_steps WHERE experiment_id = ? ORDER BY step_number", [id]);
export const experimentRow = (key) => { const [w, v] = by("e", key); return one(`SELECT ${EXPERIMENT_FIELDS} FROM ${EXPERIMENT} WHERE ${w} AND e.status = 'active'`, [v]); };
export async function experiment(key) {
  const [w, v] = by("e", key), e = await one(`SELECT ${EXPERIMENT_FIELDS}, e.detailed_description, e.theory, e.learning_objectives, e.safety_notes FROM ${EXPERIMENT} WHERE ${w} AND e.status = 'active'`, [v]);
  if (!e) return null;
  const [steps, simulation, materials, instruments_, organisms_, topic_] = await Promise.all([
    experimentSteps(e.id),
    one("SELECT x.configuration, x.initial_state, t.slug AS template, t.engine_type, t.default_configuration FROM biology_experiment_simulations x JOIN biology_simulation_templates t ON t.id = x.template_id WHERE x.experiment_id = ?", [e.id]),
    rows("SELECT material_name AS name, material_type AS type, description FROM biology_experiment_materials WHERE experiment_id = ? ORDER BY display_order", [e.id]),
    rows("SELECT i.slug, i.name, ei.purpose FROM biology_experiment_instruments ei JOIN biology_instruments i ON i.id = ei.instrument_id WHERE ei.experiment_id = ? AND i.status = 'active' ORDER BY ei.display_order", [e.id]),
    rows("SELECT o.slug, o.scientific_name, o.common_name FROM biology_experiment_organisms eo JOIN biology_organisms o ON o.id = eo.organism_id WHERE eo.experiment_id = ? AND o.status = 'active' ORDER BY o.display_order", [e.id]),
    one("SELECT t.slug, t.title FROM biology_experiments e JOIN biology_topics t ON t.id = e.topic_id WHERE e.id = ? AND t.status = 'active'", [e.id]),
  ]);
  return { ...e, steps, simulation, materials, instruments: instruments_, organisms: organisms_, topic: topic_ };
}

export const microscopes = () => rows("SELECT id, slug, name, microscope_type, eyepiece_magnification, objective_configuration, lighting_configuration, focus_configuration, settings FROM biology_microscopes WHERE status = 'active' ORDER BY id");
const SPECIMEN = "biology_specimens s LEFT JOIN biology_organisms o ON o.id = s.organism_id LEFT JOIN biology_organism_models om ON om.organism_id = o.id AND om.is_primary = 1 AND om.representation_type = 'whole-organism' LEFT JOIN biology_3d_models m ON m.id = om.model_id LEFT JOIN biology_staining_methods st ON st.id = s.staining_method_id";
const SPECIMEN_FIELDS = "s.id, s.slug, s.name, s.specimen_type, s.blood_cell_type, s.description, s.magnification_config, s.specimen_config, s.thumbnail_url, o.slug AS organism, o.scientific_name, st.slug AS stain";
export const specimens = ({ type, q, page, limit }) => list({ select: SPECIMEN_FIELDS, from: SPECIMEN, where: ["s.status = 'active'"], filters: [["s.specimen_type = ?", type]], q, search: ["s.name", "s.description"], order: "s.display_order, s.id", page, limit });
export const specimenObservations = () => rows("SELECT specimen_id, magnification, observation_description AS text FROM biology_specimen_observations ORDER BY specimen_id, magnification");
export async function specimen(key) {
  const [w, v] = by("s", key), s = await one(`SELECT ${SPECIMEN_FIELDS} FROM ${SPECIMEN} WHERE ${w} AND s.status = 'active' LIMIT 1`, [v]);
  return s && { ...s, observations: await rows("SELECT magnification, observation_description AS text FROM biology_specimen_observations WHERE specimen_id = ? ORDER BY magnification", [s.id]) };
}
const STAIN = "SELECT id, slug, name, description, scientific_principle, staining_category, colour_configuration, educational_notes FROM biology_staining_methods m WHERE m.status = 'active'";
export const stainingMethods = () => rows(`${STAIN} ORDER BY m.display_order, m.id`);
export async function stainingMethod(key) {
  const [w, v] = by("m", key), m = await one(`${STAIN} AND ${w}`, [v]);
  return m && { ...m, steps: await rows("SELECT step_number, title, description, visual_configuration, expected_observation FROM biology_staining_steps WHERE staining_method_id = ? ORDER BY step_number", [m.id]) };
}
export const instruments = ({ q, category, page, limit }) => list({ select: "i.id, i.slug, i.name, i.instrument_category, i.description, i.purpose, i.components, i.animation_config, i.safety_notes", from: "biology_instruments i", where: ["i.status = 'active'"], filters: [["i.instrument_category = ?", category]], q, search: ["i.name", "i.purpose"], order: "i.display_order, i.id", page, limit });
export const instrument = (key) => { const [w, v] = by("i", key); return one(`SELECT i.id, i.slug, i.name, i.instrument_category, i.description, i.purpose, i.components, i.animation_config, i.safety_notes FROM biology_instruments i WHERE ${w} AND i.status = 'active'`, [v]); };

/** Search across the whole laboratory. */
export async function search(q) {
  const [o, a, d, e, t] = await Promise.all([organisms({ q, limit: 8 }), organs({ q, limit: 6 }), diseases({ q, limit: 6 }), experiments({ q, limit: 8 }), topics({ q, limit: 6 })]);
  return {
    organisms: o.items.map((x) => ({ slug: x.slug, name: x.scientificName, note: x.commonName })), organs: a.items.map((x) => ({ slug: x.slug, name: x.name })),
    diseases: d.items.map((x) => ({ slug: x.slug, name: x.name, organ: x.organ })), experiments: e.items.map((x) => ({ slug: x.slug, name: x.title, type: x.simulationType })), topics: t.items.map((x) => ({ slug: x.slug, name: x.title, note: x.level })),
  };
}
