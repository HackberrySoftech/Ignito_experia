/** Blood cells and blood components. Red cells follow measured diameters and thicknesses (µm), so sizes compare correctly. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Ball, Line, Many, Mat, mul, Part, plus, spherePoints, useOpen } from '../scene/model'
import { lumpy, seeded, useGeometry } from '../scene/parts'
import type { V3 } from '../types'

export interface BloodModel { kind: string; form?: string; d?: number; t?: number; c?: number; ratio?: number; hb?: number; tint?: string; reticulum?: boolean; nucleus?: string; lobes?: number; granules?: string | null; granuleCount?: number; granuleSize?: number; vacuoles?: number; cyto?: string; state?: string }
const UM = 0.2 // scene units per µm: a normal red cell is about 1.5 units wide
const red = (hb: number, tint?: string) => { const c = new THREE.Color('#f2b7ae').lerp(new THREE.Color('#b3121f'), Math.min(1, 0.25 + hb * 0.6)); if (tint) c.lerp(new THREE.Color(tint), 0.4); return `#${c.getHexString()}` }

/** Red cell profile: `t` is the thickness of the rim and `c` of the centre. */
function redCell(m: BloodModel, grow = 0) {
  const R = ((m.d ?? 7.6) / 2) * UM + grow, T = ((m.t ?? 2.4) / 2) * UM + grow, C = ((m.c ?? 1) / 2) * UM + grow
  if (m.form === 'sphere') return new THREE.SphereGeometry(R, 48, 36)
  const half = (x: number) => {
    const edge = Math.sqrt(Math.max(0, 1 - x ** 2.6))
    if (m.form === 'target') return edge * (C * Math.exp(-((x / 0.2) ** 2)) + T * 0.45 + (T - T * 0.45) * Math.exp(-(((x - 0.72) / 0.2) ** 2)))
    return edge * (C + (T - C) * Math.min(1, (x / 0.68) ** 2) ** 1.4) * (1 + 0.12 * x)
  }
  const pts: THREE.Vector2[] = [], n = 44
  for (let i = 0; i <= n; i++) { const x = Math.sin((i / n) * Math.PI / 2); pts.push(new THREE.Vector2(x * R, -half(x))) }
  for (let i = n - 1; i >= 0; i--) { const x = Math.sin((i / n) * Math.PI / 2); pts.push(new THREE.Vector2(x * R, half(x))) }
  const g = new THREE.LatheGeometry(pts, 72), p = g.attributes.position
  if (m.form === 'sickle') for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / R, y = p.getY(i), z = p.getZ(i) / R, w = 0.34 * Math.sqrt(Math.max(0.015, 1 - x * x * 0.985)), h = Math.max(0.25, 1 - x * x)
    p.setXYZ(i, x * R * (1 - 0.1 * Math.abs(z)), y * h, z * w * R * 1.05 + (0.46 * x * x - 0.2) * R)
  } else if (m.ratio) for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * m.ratio)
  g.computeVertexNormals()
  return g
}
function Rbc({ m, detail = true, at = [0, 0, 0], rot = [0, 0, 0] }: { m: BloodModel; detail?: boolean; at?: V3; rot?: V3 }) {
  const skin = useGeometry(() => redCell(m), [m]), core = useGeometry(() => redCell(m, -0.022), [m]), color = red(m.hb ?? 1, m.tint), open = useOpen(), R = ((m.d ?? 7.6) / 2) * UM, pallor = m.form !== 'sickle' && m.form !== 'sphere'
  const hb = useMemo(() => { const q = seeded(5); return Array.from({ length: 300 }, () => { const a = q() * 6.283, r = Math.sqrt(q()) * 0.88, t = Math.max(0.03, ((m.t ?? 2.4) * 0.34) * UM * (r < 0.4 ? 0.35 : 1)); const x = Math.cos(a) * r * R, z = Math.sin(a) * r * R * (m.form === 'sickle' ? 0.28 : m.ratio ?? 1) + (m.form === 'sickle' ? (0.46 * (x / R) ** 2 - 0.2) * R : 0); return { at: [x, (q() - 0.5) * 2 * t * (m.form === 'sphere' ? 1 - r * 0.6 : 1), z] as V3 } }) }, [m])
  return (
    <group position={at} rotation={rot}>
      <Part id='membrane' at={detail ? [R * 0.72, (m.t ?? 2) * 0.35 * UM, R * (m.form === 'sickle' ? 0.05 : 0.5)] : undefined}><mesh geometry={skin}><Mat color={color} rough={0.32} clearcoat={0.35} shell /></mesh></Part>
      {detail && open && <Part id='hemoglobin' inside at={[-R * 0.55, 0.02, m.form === 'sickle' ? 0 : R * 0.2]}><mesh geometry={core}><Mat color='#8f0f1b' opacity={0.4} shell /></mesh><Many list={hb}><sphereGeometry args={[0.022, 8, 6]} /><Mat color='#7a0c16' cut /></Many>{m.form === 'sickle' && Array.from({ length: 7 }, (_, i) => <Line key={i} pts={[-0.85, -0.4, 0, 0.4, 0.85].map((x) => [x * R, 0.02 * (i - 3), (0.46 * x * x - 0.2 + (i - 3) * 0.035) * R] as V3)} r={0.014} color='#4f0710' />)}</Part>}
      {detail && pallor && <Part id='pallor' at={[0, (m.form === 'target' ? 0.7 : 0.32) * (m.t ?? 2) * UM, 0]}><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ((m.form === 'target' ? 1.32 : 1) * (m.c ?? 1) / 2 + 0.05) * UM, 0]} scale={[1, m.ratio ?? 1, 1]}>{m.form === 'target' ? <ringGeometry args={[R * 0.32, R * 0.5, 48]} /> : <circleGeometry args={[R * (m.hb && m.hb < 0.6 ? 0.6 : 0.34), 48]} />}<Mat color='#ffe1da' opacity={m.form === 'target' ? 0 : 0.35} side={THREE.DoubleSide} /></mesh></Part>}
      {m.reticulum && <Part id='hemoglobin' inside>{Array.from({ length: 5 }, (_, i) => <Line key={i} pts={Array.from({ length: 6 }, (_, k) => [Math.sin(i * 2 + k) * R * 0.45, 0.13, Math.cos(i * 1.3 + k * 1.2) * R * 0.45] as V3)} r={0.012} color='#3f4fa0' />)}</Part>}
    </group>
  )
}
/** Red cells of different size and shape side by side. */
const MIXED: { m: BloodModel; at: V3; rot: V3 }[] = [
  { m: { kind: 'rbc', form: 'disc', d: 7.5, t: 2.3, c: 1, hb: 0.95 }, at: [0, 0.05, 0.2], rot: [1, 0.2, 0] }, { m: { kind: 'rbc', form: 'disc', d: 5, t: 1.9, c: 0.8, hb: 0.8 }, at: [-0.95, 0.5, 0], rot: [0.8, 0, 0.3] }, { m: { kind: 'rbc', form: 'disc', d: 9.8, t: 2.8, c: 1.7, hb: 1.1 }, at: [1.05, 0.5, -0.4], rot: [1.1, 0.3, 0] },
  { m: { kind: 'rbc', form: 'disc', d: 6, t: 2, c: 0.9, hb: 0.85 }, at: [0.95, -0.7, 0.1], rot: [0.6, 0.2, 0.2] }, { m: { kind: 'rbc', form: 'disc', d: 8.6, t: 2.5, c: 1.2, hb: 1 }, at: [-0.85, -0.55, -0.2], rot: [1.2, 0, -0.2] }, { m: { kind: 'rbc', form: 'disc', d: 4.4, t: 1.9, c: 0.9, hb: 0.8 }, at: [0.15, -0.98, 0.25], rot: [0.9, 0.4, 0] }, { m: { kind: 'rbc', form: 'disc', d: 5.6, t: 2, c: 0.7, hb: 0.75 }, at: [0.05, 1.02, -0.1], rot: [0.7, 0, 0.5] },
]
function Wbc({ m }: { m: BloodModel }) {
  const r = Math.min(1.02, ((m.d ?? 12) / 2) * 0.13 + 0.12), skin = useGeometry(() => lumpy(r, m.nucleus === 'kidney' ? 0.045 : 0.02, 3, 16), [r]), fill = useGeometry(() => lumpy(r * 0.965, 0.02, 3, 12), [r])
  const lobes = useMemo<V3[]>(() => (m.lobes === 4 ? [[-0.46, 0.18, 0.05], [-0.12, 0.42, 0.1], [0.3, 0.26, 0.05], [0.42, -0.18, 0.1]] : [[-0.34, 0.12, 0.05], [0.36, 0.08, 0.1]]).map((p) => mul(p as V3, r)), [m, r])
  const lobe = useGeometry(() => lumpy(r * (m.lobes === 4 ? 0.25 : 0.33), 0.1, 4, 6), [m, r]), round = useGeometry(() => lumpy(r * 0.78, 0.035, 5, 8), [r])
  const kidney = useGeometry(() => { const g = new THREE.SphereGeometry(r * 0.62, 48, 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, k = Math.exp(-((x / 0.24) ** 2)) * Math.max(0, -y) * 1.15; p.setY(i, (y + k) * r * 0.9); p.setX(i, x * r * 1.12) } g.computeVertexNormals(); return g }, [r])
  const inside = useMemo(() => { const q = seeded(23), out: { at: V3 }[] = [], near = (p: V3) => (m.nucleus === 'lobed' ? lobes.some((l) => Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]) < r * 0.27) : Math.hypot(p[0], p[1] - 0.05, p[2]) < r * 0.62); for (let i = 0; out.length < (m.granuleCount ?? 0) && i < 9000; i++) { const p: V3 = [(q() * 2 - 1) * r, (q() * 2 - 1) * r, (q() * 2 - 1) * r]; if (Math.hypot(...p) < r * 0.9 && !near(p)) out.push({ at: p }) } return out }, [m, r])
  // White cells are drawn stained and slightly clear, because the nucleus is what names them.
  return (
    <group>
      <Part id='membrane' at={[r * 0.7, -r * 0.6, r * 0.38]}><mesh geometry={skin} renderOrder={4}><Mat color={m.cyto} opacity={0.34} rough={0.12} clearcoat={0.8} shell /></mesh></Part>
      <Part id='cytoplasm' at={[-r * 0.62, -r * 0.5, r * 0.4]}><mesh geometry={fill} renderOrder={3}><Mat color={m.cyto} opacity={0.3} shell /></mesh></Part>
      <Part id='nucleus' at={m.nucleus === 'lobed' ? plus(lobes[0], [-r * 0.05, r * 0.15, r * 0.15]) : [-r * 0.2, r * 0.42, r * 0.4]}>
        {m.nucleus === 'lobed' && <>{lobes.map((p, i) => <mesh key={i} geometry={lobe} position={p} rotation={[i, i * 2, 0]}><Mat color='#5a2e9c' rough={0.65} /></mesh>)}<Line pts={lobes} r={r * 0.045} color='#5a2e9c' /></>}
        {m.nucleus === 'round' && <mesh geometry={round} position={[-0.03, 0.03, 0]}><Mat color='#4b2f96' rough={0.8} /></mesh>}
        {m.nucleus === 'kidney' && <mesh geometry={kidney} position={[0, 0.06, 0]}><Mat color='#7356b8' rough={0.75} /></mesh>}
      </Part>
      {m.granules && <Part id='granules' at={inside.reduce((a, p) => (p.at[2] + p.at[0] > a[2] + a[0] ? p.at : a), [0, 0, -9] as V3)}><Many list={inside}><sphereGeometry args={[Math.max(0.014, (m.granuleSize ?? 0.02) * 1.1), 10, 8]} /><Mat color={m.granules} rough={0.35} /></Many></Part>}
      {!!m.vacuoles && <Part id='vacuoles' at={[r * 0.3, -r * 0.55, r * 0.5]}><Many list={spherePoints(m.vacuoles + 3).slice(2).map((p) => ({ at: mul(p, r * 0.76) }))}><sphereGeometry args={[0.06, 14, 10]} /><Mat color='#ffffff' opacity={0.7} rough={0.05} /></Many></Part>}
    </group>
  )
}
function Platelet({ at = [0, 0, 0], s = 1, active, detail, rot = [0, 0, 0] }: { at?: V3; s?: number; active?: boolean; detail?: boolean; rot?: V3 }) {
  const body = useGeometry(() => { const g = lumpy(1, active ? 0.13 : 0.02, 3, 12); g.scale(0.95, active ? 0.6 : 0.36, 0.95); return g }, [active]), open = useOpen()
  const grain = useMemo(() => { const q = seeded(9); return Array.from({ length: 34 }, () => { const a = q() * 6.283, r = Math.sqrt(q()) * (active ? 0.4 : 0.68); return { at: [Math.cos(a) * r, (q() - 0.5) * 0.28, Math.sin(a) * r] as V3 } }) }, [active])
  const arms = useMemo(() => Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 6.283, l = 0.45 + ((i * 7) % 5) * 0.08, y = ((i * 3) % 5) * 0.09 - 0.18; return [[Math.cos(a) * 0.72, y * 0.6, Math.sin(a) * 0.72], [Math.cos(a) * (0.9 + l * 0.4), y, Math.sin(a) * (0.9 + l * 0.4)], [Math.cos(a + 0.1) * (0.92 + l), y * 1.6, Math.sin(a + 0.1) * (0.92 + l)]] as V3[] }), [])
  return (
    <group position={at} scale={s} rotation={rot}>
      <Part id='membrane' at={detail ? [0.6, 0.25, 0.45] : undefined}><mesh geometry={body} renderOrder={2}><Mat color={active ? '#c9a3d6' : '#d8c4e6'} opacity={0.72} rough={0.3} clearcoat={0.4} shell /></mesh></Part>
      {active && <Part id='pseudopods' at={detail ? arms[2][2] : undefined}>{arms.map((a, i) => <Line key={i} pts={a} r={0.07} r2={0.022} color='#c9a3d6' />)}</Part>}
      {(detail || open) && <><Part id='alpha' at={detail ? grain[3].at : undefined}><Many list={grain.slice(0, 26)}><sphereGeometry args={[0.062, 12, 9]} /><Mat color='#8a4fae' /></Many></Part><Part id='dense' at={detail ? grain[29].at : undefined}><Many list={grain.slice(26)}><sphereGeometry args={[0.05, 12, 9]} /><Mat color='#2f1e4a' /></Many></Part></>}
      {!active && detail && <Part id='microtubules' at={[-0.8, 0.02, 0.2]}>{[0, 0.03, -0.03].map((y) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.83 - Math.abs(y), 0.013, 8, 90]} /><Mat color='#3f8f9a' /></mesh>)}</Part>}
    </group>
  )
}
function Aggregate() {
  const q = seeded(12), cells: { at: V3; s: number; rot: V3 }[] = [[0, 0, 0.25], [-0.5, 0.15, 0], [0.48, 0.2, 0], [0.12, 0.5, 0.05], [-0.2, -0.42, 0.1], [0.38, -0.38, 0.05], [-0.72, -0.28, -0.1], [0.82, -0.12, -0.1], [-0.4, 0.62, -0.1]].map((p) => ({ at: p as V3, s: 0.27 + q() * 0.05, rot: [q() * 3, q() * 3, 0] as V3 }))
  const threads = useMemo(() => { const w = seeded(41); return Array.from({ length: 30 }, () => { const a = w() * 6.283, b = a + 2 + w() * 2, z = () => (w() - 0.5) * 0.9; return [[Math.cos(a) * 1.15, Math.sin(a) * 1.05, z()], [(w() - 0.5) * 0.9, (w() - 0.5) * 0.9, z()], [Math.cos(b) * 1.15, Math.sin(b) * 1.05, z()]] as V3[] }) }, [])
  return <group>{cells.map((c, i) => <Platelet key={i} {...c} active detail={i === 0} />)}<Part id='fibrin' at={threads[3][1]}>{threads.map((t, i) => <Line key={i} pts={t} r={0.011} color='#e9d9a6' n={40} sides={6} />)}</Part><Part id='red-cells' at={[-0.9, -0.75, 0.2]}>{([[-0.95, -0.7, 0], [0.95, 0.72, -0.1], [0.75, -0.8, 0.1]] as V3[]).map((p, i) => <TinyRed key={i} at={p} rot={[1 + i * 0.4, i, 0]} s={0.42} />)}</Part></group>
}
function TinyRed({ at, rot = [0, 0, 0], s }: { at: V3; rot?: V3; s: number }) {
  const g = useGeometry(() => redCell({ kind: 'rbc' }), [])
  return <mesh geometry={g} position={at} rotation={rot} scale={s / 1.52 * 2}><Mat color='#c0202c' rough={0.35} /></mesh>
}
function Megakaryocyte() {
  const body = useGeometry(() => lumpy(0.72, 0.09, 4, 14), []), nuc = useGeometry(() => { const g = lumpy(0.42, 0.24, 6, 12); g.scale(1.1, 0.8, 0.9); return g }, [])
  const arms = useMemo(() => [0.2, 1.15, 2.2, 3.4, 4.6].map((a, i) => Array.from({ length: 6 }, (_, k) => { const r = 0.6 + k * 0.15, w = a + Math.sin(k * 1.2 + i) * 0.12; return [Math.cos(w) * r, Math.sin(w) * r, Math.sin(k + i) * 0.08] as V3 })), [])
  const free = useMemo(() => arms.flatMap((a, i) => [0, 1, 2].map((k) => ({ at: plus(a[5], [Math.cos(i * 1.1) * (0.1 + k * 0.11), Math.sin(i * 1.4) * (0.08 + k * 0.1), k * 0.05]) }))), [arms])
  const grain = useMemo(() => spherePoints(320).map((p, i) => ({ at: mul(p, 0.5 + ((i * 13) % 10) * 0.018) })), []), drift = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { drift.current?.position.set(0.02 * Math.sin(clock.elapsedTime), 0.03 * Math.sin(clock.elapsedTime * 0.7), 0) })
  return (
    <group scale={0.92}>
      <Part id='membrane' at={[0.45, -0.52, 0.3]}><mesh geometry={body} renderOrder={3}><Mat color='#dcc3dc' opacity={0.42} rough={0.25} shell /></mesh></Part>
      <Part id='nucleus' at={[0.1, 0.3, 0.4]}><mesh geometry={nuc}><Mat color='#5a2f94' rough={0.7} /></mesh></Part>
      <Part id='granules' at={[-0.45, -0.3, 0.35]}><Many list={grain}><sphereGeometry args={[0.014, 7, 5]} /><Mat color='#a04a8c' /></Many></Part>
      <Part id='proplatelets' at={arms[2][3]}>{arms.map((a, i) => <group key={i}><Line pts={a} r={0.045} r2={0.022} color='#cfa9d0' n={60} />{a.slice(2).map((p, k) => <Ball key={k} at={p} r={0.055} color='#cfa9d0' seg={16} />)}</group>)}</Part>
      <Part id='platelets' at={free[1].at}><group ref={drift}><Many list={free}><sphereGeometry args={[0.04, 12, 8]} /><Mat color='#8a4fae' /></Many></group></Part>
    </group>
  )
}
/** Blood after spinning in a centrifuge. */
function PlasmaTube() {
  const glass = useGeometry(() => new THREE.LatheGeometry([[0, -1.1], [0.2, -1.06], [0.33, -0.93], [0.37, -0.75], [0.37, 1.1], [0.4, 1.12]].map(([x, y]) => new THREE.Vector2(x, y)), 48), []), low = useGeometry(() => new THREE.LatheGeometry([[0, -1.07], [0.19, -1.03], [0.31, -0.91], [0.345, -0.75], [0.345, -0.13], [0, -0.13]].map(([x, y]) => new THREE.Vector2(x, y)), 48), [])
  const reds = useMemo(() => { const q = seeded(2); return Array.from({ length: 170 }, () => { const a = q() * 6.283; return { at: [Math.cos(a) * 0.335, -0.8 + q() * 0.63, Math.sin(a) * 0.335] as V3, dir: [Math.cos(a), q() - 0.5, Math.sin(a)] as V3 } }) }, []), protein = useMemo(() => { const q = seeded(8); return Array.from({ length: 80 }, () => { const a = q() * 6.283, r = Math.sqrt(q()) * 0.3; return { at: [Math.cos(a) * r, 0.02 + q() * 0.72, Math.sin(a) * r] as V3 } }) }, [])
  return (
    <group rotation={[0.06, 0, 0]}>
      <Part id='tube' at={[0.38, 0.98, 0.05]}><mesh geometry={glass} renderOrder={5}><Mat color='#d9ecf2' opacity={0.25} rough={0.04} clearcoat={1} /></mesh></Part>
      <Part id='plasma' at={[-0.3, 0.45, 0.15]}><mesh position={[0, 0.36, 0]} renderOrder={2}><cylinderGeometry args={[0.345, 0.345, 0.84, 48]} /><Mat color='#f0cf62' opacity={0.62} rough={0.1} /></mesh><Many list={protein}><sphereGeometry args={[0.012, 8, 6]} /><Mat color='#b98a1c' /></Many></Part>
      <Part id='buffy-coat' at={[0.33, -0.095, 0.1]}><mesh position={[0, -0.095, 0]}><cylinderGeometry args={[0.347, 0.347, 0.07, 48]} /><Mat color='#f3ecdc' rough={0.8} /></mesh></Part>
      <Part id='red-cells' at={[-0.33, -0.55, 0.1]}><mesh geometry={low}><Mat color='#8f0f1b' rough={0.4} /></mesh><Many list={reds}><cylinderGeometry args={[0.03, 0.03, 0.012, 14]} /><Mat color='#c0202c' /></Many></Part>
    </group>
  )
}
function Hemoglobin() {
  const chain = (seed: number) => { const q = seeded(seed), out: V3[] = []; for (let i = 0; i < 64; i++) { const a = i * 0.62 + q() * 0.5, b = i * 0.37 + Math.sin(i * 0.8 + seed) * 0.9, r = 0.25 + 0.17 * q(); out.push([Math.cos(a) * Math.sin(b) * r, Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r]) } return out }
  const units = useMemo(() => [{ id: 'alpha', at: [-0.45, 0.44, 0.1], c: '#c43a4a', s: 3 }, { id: 'beta', at: [0.45, 0.44, -0.1], c: '#4a78c4', s: 5 }, { id: 'beta', at: [-0.45, -0.44, -0.1], c: '#4a78c4', s: 7 }, { id: 'alpha', at: [0.45, -0.44, 0.1], c: '#c43a4a', s: 11 }].map((u) => ({ ...u, at: u.at as V3, pts: chain(u.s) })), [])
  const face = (at: V3): V3 => [at[0] * 1.25, at[1] * 1.12, 0.46]
  return (
    <group scale={1.12}>
      {units.map((u, i) => <group key={i}>
        <Part id={u.id} at={i < 2 ? plus(u.at, [i ? 0.28 : -0.28, 0.3, 0.15]) : undefined}><group position={u.at}><Line pts={u.pts} r={0.062} color={u.c} n={330} sides={10} rough={0.35} clearcoat={0.4} /></group></Part>
        <Part id='heme' at={i === 2 ? face(u.at) : undefined}><group position={face(u.at)} rotation={[0.2, u.at[0] > 0 ? 0.4 : -0.4, 0.78]}><mesh><boxGeometry args={[0.2, 0.2, 0.025]} /><Mat color='#7a1f12' /></mesh><Ball at={[0, 0, 0.02]} r={0.036} color='#e08a2e' seg={16} /></group></Part>
        <Part id='oxygen' at={i === 3 ? plus(face(u.at), [0.06, 0.06, 0.12]) : undefined}><Ball at={plus(face(u.at), [0, 0, 0.1])} r={0.04} color='#e8f2ff' seg={16} /><Ball at={plus(face(u.at), [0.045, 0.03, 0.13])} r={0.04} color='#e8f2ff' seg={16} /></Part>
      </group>)}
    </group>
  )
}
function Marrow() {
  const q = seeded(14), bone = useGeometry(() => lumpy(1, 0.2, 3, 10), []), fat = useMemo(() => spherePoints(11).map((p) => ({ at: [p[0] * 0.78, p[1] * 0.7, -0.25 + p[2] * 0.25] as V3, scale: 0.8 + q() * 0.4 })), [])
  const isle = (c: V3, n: number, r: number) => spherePoints(n).map((p) => ({ at: plus(c, mul(p, r)) }))
  return (
    <group>
      <Part id='trabeculae' at={[-1.02, 0.72, 0.1]}><mesh geometry={bone} position={[-1.05, 0.75, -0.1]} scale={[0.5, 0.28, 0.32]}><Mat color='#eadfc2' rough={0.85} /></mesh><mesh geometry={bone} position={[0.95, -0.92, -0.1]} scale={[0.62, 0.22, 0.32]} rotation={[0, 1, 0.3]}><Mat color='#eadfc2' rough={0.85} /></mesh><mesh geometry={bone} position={[-1.12, -0.35, -0.2]} scale={[0.22, 0.75, 0.3]}><Mat color='#eadfc2' rough={0.85} /></mesh></Part>
      <Part id='fat' at={fat[2].at}><Many list={fat}><sphereGeometry args={[0.2, 24, 18]} /><Mat color='#f5e2a0' opacity={0.75} rough={0.2} /></Many></Part>
      <Part id='sinusoid' at={[0.5, 0.62, 0.35]}><Line pts={[[-1, -0.75, 0.1], [-0.4, -0.2, 0.2], [0.25, 0.3, 0.2], [0.75, 0.95, 0.1]]} r={0.17} color='#d9606a' opacity={0.45} n={90} sides={28} /><Many list={Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { at: [-0.9 + t * 1.6, -0.66 + t * 1.55, 0.17 + Math.sin(i * 2) * 0.05] as V3, dir: [Math.sin(i), 1, Math.cos(i)] as V3 } })}><cylinderGeometry args={[0.055, 0.055, 0.022, 18]} /><Mat color='#b3121f' /></Many></Part>
      <Part id='islands' at={[-0.55, 0.45, 0.45]}><Ball at={[-0.5, 0.32, 0.25]} r={0.13} color='#cdb8dd' /><Many list={isle([-0.5, 0.32, 0.25], 16, 0.21)}><sphereGeometry args={[0.062, 14, 10]} /><Mat color='#8d3a78' /></Many></Part>
      <Part id='myeloid' at={[0.1, -0.55, 0.4]}><Many list={isle([0.08, -0.6, 0.22], 20, 0.24)}><sphereGeometry args={[0.078, 14, 10]} /><Mat color='#7b68c4' /></Many></Part>
      <Part id='megakaryocyte' at={[0.88, 0.02, 0.5]}><mesh geometry={bone} position={[0.78, -0.12, 0.25]} scale={0.27}><Mat color='#e0c4e0' opacity={0.6} /></mesh><mesh geometry={bone} position={[0.78, -0.12, 0.25]} scale={[0.17, 0.13, 0.15]}><Mat color='#5a2f94' /></mesh></Part>
    </group>
  )
}
const LINEAGE: { id: string; at: V3; r: number; color: string; core?: string; from?: number }[] = [
  { id: 'stem', at: [0, 0.95, 0], r: 0.2, color: '#e6d5ee', core: '#6a3fae' }, { id: 'myeloid', at: [-0.42, 0.35, 0], r: 0.17, color: '#f0d9d0', core: '#8a4fae', from: 0 }, { id: 'lymphoid', at: [0.78, 0.35, 0], r: 0.17, color: '#cfdcf2', core: '#4b52ae', from: 0 },
  { id: 'erythrocyte', at: [-1.2, -0.55, 0], r: 0.15, color: '#c0202c', from: 1 }, { id: 'platelets', at: [-0.72, -0.72, 0], r: 0.06, color: '#8a4fae', from: 1 }, { id: 'granulocytes', at: [-0.22, -0.62, 0], r: 0.17, color: '#f3dfe6', core: '#5a2e9c', from: 1 }, { id: 'monocyte', at: [0.3, -0.62, 0], r: 0.19, color: '#c3c8dc', core: '#7356b8', from: 1 }, { id: 'lymphocytes', at: [0.92, -0.55, 0], r: 0.16, color: '#b9cdea', core: '#4b2f96', from: 2 },
]
function Hematopoiesis() {
  const flow = useRef<THREE.Group>(null)
  useFrame(({ clock }) => flow.current?.children.forEach((c, i) => { const l = LINEAGE[i + 1], a = LINEAGE[l.from!].at, t = (clock.elapsedTime * 0.28 + i * 0.17) % 1; c.position.set(a[0] + (l.at[0] - a[0]) * t, a[1] + (l.at[1] - a[1]) * t, 0.04); c.scale.setScalar(Math.sin(Math.PI * t)) }))
  return (
    <group position={[0.1, 0, 0]}>
      {LINEAGE.map((l) => <group key={l.id}>
        {l.from !== undefined && <Line pts={[LINEAGE[l.from].at, plus(mul(plus(LINEAGE[l.from].at, l.at), 0.5), [0, 0.05, -0.06]), l.at]} r={0.013} color='#94a3b8' />}
        <Part id={l.id} at={plus(l.at, [0, l.r, 0.05])}>
          {l.id === 'erythrocyte' ? <TinyRed at={l.at} rot={[1.1, 0.2, 0]} s={0.3} /> : l.id === 'platelets' ? <Many list={spherePoints(7).map((p) => ({ at: plus(l.at, mul(p, 0.13)) }))}><sphereGeometry args={[0.042, 12, 9]} /><Mat color={l.color} /></Many> : <Ball at={l.at} r={l.r} color={l.color} opacity={0.5} rough={0.15} />}
          {l.core && (l.id === 'granulocytes' ? [-0.07, 0, 0.07].map((x, i) => <Ball key={x} at={plus(l.at, [x, i === 1 ? 0.05 : -0.01, 0.02])} r={0.055} color={l.core!} seg={16} />) : <Ball at={l.at} r={l.r * (l.id === 'lymphocytes' ? 0.78 : 0.58)} scale={l.id === 'monocyte' ? [1.15, 0.75, 0.9] : [1, 1, 1]} color={l.core} />)}
        </Part></group>)}
      <group ref={flow}>{LINEAGE.slice(1).map((l) => <mesh key={l.id}><sphereGeometry args={[0.035, 12, 9]} /><meshStandardMaterial color='#0d9488' /></mesh>)}</group>
    </group>
  )
}
export function Blood({ model: m }: { model: BloodModel }) {
  switch (m.kind) {
    case 'rbc': return m.form === 'mixed' ? <group scale={0.62}>{MIXED.map((c, i) => <Rbc key={i} {...c} detail={i === 0} />)}</group> : <group rotation={[0.62, 0.35, 0]} scale={1.12}><Rbc m={m} /></group>
    case 'wbc': return <Wbc m={m} />
    case 'platelet': return m.state === 'aggregate' ? <Aggregate /> : <group rotation={[0.7, 0.2, 0.1]} scale={m.state === 'active' ? 0.78 : 1.05}><Platelet active={m.state === 'active'} detail /></group>
    case 'megakaryocyte': return <Megakaryocyte />
    case 'plasma-tube': return <PlasmaTube />
    case 'hemoglobin': return <Hemoglobin />
    case 'marrow': return <Marrow />
    default: return <Hematopoiesis />
  }
}
