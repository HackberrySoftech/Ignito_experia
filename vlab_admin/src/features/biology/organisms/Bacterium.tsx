/** Bacteria built from their shape, arrangement, wall type and appendages. Sizes keep the proportions, not the scale. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Ball, Line, Many, Mat, mul, Part, plus, sweep, useOpen } from '../scene/model'
import { seeded, useGeometry } from '../scene/parts'
import type { V3 } from '../types'

export interface BacteriumModel {
  form: 'coccus' | 'rod' | 'comma' | 'helix' | 'filament'; r: number; len?: number; bend?: number; turns?: number; amp?: number; flat?: boolean; hook?: boolean; square?: boolean; club?: boolean; lancet?: boolean; bean?: boolean; stretch?: number
  arrangement: string; count?: number; wall: 'pos' | 'neg' | 'myco' | 'spiro'; capsule?: number; slime?: boolean; slayer?: boolean
  flagella?: 'none' | 'peri' | 'polar' | 'lopho' | 'bipolar' | 'axial'; flagellaCount?: number; sheath?: boolean; pili?: number; piliPolar?: boolean; fimbriae?: boolean
  plasmids?: number; spore?: 'central' | 'terminal' | 'subterminal'; sporeBulge?: number; granules?: boolean; injectisome?: boolean; actinTail?: boolean; sporeChain?: boolean; color: string
}
const v = (a: V3) => new THREE.Vector3(...a)

/** Centre line and radius of one cell. The cell lies along x. */
function shapeOf(m: BacteriumModel) {
  const L = m.form === 'coccus' ? (m.stretch ? m.r * (m.stretch - 1) : 0) : (m.len ?? 1) / 2, turns = m.turns ?? 0, amp = m.amp ?? 0
  const axis = (s: number): THREE.Vector3 => {
    const u = L ? s / L : 0
    if (m.form === 'comma') return new THREE.Vector3(s * (1 - 0.1 * u * u), -(m.bend ?? 0.6) * L * 0.62 * u * u + 0.2 * (m.bend ?? 0.6) * L, 0.12 * L * u)
    if (m.form === 'helix') {
      const a = u * Math.PI * turns, k = Math.min(1, (1.12 - Math.abs(u)) * 4)
      const p = new THREE.Vector3(s, Math.cos(a) * amp * k, m.flat ? 0 : Math.sin(a) * amp * k)
      if (m.hook && Math.abs(u) > 0.78) { const h = (Math.abs(u) - 0.78) / 0.22; p.y += h * h * 0.24; p.x -= Math.sign(u) * h * h * 0.1 }
      return p
    }
    if (m.form === 'filament') return new THREE.Vector3(s, 0.13 * Math.sin(u * 4), 0.06 * Math.cos(u * 5))
    return new THREE.Vector3(s, -(m.bend ?? 0) * L * u * u * 0.6, 0)
  }
  const body = (s: number, r: number) => {
    const over = Math.abs(s) - L, u = L ? s / L : 0
    let k = r * (over <= 0 ? 1 : m.square ? Math.max(0, 1 - (over / r) ** 6) ** (1 / 6) : Math.sqrt(Math.max(0, 1 - (over / r) ** 2)))
    if (m.club) k *= 1 + 0.42 * Math.max(0, u) ** 3 - 0.14 * Math.max(0, -u)
    if (m.lancet) k *= 1 - 0.28 * Math.max(0, s / r)
    return k
  }
  /** Closed layer at a distance `d` from the wall surface. */
  const layer = (d: number, sides = 40) => {
    const r = Math.max(0.01, m.r + d), cap = m.square ? r * 0.98 : r, end = L + cap, n = m.form === 'helix' ? Math.max(90, Math.round(turns * 22)) : 64
    // Points are packed towards the ends, where the outline turns quickly.
    const at = (t: number) => { const w = t * 2 - 1, e = Math.sin((w * Math.PI) / 2); return end * (0.35 * w + 0.65 * e) }
    const g = sweep((t) => axis(at(t)), (t) => body(at(t), r), n, sides)
    if (m.bean) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (x < 0) p.setX(i, x * (1 - 0.42 * Math.exp(-((y / (m.r * 0.75)) ** 2)))) } g.computeVertexNormals() }
    return g
  }
  /** Point on the side of the cell, and the direction pointing away from it. */
  const surface = (s: number, a: number): { at: V3; dir: V3 } => {
    const c = axis(s), t = axis(s + 0.01).sub(axis(s - 0.01)).normalize(), dir = new THREE.Vector3(0, Math.cos(a), Math.sin(a)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), t))
    return { at: c.addScaledVector(dir, body(s, m.r)).toArray() as V3, dir: dir.toArray() as V3 }
  }
  return { L, axis, layer, surface, end: L + m.r }
}
type Shape = ReturnType<typeof shapeOf>
/** Surface point also valid on the round ends: the centre stays on the axis end and the direction turns outwards. */
function skin(sh: Shape, m: BacteriumModel, s: number, a: number) {
  if (Math.abs(s) <= sh.L || !m.r) return sh.surface(s, a)
  const side = Math.sign(s), f = Math.min(1, (Math.abs(s) - sh.L) / m.r) * (Math.PI / 2), c = sh.axis(side * sh.L), t = sh.axis(side * sh.L).sub(sh.axis(side * (sh.L - 0.02 || 0))).normalize()
  if (t.lengthSq() < 0.5) t.set(side, 0, 0)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), t), dir = new THREE.Vector3(Math.sin(f), Math.cos(f) * Math.cos(a), Math.cos(f) * Math.sin(a)).applyQuaternion(q)
  return { at: c.addScaledVector(dir, m.r).toArray() as V3, dir: dir.toArray() as V3 }
}

/** Rigid helical filament. Real flagella turn like a propeller, so this one rotates and does not whip. */
function Flagellum({ from, dir, len, r, color, phase }: { from: V3; dir: V3; len: number; r: number; color: string; phase: number }) {
  const spin = useRef<THREE.Group>(null), q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), v(dir).normalize()), [dir.join()])
  const g = useGeometry(() => sweep((t) => { const k = Math.min(1, t * 5), a = t * len * 8.5; return new THREE.Vector3(t * len, Math.sin(a) * 0.085 * k, Math.cos(a) * 0.085 * k) }, (t) => (t >= 1 ? 0 : r), Math.round(60 * len), 8), [len, r])
  useFrame(({ clock }) => { if (spin.current) spin.current.rotation.x = -clock.elapsedTime * 5 + phase })
  return <group position={from} quaternion={q}><group ref={spin}><mesh geometry={g}><Mat color={color} /></mesh></group><Ball at={[-0.005, 0, 0]} r={r * 2.6} color='#4d5a63' seg={14} /></group>
}

function Cell({ m, sh, detail, seed }: { m: BacteriumModel; sh: Shape; detail: boolean; seed: number }) {
  const open = useOpen(), { L } = sh, r = m.r, at = (id: number) => (detail ? skin(sh, m, L * [0.55, -0.5, 0.1, -0.9, 0.85, -0.2][id % 6], id * 1.1 + 0.6).at : undefined)
  const wall = m.wall === 'pos' ? { d: 0, in: -r * 0.13 } : m.wall === 'myco' ? { d: -r * 0.1, in: -r * 0.18 } : { d: -r * 0.075, in: -r * 0.14 }
  const outer = useGeometry(() => sh.layer(0), [sh]), mid = useGeometry(() => sh.layer(wall.d), [sh]), inner = useGeometry(() => sh.layer(wall.in), [sh]), cap = useGeometry(() => sh.layer(m.capsule || 0.001), [sh]), cyto = useGeometry(() => sh.layer(wall.in - 0.012), [sh])
  const slay = useGeometry(() => sh.layer(0.018), [sh])
  const base = new THREE.Color(m.color), dark = `#${base.clone().multiplyScalar(0.72).getHexString()}`, pale = `#${base.clone().lerp(new THREE.Color('#ffffff'), 0.5).getHexString()}`
  const core = r + wall.in - 0.03
  const list = useMemo(() => {
    const q = seeded(seed * 91 + 7), along = (k = 1) => (q() * 2 - 1) * (L + r * 0.45) * k, inside = (k = 1) => { const s = along(), c = sh.axis(s), a = q() * 6.283, d = Math.sqrt(q()) * core * 0.86 * k * (Math.abs(s) > L ? 0.65 : 1); return [c.x, c.y + Math.cos(a) * d, c.z + Math.sin(a) * d] as V3 }
    const pole = (side: number, n: number, spread: number) => Array.from({ length: n }, () => skin(sh, m, side * (L + r * (1 - q() * spread)), q() * 6.283))
    const hair = m.piliPolar ? [...pole(1, m.pili ?? 0, 0.55)] : Array.from({ length: (m.pili || 0) + (m.fimbriae ? 150 : 0) }, () => skin(sh, m, along(1.6), q() * 6.283))
    return {
      ribosomes: Array.from({ length: r < 0.15 ? 60 : 150 }, () => ({ at: inside() })), hair: hair.map((h) => ({ ...h, scale: [1, 0.75 + q() * 0.5, 1] as V3 })),
      dna: Array.from({ length: m.form === 'coccus' ? 34 : 46 }, (_, i) => { const u = (i / (m.form === 'coccus' ? 33 : 45)) * 2 - 1, c = sh.axis(u * (L || r * 0.4) * 0.62), a = i * 2.1; return [c.x, c.y + Math.sin(a) * core * 0.42, c.z + Math.cos(a * 1.27) * core * 0.42] as V3 }),
      granules: Array.from({ length: 5 }, (_, i) => ({ at: sh.axis((i / 4 - 0.5) * L * 1.8).toArray() as V3 })),
      plates: m.slayer ? Array.from({ length: 420 }, (_, i) => skin(sh, m, ((i / 419) * 2 - 1) * (L + r * 0.92), i * 2.4)) : [],
      syringe: m.injectisome ? Array.from({ length: 7 }, (_, i) => skin(sh, m, ((i + 0.5) / 7 - 0.5) * 2 * (L + r * 0.3), i * 1.9)) : [],
      peptides: m.wall === 'neg' ? Array.from({ length: Math.round(120 + 160 * L) }, () => skin(sh, m, along(1.9), q() * 6.283)) : [],
    }
  }, [sh, seed])
  const flag = m.flagella ?? 'none', n = m.flagellaCount ?? 1, fr = m.sheath ? 0.019 : 0.012
  const tails = useMemo(() => {
    if (flag === 'none' || flag === 'axial') return []
    const q = seeded(31 + seed)
    if (flag === 'peri') return Array.from({ length: n }, (_, i) => { const s = skin(sh, m, ((i + 0.5) / n - 0.5) * 2 * L, i * 2.4 + 0.5); return { from: s.at, dir: plus(s.dir, [-0.7, 0, 0]), len: 0.95 + q() * 0.35 } })
    return Array.from({ length: n }, (_, i) => { const side = flag === 'bipolar' ? (i % 2 ? 1 : -1) : -1, s = skin(sh, m, side * (L + r * (flag === 'lopho' ? 0.8 : 0.99)), (i / n) * 6.283); return { from: s.at, dir: plus(s.dir, mul(s.dir, flag === 'lopho' ? 0.2 : 0)), len: 1.15 } })
  }, [sh])
  const spore = m.spore ? sh.axis({ central: 0, subterminal: L * 0.62, terminal: L * 1.02 + r * 0.6 }[m.spore]) : null, sr = r * (m.sporeBulge ? 0.88 * m.sporeBulge : 0.68)
  const smooth = m.wall === 'neg' ? 0.55 : 0.4
  return (
    <group>
      {!!m.capsule && <Part id='capsule' at={detail ? plus(skin(sh, m, L * 0.75, 0.9).at, mul(skin(sh, m, L * 0.75, 0.9).dir, m.capsule)) : undefined}><mesh geometry={cap} renderOrder={4}><Mat color={m.slime ? '#cfe0d0' : '#c9dcea'} opacity={0.24} rough={0.2} shell /></mesh></Part>}
      {m.slayer && <Part id='surface-layer' at={at(0)}><mesh geometry={slay}><Mat color={pale} opacity={0.3} shell /></mesh><Many list={list.plates}><boxGeometry args={[0.03, 0.014, 0.03]} /><Mat color={pale} rough={0.7} /></Many></Part>}
      {(m.wall === 'neg' || m.wall === 'spiro') && <Part id='outer-membrane' at={at(4)}><mesh geometry={outer}><Mat color={m.color} rough={smooth} clearcoat={0.3} shell /></mesh>{!!list.peptides.length && <Many list={list.peptides}><sphereGeometry args={[0.011, 6, 5]} /><Mat color={pale} cut /></Many>}</Part>}
      {m.wall === 'myco' && <Part id='mycolic-layer' at={at(4)}><mesh geometry={outer}><Mat color='#d98a94' rough={0.35} clearcoat={0.8} shell /></mesh></Part>}
      <Part id='cell-wall' at={at(1)}><mesh geometry={m.wall === 'pos' ? outer : mid}><Mat color={m.wall === 'pos' ? m.color : '#8d78c4'} rough={0.55} clearcoat={0.2} shell /></mesh></Part>
      <Part id='cell-membrane' inside at={at(2)}><mesh geometry={inner}><Mat color='#efc05f' rough={0.4} shell /></mesh></Part>
      <Part id='cytoplasm' inside at={detail ? sh.axis(-L * 0.35).add(new THREE.Vector3(0, -core * 0.7, 0)).toArray() as V3 : undefined}><mesh geometry={cyto} renderOrder={1}><Mat color='#f7ecd4' opacity={0.4} shell /></mesh></Part>
      <Part id='nucleoid' inside at={detail ? list.dna[Math.floor(list.dna.length * 0.3)] : undefined}><Line pts={list.dna} r={Math.min(0.024, core * 0.09)} color='#2f6fc0' n={190} /></Part>
      <Part id='ribosomes' inside at={detail ? list.ribosomes[4].at : undefined}><Many list={list.ribosomes}><sphereGeometry args={[Math.min(0.017, core * 0.09), 8, 6]} /><Mat color='#7a4b2b' cut /></Many></Part>
      {!!m.plasmids && <Part id='plasmids' inside at={detail ? [sh.axis(L * 0.8).x, core * 0.45, core * 0.3] : undefined}>{Array.from({ length: m.plasmids }, (_, i) => <mesh key={i} position={[(i ? -0.85 : 0.8) * L, core * (i ? -0.35 : 0.45), core * 0.3]} rotation={[0.6, 0.5 + i, 0]}><torusGeometry args={[Math.min(0.075, core * 0.24), 0.011, 8, 30]} /><Mat color='#d1436a' /></mesh>)}</Part>}
      {m.granules && <Part id='granules' inside at={detail ? list.granules[3].at : undefined}><Many list={list.granules}><sphereGeometry args={[core * 0.42, 16, 12]} /><Mat color='#b03a5b' /></Many></Part>}
      {spore && <Part id='endospore' inside={m.spore !== 'terminal'} at={detail ? [spore.x, spore.y + sr * 0.7, spore.z + sr * 0.5] : undefined}><Ball at={spore.toArray() as V3} r={sr} scale={[1.25, 1, 1]} color='#8fcdb4' opacity={0.75} rough={0.25} shell />{open && <><Ball at={spore.toArray() as V3} r={sr * 0.78} scale={[1.25, 1, 1]} color='#3f9a7a' shell /><Ball at={spore.toArray() as V3} r={sr * 0.52} scale={[1.25, 1, 1]} color='#1f6b54' /></>}</Part>}
      {!!m.pili && <Part id='pili' at={detail && list.hair[2] ? plus(list.hair[2].at, mul(list.hair[2].dir, 0.16)) : undefined}><Many list={list.hair.slice(0, m.pili).map((h) => ({ ...h, at: plus(h.at, mul(h.dir, 0.09)) }))}><cylinderGeometry args={[0.0055, 0.0055, 0.24, 5]} /><Mat color={dark} cut /></Many></Part>}
      {m.fimbriae && <Part id='fimbriae' at={detail ? plus(list.hair[5].at, mul(list.hair[5].dir, 0.06)) : undefined}><Many list={list.hair.map((h) => ({ ...h, at: plus(h.at, mul(h.dir, 0.03)) }))}><cylinderGeometry args={[0.005, 0.005, 0.1, 5]} /><Mat color={dark} cut /></Many></Part>}
      {m.injectisome && <Part id='injectisome' at={detail ? plus(list.syringe[3].at, mul(list.syringe[3].dir, 0.12)) : undefined}><Many list={list.syringe.map((h) => ({ ...h, at: plus(h.at, mul(h.dir, 0.02)) }))}><cylinderGeometry args={[0.03, 0.04, 0.07, 12]} /><Mat color='#3c4c57' /></Many><Many list={list.syringe.map((h) => ({ ...h, at: plus(h.at, mul(h.dir, 0.11)) }))}><cylinderGeometry args={[0.008, 0.012, 0.15, 8]} /><Mat color='#3c4c57' /></Many></Part>}
      {!!tails.length && <Part id='flagella' at={detail ? plus(tails[0].from, mul(v(tails[0].dir).normalize().toArray() as V3, 0.55)) : undefined}>{tails.map((t, i) => <Flagellum key={i} from={t.from} dir={t.dir} len={t.len} r={fr} color={dark} phase={i * 1.7} />)}</Part>}
      {flag === 'axial' && <Part id='axial-filament' inside at={detail ? sh.axis(L * 0.4).toArray() as V3 : undefined}>{Array.from({ length: Math.min(n, 4) }, (_, i) => <Line key={i} pts={Array.from({ length: 90 }, (_, k) => { const s = (k / 89) * 2 * L * 0.94 - L * 0.94, a = s * 7 + (i / Math.min(n, 4)) * 6.283, c = sh.axis(s); return [c.x, c.y + Math.cos(a) * r * 0.9, c.z + Math.sin(a) * r * 0.9] as V3 })} r={Math.max(0.008, r * 0.12)} color='#e08a2e' n={260} sides={6} />)}</Part>}
      {m.sporeChain && <Part id='spore-chain' at={[L * 0.9, 0.42, 0]}>{Array.from({ length: 9 }, (_, i) => { const a = i * 0.42; return <Ball key={i} at={[L * 0.55 + Math.sin(a) * 0.3 + i * 0.03, 0.12 + i * 0.075, Math.cos(a) * 0.12]} r={0.062} color='#a9a06a' seg={16} /> })}</Part>}
    </group>
  )
}
/** Actin comet that pushes Listeria through a host cell. */
function ActinTail({ x }: { x: number }) {
  const list = useMemo(() => { const q = seeded(8); return Array.from({ length: 170 }, () => { const d = q() ** 1.4, w = 0.3 * (1 - d * 0.5); return { at: [x - d * 1.05, (q() - 0.5) * 2 * w, (q() - 0.5) * 2 * w] as V3, dir: [q() - 0.5, q() - 0.5, q() - 0.5] as V3 } }) }, [x])
  return <Part id='actin-tail' at={[x - 0.45, 0.16, 0.1]}><Many list={list}><cylinderGeometry args={[0.006, 0.006, 0.15, 5]} /><Mat color='#4fa06a' /></Many></Part>
}

/** Places of the cells in the typical arrangement. */
function arrange(m: BacteriumModel): { at: V3; rot?: V3 }[] {
  const r = m.r + (m.capsule ?? 0) * 0.35, w = (m.form === 'coccus' ? r * (m.stretch ?? 1) : (m.len ?? 1) / 2 + r), n = m.count ?? 5
  switch (m.arrangement) {
    case 'pair': return [{ at: [w * 0.97, 0, 0] }, { at: [-w * 0.97, 0, 0], rot: [0, Math.PI, 0] }]
    case 'chain': return Array.from({ length: n }, (_, i) => { const k = i - (n - 1) / 2; return { at: [k * w * 1.93, Math.sin(k * 0.75) * r * 0.8, Math.cos(k * 0.6) * r * 0.6] as V3, rot: [0, 0, Math.cos(k * 0.75) * 0.3] as V3 } })
    case 'cluster': return ([[0, 0, 0.9], [0.95, 0.15, 0.2], [-0.95, 0.1, 0.25], [0.45, 0.95, 0.1], [-0.5, 0.9, 0.2], [0.05, -0.95, 0.25], [0.95, -0.85, -0.2], [-0.9, -0.9, -0.1], [0, 0.1, -0.85], [1.65, 0.85, -0.3], [-0.05, 1.75, -0.2]] as V3[]).map((p) => ({ at: mul(p, r * 1.05) }))
    case 'palisade': return [{ at: [0, 0.95, 0], rot: [0, 0, 0.06] }, { at: [0, 0.35, 0.05], rot: [0, 0, -0.04] }, { at: [0.05, -0.28, 0], rot: [0, 0, 0.05] }, { at: [-0.62, -1, 0], rot: [0, 0, 0.75] }, { at: [0.5, -1.02, 0], rot: [0, 0, -0.7] }]
    case 'cord': return Array.from({ length: 6 }, (_, i) => ({ at: [(i % 3 - 1) * 1.05 + (i > 2 ? 0.4 : 0), (i > 2 ? -0.24 : 0.24) + Math.sin(i * 2) * 0.08, (i % 2) * 0.2] as V3, rot: [i, 0, (i % 2 ? 1 : -1) * 0.12] as V3 }))
    case 'scatter': return [{ at: [-0.75, 0.55, 0], rot: [0, 0, 0.5] }, { at: [0.75, 0.5, 0.1], rot: [0, 0.4, -0.9] }, { at: [0.05, -0.65, 0.2], rot: [0, 0, 0.1] }, { at: [1.3, -0.75, -0.2], rot: [0, 0, 1.2] }, { at: [-1.25, -0.6, -0.1], rot: [0, 0, -0.4] }]
    default: return [{ at: [0, 0, 0] }]
  }
}
export function Bacterium({ model: m }: { model: BacteriumModel }) {
  const sh = useMemo(() => shapeOf(m), [m]), cells = useMemo(() => arrange(m), [m])
  const k = useMemo(() => {
    const out = sh.end + (m.capsule ?? 0) + (m.flagella === 'peri' ? 0.42 : 0), wide = Math.max(...cells.map((c) => Math.hypot(...c.at))) + out
    return (m.flagella === 'polar' || m.flagella === 'lopho' ? 1.05 : 1.22) / Math.max(0.9, wide)
  }, [m])
  const shift = m.flagella === 'polar' || m.flagella === 'lopho' ? 0.42 : m.actinTail ? 0.45 : 0
  return <group scale={k} rotation={[0.15, m.arrangement === 'single' ? -0.35 : 0, m.arrangement === 'single' ? 0.18 : 0]}><group position={[shift, 0, 0]}>{cells.map((c, i) => <group key={i} position={c.at} rotation={c.rot}><Cell m={m} sh={sh} detail={i === 0} seed={i + 1} /></group>)}{m.actinTail && <ActinTail x={-sh.end} />}</group></group>
}
