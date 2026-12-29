/** Owner editing of the laboratory content. Table and column names come only from the resource list, values are always bound. */
import { badRequest, HttpError, notFound } from "../../lib/errors.js";
import { isJson, like, parseJson, pool, run } from "../repositories/sql.js";
import { stored } from "./guard.js";
import { childrenOf, RESOURCES, SECTIONS } from "./resources.js";
import { TEMPLATES } from "../data/experiments.js";

const resource = (key) => { const r = Object.hasOwn(RESOURCES, key) ? RESOURCES[key] : null; if (!r) throw notFound("Unknown content type"); return r; };
const rowId = (v) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw badRequest("Invalid id"); return n; };
const label = (name) => name.replace(/_id$/, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
/** Owner rows keep the database column names, so that a form field is also the column it writes. */
const shape = (row) => Object.fromEntries(Object.entries(row).filter(([k]) => k !== "seed_hash").map(([k, v]) => [k, isJson(k) ? parseJson(v) : v]));

export const meta = () => ({ sections: SECTIONS, simulationTypes: TEMPLATES.map((t) => ({ slug: t.slug, name: t.name, description: t.description })), resources: Object.fromEntries(Object.entries(RESOURCES).map(([key, r]) => [key, { label: r.label, title: r.title, parent: r.parent ?? null, children: childrenOf(key), softDelete: r.soft, fields: r.fields.map((f) => ({ ...f, label: label(f.name) })) }])) });

export const list = (key, query) => stored(async () => {
  const r = resource(key), cond = [], params = [];
  for (const f of r.fields) {
    const v = query[f.name];
    if (v === undefined || v === "" || !["enum", "ref", "status", "text", "slug"].includes(f.type)) continue;
    cond.push(`t.\`${f.name}\` IN (?)`); params.push(String(v).split(","));
  }
  const searchable = r.fields.filter((f) => ["text", "slug"].includes(f.type)).map((f) => f.name);
  if (query.q && searchable.length) { cond.push(`(${searchable.map((c) => `t.\`${c}\` LIKE ?`).join(" OR ")})`); params.push(...searchable.map(() => like(query.q))); }
  const limit = Math.min(200, Math.max(1, Number(query.limit) || 50)), page = Math.max(1, Math.floor(Number(query.page) || 1)), where = cond.length ? ` WHERE ${cond.join(" AND ")}` : "";
  const order = ["step_number", "display_order"].filter((c) => r.fields.some((f) => f.name === c)).map((c) => `t.\`${c}\``);
  const [{ n }] = await run(`SELECT COUNT(*) AS n FROM \`${r.table}\` t${where}`, params);
  // Names of referenced rows, so lists show "Cocci" and not 7.
  const refs = r.fields.filter((f) => f.type === "ref"), names = refs.map((f, i) => `x${i}.\`${RESOURCES[f.resource].title}\` AS \`${f.name}__name\``), joins = refs.map((f, i) => ` LEFT JOIN \`${RESOURCES[f.resource].table}\` x${i} ON x${i}.id = t.\`${f.name}\``);
  const rows = await run(`SELECT t.*${names.length ? `, ${names.join(", ")}` : ""} FROM \`${r.table}\` t${joins.join("")}${where} ORDER BY ${[r.parent && `t.\`${r.parent}\``, ...order, "t.id"].filter(Boolean).join(", ")} LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  return { items: rows.map(shape), total: Number(n), page, limit };
});
export const get = (key, id) => stored(async () => {
  const r = resource(key), [row] = await run(`SELECT * FROM \`${r.table}\` WHERE id = ?`, [rowId(id)]);
  if (!row) throw notFound(`${r.label}: entry not found`);
  return shape(row);
});
/** Options for a reference field. */
export const options = (key, q) => stored(async () => {
  const r = resource(key), params = q ? [like(q)] : [];
  return (await run(`SELECT id, \`${r.title}\` AS name FROM \`${r.table}\`${q ? ` WHERE \`${r.title}\` LIKE ?` : ""} ORDER BY \`${r.title}\` LIMIT 500`, params)).map((x) => ({ id: x.id, name: String(x.name) }));
});

const URLS = ["file_url", "thumbnail_url"];
async function clean(r, body, { partial, id }) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw badRequest("Send the entry as an object.");
  const out = {};
  for (const f of r.fields) {
    const given = Object.hasOwn(body, f.name), v = body[f.name], bad = (m) => badRequest(`${label(f.name)}: ${m}`, { field: f.name });
    if (!given && partial) continue;
    if (v === undefined || v === null || v === "" || (f.type === "list" && Array.isArray(v) && !v.length)) {
      if (f.required) throw bad("this field is required.");
      // Columns with a default keep it on creation. NULL would be refused there.
      if (given && ["int", "bool"].includes(f.type)) out[f.name] = f.name === "default_visibility" ? 1 : 0;
      else if (given && !["status", "enum"].includes(f.type)) out[f.name] = null;
      continue;
    }
    if (["text", "long", "slug"].includes(f.type)) {
      if (typeof v !== "string" && typeof v !== "number") throw bad("enter text.");
      const s = String(v).trim(), max = f.type === "text" ? f.max : f.type === "slug" ? 120 : 60_000;
      if (s.length > max) throw bad(`use at most ${max} characters.`);
      if (f.required && !s) throw bad("this field is required.");
      if (f.type === "slug" && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)) throw bad("use small letters, digits and single dashes.");
      if (URLS.includes(f.name) && !/^(\/(?!\/)|https:\/\/)[^\s"'<>\\]*$/.test(s)) throw bad("use a path that starts with / or an https address.");
      out[f.name] = s;
    } else if (f.type === "int" || f.type === "number") {
      const n = Number(v);
      if (!Number.isFinite(n) || (f.type === "int" && !Number.isInteger(n)) || Math.abs(n) > 2_000_000_000) throw bad(f.type === "int" ? "enter a whole number." : "enter a number.");
      out[f.name] = n;
    } else if (f.type === "bool") out[f.name] = v === true || v === 1 || v === "1" || v === "true" ? 1 : 0;
    else if (f.type === "status") { if (!["active", "inactive"].includes(v)) throw bad("choose active or inactive."); out[f.name] = v; }
    else if (f.type === "enum") { if (!f.options.includes(v)) throw bad(`choose one of: ${f.options.join(", ")}.`); out[f.name] = v; }
    else if (f.type === "ref") {
      const n = Number(v);
      if (!Number.isInteger(n) || !(await run(`SELECT id FROM \`${RESOURCES[f.resource].table}\` WHERE id = ?`, [n])).length) throw bad("the selected entry does not exist.");
      if (id && RESOURCES[f.resource] === r && n === id) throw bad("an entry cannot belong to itself.");
      out[f.name] = n;
    } else {
      let j = v;
      if (typeof v === "string") { try { j = JSON.parse(v); } catch { throw bad("this is not valid JSON."); } }
      if (f.type === "list" && (!Array.isArray(j) || !j.every((x) => typeof x === "string"))) throw bad("enter a list of texts.");
      if (typeof j !== "object") throw bad("enter an object or a list.");
      const s = JSON.stringify(j);
      if (s.length > 200_000) throw bad("this value is too large.");
      out[f.name] = s;
    }
  }
  if (r === RESOURCES.experiments && out.simulation_type && !TEMPLATES.some((t) => t.slug === out.simulation_type)) throw badRequest(`Simulation type: choose one of: ${TEMPLATES.map((t) => t.slug).join(", ")}.`, { field: "simulation_type" });
  return out;
}
/** A database refusal in words an owner can act on. */
async function write(work) {
  try { return await work(); } catch (e) {
    if (e.code === "ER_DUP_ENTRY") throw new HttpError("An entry with this name, slug or number already exists.", 409);
    if (e.code === "ER_ROW_IS_REFERENCED_2" || e.code === "ER_ROW_IS_REFERENCED") throw new HttpError("Other entries still use this one. Remove those links first, or set it to inactive.", 409);
    throw e;
  }
}
/** Marks the edited row, or the parent of an edited child row, so the seed script no longer changes it. */
async function protect(conn, r, id, owner) {
  let table = r.table, row = id;
  if (r.parent) {
    const [[child]] = await conn.query(`SELECT \`${r.parent}\` AS p FROM \`${r.table}\` WHERE id = ?`, [id]);
    if (!child) return;
    table = RESOURCES[r.fields.find((f) => f.name === r.parent).resource].table; row = child.p;
  }
  await conn.query(`UPDATE \`${table}\` SET updated_by = ? WHERE id = ?`, [owner, row]);
}
async function transaction(work) {
  const conn = await pool.getConnection();
  try { await conn.beginTransaction(); const out = await work(conn); await conn.commit(); return out; } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}
/** Only one model per organism can be the main one. */
const onePrimary = async (conn, r, id) => { if (r === RESOURCES["organism-models"]) await conn.query("UPDATE biology_organism_models a JOIN biology_organism_models b ON b.id = ? AND b.is_primary = 1 AND a.organism_id = b.organism_id AND a.id <> b.id SET a.is_primary = 0", [id]); };

export const create = (key, body, owner) => stored(() => write(async () => {
  const r = resource(key), data = await clean(r, body, { partial: false }), cols = Object.keys(data);
  const id = await transaction(async (conn) => {
    const [res] = await conn.query(`INSERT INTO \`${r.table}\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`, cols.map((c) => data[c]));
    await protect(conn, r, res.insertId, owner); await onePrimary(conn, r, res.insertId);
    return res.insertId;
  });
  return get(key, id);
}));
export const update = (key, idValue, body, owner) => stored(() => write(async () => {
  const r = resource(key), id = rowId(idValue);
  await get(key, id);
  const data = await clean(r, body, { partial: true, id }), cols = Object.keys(data);
  if (!cols.length) throw badRequest("There is nothing to change.");
  await transaction(async (conn) => {
    await protect(conn, r, id, owner); // the old parent, in case the row moves to another one
    await conn.query(`UPDATE \`${r.table}\` SET ${cols.map((c) => `\`${c}\` = ?`).join(", ")} WHERE id = ?`, [...cols.map((c) => data[c]), id]);
    await protect(conn, r, id, owner); await onePrimary(conn, r, id);
  });
  return get(key, id);
}));
/** Main entries are switched off and can be published again. Child rows and links are deleted. */
export const remove = (key, idValue, owner) => stored(() => write(async () => {
  const r = resource(key), id = rowId(idValue);
  await get(key, id);
  await transaction(async (conn) => {
    await protect(conn, r, id, owner);
    await conn.query(r.soft && !r.parent ? `UPDATE \`${r.table}\` SET status = 'inactive' WHERE id = ?` : `DELETE FROM \`${r.table}\` WHERE id = ?`, [id]);
  });
  return { id, deactivated: Boolean(r.soft && !r.parent) };
}));
