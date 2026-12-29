/** Laboratory ware and DNA shared by the bench experiments. Everything here is drawn in code. */
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { useGeometry } from '../scene/parts'

type Pts = [number, number][]
export function Turned({ pts, children, ...rest }: { pts: Pts; children: ReactNode } & Record<string, any>) {
  const g = useGeometry(() => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 56), [JSON.stringify(pts)])
  return <mesh geometry={g} {...rest}>{children}</mesh>
}
export const Glass = ({ o = 0.3, c = '#dcf0f6' }: { o?: number; c?: string }) => <meshPhysicalMaterial color={c} transparent opacity={o} roughness={0.04} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
export const Liquid = ({ c, o = 0.85 }: { c: string; o?: number }) => <meshPhysicalMaterial color={c} transparent={o < 1} opacity={o} roughness={0.12} clearcoat={0.7} side={THREE.DoubleSide} depthWrite={o > 0.6} />
export const Table = ({ y = -1.02, w = 4.6, d = 2.7 }: { y?: number; w?: number; d?: number }) => <RoundedBox args={[w, 0.1, d]} radius={0.04} position={[0, y - 0.05, 0]}><meshStandardMaterial color='#e8eef1' roughness={0.6} envMapIntensity={0.6} /></RoundedBox>

/** Conical flask. `level` 0..1. */
export function Flask({ color = '#e6cf8a', opacity = 0.6, level = 0.6 }: { color?: string; opacity?: number; level?: number }) {
  const top = 0.06 + 0.66 * level, r = (y: number) => 0.6 - 0.44 * (y / 0.95)
  return (
    <group>
      <Turned pts={[[0, 0], [0.54, 0], [0.6, 0.05], [0.16, 0.98], [0.155, 1.28], [0.19, 1.31]]} renderOrder={3}><Glass o={0.28} /></Turned>
      <Turned pts={[[0, 0.03], [0.53, 0.03], [r(0.06) - 0.03, 0.07], [r(top) - 0.03, top], [0, top]]} renderOrder={1}><Liquid c={color} o={opacity} /></Turned>
      {[0.25, 0.42, 0.59].map((y) => <mesh key={y} position={[0, y, r(y) + 0.004]} rotation={[-0.43, 0, 0]}><planeGeometry args={[0.12, 0.009]} /><meshBasicMaterial color='#ffffff' /></mesh>)}
      <mesh position={[0, 1.36, 0]}><cylinderGeometry args={[0.17, 0.13, 0.17, 32]} /><meshStandardMaterial color='#f4f2ea' roughness={1} /></mesh>
    </group>
  )
}
/** Test tube standing at the origin. */
export function TestTube({ color, opacity = 0.9, level = 0.45, cap, children, height = 1 }: { color: string | null; opacity?: number; level?: number; cap?: string; children?: ReactNode; height?: number }) {
  return (
    <group>
      <Turned pts={[[0, 0], [0.06, 0.015], [0.096, 0.06], [0.105, 0.12], [0.105, height], [0.12, height + 0.02]]} renderOrder={3}><Glass o={0.32} /></Turned>
      {color && <Turned pts={[[0, 0.012], [0.052, 0.026], [0.088, 0.07], [0.096, 0.12], [0.096, height * level], [0, height * level]]} renderOrder={1}><Liquid c={color} o={opacity} /></Turned>}
      {cap && <mesh position={[0, height + 0.06, 0]}><cylinderGeometry args={[0.115, 0.115, 0.13, 32]} /><meshStandardMaterial color={cap} roughness={0.55} /></mesh>}
      {children}
    </group>
  )
}
export function Rack({ n, gap = 0.34 }: { n: number; gap?: number }) {
  const w = n * gap + 0.12
  return <group>{[0.06, 0.62].map((y) => <RoundedBox key={y} args={[w, 0.045, 0.36]} radius={0.015} position={[0, y, 0]}><meshStandardMaterial color='#f3f6f7' roughness={0.5} transparent opacity={0.94} /></RoundedBox>)}{[-1, 1].map((s) => <RoundedBox key={s} args={[0.045, 0.66, 0.36]} radius={0.015} position={[(s * w) / 2, 0.33, 0]}><meshStandardMaterial color='#0f766e' roughness={0.5} /></RoundedBox>)}</group>
}
/** A picture painted on a canvas and used as a surface. `deps` say when to paint again. */
export function useCanvas(size: number, paint: (c: CanvasRenderingContext2D, s: number) => void, deps: unknown[], h = size) {
  const t = useMemo(() => { const c = document.createElement('canvas'); c.width = size; c.height = h; const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x }, [size, h])
  useEffect(() => () => t.dispose(), [t])
  useMemo(() => { paint((t.image as HTMLCanvasElement).getContext('2d')!, size); t.needsUpdate = true }, [t, ...deps])
  return t
}
/** Petri dish seen from above, radius 1. */
export function Dish({ map, lid = 0, onPick, children }: { map: THREE.Texture; lid?: number; onPick?: (x: number, y: number) => void; children?: ReactNode }) {
  const click = onPick && ((e: ThreeEvent<MouseEvent>) => { if (e.delta > 4 || !e.uv) return; e.stopPropagation(); onPick(e.uv.x * 2 - 1, 1 - e.uv.y * 2) })
  return (
    <group>
      <Turned pts={[[0, 0], [1.02, 0], [1.02, 0.2]]} renderOrder={3}><Glass o={0.35} /></Turned>
      <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.995, 0.995, 0.08, 72]} /><meshPhysicalMaterial map={map} roughness={0.3} clearcoat={0.4} /></mesh>
      <mesh position={[0, 0.094, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={click}><circleGeometry args={[0.995, 96]} /><meshPhysicalMaterial map={map} roughness={0.28} clearcoat={0.35} envMapIntensity={0.5} /></mesh>
      {children}
      <group position={[lid * 1.75, 0.03 - lid * 0.05 + 0.0, -lid * 0.75]} rotation={[0, 0, 0]}><Turned pts={[[0, 0.21], [1.06, 0.21], [1.06, 0.03]]} renderOrder={4}><Glass o={0.16} /></Turned></group>
    </group>
  )
}
/** 96-well plate. `well(row, col)` gives the colour of one well, or null when it is empty. */
export function Plate({ well, pick, selected }: { well: (r: number, c: number) => string | null; pick?: (r: number, c: number) => void; selected?: [number, number] | null }) {
  const cups = useRef<THREE.InstancedMesh>(null), fill = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []), color = useMemo(() => new THREE.Color(), [])
  const at = (i: number): [number, number] => [((i % 12) - 5.5) * 0.24, (Math.floor(i / 12) - 3.5) * 0.24]
  useEffect(() => {
    for (let i = 0; i < 96; i++) {
      const [x, z] = at(i), w = well(Math.floor(i / 12), i % 12)
      o.position.set(x, 0.1, z); o.scale.set(1, 1, 1); o.updateMatrix(); cups.current?.setMatrixAt(i, o.matrix)
      o.position.set(x, 0.075, z); o.scale.setScalar(w ? 1 : 0); o.updateMatrix(); fill.current?.setMatrixAt(i, o.matrix); fill.current?.setColorAt(i, color.set(w ?? '#ffffff'))
    }
    for (const m of [cups, fill]) if (m.current) { m.current.instanceMatrix.needsUpdate = true; if (m.current.instanceColor) m.current.instanceColor.needsUpdate = true; m.current.computeBoundingSphere() }
  })
  const click = pick && ((e: ThreeEvent<MouseEvent>) => { if (e.delta > 4 || e.instanceId === undefined) return; e.stopPropagation(); pick(Math.floor(e.instanceId / 12), e.instanceId % 12) })
  return (
    <group>
      <RoundedBox args={[3.12, 0.1, 2.14]} radius={0.04} position={[0, 0, 0]}><meshPhysicalMaterial color='#eef5f8' roughness={0.2} clearcoat={0.6} transparent opacity={0.9} /></RoundedBox>
      <instancedMesh ref={cups} args={[undefined, undefined, 96]} onClick={click}><cylinderGeometry args={[0.1, 0.095, 0.13, 24, 1, true]} /><Glass o={0.55} c='#d5e6ec' /></instancedMesh>
      <instancedMesh ref={fill} args={[undefined, undefined, 96]} onClick={click}><cylinderGeometry args={[0.092, 0.088, 0.07, 24]} /><meshPhysicalMaterial roughness={0.15} clearcoat={0.8} /></instancedMesh>
      {selected && <mesh position={[...(([x, z]) => [x, 0.18, z] as [number, number, number])(at(selected[0] * 12 + selected[1]))]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.108, 0.128, 40]} /><meshBasicMaterial color='#0d9488' /></mesh>}
    </group>
  )
}

export const BASE: Record<string, string> = { A: '#3f9b57', T: '#d9473f', U: '#e58a2c', G: '#3a6fc4', C: '#e9bb2f' }
const PAIR: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' }
export interface DnaState { split: number; wind: number; /** Part of each new strand already built. */ grow: number }
/**
 * Double helix that can separate into two strands, each of which can grow a new partner.
 * `state()` is read every frame.
 */
export function Dna({ bases, state, gap = 0.15, apart = 0.62, spin = true, primer = 5 }: { bases: string; state: () => DnaState; gap?: number; apart?: number; spin?: boolean; primer?: number }) {
  const n = bases.length, beads = useRef<THREE.InstancedMesh>(null), rods = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []), turn = useRef(0)
  const bead = useGeometry(() => new THREE.SphereGeometry(0.062, 14, 10), []), rod = useGeometry(() => { const g = new THREE.CylinderGeometry(0.03, 0.03, 1, 10); g.translate(0, 0.5, 0); return g }, [])
  const R = 0.3, up = useMemo(() => new THREE.Vector3(0, 1, 0), []), d = useMemo(() => new THREE.Vector3(), []), c = useMemo(() => new THREE.Color(), [])
  useFrame((_, dt) => {
    const s = state(); if (spin) turn.current += dt * 0.35 * s.wind
    if (!beads.current || !rods.current) return
    // Strands 0 and 1 are the original pair, 2 and 3 the copies built on them.
    const place = (strand: number, i: number): [number, number, number, number, number] => {
      const top = strand === 0 || strand === 2, side = strand === 0 || strand === 3 ? 1 : -1, theta = i * 0.55 * s.wind + turn.current, y0 = Math.cos(theta) * R * side, z0 = Math.sin(theta) * R * side
      const cy = apart * s.split * (top ? 1 : -1)
      return [(i - (n - 1) / 2) * gap, cy + y0, z0, cy, 0]
    }
    let k = 0
    for (let strand = 0; strand < 4; strand++) for (let i = 0; i < n; i++) {
      const fromStart = strand === 2 ? i : n - 1 - i, shown = strand < 2 || (s.split > 0.5 && fromStart < s.grow * n), b = strand === 0 || strand === 3 ? bases[i] : PAIR[bases[i]] ?? 'A'
      const [x, y, z, cy, cz] = place(strand, i), next = i + 1 < n ? place(strand, i + 1) : null
      for (let h = 0; h < 2; h++) { const f = h / 2; o.position.set(next ? x + (next[0] - x) * f : x, next ? y + (next[1] - y) * f : y, next ? z + (next[2] - z) * f : z); o.quaternion.identity(); o.scale.setScalar(shown && (h === 0 || next) ? 1 : 0); o.updateMatrix(); const id = k * 2 + h; beads.current.setMatrixAt(id, o.matrix); beads.current.setColorAt(id, c.set(strand < 2 ? (strand ? '#7f93a5' : '#4d6478') : fromStart < primer ? '#7c3aed' : '#0d9488')) }
      d.set(0, cy - y, cz - z); const len = d.length() || 1e-3; o.position.set(x, y, z); o.quaternion.setFromUnitVectors(up, d.divideScalar(len)); o.scale.set(shown ? 1 : 0, shown ? len * 0.96 : 0, shown ? 1 : 0); o.updateMatrix(); rods.current.setMatrixAt(k, o.matrix); rods.current.setColorAt(k, c.set(BASE[b]))
      k++
    }
    for (const m of [beads.current, rods.current]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
  })
  return <group><instancedMesh ref={beads} geometry={bead} args={[undefined, undefined, n * 8]} frustumCulled={false}><meshStandardMaterial roughness={0.35} /></instancedMesh><instancedMesh ref={rods} geometry={rod} args={[undefined, undefined, n * 4]} frustumCulled={false}><meshStandardMaterial roughness={0.45} /></instancedMesh></group>
}
export const WHOLE: DnaState = { split: 0, wind: 1, grow: 0 }

/** Still models for the experiment cards. */
export function LabThumb({ id }: { id: string }) {
  if (id === 'flask') return <group position={[0, -0.75, 0]} scale={1.15}><Flask color='#dcbf6c' opacity={0.85} /></group>
  if (id === 'tubes') return <group position={[0, -0.6, 0]} rotation={[0.15, -0.3, 0]} scale={1.15}><Rack n={5} />{['#54278f', '#d6456b', '#efcf3f', '#2a62b8', '#4d9a55'].map((c, i) => <group key={c} position={[(i - 2) * 0.34, 0.06, 0]}><TestTube color={c} /></group>)}</group>
  if (id === 'dna') return <group rotation={[0, 0, 0.5]} scale={1.05}><Dna bases='ATGCCGTAAGCTTAGC' state={() => WHOLE} spin={false} /></group>
  if (id === 'plate') return <group rotation={[0.85, 0.25, 0]} scale={0.72}><Plate well={(r, c) => new THREE.Color('#fdf8d8').lerp(new THREE.Color('#e0a800'), Math.max(0, 1 - c / 8 - (r % 4) * 0.05)).getStyle()} /></group>
  if (id === 'gel') return <GelThumb />
  return null
}
function GelThumb() {
  const map = useCanvas(256, (c, s) => { c.fillStyle = '#1c2b52'; c.fillRect(0, 0, s, s); const L = [[40, 70, 95, 120, 150, 185, 215], [110], [70, 130, 170], [150]]; L.forEach((l, i) => l.forEach((y) => { c.fillStyle = '#ffb15e'; c.shadowColor = '#ff8a2a'; c.shadowBlur = 10; c.fillRect(24 + i * 56, y, 40, 7) })) }, [])
  return <group rotation={[0.75, 0.3, 0]}><mesh><boxGeometry args={[1.9, 0.12, 1.9]} /><meshPhysicalMaterial color='#cfdbea' transparent opacity={0.7} /></mesh><mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.8, 1.8]} /><meshStandardMaterial map={map} emissiveMap={map} emissive='#ffffff' emissiveIntensity={0.5} /></mesh></group>
}
