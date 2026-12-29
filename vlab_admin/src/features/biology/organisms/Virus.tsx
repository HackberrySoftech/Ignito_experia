/** Viruses: envelope with spikes, matrix, capsid and genome, each built for the species shown. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Ball, Line, Many, Mat, mul, Part, plus, spherePoints, sweep, useOpen } from '../scene/model'
import { lumpy, seeded, useGeometry } from '../scene/parts'
import type { V3 } from '../types'

interface Spike { id: string; kind: 'trimer' | 'mushroom' | 'club' | 'knob' | 'pore' | 'plate' | 'rod'; count: number; len: number; color: string }
export interface VirusModel {
  shape?: 'bullet' | 'phage'; r?: number; len?: number; envelope?: string; matrix?: boolean; tegument?: boolean; spikes?: Spike[]
  capsid?: 'icosa' | 'cone' | 'triple' | 'phage'; capsidR?: number; capsidDetail?: number; capsidColor?: string; innerColors?: string[]; facets?: boolean; bigCapsomers?: boolean; arches?: boolean; pentonColor?: string; fibres?: 'corner' | 'spikes60'
  genome?: string; genomeCount?: number; genomeColor?: string; beads?: boolean; enzymes?: boolean
}
type Spot = { at: V3; dir: V3 }

/** Vertices of an icosahedral shell: capsomere positions. The twelve corners are pentons. */
function capsomeres(detail: number, facets: boolean) {
  const g = mergeVertices((() => { const x = new THREE.IcosahedronGeometry(1, detail); x.deleteAttribute('normal'); x.deleteAttribute('uv'); return x })(), 1e-4), p = g.attributes.position, corner = new THREE.IcosahedronGeometry(1, 0).attributes.position
  const corners: THREE.Vector3[] = []
  for (let i = 0; i < corner.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(corner, i).normalize(); if (!corners.some((c) => c.distanceTo(v) < 1e-3)) corners.push(v) }
  const faces = facesOf(corners), hex: Spot[] = [], pent: Spot[] = []
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize(), dir = v.toArray() as V3, five = corners.some((c) => c.distanceTo(v) < 1e-3)
    if (facets) v.multiplyScalar(flat(v, faces))
    ;(five ? pent : hex).push({ at: v.toArray() as V3, dir })
  }
  g.dispose()
  return { hex, pent, faces }
}
const facesOf = (c: THREE.Vector3[]) => { const out: THREE.Vector3[] = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (c[i].distanceTo(c[j]) < 1.2 && c[j].distanceTo(c[k]) < 1.2 && c[i].distanceTo(c[k]) < 1.2) out.push(c[i].clone().add(c[j]).add(c[k]).normalize()); return out }
/** Distance from the centre to the flat face along v, for a unit icosahedron. */
const flat = (v: THREE.Vector3, faces: THREE.Vector3[]) => 0.7947 / Math.max(...faces.map((f) => f.dot(v)))

function Spikes({ s, spots, grow }: { s: Spike; spots: Spot[]; grow: number }) {
  const on = (d: number, k = 1) => spots.map((p) => ({ at: plus(p.at, mul(p.dir, d)), dir: p.dir, scale: k })), three = (d: number, w: number) => spots.flatMap((p) => { const n = new THREE.Vector3(...p.dir), a = new THREE.Vector3(0, 1, 0).cross(n); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); const b = n.clone().cross(a); return [0, 2.094, 4.189].map((t) => ({ at: plus(plus(p.at, mul(p.dir, d)), a.clone().multiplyScalar(Math.cos(t) * w).addScaledVector(b, Math.sin(t) * w).toArray() as V3), dir: p.dir })) })
  const l = s.len, best = spots.reduce((x, p) => (p.dir[2] + p.dir[0] * 0.6 + p.dir[1] * grow > x.dir[2] + x.dir[0] * 0.6 + x.dir[1] * grow ? p : x), spots[0]), mat = <Mat color={s.color} rough={0.4} />
  return (
    <Part id={s.id} at={plus(best.at, mul(best.dir, l))}>
      {s.kind === 'trimer' && <><Many list={on(l * 0.45)}><cylinderGeometry args={[l * 0.13, l * 0.1, l * 0.9, 7]} />{mat}</Many><Many list={three(l * 0.85, l * 0.13)}><sphereGeometry args={[l * 0.17, 8, 6]} />{mat}</Many></>}
      {s.kind === 'club' && <><Many list={on(l * 0.38)}><cylinderGeometry args={[l * 0.085, l * 0.07, l * 0.76, 8]} />{mat}</Many><Many list={three(l * 0.86, l * 0.16)}><sphereGeometry args={[l * 0.2, 10, 8]} />{mat}</Many></>}
      {s.kind === 'mushroom' && <><Many list={on(l * 0.38)}><cylinderGeometry args={[l * 0.08, l * 0.08, l * 0.76, 7]} /><Mat color='#c9b28c' /></Many><Many list={three(l * 0.85, l * 0.17)}><sphereGeometry args={[l * 0.24, 10, 8]} />{mat}</Many></>}
      {s.kind === 'knob' && <Many list={on(l * 0.35)}><sphereGeometry args={[Math.max(0.026, l * 0.55), 9, 7]} />{mat}</Many>}
      {s.kind === 'rod' && <><Many list={on(l * 0.5)}><cylinderGeometry args={[0.009, 0.009, l, 6]} />{mat}</Many><Many list={on(l)}><sphereGeometry args={[0.018, 8, 6]} />{mat}</Many></>}
      {s.kind === 'pore' && <Many list={on(l * 0.4)}><cylinderGeometry args={[0.032, 0.032, l, 5, 1, true]} /><Mat color={s.color} side={THREE.DoubleSide} /></Many>}
      {s.kind === 'plate' && <Many list={spots.flatMap((p, i) => [0, 1].map((k) => ({ at: plus(p.at, mul(p.dir, 0.014)), dir: p.dir, roll: i * 1.05 + k * 0.4, scale: [1, 1, 1] as V3 })))}><boxGeometry args={[0.2, 0.026, 0.052]} />{mat}</Many>}
    </Part>
  )
}
function Genome({ m, R }: { m: VirusModel; R: number }) {
  const color = m.genomeColor ?? '#c9485b', lines = useMemo(() => {
    const q = seeded(5), helix = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, turns: number, phase = 0) => { const a = new THREE.Vector3(0, 0, 1).cross(dir); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); const b = dir.clone().cross(a); const n = Math.round(turns * 10); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = t * turns * 6.283 + phase; return from.clone().addScaledVector(dir, (t - 0.5) * len).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r).toArray() as V3 }) }
    switch (m.genome) {
      case 'segments': { const n = m.genomeCount ?? 8, long = n < 9; return spherePoints(n).map((p, i) => helix(new THREE.Vector3(...p).multiplyScalar(long ? (i === 0 ? 0 : R * 0.42) : R * 0.52), (long ? new THREE.Vector3(0.1 * q(), 1, 0.1 * q()) : new THREE.Vector3(q() - 0.5, q() - 0.5, q() - 0.5)).normalize(), R * (long ? 0.95 - i * 0.035 : 0.42), R * (long ? 0.085 : 0.1), long ? 6 : 3)) }
      case 'two-strands': return [0, 1].map((k) => helix(new THREE.Vector3(R * (k ? 0.13 : -0.13), 0.02, 0), new THREE.Vector3(0, 1, 0), R * 1.05, R * 0.085, 7, k * 2))
      case 'ring': return [0, Math.PI].map((ph) => Array.from({ length: 121 }, (_, i) => { const a = (i / 120) * 6.283, w = a * 11 + ph, r = R * 0.55 + Math.cos(w) * R * 0.07; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(w) * R * 0.07 + Math.sin(a * 3) * R * 0.1] as V3 }))
      default: return [Array.from({ length: 150 }, (_, i) => { const t = i / 149, y = 1 - 2 * t, r = Math.sqrt(1 - y * y) * R * (0.56 + 0.2 * Math.sin(i * 0.9)), a = i * 0.62; return [Math.cos(a) * r, y * R * 0.74, Math.sin(a) * r] as V3 })]
    }
  }, [m, R])
  return <Part id='genome' inside at={lines[0][Math.floor(lines[0].length * 0.35)]}>{lines.map((l, i) => <Line key={i} pts={l} r={m.genome === 'coil' ? 0.02 : 0.016} color={i % 2 && m.genome === 'ring' ? '#8fb1e0' : color} n={Math.min(420, l.length * 4)} sides={7} />)}{m.beads && <Many list={lines[0].filter((_, i) => i % 2 === 0).map((at) => ({ at }))}><sphereGeometry args={[0.038, 10, 8]} /><Mat color='#8ea6df' /></Many>}</Part>
}
function DnaCore({ R, color }: { R: number; color: string }) {
  const pts = useMemo(() => Array.from({ length: 260 }, (_, i) => { const t = i / 259, shell = 1 - Math.floor(t * 4) * 0.22, u = (t * 4) % 1, y = Math.cos(u * Math.PI), r = Math.sin(u * Math.PI); const a = u * 30; return [Math.cos(a) * r * R * shell, y * R * shell, Math.sin(a) * r * R * shell] as V3 }), [R])
  return <Part id='genome' inside at={[R * 0.55, R * 0.45, R * 0.5]}><Line pts={pts} r={0.022} color={color} n={900} sides={6} /><Ball r={R * 0.35} color={color} /></Part>
}
function Icosa({ m, R, id = 'capsid', color, detail, corner }: { m: VirusModel; R: number; id?: string; color: string; detail: number; corner?: string }) {
  const c = useMemo(() => capsomeres(detail, !!m.facets), [detail, m]), n = c.hex.length, size = R * (m.bigCapsomers ? 2.05 : 1.72) / Math.sqrt(n + 12)
  const shell = useGeometry(() => { const g = new THREE.IcosahedronGeometry(R * 0.95, m.facets ? 0 : 5); return g }, [R, m])
  const at = (s: Spot[]) => s.map((p) => ({ at: mul(p.at, R), dir: p.dir }))
  const best = c.hex.reduce((a, p) => (p.dir[2] + p.dir[0] > a.dir[2] + a.dir[0] ? p : a), c.hex[0])
  return (
    <>
      <Part id={id} at={mul(best.at, R * 1.02)}>
        <mesh geometry={shell}><Mat color={color} rough={0.5} shell flat={m.facets} /></mesh>
        <Many list={at(c.hex)}>{m.arches ? <torusGeometry args={[size * 0.62, size * 0.28, 7, 14]} /> : <cylinderGeometry args={[size * 0.62, size * 0.95, size * (m.bigCapsomers ? 1.1 : 0.75), 6]} />}<Mat color={color} rough={0.45} shell /></Many>
        {!corner && <Many list={at(c.pent)}><cylinderGeometry args={[size * 0.62, size * 0.95, size * (m.bigCapsomers ? 1.1 : 0.75), 5]} /><Mat color={color} rough={0.45} shell /></Many>}
      </Part>
      {corner && <Part id='pentons' at={mul(c.pent.reduce((a, p) => (p.dir[2] - p.dir[0] > a.dir[2] - a.dir[0] ? p : a), c.pent[0]).at, R * 1.04)}><Many list={at(c.pent)}><cylinderGeometry args={[size * 0.75, size * 1.1, size, 5]} /><Mat color={corner} shell /></Many></Part>}
      {m.fibres === 'corner' && <Part id='fibres' at={mul(c.pent.reduce((a, p) => (p.dir[0] > a.dir[0] ? p : a), c.pent[0]).dir, R + 0.3)}><Many list={c.pent.map((p) => ({ at: plus(mul(p.at, R), mul(p.dir, 0.15)), dir: p.dir }))}><cylinderGeometry args={[0.013, 0.013, 0.3, 7]} /><Mat color='#c9a24b' /></Many><Many list={c.pent.map((p) => ({ at: plus(mul(p.at, R), mul(p.dir, 0.31)), dir: p.dir }))}><sphereGeometry args={[0.042, 12, 9]} /><Mat color='#c9a24b' /></Many></Part>}
    </>
  )
}
function Cone({ R }: { R: number }) {
  const g = useGeometry(() => sweep((t) => new THREE.Vector3(0, (t - 0.5) * R * 1.55, 0), (t) => { const e = Math.min(1, Math.min(t, 1 - t) * 9); return Math.sqrt(1 - (1 - e) ** 2) * R * (0.27 + 0.2 * t) }, 70, 36), [R])
  const knobs = useMemo(() => { const out: Spot[] = []; for (let i = 0; i < 13; i++) { const t = 0.06 + (i / 12) * 0.88, e = Math.min(1, Math.min(t, 1 - t) * 9), r = Math.sqrt(1 - (1 - e) ** 2) * R * (0.27 + 0.2 * t), n = Math.max(5, Math.round((6.283 * r) / (R * 0.14))); for (let k = 0; k < n; k++) { const a = ((k + (i % 2) / 2) / n) * 6.283; out.push({ at: [Math.cos(a) * r, (t - 0.5) * R * 1.55, Math.sin(a) * r], dir: [Math.cos(a), 0, Math.sin(a)] }) } } return out }, [R])
  return <Part id='capsid' inside at={[R * 0.34, R * 0.35, R * 0.2]}><mesh geometry={g}><Mat color='#d9a441' opacity={0.5} shell /></mesh><Many list={knobs}><cylinderGeometry args={[R * 0.055, R * 0.07, R * 0.05, 6]} /><Mat color='#e0ad48' shell /></Many></Part>
}

/** Bacteriophage T4: head, collar, contractile tail, baseplate and six leg-like fibres. */
function Phage({ m }: { m: VirusModel }) {
  const head = useMemo(() => {
    const c = capsomeres(4, true), k = (p: Spot) => ({ at: [p.at[0] * 0.42, p.at[1] * 0.42 + Math.sign(p.at[1]) * 0.12 + 0.62, p.at[2] * 0.42] as V3, dir: p.dir })
    return { hex: c.hex.map(k), pent: c.pent.map(k) }
  }, [])
  const shell = useGeometry(() => { const g = new THREE.IcosahedronGeometry(0.4, 8), p = g.attributes.position; const c = capsomeres(0, false).faces; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize(), q = v.clone().multiplyScalar(0.4 * flat(v, c)); p.setXYZ(i, q.x, q.y + Math.sign(q.y) * 0.12, q.z) } g.computeVertexNormals(); return g }, [])
  const rings = useMemo(() => Array.from({ length: 22 }, (_, i) => Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * 6.283 + i * 0.3; return { at: [Math.cos(a) * 0.075, 0.06 - i * 0.037, Math.sin(a) * 0.075] as V3 } })).flat(), [])
  const legs = useMemo(() => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 6.283 + 0.26, c = Math.cos(a), s = Math.sin(a); return [[c * 0.1, -0.8, s * 0.1], [c * 0.3, -0.62, s * 0.3], [c * 0.52, -0.42, s * 0.52], [c * 0.64, -0.7, s * 0.64], [c * 0.76, -1.05, s * 0.76]] as V3[] }), [])
  return (
    <group>
      <Part id='capsid' at={[0.3, 0.85, 0.25]}><mesh geometry={shell} position={[0, 0.62, 0]}><Mat color={m.capsidColor} shell /></mesh><Many list={[...head.hex, ...head.pent]}><cylinderGeometry args={[0.022, 0.032, 0.025, 6]} /><Mat color={m.capsidColor} shell /></Many></Part>
      <group position={[0, 0.62, 0]} scale={[1, 1.32, 1]}><DnaCore R={0.31} color={m.genomeColor ?? '#c8584e'} /></group>
      <Part id='collar' at={[0.12, 0.11, 0.05]}><mesh position={[0, 0.11, 0]}><cylinderGeometry args={[0.13, 0.1, 0.045, 20]} /><Mat color='#d8b45a' /></mesh>{[0, 1, 2, 3, 4, 5].map((i) => <Line key={i} pts={[[Math.cos(i * 1.047) * 0.12, 0.11, Math.sin(i * 1.047) * 0.12], [Math.cos(i * 1.047) * 0.22, 0.03, Math.sin(i * 1.047) * 0.22]]} r={0.007} color='#d8b45a' />)}</Part>
      <Part id='tail-sheath' at={[0.09, -0.35, 0.05]}><Many list={rings}><sphereGeometry args={[0.042, 10, 8]} /><Mat color='#5f86b5' shell /></Many><mesh position={[0, -0.35, 0]}><cylinderGeometry args={[0.03, 0.03, 0.95, 14]} /><Mat color='#33506f' /></mesh></Part>
      <Part id='baseplate' at={[-0.12, -0.82, 0.1]}><mesh position={[0, -0.81, 0]}><cylinderGeometry args={[0.13, 0.17, 0.06, 6]} /><Mat color='#b06a4a' flat /></mesh>{[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} position={[Math.cos(i * 1.047) * 0.13, -0.88, Math.sin(i * 1.047) * 0.13]}><coneGeometry args={[0.018, 0.1, 8]} /><Mat color='#b06a4a' /></mesh>)}</Part>
      <Part id='tail-fibres' at={legs[0][2]}>{legs.map((l, i) => <group key={i}><Line pts={l.slice(0, 3)} r={0.013} color='#7a8d9c' /><Line pts={l.slice(2)} r={0.013} color='#7a8d9c' /><Ball at={l[2]} r={0.028} color='#51636f' seg={12} /></group>)}</Part>
    </group>
  )
}
function Bullet({ m }: { m: VirusModel }) {
  const r = m.r!, len = m.len!, end = len / 2
  // One round end and one flat end.
  const layer = (d: number) => sweep((t) => new THREE.Vector3(-end + t * len, 0, 0), (t) => { const x = t * len; const R = r + d; return x < R ? Math.sqrt(Math.max(0, R * R - (R - x) ** 2)) : t > 0.985 ? R * (1 - (t - 0.985) / 0.015) : R }, 90, 40)
  const env = useGeometry(() => layer(0), [m]), inner = useGeometry(() => layer(-0.05), [m]), s = m.spikes![0]
  const spots = useMemo(() => { const out: Spot[] = []; for (let i = 0; i < s.count; i++) { const t = (i + 0.5) / s.count, x = 0.04 + t * (len - 0.06), a = i * 2.399963, R = x < r ? Math.sqrt(r * r - (r - x) ** 2) : r, nx = x < r ? -(r - x) / r : 0; const c = Math.sqrt(1 - nx * nx); out.push({ at: [-end + x, Math.cos(a) * R, Math.sin(a) * R], dir: [nx, Math.cos(a) * c, Math.sin(a) * c] }) } return out }, [m])
  const coil = useMemo(() => Array.from({ length: 330 }, (_, i) => { const t = i / 329, x = 0.12 + t * (len - 0.24), a = t * 27 * 6.283, R = Math.min(r * 0.66, Math.sqrt(Math.max(0.001, r * r - Math.max(0, r - x) ** 2)) * 0.66); return [-end + x, Math.cos(a) * R, Math.sin(a) * R] as V3 }), [m])
  return (
    <group rotation={[0, -0.35, 0.15]} scale={1.2}>
      <Spikes s={s} spots={spots} grow={0.5} />
      <Part id='envelope' at={[0.3, -r * 0.7, r * 0.7]}><mesh geometry={env}><Mat color={m.envelope} rough={0.6} shell /></mesh><mesh geometry={inner}><Mat color='#d8c79a' shell /></mesh></Part>
      <Part id='genome' inside at={[0.1, r * 0.66, 0]}><Line pts={coil} r={0.02} color={m.genomeColor} n={1300} sides={6} /></Part>
    </group>
  )
}

export function Virus({ model: m }: { model: VirusModel }) {
  const drift = useRef<THREE.Group>(null), open = useOpen()
  useFrame(({ clock }) => { if (drift.current && !open) drift.current.rotation.y = clock.elapsedTime * 0.12 })
  const R = m.r ?? m.capsidR ?? 0.75, env = useGeometry(() => lumpy(R, 0.012, 2, 14), [R]), under = useGeometry(() => new THREE.SphereGeometry(R * 0.955, 48, 36), [R]), mat = useGeometry(() => new THREE.SphereGeometry(R * 0.9, 48, 36), [R])
  const total = (m.spikes ?? []).reduce((n, s) => n + s.count, 0)
  /** All spike types share one even pattern, mixed in a fixed order. */
  const spots = useMemo(() => {
    const pts = spherePoints(Math.max(1, total)), q = seeded(17), order = (m.spikes ?? []).flatMap((s) => Array<string>(s.count).fill(s.id)).map((id) => ({ id, k: q() })).sort((a, b) => a.k - b.k)
    const out: Record<string, Spot[]> = {}
    order.forEach((o, i) => { (out[o.id] ??= []).push({ at: mul(pts[i], R), dir: pts[i] }) })
    return out
  }, [m, total, R])
  const enzymes = useMemo(() => spherePoints(9).map((p) => ({ at: mul([p[0] * 0.55, p[1], p[2] * 0.55], R * 0.34) })), [R])
  if (m.shape === 'phage') return <group scale={1.12} position={[0, 0.08, 0]}><Phage m={m} /></group>
  if (m.shape === 'bullet') return <Bullet m={m} />
  const cr = m.capsidR ?? 0.5
  return (
    <group ref={drift}>
      <group scale={m.envelope ? (m.spikes?.some((s) => s.len > 0.25) ? 0.98 : 1.12) : m.fibres === 'corner' ? 0.98 : 1.18}>
        {m.spikes?.map((s, i) => <Spikes key={s.id} s={s} spots={spots[s.id]} grow={[0.8, -0.7, 0.1][i % 3]} />)}
        {m.envelope && <Part id='envelope' at={mul([-0.55, 0.45, 0.7], R)}><mesh geometry={env}><Mat color={m.envelope} rough={0.65} shell /></mesh><mesh geometry={under}><Mat color='#d8c79a' rough={0.6} shell /></mesh></Part>}
        {m.matrix && <Part id='matrix' inside at={mul([0.65, -0.35, 0.5], R)}><mesh geometry={mat}><Mat color='#7f9fd0' shell /></mesh></Part>}
        {m.tegument && <Part id='tegument' inside at={mul([0.6, -0.4, 0.3], R)}><Many list={spherePoints(240).map((p, i) => ({ at: mul(p, R * (0.68 + 0.2 * ((i * 7) % 10) / 10)) }))}><sphereGeometry args={[0.035, 8, 6]} /><Mat color='#b9a6cf' opacity={0.9} shell /></Many></Part>}
        {m.capsid === 'icosa' && ((!m.envelope || open) && <Icosa m={m} R={cr} color={m.capsidColor!} detail={m.capsidDetail ?? 2} corner={m.pentonColor} />)}
        {m.capsid === 'cone' && <><Cone R={R} /><Part id='enzymes' inside at={enzymes[1].at}><Many list={enzymes}><icosahedronGeometry args={[0.045, 1]} /><Mat color='#5fb0a0' /></Many></Part></>}
        {m.capsid === 'triple' && <>
          <Icosa m={m} R={cr} color={m.capsidColor!} detail={3} />
          {open && <><group><Icosa m={{}} R={cr * 0.8} id='inner-capsid' color={m.innerColors![0]} detail={3} /></group><Part id='inner-capsid'><Ball r={cr * 0.64} color={m.innerColors![1]} shell seg={40} /></Part></>}
          <Part id='fibres' at={[0, cr * 1.2, 0.1]}><Many list={spherePoints(60).map((p) => ({ at: mul(p, cr + 0.07), dir: p }))}><cylinderGeometry args={[0.014, 0.018, 0.13, 7]} /><Mat color='#c2524a' /></Many><Many list={spherePoints(60).map((p) => ({ at: mul(p, cr + 0.145), dir: p }))}><sphereGeometry args={[0.03, 9, 7]} /><Mat color='#c2524a' /></Many></Part>
        </>}
        {open && (m.genome === 'dna-core' ? <DnaCore R={cr * 0.72} color={m.genomeColor!} /> : <Genome m={m} R={m.capsid === 'cone' ? R * 0.62 : m.capsid === 'icosa' ? cr * 0.86 : m.capsid === 'triple' ? cr * 0.6 : R * 0.86} />)}
      </group>
    </group>
  )
}
