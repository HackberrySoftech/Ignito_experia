/** Loads organs from the supplied GLB files and brings them to one common size and centre. */
import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { BodyPart, ModelSource } from '../types'

export const modelUrl = (file: string) => `${import.meta.env.BASE_URL}glb_biology/${file}`
export const BODY_FILE = 'body/male.glb'

export interface OrganPart { name: string; geometry: THREE.BufferGeometry; material: THREE.Material; /** geometry → organ space */ matrix: THREE.Matrix4; center: THREE.Vector3; context: boolean }
export interface OrganData { parts: OrganPart[]; size: THREE.Vector3 }

/** drei caches by URL; the meshopt decoder is bundled and no Draco decoder is fetched. */
export const useModel = (file: string) => useGLTF(modelUrl(file), false, true) as unknown as { scene: THREE.Group }

type Box = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; triangles: number }
/** Each test picks connected pieces of `Reference_Anatomy` (male body, metres, +Y up, +Z front). */
const PART_TEST: Record<Exclude<BodyPart, 'arm'>, (p: Box) => boolean> = {
  spine: ({ a, b, c, triangles }) => !(a.y > 0.41 && b.x - a.x > 0.1) && c.y > 0.02 && c.z < 0.005 && Math.abs(c.x) < 0.02 && triangles > 330,
  femur: ({ a, b, c }) => c.x > 0.06 && b.y < 0.06 && a.y > -0.44 && a.y < -0.42 && b.y > 0,
  bladder: ({ a, b, c }) => Math.abs(c.x) < 0.01 && c.z > 0 && a.y > 0 && b.y < 0.06,
  airways: ({ a, b, c }) => a.y > 0.41 && b.y < 0.71 && c.z > -0.02 && !(c.z < 0.005 && Math.abs(c.x) < 0.02 && b.x - a.x < 0.1 && b.z - a.z > 0.045),
  skeleton: ({ a, b, c, triangles }) => (!(a.y > 0.41 && b.x - a.x > 0.1) && c.y > 0.02 && c.z < 0.005 && Math.abs(c.x) < 0.02 && triangles > 330) || b.y < 0.06 && !(c.z > 0 && a.y > 0) || (Math.abs(c.x) > 0.05 && c.y < 0.1),
}
const cache = new Map<string, OrganData>()

/** Splits a merged mesh into its connected pieces and keeps those that pass the test. */
function extract(mesh: THREE.Mesh, keep: (p: Box) => boolean) {
  const pos = mesh.geometry.attributes.position, index = mesh.geometry.index!
  const world = new Float32Array(pos.count * 3), v = new THREE.Vector3()
  const parent = new Int32Array(pos.count).map((_, i) => i), seen = new Map<string, number>()
  const find = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).toArray(world, i * 3)
    const key = `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`
    const same = seen.get(key)
    if (same === undefined) seen.set(key, i)
    else parent[find(i)] = find(same)
  }
  for (let i = 0; i < index.count; i += 3) { const a = find(index.getX(i)); parent[find(index.getX(i + 1))] = a; parent[find(index.getX(i + 2))] = a }
  const pieces = new Map<number, Box & { list: number[] }>()
  for (let i = 0; i < index.count; i += 3) {
    const root = find(index.getX(i))
    let p = pieces.get(root)
    if (!p) pieces.set(root, (p = { a: new THREE.Vector3(9, 9, 9), b: new THREE.Vector3(-9, -9, -9), c: new THREE.Vector3(), triangles: 0, list: [] }))
    p.triangles++
    for (let k = 0; k < 3; k++) { const j = index.getX(i + k); p.list.push(j); v.fromArray(world, j * 3); p.a.min(v); p.b.max(v) }
  }
  const list: number[] = []
  pieces.forEach((p) => { p.c.addVectors(p.a, p.b).multiplyScalar(0.5); if (keep(p)) for (const i of p.list) list.push(i) })
  return compact(world, mesh, list)
}
/** The patient's left forearm and hand, cut from the body's skin for the blood-sample procedure. */
function extractArm(mesh: THREE.Mesh) {
  const pos = mesh.geometry.attributes.position, index = mesh.geometry.index!
  const world = new Float32Array(pos.count * 3), v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).toArray(world, i * 3)
  const list: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const t = [0, 1, 2].map((k) => index.getX(i + k))
    // The arm's axis is about (0.44, -0.9). Keep a band round it, cut square above the elbow.
    if (t.every((j) => { const x = world[j * 3], y = world[j * 3 + 1]; return y > -0.08 && x * 0.44 - y * 0.9 > -0.27 && x * 0.9 + y * 0.44 > (y > 0.36 ? 0.345 : y > 0.2 ? 0.315 : 0.28) })) list.push(...t)
  }
  return compact(world, mesh, list)
}
function compact(world: Float32Array, mesh: THREE.Mesh, list: number[]) {
  const map = new Map<number, number>(), p: number[] = [], n: number[] = [], idx: number[] = [], v = new THREE.Vector3()
  const normal = mesh.geometry.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)
  for (const j of list) {
    let k = map.get(j)
    if (k === undefined) { k = map.size; map.set(j, k); p.push(world[j * 3], world[j * 3 + 1], world[j * 3 + 2]); v.fromBufferAttribute(normal, j).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z) }
    idx.push(k)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
  g.setIndex(idx)
  return g
}

function build(scene: THREE.Group, source: Extract<ModelSource, { type: 'glb' | 'body' }>): OrganData {
  scene.updateMatrixWorld(true)
  const meshes: { name: string; geometry: THREE.BufferGeometry; material: THREE.Material; world: THREE.Matrix4; context: boolean }[] = []
  if (source.type === 'body') {
    const arm = source.part === 'arm'
    const mesh = scene.getObjectByName(arm ? 'Region_skin' : 'Reference_Anatomy') as THREE.Mesh
    const material = {
      spine: () => new THREE.MeshStandardMaterial({ color: '#e6dcc4', roughness: 0.62 }), femur: () => new THREE.MeshStandardMaterial({ color: '#e6dcc4', roughness: 0.6 }), skeleton: () => new THREE.MeshStandardMaterial({ color: '#e6dcc4', roughness: 0.62 }),
      bladder: () => new THREE.MeshStandardMaterial({ color: '#d99a8c', roughness: 0.42 }), airways: () => new THREE.MeshStandardMaterial({ color: '#e3b3a4', roughness: 0.5 }), arm: () => new THREE.MeshPhysicalMaterial({ color: '#d9a184', roughness: 0.55, sheen: 0.4 }),
    }[source.part]()
    material.side = THREE.DoubleSide
    meshes.push({ name: source.part, geometry: source.part === 'arm' ? extractArm(mesh) : extract(mesh, PART_TEST[source.part]), material, world: new THREE.Matrix4(), context: false })
  } else {
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || (source.only && !source.only.includes(m.name)) || source.hide?.includes(m.name)) return
      const context = Boolean(m.userData.context || m.parent?.userData.context) && !source.only
      let material = m.material as THREE.Material
      if (source.only && material.transparent) { material = material.clone(); material.transparent = false; material.opacity = 1; (material as THREE.MeshStandardMaterial).color?.set('#e6dcc4') }
      meshes.push({ name: m.name.startsWith('tripo') ? 'Organ' : m.name, geometry: m.geometry, material, world: m.matrixWorld.clone(), context })
    })
  }
  const box = new THREE.Box3(), one = new THREE.Box3()
  for (const m of meshes) { m.geometry.computeBoundingBox(); box.union(one.copy(m.geometry.boundingBox!).applyMatrix4(m.world)) }
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), k = 2 / Math.max(size.x, size.y, size.z)
  const fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z))
  return {
    size: size.multiplyScalar(k),
    parts: meshes.map((m) => {
      const matrix = fit.clone().multiply(m.world)
      return { name: m.name, geometry: m.geometry, material: m.material, matrix, context: m.context, center: one.copy(m.geometry.boundingBox!).applyMatrix4(matrix).getCenter(new THREE.Vector3()) }
    }),
  }
}
const sourceFile = (s: Extract<ModelSource, { type: 'glb' | 'body' }>) => (s.type === 'glb' ? s.file : BODY_FILE)

/** Suspends until the file is loaded. */
export function useOrgan(source: Extract<ModelSource, { type: 'glb' | 'body' }>): OrganData {
  const { scene } = useModel(sourceFile(source))
  return useMemo(() => {
    const key = JSON.stringify(source)
    let data = cache.get(key)
    if (!data) cache.set(key, (data = build(scene, source)))
    return data
  }, [scene, source])
}
/** "Liver_RightLobe" → "Liver Right Lobe" */
export const partLabel = (name: string) => name.replace(/_Context$/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
