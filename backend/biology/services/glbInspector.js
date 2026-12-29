/** Reads the JSON part of a GLB file: names, materials, animations, morph targets and compression. No 3D library needed. */
export class GlbError extends Error {}

export function inspectGlb(buffer) {
  if (buffer.length < 20 || buffer.toString("ascii", 0, 4) !== "glTF") throw new GlbError("This is not a GLB file.");
  const version = buffer.readUInt32LE(4), length = buffer.readUInt32LE(8), jsonLength = buffer.readUInt32LE(12);
  if (version !== 2) throw new GlbError(`glTF version ${version} is not supported. Export as glTF 2.0.`);
  if (length > buffer.length || 20 + jsonLength > buffer.length || buffer.readUInt32LE(16) !== 0x4e4f534a) throw new GlbError("The GLB file is damaged or incomplete.");
  let g;
  try { g = JSON.parse(buffer.toString("utf8", 20, 20 + jsonLength)); } catch { throw new GlbError("The GLB file has no readable description."); }
  const nodes = g.nodes || [], meshes = g.meshes || [], used = g.extensionsUsed || [], external = [...(g.buffers || []), ...(g.images || [])].filter((x) => x.uri && !x.uri.startsWith("data:")).map((x) => x.uri);
  const count = (p) => (g.accessors?.[p.indices ?? p.attributes?.POSITION]?.count || 0) / 3;
  const seen = new Set();
  return {
    nodeNames: nodes.map((n, i) => n.name || `node_${i}`),
    meshes: nodes.flatMap((n, i) => {
      const m = meshes[n.mesh];
      if (!m) return [];
      const name = n.name || m.name || `node_${i}`, duplicate = seen.has(name);
      seen.add(name);
      return [{ name, meshName: m.name || null, duplicate, triangles: Math.round(m.primitives.reduce((t, p) => t + count(p), 0)), morphTargets: m.primitives[0]?.targets?.length || 0, morphNames: m.extras?.targetNames || [] }];
    }),
    materials: (g.materials || []).map((m, i) => ({ name: m.name || `material_${i}`, transparent: m.alphaMode === "BLEND", maps: [m.pbrMetallicRoughness?.baseColorTexture && "baseColor", m.pbrMetallicRoughness?.metallicRoughnessTexture && "metallicRoughness", m.normalTexture && "normal", m.emissiveTexture && "emissive"].filter(Boolean) })),
    textures: (g.textures || []).length,
    animations: (g.animations || []).map((a, i) => ({ name: a.name || `animation_${i}`, channels: a.channels?.length || 0, seconds: Math.max(0, ...(a.samplers || []).map((s) => g.accessors?.[s.input]?.max?.[0] || 0)) })),
    skins: (g.skins || []).length,
    compression: used.includes("KHR_draco_mesh_compression") ? "draco" : used.includes("EXT_meshopt_compression") ? "meshopt" : null,
    extensions: used, externalFiles: external,
  };
}
export const triangles = (info) => info.meshes.reduce((n, m) => n + m.triangles, 0);
