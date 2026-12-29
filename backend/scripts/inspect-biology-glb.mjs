/**
 * Inspects the Biology Lab GLB files and writes the asset manifest used by the database seed.
 *   node scripts/inspect-biology-glb.mjs            all files in vlab_admin/public/glb_biology and uploads/biology-models
 *   node scripts/inspect-biology-glb.mjs <file.glb> prints one file and changes nothing
 */
import fs from "node:fs";
import path from "node:path";
import { inspectGlb, triangles } from "../biology/services/glbInspector.js";

const root = path.resolve(import.meta.dirname, ".."), out = path.join(root, "biology", "data", "modelManifest.json");
const FOLDERS = [["library", path.resolve(root, "../vlab_admin/public/glb_biology")], ["upload", path.join(root, "uploads", "biology-models")]];
const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : /\.glb$/i.test(e.name) ? [path.join(dir, e.name)] : [])) : []);

if (process.argv[2]) console.log(JSON.stringify(inspectGlb(fs.readFileSync(process.argv[2])), null, 2));
else {
  const models = [];
  for (const [source, dir] of FOLDERS) for (const file of walk(dir).sort()) {
    const buffer = fs.readFileSync(file), row = { source, file: path.relative(dir, file).replaceAll("\\", "/"), bytes: buffer.length };
    try {
      const info = inspectGlb(buffer);
      models.push({ ...row, triangles: triangles(info), compression: info.compression, textures: info.textures, meshes: info.meshes.map((m) => m.name), nodes: info.nodeNames, materials: info.materials.map((m) => m.name), animations: info.animations.map((a) => a.name), morphTargets: info.meshes.filter((m) => m.morphTargets).map((m) => ({ mesh: m.name, count: m.morphTargets, names: m.morphNames })) });
    } catch (e) { models.push({ ...row, error: e.message }); }
  }
  // Uploaded files belong to one server, so only the library goes into the repository.
  fs.writeFileSync(out, JSON.stringify({ note: "Written by scripts/inspect-biology-glb.mjs. Do not edit.", models: models.filter((m) => m.source === "library") }, null, 1) + "\n");
  console.table(models.map((m) => ({ file: m.file, KB: Math.round(m.bytes / 1024), triangles: m.triangles, meshes: m.meshes?.length, animations: m.animations?.length, morph: m.morphTargets?.length, compression: m.compression, error: m.error })));
  console.log(`${models.length} files, manifest: biology/data/modelManifest.json`);
  if (models.some((m) => m.error)) process.exitCode = 1;
}
