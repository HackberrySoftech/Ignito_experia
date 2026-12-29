/** Protozoa and worms, each built from its own diagnostic features. */
import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Ball, Line, Many, Mat, mul, Part, plus, spherePoints, sweep, useOpen } from '../scene/model'
import { lumpy, redCellGeometry, seeded, useGeometry } from '../scene/parts'
import type { V3 } from '../types'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const curve = (pts: V3[]) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', 0.5)
/** Thread that waves along its length. */
function Whip({ from, to, amp = 0.09, waves = 2, r = 0.013, color = '#6d5a3c', speed = 5, phase = 0 }: { from: V3; to: V3; amp?: number; waves?: number; r?: number; color?: string; speed?: number; phase?: number }) {
  const mesh = useRef<THREE.Mesh>(null), n = 34, sides = 6
  const g = useGeometry(() => sweep((t) => V(...from).lerp(V(...to), t), (t) => (t >= 1 ? 0 : r * (1 - 0.5 * t)), n, sides), [from.join(), to.join()])
  const k = useMemo(() => { const d = V(...to).sub(V(...from)); const a = V(0, 0, 1).cross(d); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); return { a: a.normalize(), base: (g.attributes.position.array as Float32Array).slice() } }, [g])
  useFrame(({ clock }) => {
    const p = g.attributes.position
    for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(t * waves * 6.283 - clock.elapsedTime * speed + phase) * amp * Math.min(1, t * 3); for (let j = 0; j <= sides; j++) { const x = i * (sides + 1) + j; p.setXYZ(x, k.base[x * 3] + k.a.x * w, k.base[x * 3 + 1] + k.a.y * w, k.base[x * 3 + 2] + k.a.z * w) } }
    p.needsUpdate = true
  })
  return <mesh ref={mesh} geometry={g} frustumCulled={false}><Mat color={color} /></mesh>
}
function Body({ pts, r, color, n = 90, sides = 32, ...mat }: { pts: V3[]; r: (t: number) => number; color: string; n?: number; sides?: number } & Omit<Parameters<typeof Mat>[0], 'color'>) {
  const g = useGeometry(() => { const c = curve(pts); return sweep((t) => c.getPoint(t), r, n, sides) }, [JSON.stringify(pts), r.toString()])
  return <mesh geometry={g}><Mat color={color} {...mat} /></mesh>
}
const Rbc = ({ at, s, rot = [0, 0, 0], o = 1 }: { at: V3; s: number; rot?: V3; o?: number }) => <mesh geometry={redCellGeometry()} position={at} rotation={rot} scale={s}><Mat color='#c8303a' opacity={o} rough={0.35} /></mesh>
const oval = (r: number, k = 0.5) => (t: number) => r * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** k
function Egg({ at, scale, children, color = '#c08a4e', knobs }: { at: V3; scale: V3; children?: ReactNode; color?: string; knobs?: boolean }) {
  return <Part id='egg' at={plus(at, [scale[0] * 0.5, scale[1] * 0.75, 0])}><group position={at}><Ball r={1} scale={scale} color={color} opacity={knobs ? 1 : 0.5} shell seg={32} />{knobs && <Many list={spherePoints(130).map((p) => ({ at: [p[0] * scale[0], p[1] * scale[1], p[2] * scale[2]] as V3 }))}><sphereGeometry args={[0.026, 8, 6]} /><Mat color={color} shell /></Many>}{children}</group></Part>
}

function Plasmodium() {
  const crescent: V3[] = Array.from({ length: 9 }, (_, i) => { const a = -1.1 + (i / 8) * 2.2; return [0.72 + Math.cos(a) * 0.36 - 0.36, -0.42 + Math.sin(a) * 0.42, 0.38] as V3 })
  return (
    <group>
      <Part id='red-cell' at={[-0.85, 0.35, 0.1]}><group position={[-0.28, 0.12, 0]} rotation={[1.35, 0, 0]}><mesh geometry={redCellGeometry()} scale={1.5}><Mat color='#d2505a' opacity={0.72} rough={0.35} shell /></mesh></group></Part>
      <Part id='ring' at={[-0.42, 0.32, 0.3]}>{([[-0.45, 0.25, 0.2, 0.13], [-0.05, -0.05, 0.21, 0.1]] as number[][]).map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]}><torusGeometry args={[r, 0.02, 10, 40]} /><Mat color='#3f5fc0' /></mesh>)}</Part>
      <Part id='chromatin' at={[-0.33, 0.33, 0.24]}><Ball at={[-0.34, 0.31, 0.2]} r={0.042} color='#c2245a' /><Ball at={[-0.55, 0.17, 0.2]} r={0.036} color='#c2245a' /><Ball at={[0.03, 0, 0.21]} r={0.036} color='#c2245a' /></Part>
      <Part id='gametocyte' at={[0.76, -0.1, 0.45]}><Body pts={crescent} r={oval(0.13, 0.55)} color='#7a63c4' rough={0.4} shell /></Part>
      <Part id='hemozoin' at={[0.72, -0.45, 0.5]}><Many list={Array.from({ length: 16 }, (_, i) => ({ at: [0.68 + Math.sin(i * 2) * 0.05, -0.42 + Math.cos(i * 1.7) * 0.09, 0.47 + (i % 3) * 0.015] as V3 }))}><boxGeometry args={[0.022, 0.03, 0.022]} /><Mat color='#4a2f14' /></Many></Part>
      <group rotation={[1.2, 0, 0.3]} position={[0.62, 0.62, -0.35]}><Rbc at={[0, 0, 0]} s={0.75} /></group><Rbc at={[-0.75, -0.72, -0.2]} s={0.7} rot={[0.9, 0.3, 0]} />
    </group>
  )
}
function Entamoeba() {
  const shape = (k: number, s: number) => { const g = lumpy(1, 0.05, s, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), pod = 0.5 * Math.exp(-((x - 0.8) ** 2 + (y - 0.45) ** 2) * 3.2) + 0.32 * Math.exp(-((x + 0.2) ** 2 + (y - 0.95) ** 2) * 6) + 0.25 * Math.exp(-((x + 0.85) ** 2 + (y + 0.5) ** 2) * 5); p.setXYZ(i, x * k * (1 + pod), y * k * 0.86 * (1 + pod), z * k * 0.5) } g.computeVertexNormals(); return g }
  const outer = useGeometry(() => shape(0.82, 2), []), inner = useGeometry(() => shape(0.68, 2), []), grains = useMemo(() => { const q = seeded(4); return Array.from({ length: 220 }, () => { const a = q() * 6.283, r = Math.sqrt(q()) * 0.56; return { at: [Math.cos(a) * r, Math.sin(a) * r * 0.85, (q() - 0.5) * 0.45] as V3 } }) }, [])
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { const t = clock.elapsedTime; g.current?.scale.set(1 + 0.03 * Math.sin(t), 1 - 0.03 * Math.sin(t), 1) })
  return (
    <group ref={g}>
      <Part id='ectoplasm' at={[1.02, 0.5, 0.1]}><mesh geometry={outer} renderOrder={3}><Mat color='#c3d0c2' opacity={0.32} rough={0.15} shell /></mesh></Part>
      <Part id='endoplasm' at={[-0.35, -0.42, 0.25]}><mesh geometry={inner} renderOrder={2}><Mat color='#b7bf8e' opacity={0.42} shell /></mesh><Many list={grains}><sphereGeometry args={[0.016, 7, 5]} /><Mat color='#8c9460' /></Many></Part>
      <Part id='nucleus' at={[-0.28, 0.25, 0.25]}><Ball at={[-0.28, 0.12, 0.08]} r={0.17} color='#8b7ac8' opacity={0.45} shell /><Many list={spherePoints(46).map((p) => ({ at: plus([-0.28, 0.12, 0.08], mul(p, 0.165)) }))}><sphereGeometry args={[0.013, 7, 5]} /><Mat color='#4b3796' /></Many><Ball at={[-0.28, 0.12, 0.08]} r={0.034} color='#33206f' /></Part>
      <Part id='red-cells' at={[0.32, -0.05, 0.28]}><Rbc at={[0.3, -0.12, 0.08]} s={0.24} rot={[1, 0, 0.3]} /><Rbc at={[0.12, 0.33, 0.06]} s={0.22} rot={[0.6, 0.4, 0]} /><Rbc at={[0.52, 0.18, 0.05]} s={0.22} rot={[1.3, 0.2, 0]} /></Part>
    </group>
  )
}
function Giardia() {
  const pear = useGeometry(() => { const g = new THREE.SphereGeometry(1, 60, 44), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 0.62 * (1 - 0.62 * Math.max(0, -y) ** 1.3); p.setXYZ(i, x * w, y * 0.92, z * w * 0.42 * (z > 0 ? 0.7 : 1.1)) } g.computeVertexNormals(); return g }, [])
  const tails: [V3, V3][] = [[[0.4, 0.4, 0.05], [0.95, 0.15, 0.1]], [[-0.4, 0.4, 0.05], [-0.95, 0.15, 0.1]], [[0.4, -0.1, 0], [0.85, -0.55, 0.1]], [[-0.4, -0.1, 0], [-0.85, -0.55, 0.1]], [[0.13, -0.45, 0.12], [0.3, -1.15, 0.2]], [[-0.13, -0.45, 0.12], [-0.3, -1.15, 0.2]], [[0.05, -0.88, 0], [0.12, -1.45, 0]], [[-0.05, -0.88, 0], [-0.12, -1.45, 0]]]
  return (
    <group position={[0, 0.18, 0]} scale={0.92}>
      <Part id='body' at={[0.5, 0.62, 0]}><mesh geometry={pear}><Mat color='#a9c6d8' opacity={0.62} rough={0.25} clearcoat={0.5} shell /></mesh></Part>
      <Part id='disc' at={[0.02, 0.62, 0.3]}><mesh position={[0, 0.3, 0.235]}><torusGeometry args={[0.36, 0.022, 12, 60]} /><Mat color='#4b7fa6' /></mesh><mesh position={[0, 0.3, 0.215]}><circleGeometry args={[0.35, 48]} /><Mat color='#7fb0cf' opacity={0.45} side={THREE.DoubleSide} /></mesh></Part>
      <Part id='nuclei' at={[0.2, 0.34, 0.3]}>{[1, -1].map((s) => <group key={s}><Ball at={[s * 0.17, 0.3, 0.2]} r={0.105} scale={[0.85, 1.2, 0.6]} color='#6b52ae' /><Ball at={[s * 0.17, 0.3, 0.27]} r={0.035} color='#2f1d66' /></group>)}</Part>
      <Part id='median-body' at={[0, -0.13, 0.25]}><mesh position={[0, -0.12, 0.2]} rotation={[0, 0, 1.2]}><capsuleGeometry args={[0.032, 0.2, 8, 16]} /><Mat color='#c45f4a' /></mesh><mesh position={[0, -0.18, 0.18]} rotation={[0, 0, 1.4]}><capsuleGeometry args={[0.026, 0.16, 8, 16]} /><Mat color='#c45f4a' /></mesh></Part>
      <Part id='flagella' at={[0.75, -0.4, 0.1]}>{tails.map(([a, b], i) => <Whip key={i} from={a} to={b} phase={i} r={0.016} amp={0.06} color='#48616f' />)}</Part>
    </group>
  )
}
const TRYP: V3[] = [[-1, -0.32, 0], [-0.7, 0.05, 0.05], [-0.35, 0.2, 0], [0, -0.02, 0.05], [0.35, -0.22, 0], [0.7, 0.02, 0.05], [0.95, 0.25, 0]]
function Trypanosome() {
  const g = useGeometry(() => { const c = curve(TRYP), p: number[] = [], ix: number[] = [], n = 120; for (let i = 0; i <= n; i++) { const t = 0.06 + (i / n) * 0.9, a = c.getPoint(t), w = 0.085 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (0.8 + 0.2 * Math.sin(i * 0.45)); p.push(a.x, a.y, a.z, a.x + 0.02, a.y + w, a.z + 0.075 * Math.sin(i * 0.45)); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k) } } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setIndex(ix); b.computeVertexNormals(); return b }, [])
  const edge = useMemo(() => { const p = g.attributes.position; return Array.from({ length: 41 }, (_, i) => { const k = Math.min(p.count - 1, i * 6 + 1); return [p.getX(k), p.getY(k), p.getZ(k)] as V3 }) }, [g])
  const wave = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (wave.current) { wave.current.rotation.x = 0.18 * Math.sin(clock.elapsedTime * 2.4); wave.current.position.y = 0.04 * Math.sin(clock.elapsedTime * 2.4) } })
  return (
    <group scale={1.05}><group ref={wave}>
      <Part id='body' at={[0.36, -0.3, 0.08]}><Body pts={TRYP} r={(t) => 0.135 * Math.sin(Math.PI * Math.min(1, 0.04 + t * 0.96)) ** 0.75} color='#8f7bd0' rough={0.35} clearcoat={0.4} shell /></Part>
      <Part id='membrane' at={edge[16]}><mesh geometry={g}><Mat color='#b9a9ea' opacity={0.62} side={THREE.DoubleSide} /></mesh></Part>
      <Part id='flagellum' at={edge[38]}><Line pts={edge} r={0.016} color='#5b3f9e' n={150} sides={8} /><Whip from={edge[40]} to={plus(edge[40], [0.38, 0.12, 0])} r={0.016} color='#5b3f9e' amp={0.05} /></Part>
      <Part id='nucleus' at={[0, 0.08, 0.12]}><Ball at={[0, -0.01, 0.06]} r={0.105} scale={[1.35, 1, 0.9]} color='#4b2f96' /></Part>
      <Part id='kinetoplast' at={[-0.82, -0.05, 0.08]}><Ball at={[-0.84, -0.1, 0.03]} r={0.042} color='#c2245a' /></Part>
    </group><Rbc at={[-0.45, -0.78, -0.2]} s={0.62} rot={[1, 0.2, 0]} /><Rbc at={[0.7, -0.68, -0.3]} s={0.6} rot={[0.7, 0.4, 0.3]} /><Rbc at={[0.1, 0.92, -0.35]} s={0.6} rot={[1.3, 0, 0.2]} /></group>
  )
}
function Leishmania() {
  return (
    <group position={[-0.1, 0, 0]}>
      <Part id='body' at={[-0.25, 0.32, 0.1]}><Body pts={[[-0.95, 0.1, 0], [-0.5, 0.2, 0], [0, 0.18, 0], [0.4, 0.28, 0]]} r={oval(0.17, 0.75)} color='#d39a78' rough={0.35} clearcoat={0.4} shell /></Part>
      <Part id='flagellum' at={[0.85, 0.45, 0]}><Whip from={[0.38, 0.27, 0]} to={[1.3, 0.55, 0]} r={0.019} color='#8c5334' amp={0.09} /></Part>
      <Part id='nucleus' at={[-0.3, 0.12, 0.18]}><Ball at={[-0.28, 0.19, 0.08]} r={0.092} color='#5a3a9e' /></Part>
      <Part id='kinetoplast' at={[0.17, 0.12, 0.13]}><mesh position={[0.14, 0.21, 0.09]} rotation={[0, 0, 0.2]}><capsuleGeometry args={[0.022, 0.07, 6, 14]} /><Mat color='#c2245a' /></mesh></Part>
      <Part id='amastigote' at={[0.32, -0.42, 0.25]}><Ball at={[0, -0.62, 0]} r={0.4} scale={[1.5, 0.95, 0.7]} color='#d9d2ea' opacity={0.35} shell seg={36} />{([[-0.3, -0.55, 0.12], [0.02, -0.72, 0.18], [0.28, -0.52, 0.12], [0.36, -0.78, 0.05], [-0.12, -0.42, 0.1]] as V3[]).map((p, i) => <group key={i} position={p}><Ball r={0.09} scale={[1.2, 0.95, 0.9]} color='#d39a78' /><Ball at={[-0.03, 0, 0.07]} r={0.034} color='#5a3a9e' /><Ball at={[0.05, 0.01, 0.065]} r={0.014} color='#c2245a' /></group>)}<Ball at={[-0.42, -0.72, 0]} r={0.15} color='#8576c0' /></Part>
    </group>
  )
}
function Toxoplasma() {
  const pts: V3[] = Array.from({ length: 11 }, (_, i) => { const a = -1.05 + (i / 10) * 2.1; return [Math.sin(a) * 1.05, Math.cos(a) * 0.85 - 0.72, 0] as V3 }), tip = pts[10]
  return (
    <group rotation={[0, 0, 0.1]} position={[0, 0.1, 0]} scale={1.05}>
      <Part id='body' at={[-0.5, 0.15, 0.25]}><Body pts={pts} r={(t) => 0.3 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.92)) ** 0.7 * (1 - 0.35 * t)} color='#7fb8aa' opacity={0.72} rough={0.3} clearcoat={0.4} shell /></Part>
      <Part id='conoid' at={plus(tip, [0.08, 0.06, 0])}><mesh position={plus(tip, [-0.01, 0.015, 0])} rotation={[0, 0, -2.35]}><cylinderGeometry args={[0.04, 0.07, 0.1, 20, 1, true]} /><Mat color='#c25a3f' side={THREE.DoubleSide} /></mesh></Part>
      <Part id='rhoptries' at={[0.62, 0, 0.18]}>{[-0.06, -0.02, 0.02, 0.06].map((z, i) => <Body key={i} pts={[plus(tip, [-0.04, 0.03, z * 0.3]), [0.68, -0.08 + (i % 2) * 0.05, z], [0.42 - i * 0.03, 0.03 + z, z * 1.4]]} r={(t) => 0.012 + 0.03 * t * (t > 0.96 ? (1 - t) * 25 : 1)} color='#e0a13f' n={40} sides={12} />)}</Part>
      <Part id='nucleus' at={[-0.4, 0.05, 0.2]}><Ball at={[-0.35, -0.02, 0.03]} r={0.155} color='#4f3aa0' /></Part>
      <Part id='apicoplast' at={[0.02, 0.18, 0.18]}><Ball at={[0.02, 0.12, 0.06]} r={0.062} scale={[1.3, 0.9, 0.9]} color='#4f9a3c' /></Part>
    </group>
  )
}
function Trichomonas() {
  const fin = useGeometry(() => { const p: number[] = [], ix: number[] = [], n = 60; for (let i = 0; i <= n; i++) { const t = i / n, y = 0.55 - t * 0.85, x = -0.45 * Math.sin(Math.PI * (0.2 + t * 0.62)) - 0.02; p.push(x, y, 0.1, x - 0.16 - 0.04 * Math.sin(i * 0.7), y + 0.02, 0.1 + 0.07 * Math.sin(i * 0.7)); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k) } } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setIndex(ix); b.computeVertexNormals(); return b }, [])
  return (
    <group>
      <Part id='body' at={[0.45, 0.2, 0.15]}><Body pts={[[0, 0.75, 0], [0, 0.3, 0], [0, -0.2, 0], [0.02, -0.62, 0]]} r={(t) => 0.47 * Math.sin(Math.PI * Math.min(1, 0.03 + t * 0.95)) ** 0.62} color='#a9b5dc' opacity={0.6} rough={0.3} clearcoat={0.4} shell /></Part>
      <Part id='flagella' at={[0.35, 1.1, 0.1]}>{([[-0.45, 1.3, 0], [-0.12, 1.45, 0.1], [0.22, 1.42, 0], [0.55, 1.2, 0.1]] as V3[]).map((to, i) => <Whip key={i} from={[0.03 * i - 0.04, 0.7, 0]} to={to} phase={i * 1.4} r={0.015} color='#4d5a86' amp={0.08} />)}</Part>
      <Part id='membrane' at={[-0.6, 0.1, 0.12]}><mesh geometry={fin}><Mat color='#7f8fce' opacity={0.7} side={THREE.DoubleSide} /></mesh></Part>
      <Part id='axostyle' at={[0.04, -0.95, 0]}><Body pts={[[0.03, 0.6, 0.02], [0.04, 0, 0.02], [0.03, -0.6, 0], [0.04, -1.02, 0]]} r={(t) => 0.035 * (1 - 0.75 * Math.max(0, t - 0.72) / 0.28)} color='#c08a3a' n={50} sides={14} /></Part>
      <Part id='nucleus' at={[0.12, 0.5, 0.25]}><Ball at={[0.1, 0.38, 0.14]} r={0.13} scale={[0.85, 1.2, 0.8]} color='#5a42a8' /></Part>
      <Part id='hydrogenosomes' at={[0.18, -0.2, 0.2]}><Many list={Array.from({ length: 22 }, (_, i) => ({ at: [(i % 2 ? 0.14 : -0.09) + Math.sin(i * 3) * 0.04, 0.2 - i * 0.03, 0.1 + Math.cos(i) * 0.05] as V3 }))}><sphereGeometry args={[0.028, 10, 8]} /><Mat color='#b0413a' /></Many></Part>
    </group>
  )
}
function Balantidium() {
  const scale: V3 = [0.72, 0.98, 0.6], hairs = useRef<THREE.Group>(null)
  const cilia = useMemo(() => spherePoints(900).map((p) => ({ at: [p[0] * scale[0] * 1.05, p[1] * scale[1] * 1.04, p[2] * scale[2] * 1.05] as V3, dir: [p[0] / scale[0] + 0.25, p[1] / scale[1] - 0.6, p[2] / scale[2]] as V3 })), [])
  useFrame(({ clock }) => { if (hairs.current) hairs.current.rotation.y = 0.03 * Math.sin(clock.elapsedTime * 7) })
  return (
    <group rotation={[0, 0, -0.2]}>
      <Part id='body' at={[0.6, -0.35, 0.2]}><Ball r={1} scale={scale} color='#b9c59a' opacity={0.6} rough={0.35} shell seg={56} /></Part>
      <Part id='cilia' at={[-0.76, 0.15, 0]}><group ref={hairs}><Many list={cilia}><cylinderGeometry args={[0.003, 0.005, 0.1, 4]} /><Mat color='#66754a' shell /></Many></group></Part>
      <Part id='cytostome' at={[0.36, 0.78, 0.3]}><mesh position={[0.27, 0.72, 0.28]} rotation={[0.9, 0.3, -0.45]}><coneGeometry args={[0.12, 0.34, 24, 1, true]} /><Mat color='#5d4a2e' side={THREE.DoubleSide} /></mesh></Part>
      <Part id='macronucleus' at={[-0.2, -0.05, 0.4]}><Body pts={[[-0.35, 0.22, 0.12], [-0.22, -0.08, 0.2], [0.05, -0.2, 0.22], [0.32, -0.08, 0.15]]} r={oval(0.115, 0.4)} color='#5b46a8' n={50} /></Part>
      <Part id='micronucleus' at={[0.05, 0.03, 0.34]}><Ball at={[0.02, -0.02, 0.27]} r={0.045} color='#c2245a' /></Part>
      <Part id='vacuoles' at={[0.15, -0.6, 0.32]}><Ball at={[0.12, -0.62, 0.18]} r={0.13} color='#a9dcee' opacity={0.7} /><Ball at={[-0.25, 0.55, 0.2]} r={0.1} color='#a9dcee' opacity={0.7} />{([[0.35, 0.3, 0.2], [-0.42, -0.4, 0.15], [0.3, -0.35, 0.28]] as V3[]).map((p, i) => <Ball key={i} at={p} r={0.055} color='#a57a3a' />)}</Part>
    </group>
  )
}

/** Long worm with an internal tube and coiled reproductive organs. */
function Worm({ pts, r, color, rings, children }: { pts: V3[]; r: (t: number) => number; color: string; rings: number; children?: ReactNode }) {
  const c = useMemo(() => curve(pts), [pts]), list = useMemo(() => Array.from({ length: rings }, (_, i) => { const t = 0.02 + (i / (rings - 1)) * 0.95, p = c.getPoint(t), d = c.getTangent(t), k = r(t) * 1.005; return { at: p.toArray() as V3, dir: d.toArray() as V3, scale: [k, 1, k] as V3 } }), [c, rings])
  return <><Body pts={pts} r={r} color={color} n={190} rough={0.35} clearcoat={0.5} shell />{rings > 0 && <Many list={list}><cylinderGeometry args={[1, 1, 0.006, 26, 1, true]} /><Mat color='#b98f78' shell /></Many>}{children}</>
}
const ASC: V3[] = [[-1.1, 0.35, 0], [-0.75, 0.62, 0], [-0.25, 0.45, 0.05], [0.1, 0.05, 0.1], [0.5, -0.12, 0], [0.9, 0.15, 0], [1.0, 0.55, 0], [0.75, 0.75, 0.05]]
function Ascaris() {
  const rad = (t: number) => 0.14 * Math.sin(Math.PI * Math.min(1, 0.03 + t * 0.95)) ** 0.42, c = useMemo(() => curve(ASC), []), open = useOpen()
  const coil = useMemo(() => Array.from({ length: 140 }, (_, i) => { const t = 0.35 + (i / 139) * 0.5, p = c.getPoint(t), a = i * 0.55; return [p.x + Math.cos(a) * 0.07, p.y + Math.sin(a) * 0.07, p.z + Math.cos(a * 1.3) * 0.06] as V3 }), [c])
  const head = ASC[0]
  return (
    <group position={[0, -0.05, 0]}>
      <Part id='cuticle' at={[-0.3, 0.6, 0.08]}><Worm pts={ASC} r={rad} color='#ecc9b2' rings={90} /></Part>
      <Part id='lips' at={plus(head, [-0.06, -0.02, 0.05])}>{[0, 2.094, 4.189].map((a) => <Ball key={a} at={plus(head, [-0.005 + Math.cos(a) * 0.015, Math.sin(a) * 0.028 - 0.01, Math.cos(a) * 0.028])} r={0.03} color='#c98a72' seg={16} />)}</Part>
      {open && <><Part id='intestine' inside at={c.getPoint(0.24).toArray() as V3}><Body pts={ASC} r={(t) => (t < 0.02 || t > 0.97 ? 0 : 0.042)} color='#a5843f' n={150} /></Part><Part id='ovaries' inside at={coil[70]}><Line pts={coil} r={0.018} color='#f5e3b8' n={420} sides={7} /></Part></>}
      <Egg at={[-0.35, -0.62, 0.15]} scale={[0.33, 0.27, 0.27]} color='#b1793c' knobs><Ball r={0.17} color='#e8cf96' /></Egg>
    </group>
  )
}
function Taenia() {
  const hooks = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.283, k = i % 2 ? 1 : 0.86; return { at: [Math.cos(a) * 0.09 * k, 1.05, Math.sin(a) * 0.09 * k] as V3, dir: [Math.cos(a) * 1.2, 0.6, Math.sin(a) * 1.2] as V3 } })
  const segs = Array.from({ length: 9 }, (_, i) => { const y = 0.12 - i * 0.075 - i * i * 0.0125; return { y, w: 0.13 + i * 0.052, h: 0.066 + i * 0.024, x: Math.sin(i * 0.55) * 0.13 } })
  return (
    <group position={[0, 0.12, 0]}>
      <Part id='scolex' at={[0.16, 0.95, 0.14]}><Ball at={[0, 0.8, 0]} r={0.23} scale={[1, 1.05, 1]} color='#efe3cb' shell seg={40} /></Part>
      <Part id='suckers' at={[0.2, 0.72, 0.2]}>{[0.78, 2.35, 3.92, 5.5].map((a) => <group key={a} position={[Math.cos(a) * 0.21, 0.78, Math.sin(a) * 0.21]} rotation={[0, -a + Math.PI / 2, 0]}><mesh><torusGeometry args={[0.07, 0.024, 12, 30]} /><Mat color='#caa57c' /></mesh><mesh><circleGeometry args={[0.065, 24]} /><Mat color='#8c6a4a' side={THREE.DoubleSide} /></mesh></group>)}</Part>
      <Part id='hooks' at={[-0.1, 1.1, 0.06]}><Ball at={[0, 1, 0]} r={0.075} color='#dcc59e' /><Many list={hooks}><coneGeometry args={[0.013, 0.1, 8]} /><Mat color='#7b5327' /></Many></Part>
      <Part id='neck' at={[0.09, 0.4, 0]}><Body pts={[[0, 0.62, 0], [0, 0.4, 0], [0, 0.15, 0]]} r={(t) => 0.11 - 0.03 * Math.sin(t * 3.1)} color='#efe3cb' n={30} shell /></Part>
      <Part id='proglottids' at={[0.45, -0.85, 0.08]}>{segs.map((s, i) => <mesh key={i} position={[s.x, s.y, 0]} scale={[s.w, s.h, 0.055 + i * 0.004]}><sphereGeometry args={[1, 28, 18]} /><Mat color={i % 2 ? '#f0e6d2' : '#e6d8bd'} rough={0.45} shell /></mesh>)}</Part>
      <Part id='uterus' inside at={[segs[7].x - 0.1, segs[7].y, 0.1]}>{segs.slice(6).map((s, i) => <group key={i} position={[s.x, s.y, 0.02]}><Line pts={[[0, -s.h * 0.75, 0], [0, 0, 0], [0, s.h * 0.75, 0]]} r={0.013} color='#a5673a' />{[-0.6, -0.3, 0, 0.3, 0.6].flatMap((h) => [1, -1].map((d) => <Line key={`${h}${d}`} pts={[[0, h * s.h, 0], [d * s.w * 0.3, h * s.h + 0.012, 0.01], [d * s.w * 0.62, h * s.h, 0]]} r={0.009} color='#a5673a' />))}</group>)}</Part>
    </group>
  )
}
const PIN: V3[] = [[-1.05, 0.2, 0], [-0.65, 0.32, 0], [-0.1, 0.22, 0], [0.4, 0.1, 0], [0.8, 0.16, 0], [1.2, 0.36, 0]]
function Enterobius() {
  const r = (t: number) => (t > 0.66 ? 0.13 * Math.max(0, (1 - t) / 0.34) ** 1.5 + 0.004 : 0.155 * Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.72)) ** 0.5), open = useOpen()
  return (
    <group position={[-0.05, 0.05, 0]}>
      <Part id='cuticle' at={[-0.2, 0.42, 0.05]}><Worm pts={PIN} r={(t) => r(t)} color='#f6eedd' rings={0} /></Part>
      <Part id='alae' at={[-0.98, 0.35, 0]}>{[1, -1].map((s) => <Ball key={s} at={[-0.95, 0.225 + s * 0.095, 0]} r={0.075} scale={[1.5, 0.6, 0.5]} color='#d9e2ea' opacity={0.75} />)}</Part>
      <Part id='tail' at={[1.08, 0.3, 0]}><Ball at={[1.2, 0.36, 0]} r={0.008} color='#e8dcc0' /></Part>
      {open && <><Part id='bulb' inside at={[-0.63, 0.3, 0.09]}><Line pts={[[-1, 0.21, 0], [-0.85, 0.27, 0], [-0.7, 0.31, 0]]} r={0.022} color='#b5654a' /><Ball at={[-0.62, 0.32, 0]} r={0.075} color='#b5654a' /></Part><Part id='uterus' inside at={[0.05, 0.16, 0.12]}><Many list={(() => { const c = curve(PIN), q = seeded(3); return Array.from({ length: 95 }, () => { const t = 0.27 + q() * 0.38, p = c.getPoint(t); return { at: [p.x, p.y + (q() - 0.5) * 0.17, (q() - 0.5) * 0.17] as V3, dir: [1, (q() - 0.5) * 1.4, 0] as V3 } }) })()}><capsuleGeometry args={[0.018, 0.035, 5, 10]} /><Mat color='#e0b85f' /></Many></Part></>}
      <group rotation={[0, 0, -0.25]}><Egg at={[-0.25, -0.62, 0.15]} scale={[0.42, 0.22, 0.24]} color='#e6ddc2'><Body pts={[[-0.22, -0.02, 0], [0, 0.06, 0.03], [0.2, -0.02, 0], [0.05, -0.08, 0.02]]} r={oval(0.05, 0.4)} color='#c79a5a' n={40} /></Egg></group>
    </group>
  )
}
const HOOK: V3[] = [[-0.75, 0.62, 0], [-0.95, 0.4, 0], [-0.75, 0.1, 0], [-0.3, -0.1, 0.05], [0.2, -0.2, 0], [0.7, -0.05, 0], [1.05, 0.25, 0]]
function Hookworm() {
  const open = useOpen(), head: V3 = [-0.7, 0.66, 0]
  return (
    <group>
      <Part id='cuticle' at={[0.2, -0.06, 0.1]}><Worm pts={HOOK} r={(t) => 0.135 * Math.sin(Math.PI * Math.min(0.93, 0.1 + t * 0.86)) ** 0.45} color='#e0b0a2' rings={70} /></Part>
      <Part id='buccal-capsule' at={plus(head, [-0.13, 0.12, 0.05])}><mesh position={head} rotation={[0, 0, -0.75]}><cylinderGeometry args={[0.12, 0.085, 0.17, 30, 1, true]} /><Mat color='#8c4a3a' side={THREE.DoubleSide} /></mesh></Part>
      <Part id='teeth' at={plus(head, [0.13, 0.05, 0.05])}>{[0.6, 1.2, 1.95, 2.55].map((a) => <mesh key={a} position={plus(head, [0.055 + Math.sin(a) * 0.02, 0.06 + Math.cos(a) * 0.05, Math.cos(a) * 0.075])} rotation={[0, 0, -2.2]}><coneGeometry args={[0.024, 0.085, 10]} /><Mat color='#f7f1dc' /></mesh>)}</Part>
      {open && <Part id='intestine' inside at={[-0.32, -0.08, 0.05]}><Body pts={HOOK} r={(t) => (t > 0.95 ? 0 : 0.045)} color='#8d2f2a' n={150} /></Part>}
      <Part id='bursa' at={[1.26, 0.52, 0.1]}><group position={[1.05, 0.27, 0]} rotation={[0, 0, -0.85]}><mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.24, 0.05, 0.24, 30, 1, true]} /><Mat color='#e7c3b4' opacity={0.6} side={THREE.DoubleSide} /></mesh>{Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283; return <Line key={i} pts={[[0, 0, 0], [Math.cos(a) * 0.13, 0.12, Math.sin(a) * 0.13], [Math.cos(a) * 0.235, 0.25, Math.sin(a) * 0.235]]} r={0.012} color='#b06a58' /> })}</group></Part>
    </group>
  )
}
function Schistosoma() {
  const male: V3[] = [[-0.95, 0.45, 0], [-0.6, 0.2, 0.02], [-0.1, 0.12, 0], [0.4, 0.25, 0], [0.8, 0.6, 0]], fem: V3[] = [[-0.85, 0.8, 0.1], [-0.62, 0.42, 0.13], [-0.15, 0.2, 0.15], [0.35, 0.32, 0.15], [0.8, 0.75, 0.1], [1.05, 1, 0.05]]
  const g = useGeometry(() => { const c = curve(male), p: number[] = [], ix: number[] = [], n = 90, m = 30; for (let i = 0; i <= n; i++) { const t = i / n, o = c.getPoint(t), d = c.getTangent(t), up = new THREE.Vector3(-d.y, d.x, 0), k = 0.17 * Math.sin(Math.PI * Math.min(1, 0.09 + t * 0.88)) ** 0.5; for (let j = 0; j <= m; j++) { const a = 0.75 + (j / m) * (6.283 - 1.5), x = Math.sin(a) * k, z = Math.cos(a) * k; p.push(o.x + up.x * x, o.y + up.y * x, o.z + z) } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setIndex(ix); b.computeVertexNormals(); return b }, [])
  return (
    <group position={[0, -0.12, 0]}>
      <Part id='male' at={[0.62, 0.28, 0]}><mesh geometry={g}><Mat color='#cfa58c' rough={0.6} side={THREE.DoubleSide} shell /></mesh></Part>
      <Part id='groove' at={[0.15, 0.05, 0.16]}><Line pts={male.slice(1, 4).map((p) => plus(p, [0, 0, -0.04]))} r={0.05} color='#a8745c' /></Part>
      <Part id='female' at={[0.95, 0.9, 0.08]}><Body pts={fem} r={(t) => 0.055 * Math.sin(Math.PI * Math.min(1, 0.04 + t * 0.93)) ** 0.4} color='#7d4a3a' rough={0.4} n={120} shell /></Part>
      <Part id='suckers' at={[-1.02, 0.52, 0.05]}>{([[-0.97, 0.47, 0, 0.055], [-0.78, 0.2, 0.05, 0.065]] as number[][]).map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} rotation={[0.4, -0.9, 0]}><torusGeometry args={[r, 0.022, 12, 28]} /><Mat color='#9c5f49' /></mesh>)}</Part>
      <group rotation={[0, 0, -0.2]}><Egg at={[-0.05, -0.68, 0.1]} scale={[0.46, 0.22, 0.22]} color='#dcb15f'><mesh position={[0.28, -0.24, 0]} rotation={[0, 0, 2.7]}><coneGeometry args={[0.05, 0.2, 14]} /><Mat color='#b9853a' /></mesh><Ball r={0.13} scale={[2, 1, 1]} color='#b8895a' /></Egg></group>
    </group>
  )
}
const KINDS: Record<string, () => ReactNode> = { 'plasmodium-falciparum': Plasmodium, 'entamoeba-histolytica': Entamoeba, 'giardia-lamblia': Giardia, trypanosoma: Trypanosome, leishmania: Leishmania, 'toxoplasma-gondii': Toxoplasma, 'trichomonas-vaginalis': Trichomonas, 'balantidium-coli': Balantidium, 'ascaris-lumbricoides': Ascaris, taenia: Taenia, 'enterobius-vermicularis': Enterobius, hookworm: Hookworm, schistosoma: Schistosoma }
export function Parasite({ kind }: { kind: string }) { const K = KINDS[kind] as (() => React.JSX.Element) | undefined; return K ? <K /> : null }
