/** Human and plant cells. The animal and the plant cell are drawn open, so the organelles can always be reached. */
import { useMemo } from 'react'
import * as THREE from 'three'
import { Ball, Line, Many, Mat, mul, Part, plus, spherePoints, sweep } from '../scene/model'
import { lumpy, seeded, useGeometry } from '../scene/parts'
import type { V3 } from '../types'

const Mito = ({ at, rot, s = 1 }: { at: V3; rot: V3; s?: number }) => <group position={at} rotation={rot} scale={s}><mesh><capsuleGeometry args={[0.085, 0.2, 10, 24]} /><Mat color='#e07a4a' opacity={0.55} /></mesh>{[-0.11, -0.06, -0.01, 0.04, 0.09].map((y, i) => <mesh key={y} position={[i % 2 ? 0.014 : -0.014, y, 0]} scale={[1, 0.17, 0.8]}><sphereGeometry args={[0.062, 16, 10]} /><Mat color='#b5452a' /></mesh>)}</group>
const Stack = ({ at, rot = [0, 0, 0], s = 1 }: { at: V3; rot?: V3; s?: number }) => <group position={at} rotation={rot} scale={s}>{[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[0, i * 0.05 - 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1 - Math.abs(i - 2) * 0.12, 0.6, 1]}><torusGeometry args={[0.16, 0.022, 10, 40, Math.PI * 1.25]} /><Mat color='#e8b04a' /></mesh>)}{([[0.2, 0.1, 0.05], [-0.18, 0.14, 0.08], [0.23, -0.05, 0.1]] as V3[]).map((p, i) => <Ball key={i} at={p} r={0.03} color='#f0c878' seg={14} />)}</group>
function Core({ at, r }: { at: V3; r: number }) {
  return (
    <>
      <Part id='nucleus' at={plus(at, [-r * 0.5, r * 0.7, r * 0.5])}><Ball at={at} r={r} color='#7c5cc4' opacity={0.5} seg={40} /><Many list={spherePoints(70).map((p) => ({ at: plus(at, mul(p, r)) }))}><sphereGeometry args={[0.015, 8, 6]} /><Mat color='#4a3390' /></Many><Line pts={spherePoints(42).map((p, i) => plus(at, mul(p, r * (0.45 + 0.35 * ((i * 7) % 5) / 5))))} r={0.012} color='#c3aef3' n={260} sides={6} /></Part>
      <Part id='nucleolus' at={plus(at, [r * 0.3, r * 0.1, r * 0.5])}><Ball at={plus(at, [r * 0.25, 0, r * 0.15])} r={r * 0.3} color='#3b2275' /></Part>
    </>
  )
}
function Animal() {
  const skin = useGeometry(() => { const g = new THREE.SphereGeometry(1, 72, 48, -Math.PI * 0.08, Math.PI * 1.16); g.rotateY(Math.PI); return g }, [])
  const er = useMemo(() => Array.from({ length: 5 }, (_, i) => Array.from({ length: 9 }, (_, k) => { const a = 2.05 + (k / 8) * 2.2, r = 0.44 + i * 0.07; return [0.05 + Math.cos(a) * r, 0.05 + Math.sin(a) * r, 0.02 * Math.sin(k * 2 + i)] as V3 })), [])
  const ribo = useMemo(() => { const q = seeded(21), out: { at: V3 }[] = []; while (out.length < 170) { const p: V3 = [q() * 2 - 1, q() * 2 - 1, q() * 0.6 - 0.25]; if (Math.hypot(...p) < 0.86 && Math.hypot(p[0] - 0.05, p[1] - 0.05) > 0.4) out.push({ at: p }) } return out }, [])
  return (
    <group rotation={[0.1, -0.2, 0]}>
      <Part id='membrane' at={[0.72, 0.68, 0.1]}><mesh geometry={skin}><Mat color='#ef9f8c' side={THREE.DoubleSide} rough={0.4} /></mesh></Part>
      <Part id='cytoplasm' at={[0.35, -0.62, 0.05]}><mesh geometry={skin} scale={0.955}><Mat color='#fbe3d4' side={THREE.DoubleSide} rough={0.7} /></mesh></Part>
      <Core at={[0.05, 0.05, 0]} r={0.33} />
      <Part id='er' at={er[3][3]}>{er.map((l, i) => <group key={i}>{[-0.07, 0, 0.07].map((z) => <group key={z} position={[0, 0, z]}><Line pts={l} r={0.03} color='#5a8fd6' n={50} /></group>)}<Many list={l.map((p) => ({ at: plus(p, [0, 0, 0.11]) }))}><sphereGeometry args={[0.016, 8, 6]} /><Mat color='#2b4a8a' /></Many></group>)}</Part>
      <Part id='golgi' at={[0.02, -0.6, 0.3]}><Stack at={[-0.05, -0.62, 0.2]} rot={[0.3, 0.4, 0.4]} /></Part>
      <Part id='mitochondria' at={[0.6, -0.38, 0.35]}><Mito at={[0.55, -0.38, 0.2]} rot={[0, 0, 0.9]} /><Mito at={[-0.12, 0.74, 0.1]} rot={[0, 0, 1.2]} s={0.9} /><Mito at={[0.66, 0.32, 0.05]} rot={[0, 0.3, 0.1]} s={0.85} /></Part>
      <Part id='lysosomes' at={[-0.6, -0.48, 0.28]}>{([[-0.6, -0.52, 0.2], [0.34, 0.68, 0.12], [0.3, -0.7, 0.05], [0.8, -0.02, 0.1]] as V3[]).map((p, i) => <Ball key={i} at={p} r={0.08} color='#5fae6e' />)}</Part>
      <Part id='ribosomes' at={ribo[2].at}><Many list={ribo}><sphereGeometry args={[0.014, 7, 5]} /><Mat color='#29497f' /></Many></Part>
    </group>
  )
}
const frameBox = (w: number, h: number, t: number, d: number) => { const s = new THREE.Shape(), r = 0.16, rr = (o: THREE.Path, x: number, y: number) => { o.moveTo(-x + r, -y); o.lineTo(x - r, -y); o.quadraticCurveTo(x, -y, x, -y + r); o.lineTo(x, y - r); o.quadraticCurveTo(x, y, x - r, y); o.lineTo(-x + r, y); o.quadraticCurveTo(-x, y, -x, y - r); o.lineTo(-x, -y + r); o.quadraticCurveTo(-x, -y, -x + r, -y) }; rr(s, w, h); const q = new THREE.Path(); rr(q, w - t, h - t); s.holes.push(q); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }); g.translate(0, 0, -d / 2); return g }
function Plant() {
  const wall = useGeometry(() => frameBox(1.12, 0.95, 0.075, 0.9), []), skin = useGeometry(() => frameBox(1.04, 0.87, 0.025, 0.86), []), vac = useGeometry(() => lumpy(1, 0.05, 3, 8), [])
  const green: [number, number, number, number][] = [[-0.78, -0.64, 0.12, 0.4], [-0.28, -0.7, 0.15, 0], [0.14, -0.68, 0, 0.2], [-0.84, 0.62, 0.05, 0.9], [-0.15, 0.72, -0.1, 0], [0.87, -0.25, 0.1, 1.4]]
  return (
    <group rotation={[0.12, -0.3, 0]}>
      <Part id='cell-wall' at={[1.1, 0.7, 0.4]}><mesh geometry={wall}><Mat color='#7fae4d' rough={0.75} /></mesh></Part>
      <Part id='membrane' at={[-1.0, 0.1, 0.42]}><mesh geometry={skin}><Mat color='#d9e8a0' /></mesh><mesh position={[0, 0, -0.42]}><boxGeometry args={[2.05, 1.7, 0.04]} /><Mat color='#dcebbd' rough={0.8} /></mesh></Part>
      <Part id='vacuole' at={[-0.3, 0.15, 0.36]}><mesh geometry={vac} position={[-0.28, 0.02, 0]} scale={[0.6, 0.52, 0.36]}><Mat color='#7fc7e6' opacity={0.5} rough={0.08} clearcoat={0.8} /></mesh></Part>
      <Part id='chloroplasts' at={[0.14, -0.6, 0.12]}>{green.map(([x, y, z, a], i) => <group key={i} position={[x, y, z]} rotation={[0.2, 0, a]}><mesh scale={[0.17, 0.1, 0.1]}><sphereGeometry args={[1, 28, 20]} /><Mat color='#3f9a3a' opacity={0.6} /></mesh>{[-0.08, 0, 0.08].flatMap((k) => [-0.03, 0, 0.03].map((h) => <mesh key={`${k}${h}`} position={[k, h, 0]}><cylinderGeometry args={[0.032, 0.032, 0.02, 16]} /><Mat color='#1f6b22' /></mesh>))}</group>)}</Part>
      <Part id='nucleus' at={[0.6, 0.55, 0.2]}><Ball at={[0.6, 0.38, 0]} r={0.23} color='#7c5cc4' opacity={0.6} /><Ball at={[0.64, 0.36, 0.06]} r={0.08} color='#3b2275' /></Part>
      <Part id='mitochondria' at={[0.25, 0.62, 0.25]}><Mito at={[0.22, 0.6, 0.15]} rot={[0, 0, 1.4]} s={0.75} /><Mito at={[0.42, -0.38, 0.2]} rot={[0, 0, 0.5]} s={0.7} /></Part>
      <Part id='golgi' at={[0.72, -0.55, 0.3]}><Stack at={[0.66, -0.58, 0.15]} s={0.9} /></Part>
    </group>
  )
}
function Squamous() {
  const body = useGeometry(() => { const g = new THREE.CylinderGeometry(1.08, 1.08, 0.12, 90, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.07 * Math.sin(a * 5) + 0.06 * Math.cos(a * 3 + 1) + 0.03 * Math.sin(a * 11), r = Math.hypot(x, z) / 1.08; p.setXYZ(i, x * k, p.getY(i) * (1 - 0.6 * r * r) + 0.07 * Math.sin(x * 3) * Math.cos(z * 2.4) + 0.1 * Math.max(0, r - 0.82) * Math.sin(a * 4), z * k) } g.computeVertexNormals(); return g }, [])
  const germs = useMemo(() => { const q = seeded(19); return Array.from({ length: 60 }, () => { const a = q() * 6.283, r = 0.35 + 0.6 * q(), x = Math.cos(a) * r, z = Math.sin(a) * r; return { at: [x, 0.075 + 0.07 * Math.sin(x * 3) * Math.cos(z * 2.4), z] as V3 } }) }, [])
  return (
    <group rotation={[0.95, 0, 0.1]}>
      <Part id='membrane' at={[0.9, 0.05, -0.4]}><mesh geometry={body}><Mat color='#8fb7dc' opacity={0.62} rough={0.35} clearcoat={0.3} shell /></mesh></Part>
      <Part id='cytoplasm' at={[-0.6, 0.06, 0.4]}><mesh geometry={body} scale={[0.97, 0.7, 0.97]}><Mat color='#b9d3ea' opacity={0.5} shell /></mesh></Part>
      <Part id='nucleus' at={[0.08, 0.14, 0]}><Ball at={[0.05, 0.02, 0]} r={0.17} scale={[1.1, 0.5, 1]} color='#3d4fa6' /></Part>
      <Part id='bacteria' at={germs[7].at}><Many list={germs}><sphereGeometry args={[0.016, 8, 6]} /><Mat color='#2a2f6e' /></Many></Part>
    </group>
  )
}
function Muscle() {
  const fibrils = useMemo(() => { const out: [number, number][] = [[0, 0]]; for (const [n, r] of [[6, 0.17], [12, 0.33]]) for (let i = 0; i < n; i++) out.push([Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r]); return out }, [])
  const skin = useGeometry(() => new THREE.CylinderGeometry(0.45, 0.45, 1.5, 60, 1, true), [])
  const bands = useMemo(() => fibrils.flatMap(([y, z]) => Array.from({ length: 12 }, (_, i) => ({ at: [y, -1.0 + i * 0.18 + 0.05, z] as V3 }))), [fibrils])
  return (
    <group rotation={[0.25, 0.35, Math.PI / 2 - 0.15]} scale={0.95}>
      <Part id='sarcolemma' at={[0.3, -0.35, 0.36]}><mesh geometry={skin} position={[0, -0.42, 0]}><Mat color='#d98a80' rough={0.4} side={THREE.DoubleSide} shell /></mesh></Part>
      <Part id='myofibrils' at={[-0.3, 0.9, 0.15]}>{fibrils.map(([y, z], i) => <mesh key={i} position={[y, 0.02 * (i % 3), z]}><cylinderGeometry args={[0.075, 0.075, 2.25, 18]} /><Mat color='#e8a59b' /></mesh>)}</Part>
      <Part id='bands' at={[0.12, 0.62, 0.38]}><Many list={bands}><cylinderGeometry args={[0.078, 0.078, 0.08, 18]} /><Mat color='#9c2f35' /></Many></Part>
      <Part id='nuclei' at={[0.35, -0.75, 0.32]}><Many list={([[0.44, -0.75, 0.08], [0.3, -0.2, 0.33], [-0.3, -0.55, 0.33], [-0.2, 0.05, -0.4]] as V3[]).map((at) => ({ at, scale: [0.45, 1, 0.45] as V3 }))}><sphereGeometry args={[0.13, 20, 14]} /><Mat color='#5a42a8' /></Many></Part>
      <Part id='mitochondria' at={[-0.1, 0.75, 0.42]}><Many list={Array.from({ length: 26 }, (_, i) => ({ at: [Math.cos(i * 2.4) * 0.25, 0.4 + (i % 9) * 0.085, Math.sin(i * 2.4) * 0.25 + 0.16] as V3 }))}><capsuleGeometry args={[0.022, 0.06, 5, 10]} /><Mat color='#e0913f' /></Many></Part>
    </group>
  )
}
function Neuron() {
  const q = seeded(19), soma = useGeometry(() => { const g = lumpy(0.27, 0.14, 2, 10); return g }, [])
  const trees = useMemo(() => { const out: { pts: V3[]; r: number }[] = []; const grow = (p: V3, a: number, z: number, len: number, r: number, d: number) => { const e: V3 = [p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len, p[2] + z * len]; out.push({ pts: [p, plus(mul(plus(p, e), 0.5), [(q() - 0.5) * 0.05, (q() - 0.5) * 0.05, 0]), e], r }); if (d) for (const k of [-1, 1]) grow(e, a + k * (0.35 + q() * 0.3), z + (q() - 0.5) * 0.7, len * 0.68, r * 0.6, d - 1) }; for (let i = 0; i < 6; i++) { const a = 1.15 + (i / 5) * 4; grow([-0.78 + Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], a, (q() - 0.5) * 0.6, 0.3, 0.036, 2) } return out }, [])
  const axon = useMemo(() => new THREE.CatmullRomCurve3([[-0.58, -0.03, 0], [-0.2, 0.08, 0], [0.25, -0.06, 0], [0.65, 0.04, 0], [0.95, 0, 0]].map((p) => new THREE.Vector3(...p))), [])
  const sheath = useMemo(() => Array.from({ length: 6 }, (_, i) => Array.from({ length: 5 }, (_, k) => axon.getPointAt(0.09 + i * 0.145 + (k / 4) * 0.12).toArray() as V3)), [axon])
  const ends = [-0.32, -0.12, 0.1, 0.3].map((y) => [[0.95, 0, 0], [1.08, y * 0.45, y * 0.2], [1.25, y, y * 0.3]] as V3[])
  return (
    <group position={[-0.08, 0, 0]}>
      <Part id='soma' at={[-0.72, -0.24, 0.16]}><mesh geometry={soma} position={[-0.78, 0, 0]}><Mat color='#8f86d8' opacity={0.8} rough={0.4} /></mesh><Ball at={[-0.78, 0, 0.06]} r={0.115} color='#43327f' /></Part>
      <Part id='dendrites' at={trees[8].pts[2]}>{trees.map((b, i) => <Line key={i} pts={b.pts} r={b.r} r2={b.r * 0.65} color='#8f86d8' n={16} sides={8} />)}</Part>
      <Part id='axon' at={axon.getPointAt(0.52).toArray() as V3}><Line pts={axon.getPoints(20).map((p) => p.toArray() as V3)} r={0.034} color='#a79fe0' n={100} /></Part>
      <Part id='myelin' at={plus(sheath[4][2], [0, 0.08, 0])}>{sheath.map((p, i) => <mesh key={i}><SheathGeometry pts={p} /><Mat color='#ecd9a4' rough={0.35} shell /></mesh>)}</Part>
      <Part id='terminals' at={ends[3][2]}>{ends.map((e, i) => <group key={i}><Line pts={e} r={0.02} color='#a79fe0' /><Ball at={e[2]} r={0.055} color='#e0913f' seg={16} /></group>)}</Part>
    </group>
  )
}
function SheathGeometry({ pts }: { pts: V3[] }) {
  const g = useGeometry(() => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); return sweep((t) => c.getPoint(t), (t) => 0.083 * (1 - (2 * t - 1) ** 6) ** 0.5, 30, 22) }, [])
  return <primitive object={g} attach='geometry' />
}
export function Cells({ kind }: { kind: string }) {
  return kind === 'animal' ? <Animal /> : kind === 'plant' ? <Plant /> : kind === 'squamous' ? <Squamous /> : kind === 'muscle' ? <Muscle /> : <Neuron />
}
