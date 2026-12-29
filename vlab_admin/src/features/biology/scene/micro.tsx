/** Microscopic structures for which no GLB was supplied. Built in code, in the same space as the organs (−1 … 1). */
import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { MicroModel, V3 } from '../types'
import { curveOf, Flow, lumpy, redCellGeometry, seeded, Tube, useGeometry } from './parts'

export const OXY = '#d81e2c', DEOXY = '#5a3a9e'
const OPEN = (125 * Math.PI) / 180

/** Wall layer of an opened tube lying along x. */
function Layer({ inner, outer, length, color, rough = 0.6 }: { inner: number; outer: number; length: number; color: string; rough?: number }) {
  const g = useGeometry(() => {
    const s = new THREE.Shape()
    s.absarc(0, 0, outer, -OPEN, OPEN, false)
    s.absarc(0, 0, inner, OPEN, -OPEN, true)
    s.closePath()
    const e = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false, curveSegments: 48 })
    e.translate(0, 0, -length / 2)
    e.rotateY(Math.PI / 2)
    return e
  }, [inner, outer, length])
  return <mesh geometry={g}><meshStandardMaterial color={color} roughness={rough} /></mesh>
}
const bump = (x: number) => Math.exp(-((x / 0.34) ** 2))

function Plaque({ r, s }: { r: number; s: number }) {
  const g = useGeometry(() => {
    const nx = 60, na = 48, p: number[] = [], idx: number[] = []
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) {
      const x = -0.98 + (1.96 * i) / nx, a = -Math.PI / 2 + ((j / na) * 2 - 1) * 1.35
      const h = s * 1.35 * r * bump(x) * Math.cos(((a + Math.PI / 2) / 1.35) * (Math.PI / 2)) * (1 + 0.1 * Math.sin(x * 17 + a * 5))
      const q = r - Math.max(-0.004, h - 0.004)
      p.push(x, Math.sin(a) * q, -Math.cos(a) * q)
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const k = i * (na + 1) + j; idx.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1) }
    const b = new THREE.BufferGeometry()
    b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setIndex(idx); b.computeVertexNormals()
    return b
  }, [r, s])
  return <mesh geometry={g}><meshStandardMaterial color='#e8c45a' roughness={0.5} side={THREE.DoubleSide} /></mesh>
}

export function Vessel({ kind, plaque = 0, speed = 0.22, color, stent = 0, cells = 80 }: { kind: 'artery' | 'vein' | 'capillary'; plaque?: number; speed?: number; color?: string; stent?: number; cells?: number }) {
  const r = kind === 'artery' ? 0.42 : kind === 'vein' ? 0.56 : 0.2
  const block = plaque * (1 - stent)
  const lift = block * r * 0.62
  const curve = useMemo(() => [curveOf([[-1.05, 0, 0], [-0.6, 0, 0], [0, lift, 0], [0.6, 0, 0], [1.05, 0, 0]])], [lift])
  const valve = useRef<THREE.Group>(null)
  useFrame(({ clock }) => valve.current?.children.forEach((c, i) => { c.rotation.z = (i ? 1 : -1) * (0.42 + 0.22 * Math.sin(clock.elapsedTime * 2.4)) }))
  const tone = color ?? (kind === 'vein' ? DEOXY : OXY)
  return (
    <group>
      <Layer inner={r} outer={r + 0.02} length={2} color='#f0b6a4' rough={0.3} />
      {kind === 'artery' && <><Layer inner={r + 0.02} outer={r + 0.21} length={1.92} color='#c4504a' /><Layer inner={r + 0.21} outer={r + 0.3} length={1.78} color='#e6cda6' rough={0.8} /></>}
      {kind === 'vein' && <><Layer inner={r + 0.02} outer={r + 0.07} length={1.92} color='#a8566a' /><Layer inner={r + 0.07} outer={r + 0.13} length={1.78} color='#d9c5a8' rough={0.8} /></>}
      {kind === 'artery' && plaque > 0.02 && <Plaque r={r} s={plaque * (1 - 0.75 * stent)} />}
      {kind === 'vein' && <group ref={valve}>{[1, -1].map((s) => <group key={s} position={[-0.12, s * r * 0.98, 0]}><mesh position={[0.2, -s * 0.16, -0.05]} scale={[0.27, 0.035, r * 0.8]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color='#eec1b4' roughness={0.4} /></mesh></group>)}</group>}
      <Flow curves={curve} count={cells} size={kind === 'capillary' ? 0.24 : 0.12} spread={(t) => (kind === 'capillary' ? 0.01 : (r - 0.09) * (1 - 0.8 * block * bump(t * 2.1 - 1.05)))} speed={() => speed * (1 - 0.75 * block)} colorAt={(t) => (kind === 'capillary' ? (t < 0.5 ? OXY : DEOXY) : tone)} />
    </group>
  )
}

function BloodCells() {
  const g = useRef<THREE.Group>(null), white = useGeometry(() => lumpy(0.27, 0.06, 4), []), nucleus = useGeometry(() => lumpy(0.15, 0.35, 2), []), plate = useGeometry(() => lumpy(0.07, 0.3, 6, 2), [])
  const cells = useMemo(() => { const r = seeded(77); return Array.from({ length: 34 }, (_, i) => ({ p: (i === 0 ? [-0.55, 0.15, 0.45] : [r() * 2 - 1, r() * 1.7 - 0.85, r() * 1.2 - 0.75]) as V3, a: [r() * 3, r() * 3, r() * 3] as V3, s: i === 0 ? 0.46 : 0.3 + r() * 0.12 })).filter((c, i) => i === 0 || (Math.hypot(c.p[0] - 0.45, c.p[1] - 0.2, c.p[2] - 0.4) > 0.42 && Math.hypot(c.p[0] + 0.55, c.p[1] - 0.15) > 0.3)) }, [])
  useFrame(({ clock }) => g.current?.children.forEach((c, i) => { c.position.y += Math.sin(clock.elapsedTime * 0.7 + i) * 0.0006; c.rotation.x += 0.0015 }))
  return (
    <group>
      <group ref={g}>{cells.map((c, i) => <mesh key={i} geometry={redCellGeometry()} position={c.p} rotation={i === 0 ? [1.1, 0.3, 0] : c.a} scale={c.s}><meshStandardMaterial color='#c8202c' roughness={0.35} /></mesh>)}</group>
      <mesh geometry={white} position={[0.45, 0.2, 0.4]}><meshPhysicalMaterial color='#e6e3f5' transparent opacity={0.5} roughness={0.2} depthWrite={false} /></mesh>
      <mesh geometry={nucleus} position={[0.45, 0.2, 0.4]}><meshStandardMaterial color='#6a48b0' roughness={0.6} /></mesh>
      {([[0.05, -0.55, 0.5], [0.3, -0.42, 0.55], [-0.35, -0.5, 0.6], [0.85, -0.2, 0.4]] as V3[]).map((p, i) => <mesh key={i} geometry={plate} position={p}><meshStandardMaterial color='#e9c98a' roughness={0.5} /></mesh>)}
    </group>
  )
}

const branch = (r: () => number, from: V3, dir: V3, depth: number, out: { pts: V3[]; r: number }[], len = 0.36) => {
  const mid: V3 = [from[0] + dir[0] * len * 0.5 + (r() - 0.5) * 0.06, from[1] + dir[1] * len * 0.5 + (r() - 0.5) * 0.06, from[2] + dir[2] * len * 0.5]
  const end: V3 = [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len]
  out.push({ pts: [from, mid, end], r: 0.007 + depth * 0.0085 })
  if (depth <= 0) return
  for (const k of [-1, 1]) {
    const a = k * (0.35 + r() * 0.35), d: V3 = [dir[0] * Math.cos(a) - dir[1] * Math.sin(a), dir[0] * Math.sin(a) + dir[1] * Math.cos(a), dir[2] * 0.7 + (r() - 0.5) * 0.7]
    branch(r, end, d, depth - 1, out, len * 0.68)
  }
}
export const AXON: V3[] = [[-0.46, -0.02, 0], [-0.2, 0.04, 0], [0.15, -0.03, 0], [0.5, 0.05, 0], [0.74, 0.02, 0]]
/** `impulses` holds positions 0..1 along the axon. */
export function Neuron({ impulses, damage = 0, myelin = true, release }: { impulses?: RefObject<number[]>; damage?: number; myelin?: boolean; release?: RefObject<number> }) {
  const soma = useGeometry(() => lumpy(0.17, 0.14, 2), []), plaque = useGeometry(() => lumpy(1, 0.4, 5, 3), [])
  const trees = useMemo(() => {
    const r = seeded(19), d: { pts: V3[]; r: number }[] = [], t: { pts: V3[]; r: number }[] = []
    for (let i = 0; i < 6; i++) { const a = 1.25 + (i / 5) * 3.8; branch(r, [-0.62 + Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0], [Math.cos(a), Math.sin(a), (r() - 0.5) * 0.8], 2, d, 0.24) }
    for (const y of [-0.24, -0.09, 0.08, 0.22]) t.push({ pts: [[0.74, 0.02, 0], [0.84, 0.02 + y * 0.5, y * 0.2], [0.97, y, (r() - 0.5) * 0.25]], r: 0.013 })
    return { d, t }
  }, [])
  const axon = useMemo(() => curveOf(AXON), []), glow = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []), tips = useRef<THREE.Group>(null)
  const sheaths = useMemo(() => Array.from({ length: 7 }, (_, i) => { const a = 0.05 + i * 0.133; return Array.from({ length: 5 }, (_, k) => axon.getPointAt(Math.min(1, a + (k / 4) * 0.112)).toArray() as V3) }), [axon])
  useFrame(() => {
    const list = impulses?.current ?? []
    for (let i = 0; i < 8; i++) {
      const x = list[i]
      if (x === undefined) o.scale.setScalar(0)
      else { axon.getPointAt(Math.min(1, x), o.position); o.scale.setScalar(1) }
      o.updateMatrix(); glow.current?.setMatrixAt(i, o.matrix)
    }
    if (glow.current) glow.current.instanceMatrix.needsUpdate = true
    const f = release?.current ?? 0
    tips.current?.children.forEach((c) => { ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = f * 1.8 })
  })
  const body = damage > 0.4 ? '#a79a86' : '#8f86d8'
  return (
    <group>
      <mesh geometry={soma} position={[-0.62, 0, 0]} scale={1 - 0.25 * damage}><meshStandardMaterial color={body} roughness={0.45} transparent opacity={0.75} /></mesh>
      <mesh position={[-0.62, 0, 0.02]}><sphereGeometry args={[0.07, 20, 16]} /><meshStandardMaterial color='#43327f' /></mesh>
      {trees.d.map((b, i) => (damage > 0.3 && i % 3 === 2 ? null : <Tube key={i} pts={b.pts} r={b.r * (1 - 0.4 * damage)} color={body} segments={10} />))}
      <Tube pts={AXON} r={0.024} color='#a79fe0' segments={100} />
      {myelin && sheaths.map((p, i) => <Tube key={i} pts={p} r={0.058 * (1 - 0.3 * damage)} color='#ecdcae' segments={14} rough={0.35} />)}
      {trees.t.map((b, i) => <Tube key={i} pts={b.pts} r={b.r} color='#a79fe0' segments={16} />)}
      <group ref={tips}>{trees.t.map((b, i) => <mesh key={i} position={b.pts[2]}><sphereGeometry args={[0.038, 16, 12]} /><meshStandardMaterial color='#f0a24a' emissive='#ffb347' emissiveIntensity={0} /></mesh>)}</group>
      <instancedMesh ref={glow} args={[undefined, undefined, 8]} frustumCulled={false}><sphereGeometry args={[0.082, 18, 14]} /><meshBasicMaterial color='#f59e0b' transparent opacity={0.75} depthWrite={false} /></instancedMesh>
      {damage > 0.05 && ([[-0.3, 0.3, 0.1], [-0.95, -0.25, 0.1], [0.3, -0.22, 0.05], [-0.7, 0.45, 0]] as V3[]).map((p, i) => <mesh key={i} geometry={plaque} position={p} scale={0.09 * damage}><meshStandardMaterial color='#b5803c' roughness={0.9} /></mesh>)}
    </group>
  )
}

function SpinalCord() {
  const cord = useGeometry(() => { const s = new THREE.Shape(); s.absellipse(0, 0, 0.62, 0.48, 0, Math.PI * 2, false, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 48 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.85, 0); return g }, [])
  const grey = useGeometry(() => {
    // Half of the butterfly: slim dorsal horn (back), broad ventral horn (front). Shape +y faces the back after rotation.
    const pts: [number, number][] = [[0, 0.05], [0.1, 0.07], [0.2, 0.34], [0.27, 0.36], [0.24, 0.12], [0.22, 0], [0.34, -0.14], [0.3, -0.29], [0.18, -0.28], [0.1, -0.08], [0, -0.05]]
    const all = [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number])]
    const s = new THREE.Shape(); s.moveTo(...all[0]); s.splineThru(all.slice(1).map((p) => new THREE.Vector2(...p))); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 60 }); g.rotateX(-Math.PI / 2); g.translate(0, 0.872, 0); return g
  }, [])
  return (
    <group>
      <mesh geometry={cord}><meshStandardMaterial color='#f0e2c6' roughness={0.5} /></mesh>
      <mesh geometry={grey}><meshStandardMaterial color='#b07f86' roughness={0.6} /></mesh>
      <mesh position={[0, 0.905, 0]}><cylinderGeometry args={[0.022, 0.022, 0.01, 16]} /><meshStandardMaterial color='#3b1f28' /></mesh>
      {[1, -1].flatMap((s) => [0.45, 0, -0.45].map((y) => (
        <group key={`${s}${y}`}>
          <Tube pts={[[s * 0.42, y + 0.12, -0.32], [s * 0.72, y + 0.08, -0.34], [s * 0.98, y, -0.18], [s * 1.2, y - 0.08, 0]]} r={0.045} color='#e9c98f' />
          <Tube pts={[[s * 0.4, y + 0.08, 0.34], [s * 0.7, y + 0.02, 0.3], [s * 0.98, y - 0.03, 0.12], [s * 1.2, y - 0.08, 0]]} r={0.04} color='#d9a35f' />
          <mesh position={[s * 0.96, y + 0.01, -0.2]} scale={[0.13, 0.085, 0.085]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color='#e0b06c' roughness={0.5} /></mesh>
        </group>
      )))}
    </group>
  )
}

const SACS: [number, number, number, number][] = [[0, 0.25, 0.1, 0.3], [0.36, 0.08, 0.12, 0.3], [-0.36, 0.1, 0.08, 0.31], [0.1, -0.15, 0.36, 0.32], [-0.24, -0.28, 0.28, 0.29], [0.38, -0.36, 0.1, 0.31], [0, -0.55, 0.08, 0.31], [-0.45, -0.42, -0.1, 0.27], [0.2, -0.2, -0.32, 0.31], [-0.2, 0.05, -0.32, 0.3], [0.52, 0.32, -0.12, 0.23], [-0.5, 0.36, -0.12, 0.23]]
const CAPS: V3[][] = [
  [[-1.05, -0.2, 0.35], [-0.65, -0.05, 0.42], [-0.3, -0.05, 0.52], [0.05, 0.1, 0.52], [0.4, 0.2, 0.46], [0.75, 0, 0.3], [1.05, -0.2, 0.2]],
  [[-1.05, -0.5, 0.25], [-0.6, -0.5, 0.3], [-0.25, -0.5, 0.52], [0.1, -0.42, 0.62], [0.4, -0.3, 0.48], [0.75, -0.35, 0.25], [1.05, -0.5, 0.1]],
  [[-1.05, 0.2, 0.15], [-0.7, 0.25, 0.2], [-0.35, 0.35, 0.33], [0, 0.45, 0.35], [0.35, 0.35, 0.3], [0.7, 0.35, 0.1], [1.05, 0.2, 0]],
]
/** `state`: fluid = pneumonia, merge = emphysema, thick = fibrosis; each 0..1. `breath` 0..1 inflates the sacs. */
export function Alveolus({ fluid = 0, merge = 0, thick = 0, breath, saturation = 0.98, speed = 0.14 }: { fluid?: number; merge?: number; thick?: number; breath?: RefObject<number>; saturation?: number; speed?: number }) {
  const g = useRef<THREE.Group>(null), curves = useMemo(() => CAPS.map((c) => curveOf(c)), [])
  useFrame(() => g.current?.scale.setScalar(0.94 + 0.12 * (breath?.current ?? 0.4) * (1 - 0.6 * thick)))
  const sacs = merge > 0.35 ? SACS.filter((_, i) => i % 3 !== 1) : SACS
  const mix = useMemo(() => new THREE.Color(DEOXY).lerp(new THREE.Color(OXY), Math.max(0, Math.min(1, (saturation - 0.7) / 0.27))).getStyle(), [saturation])
  return (
    <group>
      <group ref={g}>
        {sacs.map(([x, y, z, r], i) => (
          <group key={i} position={[x, y, z]}>
            <mesh renderOrder={2} scale={r * (1 + 0.35 * merge)}><sphereGeometry args={[1, 28, 20]} /><meshPhysicalMaterial color={thick > 0.2 ? '#cbb3a0' : '#f3b6ac'} transparent opacity={0.36 + 0.42 * thick} roughness={0.25} clearcoat={0.4} depthWrite={false} /></mesh>
            {fluid > 0.03 && <mesh scale={r * 0.93} rotation={[0, 0, Math.PI]}><sphereGeometry args={[1, 24, 14, 0, Math.PI * 2, 0, 0.6 + 1.5 * fluid]} /><meshStandardMaterial color='#dcc689' roughness={0.3} side={THREE.DoubleSide} /></mesh>}
          </group>
        ))}
      </group>
      <Tube pts={[[0, 1.05, 0], [0.02, 0.8, 0], [0, 0.5, 0.05]]} r={0.12} color='#dd9f92' />
      {CAPS.map((c, i) => <Tube key={i} pts={c} r={0.055} color='#c9707a' opacity={0.4} />)}
      <Flow curves={curves} count={48} size={0.085} spread={0.012} speed={() => speed} colorAt={(t) => (t < 0.35 ? DEOXY : t > 0.6 ? mix : '#93306a')} />
    </group>
  )
}

/** Cross-section of a small airway. Severity tightens the muscle, folds the lining and adds mucus. */
export function Airway({ s = 0 }: { s?: number }) {
  const ring = (inner: (a: number) => number, outer: (a: number) => number, depth: number) => {
    const shape = new THREE.Shape(), hole = new THREE.Path(), n = 90
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * outer(a), Math.sin(a) * outer(a)); hole[i ? 'lineTo' : 'moveTo'](Math.cos(-a) * inner(-a), Math.sin(-a) * inner(-a)) }
    shape.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
    g.translate(0, 0, -depth / 2)
    return g
  }
  const lumen = (a: number) => 0.6 * (1 - 0.6 * s) * (1 + 0.24 * s * Math.cos(a * 7))
  const lining = useGeometry(() => ring(lumen, () => 0.72, 0.7), [s]), muscle = useGeometry(() => ring(() => 0.72, () => 0.8 + 0.12 * s, 0.62), [s]), outer = useGeometry(() => ring(() => 0.8 + 0.12 * s, () => 1, 0.54), [s])
  const mucus = useGeometry(() => lumpy(0.16, 0.3, 3, 3), [])
  return (
    <group>
      <mesh geometry={lining}><meshStandardMaterial color={new THREE.Color('#f0b3a6').lerp(new THREE.Color('#c93a40'), s * 0.8)} roughness={0.35} /></mesh>
      <mesh geometry={muscle}><meshStandardMaterial color='#a8323a' roughness={0.6} /></mesh>
      <mesh geometry={outer}><meshStandardMaterial color='#e9d2b6' roughness={0.8} /></mesh>
      {s > 0.25 && ([[0.02, -0.12, 0.2], [-0.08, 0.05, 0]] as V3[]).map((p, i) => <mesh key={i} geometry={mucus} position={p} scale={s * 0.8}><meshPhysicalMaterial color='#dfe3a0' roughness={0.15} clearcoat={1} transparent opacity={0.85} /></mesh>)}
    </group>
  )
}

/** Three-leaflet valve seen from the outflow side. `s` narrows it with calcium. */
export function Valve({ s = 0, open }: { s?: number; open?: RefObject<number> }) {
  const g = useRef<THREE.Group>(null), stone = useGeometry(() => lumpy(0.06, 0.35, 4, 2), [])
  const leaf = useGeometry(() => { const h = new THREE.Shape(); h.moveTo(-0.68, 0); h.quadraticCurveTo(0, 0.1, 0.68, 0); h.quadraticCurveTo(0.25, -0.16, 0, -0.41); h.quadraticCurveTo(-0.25, -0.16, -0.68, 0); const e = new THREE.ExtrudeGeometry(h, { depth: 0.025, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); return e }, [])
  const rim = useGeometry(() => { const o = new THREE.Shape(); o.absarc(0, 0, 0.86, 0, Math.PI * 2, false); const h = new THREE.Path(); for (let i = 0; i <= 3; i++) { const a = Math.PI / 2 + Math.PI / 3 + (i * Math.PI * 2) / 3; h[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.79, Math.sin(a) * 0.79) } o.holes.push(h); return new THREE.ExtrudeGeometry(o, { depth: 0.05, bevelEnabled: false, curveSegments: 60 }) }, [])
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime * 1.2) % 1, k = open?.current ?? (t < 0.4 ? Math.sin((t / 0.4) * Math.PI) : 0)
    g.current?.children.forEach((c) => { c.children[0].rotation.x = -k * 1.25 * (1 - 0.78 * s) })
  })
  return (
    <group>
      <mesh><torusGeometry args={[0.88, 0.12, 20, 60]} /><meshStandardMaterial color='#c2574f' roughness={0.5} /></mesh>
      <mesh geometry={rim} position={[0, 0, -0.03]}><meshStandardMaterial color='#d98d7f' roughness={0.5} /></mesh>
      <group ref={g}>{[0, 1, 2].map((i) => (
        <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}><group position={[0, 0.4, 0]}>
          <mesh geometry={leaf}><meshStandardMaterial color={s > 0.3 ? '#ead9b8' : '#f3cfc2'} roughness={0.45} side={THREE.DoubleSide} /></mesh>
          {s > 0.1 && ([[-0.25, -0.05, 0.05], [0.12, -0.16, 0.05], [0.32, -0.03, 0.05]] as V3[]).map((p, k) => <mesh key={k} geometry={stone} position={p} scale={0.5 + 1.3 * s}><meshStandardMaterial color='#f6f0dc' roughness={0.9} /></mesh>)}
        </group></group>
      ))}</group>
    </group>
  )
}

/** Skeletal muscle cut open: tendon, sheath, bundles and single fibres that slide out. */
function Muscle() {
  const belly = useGeometry(() => { const p: THREE.Vector2[] = []; for (let i = 0; i <= 40; i++) { const t = i / 40; p.push(new THREE.Vector2(0.09 + 0.35 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) ** 1.3, -0.9 + t * 1.42)) } const g = new THREE.LatheGeometry(p, 56); g.rotateZ(-Math.PI / 2); return g }, [])
  const at = (n: number, r: number) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, d = r * Math.sqrt((i + 0.3) / n); return [Math.cos(a) * d, Math.sin(a) * d] })
  const bundles = useMemo(() => at(12, 0.36), []), fibres = useMemo(() => at(9, 0.075), [])
  return (
    <group>
      <mesh geometry={belly}><meshPhysicalMaterial color='#a8332f' roughness={0.45} clearcoat={0.3} side={THREE.DoubleSide} /></mesh>
      <Tube pts={[[-1.25, 0.03, 0], [-1, 0, 0], [-0.82, 0, 0]]} r={0.095} color='#efe4cf' rough={0.4} />
      <mesh position={[0.52, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.43, 48]} /><meshStandardMaterial color='#e9c9a9' roughness={0.7} side={THREE.DoubleSide} /></mesh>
      {bundles.map(([y, z], i) => { const len = i === 0 ? 0.5 : 0.12 + 0.1 * ((i * 7) % 3); return <group key={i} position={[0.5, y, z]}><mesh position={[len / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.088, 0.088, len, 28]} /><meshPhysicalMaterial color='#c04b45' roughness={0.5} clearcoat={0.2} /></mesh>{fibres.map(([a, b], k) => <mesh key={k} position={[len + (i ? 0.02 : 0.1 + 0.05 * (k % 3)), a, b]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.02, 0.02, i ? 0.05 : 0.22, 14]} /><meshStandardMaterial color='#e08078' roughness={0.45} /></mesh>)}</group> })}
      {[0.3, 1.9, 3.4].map((a) => <Tube key={a} pts={[[-0.7, 0.2 * Math.cos(a), 0.2 * Math.sin(a)], [-0.2, 0.42 * Math.cos(a), 0.42 * Math.sin(a)], [0.4, 0.455 * Math.cos(a + 0.2), 0.455 * Math.sin(a + 0.2)]]} r={0.013} color='#7d1f2a' />)}
    </group>
  )
}
/** Butterfly-shaped gland in front of the airway, with the four parathyroid glands behind it. */
function Thyroid() {
  const lobe = useGeometry(() => { const g = lumpy(0.4, 0.05, 6); g.scale(0.72, 1.45, 0.62); return g }, []), bridge = useGeometry(() => { const g = lumpy(0.3, 0.06, 3); g.scale(1.15, 0.52, 0.42); return g }, [])
  return (
    <group>
      <mesh><cylinderGeometry args={[0.3, 0.3, 2.1, 48, 1, true]} /><meshStandardMaterial color='#e9cfc4' roughness={0.6} side={THREE.DoubleSide} /></mesh>{Array.from({ length: 11 }, (_, i) => <mesh key={i} position={[0, -0.95 + i * 0.19, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.305, 0.042, 14, 56]} /><meshStandardMaterial color='#f3e6da' roughness={0.45} /></mesh>)}
      {[-1, 1].map((s) => <group key={s}><mesh geometry={lobe} position={[s * 0.5, 0.02, 0.14]} rotation={[0, s * 0.25, s * 0.16]}><meshPhysicalMaterial color='#a5453f' roughness={0.42} clearcoat={0.4} /></mesh><Tube pts={[[s * 0.62, 1.05, 0.05], [s * 0.66, 0.7, 0.22], [s * 0.55, 0.45, 0.38], [s * 0.5, 0.15, 0.4]]} r={0.024} color='#c8222c' /><Tube pts={[[s * 0.78, -1.0, 0], [s * 0.74, -0.65, 0.2], [s * 0.58, -0.35, 0.36]]} r={0.024} color='#4a5fae' />{[0.22, -0.2].map((y) => <mesh key={y} position={[s * 0.6, y, -0.16]} scale={[0.075, 0.1, 0.06]}><sphereGeometry args={[1, 22, 16]} /><meshPhysicalMaterial color='#e3b04f' roughness={0.4} clearcoat={0.4} /></mesh>)}</group>)}
      <mesh geometry={bridge} position={[0, -0.25, 0.34]}><meshPhysicalMaterial color='#a5453f' roughness={0.42} clearcoat={0.4} /></mesh>
    </group>
  )
}
/** Bean-shaped lymph node, front half removed. */
function LymphNode() {
  const half = (r: number) => { const g = lumpy(r, 0.03, 4); g.scale(1.12, 0.92, 0.72); return g }
  const coat = useGeometry(() => half(0.82), []), cortex = useGeometry(() => half(0.76), []), clip = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.28)], []), dots = useMemo(() => { const r = seeded(17); return Array.from({ length: 220 }, () => { const a = r() * 6.28, d = Math.sqrt(r()); return [0.24 + Math.cos(a) * d * 0.42, Math.sin(a) * d * 0.34, r()] }) }, [])
  const flow = useMemo(() => [curveOf([[-1.25, 0.78, 0.05], [-0.7, 0.4, 0.2], [-0.1, 0.1, 0.32], [0.5, 0, 0.3], [1.25, -0.08, 0.05]]), curveOf([[-1.2, -0.62, 0.05], [-0.65, -0.35, 0.2], [0, -0.1, 0.32], [0.5, 0, 0.3], [1.25, -0.08, 0.05]])], [])
  return (
    <group>
      <mesh geometry={coat}><meshPhysicalMaterial color='#d9b28f' roughness={0.5} side={THREE.DoubleSide} clippingPlanes={clip} /></mesh><mesh geometry={cortex}><meshStandardMaterial color='#c98a86' roughness={0.6} side={THREE.DoubleSide} clippingPlanes={clip} /></mesh>
      <mesh position={[0, 0, 0.255]} scale={[0.83, 0.68, 1]}><circleGeometry args={[1, 64]} /><meshStandardMaterial color='#dfa9a0' roughness={0.75} /></mesh><mesh position={[0.1, 0, 0.262]} scale={[0.62, 0.46, 1]}><circleGeometry args={[1, 56]} /><meshStandardMaterial color='#e9c3ae' roughness={0.75} /></mesh>
      {Array.from({ length: 9 }, (_, i) => { const a = 0.75 + (i / 8) * 4.8; return <group key={i} position={[Math.cos(a) * 0.66, Math.sin(a) * 0.53, 0.27]}><mesh scale={[1, 1, 0.5]}><sphereGeometry args={[0.115, 26, 18]} /><meshStandardMaterial color='#8f4d86' roughness={0.6} /></mesh><mesh position={[0, 0, 0.03]} scale={[1, 1, 0.6]}><sphereGeometry args={[0.062, 22, 16]} /><meshStandardMaterial color='#d9a7d0' roughness={0.6} /></mesh></group> })}
      {dots.map(([x, y, k], i) => <mesh key={i} position={[x, y, 0.27]}><circleGeometry args={[0.012 + 0.008 * k, 10]} /><meshBasicMaterial color={k > 0.5 ? '#7a4f8e' : '#b0606a'} /></mesh>)}
      {([[[-1.3, 0.8, 0.05], [-0.95, 0.55, 0.05], [-0.62, 0.42, 0]], [[-1.25, -0.65, 0.05], [-0.95, -0.45, 0.05], [-0.62, -0.38, 0]], [[-0.2, 1.2, 0], [-0.15, 0.95, 0], [-0.1, 0.7, 0]]] as V3[][]).map((p, i) => <Tube key={i} pts={p} r={0.055} color='#e4d08a' opacity={0.75} />)}<Tube pts={[[0.72, 0, 0], [1, -0.05, 0.05], [1.35, -0.1, 0.05]]} r={0.075} color='#e4d08a' opacity={0.75} />
      <Tube pts={[[0.7, 0.12, 0], [1, 0.18, 0], [1.3, 0.28, 0]]} r={0.035} color='#c8222c' /><Tube pts={[[0.7, -0.14, 0], [1, -0.25, 0], [1.3, -0.4, 0]]} r={0.035} color='#4a5fae' />
      <Flow curves={flow} count={46} size={0.035} spread={0.03} shape='dot' speed={() => 0.09} colorAt={() => '#f4e6a8'} />
    </group>
  )
}

export function Micro({ model, disease, severity = 0 }: { model: MicroModel; disease?: string; severity?: number }) {
  switch (model) {
    case 'artery': return <Vessel kind='artery' plaque={disease ? severity : 0} />
    case 'vein': return <Vessel kind='vein' speed={0.1} />
    case 'blood-cells': return <BloodCells />
    case 'neuron': return <Neuron />
    case 'spinal-cord': return <SpinalCord />
    case 'alveolus': return <Alveolus />
    case 'muscle': return <Muscle />
    case 'thyroid': return <Thyroid />
    case 'lymph-node': return <LymphNode />
    default: return null
  }
}
/** Magnified detail shown under an organ in the disease viewer. */
export function InsetModel({ kind, disease, s }: { kind: string; disease: string; s: number }) {
  if (kind === 'artery') return <Vessel kind='artery' plaque={s} cells={50} />
  if (kind === 'airway') return <group rotation={[0.25, 0.5, 0]}><Airway s={s} /></group>
  if (kind === 'valve') return <group rotation={[-0.35, 0.3, 0]}><Valve s={s} /></group>
  if (kind === 'neuron') return <Neuron damage={s} />
  return <Alveolus fluid={disease === 'pneumonia' ? s : 0} merge={disease === 'copd' ? s : 0} thick={disease === 'pulmonary-fibrosis' ? s : 0} saturation={0.98 - 0.15 * s} />
}
