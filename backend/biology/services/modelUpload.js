/** Stores a GLB file uploaded by an owner: checks the content, moves it to the model folder and creates its database rows. */
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { badRequest } from "../../lib/errors.js";
import { pool } from "../repositories/sql.js";
import * as admin from "./adminService.js";
import { GlbError, inspectGlb, triangles } from "./glbInspector.js";
import { stored } from "./guard.js";

export const MAX_BYTES = 60 * 1024 * 1024;
const FOLDER = path.join(process.cwd(), "uploads", "biology-models");
const discard = (files) => Promise.all((files || []).map((f) => (f.path ? fs.unlink(f.path).catch(() => {}) : null)));
const readable = (s) => s.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").slice(0, 120);
export { discard };

export async function uploadModel(files, body, owner) {
  let target = null;
  try {
    const [file] = files || [];
    if (!file || files.length !== 1) throw badRequest("Send exactly one GLB file.");
    if (!/\.glb$/i.test(file.originalname || "")) throw badRequest("Only .glb files can be uploaded.");
    const buffer = file.buffer ?? (file.size > MAX_BYTES ? null : await fs.readFile(file.path));
    if (!buffer || buffer.length > MAX_BYTES) throw badRequest("The file is larger than 60 MB. Compress it with meshopt first.");
    let info;
    try { info = inspectGlb(buffer); } catch (e) { if (e instanceof GlbError) throw badRequest(e.message); throw e; }
    if (!info.meshes.length) throw badRequest("The file contains no mesh.");
    if (info.externalFiles.length) throw badRequest("The file refers to other files. Export it as one GLB with embedded textures.");
    if (info.compression === "draco") throw badRequest("Draco compression is not supported by the viewer. Use meshopt or no compression.");
    const name = String(body?.name || file.originalname.replace(/\.glb$/i, "")).trim().slice(0, 200) || "Uploaded model", id = crypto.randomBytes(8).toString("hex");
    await fs.mkdir(FOLDER, { recursive: true });
    target = path.join(FOLDER, `${id}.glb`);
    await fs.writeFile(target, buffer, { flag: "wx" });
    const warnings = [info.meshes.some((m) => m.duplicate) && "Some meshes share a name, so they are selected together.", triangles(info) > 500_000 && "The model has more than 500,000 triangles and may be slow on small devices.", info.meshes.every((m) => /^(mesh|node|object|primitive)[_.\d]*$/i.test(m.name)) && "The meshes have no meaningful names. Rename them before mapping structures."].filter(Boolean);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [r] = await stored(() => conn.query("INSERT INTO biology_3d_models SET ?", [{
        model_name: name, model_slug: `upload-${id}`, model_type: String(body?.type || "organism").slice(0, 40), file_url: `/uploads/biology-models/${id}.glb`, file_format: "glb", file_size: buffer.length, compression_type: info.compression, is_animated: info.animations.length ? 1 : 0, updated_by: owner,
        metadata: JSON.stringify({ meshes: info.meshes, materials: info.materials, triangles: triangles(info), textures: info.textures, warnings, illustrative: false }),
      }]));
      const layers = [...new Set(info.meshes.map((m) => m.name))].slice(0, 300), seen = new Set();
      for (const [i, mesh] of layers.entries()) { const layer = readable(mesh); if (seen.has(layer.toLowerCase())) continue; seen.add(layer.toLowerCase()); await conn.query("INSERT INTO biology_model_layers (model_id, layer_name, mesh_names, display_order) VALUES (?, ?, ?, ?)", [r.insertId, layer, JSON.stringify([mesh]), i]); }
      for (const a of new Map(info.animations.map((x) => [x.name.toLowerCase(), x])).values()) await conn.query("INSERT INTO biology_model_animations (model_id, animation_name, animation_clip, playback_config) VALUES (?, ?, ?, ?)", [r.insertId, a.name.slice(0, 120), a.name.slice(0, 160), JSON.stringify({ seconds: a.seconds, loop: true })]);
      await conn.commit();
      target = null;
      return { model: await admin.get("models", r.insertId), warnings };
    } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  } finally {
    if (target) await fs.unlink(target).catch(() => {});
    await discard(files);
  }
}
