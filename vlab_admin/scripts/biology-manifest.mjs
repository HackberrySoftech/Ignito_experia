/**
 * Scans the whole repository for .glb/.gltf files and writes the Biology Lab model manifest.
 *   node scripts/biology-manifest.mjs
 * Run it again after adding a model to public/glb_biology: the lab then uses the file wherever an organ names it.
 */
import fs from 'node:fs'
import path from 'node:path'

const app = path.resolve(import.meta.dirname, '..')
const repo = path.resolve(app, '..')
const library = path.join(app, 'public', 'glb_biology')
const out = path.join(app, 'src', 'features', 'biology', 'organs', 'modelManifest.json')
const SKIP = new Set(['node_modules', 'dist', '.git', 'uploads'])

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (SKIP.has(e.name) ? [] : walk(path.join(dir, e.name))) : /\.(glb|gltf)$/i.test(e.name) ? [path.join(dir, e.name)] : [])

function readJson(file) {
  const b = fs.readFileSync(file)
  if (/\.gltf$/i.test(file)) return JSON.parse(b.toString('utf8'))
  if (b.toString('ascii', 0, 4) !== 'glTF') throw new Error(`${file} is not a GLB file`)
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'))
}

const DISEASE = /(tumou?r|ulcer|inflamed|fatty|cirrho|stroke|cancer|disease|infarct|stone)/i
const models = walk(repo).sort().map((file) => {
  const g = readJson(file)
  const name = path.basename(file).replace(/\.\w+$/, '')
  const meshNodes = (g.nodes || []).filter((n) => n.mesh !== undefined)
  const inLibrary = file.startsWith(library)
  return {
    name,
    file: inLibrary ? path.relative(library, file).replaceAll('\\', '/') : null,
    path: path.relative(repo, file).replaceAll('\\', '/'),
    organ: path.dirname(file).endsWith('body') ? `full body (${name})` : name.replaceAll('-', ' '),
    diseaseVariant: name.match(DISEASE)?.[0]?.toLowerCase() ?? null,
    sizeKB: Math.round(fs.statSync(file).size / 1024),
    triangles: meshNodes.reduce((t, n) => t + g.meshes[n.mesh].primitives.reduce((s, p) => s + (g.accessors[p.indices ?? p.attributes.POSITION].count / 3), 0), 0) | 0,
    meshes: meshNodes.map((n) => n.name || g.meshes[n.mesh].name),
    animations: (g.animations || []).map((a, i) => a.name || `animation_${i}`),
    textures: (g.textures || []).length,
    materials: (g.materials || []).map((m) => ({ name: m.name || 'unnamed', maps: [m.pbrMetallicRoughness?.baseColorTexture && 'baseColor', m.pbrMetallicRoughness?.metallicRoughnessTexture && 'metallicRoughness', m.normalTexture && 'normal'].filter(Boolean), transparent: m.alphaMode === 'BLEND' })),
  }
})
fs.writeFileSync(out, JSON.stringify({ models }, null, 1) + '\n')
console.log(`${models.length} models → ${path.relative(repo, out)}`)
