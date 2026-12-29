/** A slab of skin that can be cut, opened, stitched and healed. It lies in the xy plane, faces +z, and is cut along x. */
import { useMemo, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Tube, useGeometry } from './parts'

export interface WoundState { cut: number; open: number; prep: number; red: number; scar: number }
export const newWound = (o: Partial<WoundState> = {}): WoundState => ({ cut: 0, open: 0, prep: 0, red: 0, scar: 0, ...o })
const SKIN = new THREE.Color('#dca588'), LAYER = ['#d98f7c', '#e6a08c', '#e8c56a', '#e8c56a', '#b23a35', '#9a2b2b'].map((c) => new THREE.Color(c)), RED = new THREE.Color('#c33a3a'), IODINE = new THREE.Color('#b5702e'), SCAR = new THREE.Color('#f0cdbd')
const NX = 72, ROWS = 14
export const profile = (x: number, length: number) => Math.max(0, 1 - (x / (length / 2)) ** 2) ** 0.7

export function SkinSlab({ state, w, h, length, width = 0.5, depth = 0.22, ragged = 0 }: { state: RefObject<WoundState>; w: number; h: number; length: number; width?: number; depth?: number; ragged?: number }) {
  const rows = ROWS + 1 + LAYER.length
  const g = useGeometry(() => {
    const n = 2 * (NX + 1) * rows, geo = new THREE.BufferGeometry(), idx: number[] = []
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    for (let s = 0; s < 2; s++) for (let r = 0; r < rows - 1; r++) if (r !== ROWS - 1) for (let i = 0; i < NX; i++) { const a = (s * rows + r) * (NX + 1) + i, b = a + NX + 1; if (s === 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1) }
    geo.setIndex(idx)
    return geo
  }, [rows])
  const last = useMemo(() => ({ key: '' }), []), c = useMemo(() => new THREE.Color(), [])
  useFrame(() => {
    const q = state.current, key = [q.cut, q.open, q.prep, q.red, q.scar].map((v) => v.toFixed(3)).join()
    if (key === last.key) return
    last.key = key
    const pos = g.attributes.position, col = g.attributes.color
    let k = 0
    for (let s = 0; s < 2; s++) for (let r = 0; r < rows; r++) for (let i = 0; i <= NX; i++, k++) {
      const x = -w / 2 + (i / NX) * w, side = s ? -1 : 1, cutTo = -length / 2 + length * q.cut, prof = x < cutTo ? profile(x, length) : 0
      const rag = 1 + ragged * (Math.sin(x * 23 + s * 2) * 0.5 + Math.sin(x * 41 + s) * 0.3), gap = prof * (0.014 * (q.cut > 0 ? 1 : 0) * (1 - q.scar) + q.open * width * rag)
      const front = r < ROWS, v = front ? (h / 2) * (1 - r / (ROWS - 1)) ** 1.6 : 0, d = front ? 0 : ((r - ROWS) / LAYER.length) * depth
      pos.setXYZ(k, x, side * (v + gap * Math.exp(-v / 0.4) * (1 - (front ? 0 : d * 0.25))), 0.035 * q.open * prof * Math.exp(-v / 0.2) - d)
      if (front) {
        const near = prof * Math.exp(-v / 0.16)
        c.copy(SKIN).lerp(IODINE, 0.55 * q.prep * THREE.MathUtils.smoothstep(1.25 - Math.hypot(x / (length * 0.62), v / 0.55), 0, 0.35)).lerp(RED, Math.min(0.85, q.red * near)).lerp(SCAR, 0.9 * q.scar * prof * Math.exp(-v / 0.035))
      } else c.copy(LAYER[Math.min(LAYER.length - 1, r - ROWS)])
      col.setXYZ(k, c.r, c.g, c.b)
    }
    pos.needsUpdate = col.needsUpdate = true
    g.computeVertexNormals()
  })
  return <mesh geometry={g} frustumCulled={false}><meshStandardMaterial vertexColors roughness={0.55} side={THREE.DoubleSide} /></mesh>
}
/** Interrupted stitches across the cut. `shown` 0..1 counts how many are in place; `tails` are the untrimmed ends. */
export function Stitches({ length, count, shown, tails, bite = 0.12 }: { length: number; count: number; shown: number; tails: boolean; bite?: number }) {
  return <>{Array.from({ length: count }, (_, i) => { const x = -length / 2 + (length * (i + 0.7)) / (count + 0.4); return i < Math.round(shown * count) && (
    <group key={i} position={[x, 0, 0]}><Tube pts={[[0, -bite, -0.01], [0, -bite * 0.6, 0.028], [0, bite * 0.6, 0.028], [0, bite, -0.01]]} r={0.009} color='#1d2b52' segments={24} /><mesh position={[0, bite * 0.75, 0.03]}><sphereGeometry args={[0.02, 12, 10]} /><meshStandardMaterial color='#1d2b52' /></mesh>
      {tails && <><Tube pts={[[0, bite * 0.75, 0.03], [0.05, bite * 1.4, 0.07], [0.03, bite * 2, 0.05]]} r={0.006} color='#1d2b52' segments={16} /><Tube pts={[[0, bite * 0.75, 0.03], [-0.05, bite * 1.3, 0.08], [-0.06, bite * 1.8, 0.05]]} r={0.006} color='#1d2b52' segments={16} /></>}</group>) })}</>
}
/** Surgical drape with an opening for the operating field. */
export function Drape({ w, h, hole, color = '#2b7f86', depth = 0.05 }: { w: number; h: number; hole: [number, number]; color?: string; depth?: number }) {
  const g = useGeometry(() => {
    const s = new THREE.Shape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map((p) => new THREE.Vector2(p[0], p[1]))), [a, b] = hole
    s.holes.push(new THREE.Path([[-a / 2, -b / 2], [-a / 2, b / 2], [a / 2, b / 2], [a / 2, -b / 2]].map((p) => new THREE.Vector2(p[0], p[1]))))
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 })
  }, [])
  return <mesh geometry={g}><meshStandardMaterial color={color} roughness={0.95} /></mesh>
}
