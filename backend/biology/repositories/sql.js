/** Shared query helpers. Rows come back in camelCase with JSON columns parsed (MySQL returns objects, MariaDB strings). */
import pool from "../../lib/mysql.js";

const JSON_COLUMNS = new Set(["animation_config", "camera_config", "material_config", "metadata", "mesh_names", "playback_config", "learning_objectives", "link_config", "characteristics", "anatomy_details", "annotation_position", "symptoms_overview", "visual_configuration", "baseline_state", "visual_effect_config", "components", "colour_configuration", "objective_configuration", "lighting_configuration", "focus_configuration", "settings", "magnification_config", "specimen_config", "interaction_config", "default_configuration", "configuration", "initial_state", "current_state", "observation_data", "action_data"]);
const HIDDEN = new Set(["seed_hash", "updated_by"]);
export const parseJson = (v) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return null; } };
export const camel = (s) => s.replace(/_(\w)/g, (_, c) => c.toUpperCase());
export const isJson = (column) => JSON_COLUMNS.has(column);
export const shape = (row) => Object.fromEntries(Object.entries(row).filter(([k]) => !HIDDEN.has(k)).map(([k, v]) => [camel(k), JSON_COLUMNS.has(k) ? parseJson(v) : v]));

export const run = async (sql, params = []) => (await pool.query(sql, params))[0];
export const rows = async (sql, params) => (await run(sql, params)).map(shape);
export const one = async (sql, params) => (await rows(sql, params))[0] || null;
/** Text for LIKE, with its wildcards taken literally. */
export const like = (q) => `%${String(q).slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;
export { pool };
