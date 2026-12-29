/**
 * Everything an owner can edit. One entry per table; the admin API and the owner screens are both built from this list.
 * Field syntax: "column:type" with "!" for required. Types: text(n), long, slug, int, number, bool, json, list, status, enum(a|b), ref(resource).
 */
const field = (spec) => {
  const [, name, type, args, required] = spec.match(/^(\w+):(\w+)(?:\(([^)]*)\))?(!)?$/);
  const f = { name, type, required: Boolean(required) };
  if (type === "text") f.max = Number(args) || 200;
  if (type === "enum") f.options = args.split("|");
  if (type === "ref") f.resource = args;
  return f;
};
/** `title` is the column shown in lists. `parent` marks child tables: changing one protects its parent from the seed. */
const r = (label, table, title, fields, extra = {}) => ({ label, table: `biology_${table}`, title, fields: fields.trim().split(/\s+/).map(field), soft: /status:status/.test(fields), seeded: !extra.parent, ...extra });
const REP = "enum(whole-organism|cross-section|internal-structure|external-structure|animation|microscopic-appearance)";
export const RESOURCES = {
  levels: r("Learning levels", "learning_levels", "name", "name:text(80)! slug:slug! description:long display_order:int status:status"),
  categories: r("Categories", "categories", "name", "name:text(120)! slug:slug! parent_id:ref(categories) description:long icon:text(64) thumbnail_url:text(500) display_order:int status:status"),
  topics: r("Topics", "topics", "title", "title:text(200)! slug:slug! level_id:ref(levels)! category_id:ref(categories) parent_topic_id:ref(topics) description:long learning_objectives:list theory:long safety_notes:long link_config:json thumbnail_url:text(500) display_order:int status:status"),
  organisms: r("Organisms and cells", "organisms", "scientific_name", "scientific_name:text(200)! common_name:text(200) slug:slug! category_id:ref(categories)! level_id:ref(levels) organism_type:enum(bacterium|virus|fungus|protozoan|helminth|blood-cell|cell)! morphology:text(300) shape:text(80) gram_reaction:text(80) size_description:text(160) classification:text(300) description:long characteristics:list habitat:text(400) educational_notes:long thumbnail_url:text(500) display_order:int status:status"),
  taxonomy: r("Taxonomy", "taxonomy", "species", "organism_id:ref(organisms)! domain:text(120) kingdom:text(120) phylum:text(120) class_name:text(120) order_name:text(120) family:text(120) genus:text(120) species:text(120) subspecies:text(120)", { parent: "organism_id" }),
  "organism-structures": r("Organism structures", "organism_structures", "structure_name", "organism_id:ref(organisms)! structure_name:text(160)! mesh_name:text(160) scientific_description:long biological_function:long position:enum(external|internal) display_order:int", { parent: "organism_id" }),
  "organism-models": r("Organism 3D models", "organism_models", "representation_type", `organism_id:ref(organisms)! model_id:ref(models)! representation_type:${REP} is_primary:bool display_order:int`, { parent: "organism_id" }),
  "organism-diseases": r("Organism and disease links", "organism_diseases", "relationship_type", "organism_id:ref(organisms)! disease_id:ref(diseases)! relationship_type:text(40) notes:text(500)", { parent: "organism_id" }),
  systems: r("Body systems", "body_systems", "name", "name:text(120)! slug:slug! description:long model_id:ref(models) thumbnail_url:text(500) display_order:int status:status"),
  organs: r("Organs", "organs", "name", "name:text(160)! slug:slug! body_system_id:ref(systems)! description:long function:long anatomy_details:json model_id:ref(models) thumbnail_url:text(500) display_order:int status:status"),
  "organ-structures": r("Anatomical structures", "anatomical_structures", "structure_name", "organ_id:ref(organs)! parent_structure_id:ref(organ-structures) structure_name:text(160)! mesh_name:text(160) description:long function:long anatomical_layer:text(80) annotation_position:json display_order:int", { parent: "organ_id" }),
  diseases: r("Diseases", "diseases", "name", "name:text(200)! slug:slug! disease_category:text(80)! description:long symptoms_overview:list transmission_overview:long pathophysiology:long diagnostic_concepts:long prevention:long thumbnail_url:text(500) status:status"),
  "disease-states": r("Organ changes in disease", "disease_states", "pathology_description", "disease_id:ref(diseases)! organ_id:ref(organs)! disease_model_id:ref(models) visual_configuration:json pathology_description:long baseline_state:json status:status", { parent: "disease_id" }),
  models: r("3D models", "3d_models", "model_name", "model_name:text(200)! model_slug:slug! model_type:text(40)! category_id:ref(categories) file_url:text(500) thumbnail_url:text(500) file_format:enum(glb|gltf|procedural) model_version:text(20) is_animated:bool animation_config:json camera_config:json material_config:json metadata:json status:status"),
  layers: r("Model layers", "model_layers", "layer_name", "model_id:ref(models)! layer_name:text(120)! mesh_names:list! default_visibility:bool display_order:int", { parent: "model_id" }),
  animations: r("Model animations", "model_animations", "animation_name", "model_id:ref(models)! animation_name:text(120)! animation_clip:text(160)! description:long playback_config:json", { parent: "model_id" }),
  annotations: r("3D annotations", "model_annotations", "annotation_name", "model_id:ref(models)! structure_id:ref(organ-structures) annotation_name:text(160)! mesh_name:text(160) position_x:number position_y:number position_z:number description:long function:long display_order:int", { parent: "model_id" }),
  experiments: r("Experiments", "experiments", "title", "title:text(200)! slug:slug! experiment_code:text(30)! category_id:ref(categories)! topic_id:ref(topics) level_id:ref(levels)! short_description:text(500) detailed_description:long theory:long learning_objectives:list safety_notes:long estimated_duration:int difficulty:int simulation_type:text(60)! thumbnail_url:text(500) display_order:int status:status"),
  "experiment-steps": r("Experiment steps", "experiment_steps", "title", "experiment_id:ref(experiments)! step_number:int! title:text(200)! instruction:long! description:long expected_observation:long interaction_type:text(40) interaction_config:json animation_config:json display_order:int", { parent: "experiment_id" }),
  "experiment-simulations": r("Experiment simulation setup", "experiment_simulations", "id", "experiment_id:ref(experiments)! template_id:ref(templates)! configuration:json initial_state:json", { parent: "experiment_id" }),
  "experiment-organisms": r("Experiment organisms", "experiment_organisms", "relationship_type", "experiment_id:ref(experiments)! organism_id:ref(organisms)! relationship_type:text(40)", { parent: "experiment_id" }),
  "experiment-instruments": r("Experiment instruments", "experiment_instruments", "purpose", "experiment_id:ref(experiments)! instrument_id:ref(instruments)! purpose:text(300) display_order:int", { parent: "experiment_id" }),
  "experiment-materials": r("Experiment materials", "experiment_materials", "material_name", "experiment_id:ref(experiments)! material_name:text(160)! material_type:text(60) description:long model_id:ref(models) display_order:int", { parent: "experiment_id" }),
  microscopes: r("Microscope settings", "microscopes", "name", "name:text(160)! slug:slug! microscope_type:text(60)! model_id:ref(models) eyepiece_magnification:int objective_configuration:json! lighting_configuration:json focus_configuration:json settings:json status:status"),
  specimens: r("Specimens", "specimens", "name", "name:text(200)! slug:slug! specimen_type:text(60)! category_id:ref(categories) organism_id:ref(organisms) blood_cell_type:text(80) staining_method_id:ref(staining-methods) model_id:ref(models) description:long magnification_config:json specimen_config:json! thumbnail_url:text(500) display_order:int status:status"),
  "specimen-observations": r("Specimen observations", "specimen_observations", "observation_description", "specimen_id:ref(specimens)! magnification:int! observation_description:long! visual_configuration:json display_order:int", { parent: "specimen_id" }),
  "staining-methods": r("Staining methods", "staining_methods", "name", "name:text(120)! slug:slug! staining_category:text(60) description:long scientific_principle:long colour_configuration:json educational_notes:long display_order:int status:status"),
  "staining-steps": r("Staining steps", "staining_steps", "title", "staining_method_id:ref(staining-methods)! step_number:int! title:text(160)! description:long visual_configuration:json expected_observation:long", { parent: "staining_method_id" }),
  instruments: r("Instruments", "instruments", "name", "name:text(160)! slug:slug! instrument_category:text(80)! purpose:long description:long components:list model_id:ref(models) animation_config:json safety_notes:long display_order:int status:status"),
  templates: r("Simulation templates", "simulation_templates", "name", "name:text(160)! slug:slug! simulation_type:text(60)! engine_type:text(80)! description:long default_configuration:json status:status"),
  "template-parameters": r("Template parameters", "simulation_parameters", "parameter_name", "template_id:ref(templates)! parameter_name:text(80)! parameter_type:text(30)! default_value:text(200) min_value:number max_value:number configuration:json", { parent: "template_id" }),
};
/** Child tables shown inside the editor of each parent. */
export const childrenOf = (key) => Object.entries(RESOURCES).filter(([, x]) => x.parent && x.fields.find((f) => f.name === x.parent).resource === key).map(([k]) => k);
/** Sections of the owner menu. `filter` narrows a shared table, for example bacteria among all organisms. */
export const SECTIONS = [
  ["Structure", [["Categories", "categories"], ["Learning levels", "levels"], ["Topics", "topics"]]],
  ["Microorganisms and cells", [["All organisms", "organisms"], ["Bacteria", "organisms", { organism_type: "bacterium" }], ["Viruses", "organisms", { organism_type: "virus" }], ["Fungi", "organisms", { organism_type: "fungus" }], ["Parasites", "organisms", { organism_type: "protozoan,helminth" }], ["Blood cells", "organisms", { organism_type: "blood-cell" }]]],
  ["Human body", [["Organs and anatomy", "organs"], ["Body systems", "systems"], ["Diseases", "diseases"]]],
  ["3D assets", [["3D models", "models"], ["3D annotations", "annotations"]]],
  ["Experiments", [["Experiments", "experiments"], ["Experiment steps", "experiment-steps"], ["Simulation templates", "templates"]]],
  ["Laboratory", [["Microscope settings", "microscopes"], ["Specimens", "specimens"], ["Staining methods", "staining-methods"], ["Instruments", "instruments"]]],
].map(([title, items]) => ({ title, items: items.map(([name, resource, filter]) => ({ name, resource, filter: filter || {} })) }));
