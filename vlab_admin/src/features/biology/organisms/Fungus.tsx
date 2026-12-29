/** Fungi: yeasts, moulds with their spore heads, and dermatophytes. */
import { useMemo } from 'react'
import * as THREE from 'three'
import { Ball, Line, Many, Mat, mul, Part, plus, spherePoints, sweep, useOpen } from '../scene/model'
import { seeded, useGeometry } from '../scene/parts'
import type { V3 } from '../types'

export interface FungusModel { kind: 'candida' | 'cryptococcus' | 'aspergillus' | 'penicillium' | 'rhizopus' | 'mucor' | 'dermatophyte'; color: string; conidia?: string; vesicle?: 'flask' | 'round'; series?: number; spread?: number }

/** Branching threads on the ground, with cross walls and nuclei when septate. */
function Mycelium({ color, septate, y = -0.9, wide = 0.055, seed = 4 }: { color: string; septate: boolean; y?: number; wide?: number; seed?: number }) {
  const lines = useMemo(() => {
    const q = seeded(seed), out: V3[][] = []
    for (let i = 0; i < 6; i++) { const a = -0.5 + i * 1.05 + q() * 0.3; let p: V3 = i < 3 ? [0, y, 0] : [out[i - 3][3][0], y, out[i - 3][3][2]], d = a; const l: V3[] = [p]; for (let k = 0; k < 6; k++) { d += (q() - 0.5) * 0.7; p = [p[0] + Math.cos(d) * 0.2, y + (q() - 0.5) * 0.07, p[2] + Math.sin(d) * 0.2]; l.push(p) } out.push(l) }
    return out
  }, [seed, y])
  const open = useOpen()
  return (
    <>
      <Part id='hyphae' at={lines[0][5]}>{lines.map((l, i) => <Line key={i} pts={l} r={wide} r2={wide * 0.8} color={color} shell sides={16} n={60} />)}</Part>
      {septate && <Part id='septa' at={lines[1][3]}><Many list={lines.flatMap((l) => l.slice(1, -1).map((p, i) => ({ at: p, dir: [l[i + 2][0] - l[i][0], l[i + 2][1] - l[i][1], l[i + 2][2] - l[i][2]] as V3 })))}><cylinderGeometry args={[wide * 1.04, wide * 1.04, 0.018, 18]} /><Mat color='#7d6a4a' /></Many></Part>}
      {septate && open && <Part id='nucleus' inside at={lines[2][2]}><Many list={lines.flatMap((l) => l.slice(0, -1).map((p, i) => ({ at: [(p[0] + l[i + 1][0]) / 2, (p[1] + l[i + 1][1]) / 2, (p[2] + l[i + 1][2]) / 2] as V3 })))}><sphereGeometry args={[wide * 0.5, 12, 9]} /><Mat color='#5b46a0' /></Many></Part>}
    </>
  )
}
const frame = (d: V3) => { const n = new THREE.Vector3(...d).normalize(), a = new THREE.Vector3(0, 0, 1).cross(n); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); return { n, a, b: n.clone().cross(a) } }

function Aspergillus({ m }: { m: FungusModel }) {
  const flask = m.vesicle === 'flask', R = flask ? 0.17 : 0.24, top: V3 = [0, 0.38, 0], limit = Math.min(Math.PI * 0.86, m.spread ?? 2.8)
  const vesicle = useGeometry(() => sweep((t) => new THREE.Vector3(0, -0.34 + t * (0.34 + R), 0), (t) => { const y = -0.34 + t * (0.34 + R); return y > 0 ? Math.sqrt(Math.max(0, R * R - y * y)) : 0.055 + (R - 0.055) * Math.max(0, 1 + y / 0.34) ** (flask ? 1.3 : 3) }, 50, 32), [R])
  const dirs = useMemo(() => spherePoints(flask ? 150 : 170).filter((p) => Math.acos(p[1]) < limit), [m]), two = m.series === 2, step = two ? 0.1 : 0
  const spores = useMemo(() => dirs.flatMap((d, i) => Array.from({ length: flask ? 7 : 5 }, (_, k) => { const s = R + step + 0.12 + k * 0.056, lift = flask ? k * k * 0.006 : 0; return { at: plus(plus(top, mul(d, s)), [0, lift, 0]), scale: 0.92 + ((i * 13 + k) % 7) / 40 } })), [dirs])
  const stem: V3[] = [[0.06, -0.9, 0], [0.02, -0.5, 0.02], [0, -0.1, 0], [0, 0.12, 0]]
  return (
    <group>
      <Mycelium color={m.color} septate />
      <Part id='foot-cell' at={[0.16, -0.86, 0.08]}><Ball at={[0.06, -0.89, 0]} r={0.1} scale={[1.8, 0.75, 1]} color='#b9a77d' /></Part>
      <Part id='conidiophore' at={[0.07, -0.45, 0.03]}><Line pts={stem} r={0.05} r2={0.052} color={m.color} shell n={40} sides={20} /></Part>
      <Part id='vesicle' at={[0.03, 0.2, 0.06]}><mesh geometry={vesicle} position={top}><Mat color='#e3d3a4' shell /></mesh></Part>
      {two && <Part id='metulae' at={plus(top, mul(dirs[Math.floor(dirs.length * 0.7)], R + 0.05))}><Many list={dirs.map((d) => ({ at: plus(top, mul(d, R + 0.05)), dir: d }))}><cylinderGeometry args={[0.026, 0.017, 0.1, 9]} /><Mat color='#caa765' shell /></Many></Part>}
      <Part id='phialides' at={plus(top, mul(dirs[Math.floor(dirs.length * 0.55)], R + step + 0.06))}><Many list={dirs.map((d) => ({ at: plus(top, mul(d, R + step + 0.045)), dir: d }))}><cylinderGeometry args={[0.009, 0.024, 0.1, 9]} /><Mat color='#d9bd82' shell /></Many></Part>
      <Part id='conidia' at={plus(top, [0.3, R + 0.3, 0.1])}><Many list={spores}><sphereGeometry args={[0.03, 10, 8]} /><Mat color={m.conidia} rough={0.75} shell /></Many></Part>
    </group>
  )
}
function Penicillium({ m }: { m: FungusModel }) {
  const g = useMemo(() => {
    const met: { at: V3; dir: V3 }[] = [], phi: { at: V3; dir: V3 }[] = [], con: { at: V3 }[] = [], arms: V3[][] = [[[0, 0, 0], [-0.13, 0.12, 0.02], [-0.2, 0.28, 0.03]], [[0, 0, 0], [0.12, 0.1, -0.02], [0.2, 0.26, -0.03]], [[0, 0, 0], [0.01, 0.15, 0.05], [0, 0.32, 0.06]]]
    for (const arm of arms) { const e = arm[2], f = frame([e[0] * 0.8, 1, e[2]]); for (let i = 0; i < 4; i++) { const w = i * 1.57, d = f.n.clone().addScaledVector(f.a, Math.cos(w) * 0.3).addScaledVector(f.b, Math.sin(w) * 0.3).normalize(), dd = d.toArray() as V3; met.push({ at: plus(e, mul(dd, 0.06)), dir: dd }); const h = frame(dd); for (let k = 0; k < 4; k++) { const z = k * 1.57 + 0.4, u = h.n.clone().addScaledVector(h.a, Math.cos(z) * 0.2).addScaledVector(h.b, Math.sin(z) * 0.2).normalize().toArray() as V3, base = plus(e, mul(dd, 0.13)); phi.push({ at: plus(base, mul(u, 0.05)), dir: u }); for (let c = 0; c < 9; c++) con.push({ at: plus(plus(base, mul(u, 0.12 + c * 0.047)), [Math.sin(c * 0.5 + k) * 0.012 * c, 0, Math.cos(c * 0.6 + i) * 0.01 * c]) }) } } }
    return { met, phi, con, arms }
  }, [])
  return (
    <group>
      <Mycelium color={m.color} septate seed={9} />
      <Part id='conidiophore' at={[0.03, -0.45, 0.04]}><Line pts={[[0, -0.9, 0], [0.03, -0.55, 0], [0, -0.15, 0]]} r={0.038} color={m.color} shell /><group position={[0, -0.15, 0]}>{g.arms.map((a, i) => <Line key={i} pts={a} r={0.032} color={m.color} shell />)}</group></Part>
      <group position={[0, -0.15, 0]}>
        <Part id='metulae' at={g.met[5].at}><Many list={g.met}><cylinderGeometry args={[0.024, 0.019, 0.13, 10]} /><Mat color='#c8b070' shell /></Many></Part>
        <Part id='phialides' at={g.phi[2].at}><Many list={g.phi}><cylinderGeometry args={[0.008, 0.021, 0.1, 10]} /><Mat color='#dcc68e' shell /></Many></Part>
        <Part id='conidia' at={g.con[60].at}><Many list={g.con}><sphereGeometry args={[0.026, 12, 9]} /><Mat color={m.conidia} rough={0.75} shell /></Many></Part>
      </group>
    </group>
  )
}
/** Rhizopus has unbranched stalks above rhizoids; Mucor has branched stalks and no rhizoids. */
function Zygomycete({ m }: { m: FungusModel }) {
  const rh = m.kind === 'rhizopus', open = useOpen()
  const heads: { from: V3; via: V3; at: V3; r: number }[] = rh
    ? [{ from: [0, -0.62, 0], via: [-0.12, 0, 0], at: [-0.32, 0.55, 0], r: 0.27 }, { from: [0, -0.62, 0], via: [0.06, -0.1, 0.1], at: [0.14, 0.3, 0.2], r: 0.21 }, { from: [0, -0.62, 0], via: [0.2, -0.15, -0.05], at: [0.55, 0.48, -0.1], r: 0.24 }]
    : [{ from: [0, -0.85, 0], via: [0.02, -0.1, 0], at: [0.02, 0.6, 0], r: 0.27 }, { from: [0.01, -0.25, 0], via: [-0.2, -0.05, 0.05], at: [-0.42, 0.18, 0.1], r: 0.19 }, { from: [0.02, 0, 0], via: [0.22, 0.12, 0], at: [0.44, 0.3, -0.05], r: 0.18 }]
  const spores = useMemo(() => { const q = seeded(6); return heads.flatMap((h) => Array.from({ length: 210 }, () => { const d = new THREE.Vector3(q() - 0.5, q() - 0.5, q() - 0.5).normalize().multiplyScalar(h.r * (0.58 + 0.36 * q())); return { at: [h.at[0] + d.x, h.at[1] + d.y, h.at[2] + d.z] as V3 } }).filter((p) => p.at[1] > h.at[1] - h.r * 0.75)) }, [m])
  return (
    <group>
      {rh ? <>
        <Part id='stolon' at={[-0.62, -0.5, 0.05]}><Line pts={[[-1.1, -0.72, 0], [-0.6, -0.5, 0.03], [0, -0.62, 0], [0.55, -0.48, -0.03], [1.1, -0.72, 0]]} r={0.05} color={m.color} shell n={70} /></Part>
        <Part id='rhizoids' at={[0.14, -0.9, 0.08]}>{Array.from({ length: 8 }, (_, i) => { const a = i * 0.79, c = Math.cos(a), s = Math.sin(a); return <group key={i}><Line pts={[[0, -0.62, 0], [c * 0.1, -0.78, s * 0.1], [c * 0.24, -0.98, s * 0.24]]} r={0.022} r2={0.007} color='#a08a5a' /><Line pts={[[c * 0.1, -0.78, s * 0.1], [c * 0.1 + s * 0.1, -0.9, s * 0.1 - c * 0.1]]} r={0.012} r2={0.004} color='#a08a5a' /></group> })}</Part>
        <Part id='hyphae' at={[0.85, -0.6, 0]}><Line pts={[[0.55, -0.48, -0.03], [0.75, -0.72, 0.1], [0.95, -0.85, 0.2]]} r={0.035} color={m.color} shell /><Line pts={[[-0.6, -0.5, 0.03], [-0.75, -0.75, -0.1], [-0.98, -0.85, -0.15]]} r={0.035} color={m.color} shell /></Part>
      </> : <Mycelium color={m.color} septate={false} wide={0.06} seed={13} />}
      <Part id='sporangiophore' at={heads[0].via}>{heads.map((h, i) => <Line key={i} pts={[h.from, h.via, [h.at[0], h.at[1] - h.r * 0.8, h.at[2]]]} r={0.042} r2={0.036} color={m.color} shell />)}</Part>
      <Part id='sporangium' at={plus(heads[0].at, [-heads[0].r * 0.7, heads[0].r * 0.7, 0])}>{heads.map((h, i) => <Ball key={i} at={h.at} r={h.r} color={m.conidia} rough={0.85} shell seg={40} />)}</Part>
      {open && <><Part id='spores' inside at={spores[40].at}><Many list={spores}><sphereGeometry args={[0.024, 8, 6]} /><Mat color='#2f2a26' shell /></Many></Part>
        <Part id='columella' inside at={plus(heads[0].at, [0, 0, heads[0].r * 0.5])}>{heads.map((h, i) => <Ball key={i} at={plus(h.at, [0, -h.r * 0.3, 0])} r={h.r * 0.5} scale={[1, 1.15, 1]} color='#cdb98a' />)}</Part></>}
    </group>
  )
}
function Dermatophyte({ m }: { m: FungusModel }) {
  const spindle = useGeometry(() => sweep((t) => new THREE.Vector3(0, (t - 0.5) * 0.8, 0), (t) => 0.12 * Math.sin(Math.PI * t) ** 0.62, 60, 24), [])
  const macro: { at: V3; rot: V3 }[] = [{ at: [-0.42, 0.28, 0.1], rot: [0, 0, 0.35] }, { at: [0.28, 0.45, 0], rot: [0.2, 0, -0.2] }, { at: [0.8, 0.05, 0.1], rot: [0, 0, -0.85] }]
  const micro = useMemo(() => Array.from({ length: 34 }, (_, i) => { const t = i / 33, s = i % 2 ? 1 : -1; return { at: [-0.95 + t * 1.75, -0.32 + Math.sin(t * 5) * 0.08 + s * 0.085, 0.02 * s] as V3, dir: [0.2, s, 0] as V3 } }), [])
  const main: V3[] = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [-1.05 + t * 2.1, -0.32 + Math.sin(t * 6) * 0.08, 0] as V3 })
  return (
    <group>
      <Part id='hyphae' at={main[7]}><Line pts={main} r={0.05} color={m.color} shell n={90} /><Line pts={[[-0.6, -0.27, 0], [-0.52, -0.1, 0.05], [-0.48, 0, 0.08]]} r={0.035} color={m.color} shell /><Line pts={[[0.12, -0.3, 0], [0.2, -0.05, 0], [0.22, 0.08, 0]]} r={0.035} color={m.color} shell /><Line pts={[[0.35, -0.33, 0], [0.45, -0.25, 0.08], [0.52, -0.2, 0.1]]} r={0.035} color={m.color} shell /><Line pts={[[-0.2, -0.3, 0], [-0.35, -0.6, 0.1], [-0.2, -0.95, 0.15]]} r={0.045} color={m.color} shell /></Part>
      <Part id='septa' at={main[2]}><Many list={main.slice(1, -1).map((at, i) => ({ at, dir: [1, Math.cos(i) * 0.2, 0] as V3 }))}><cylinderGeometry args={[0.053, 0.053, 0.018, 18]} /><Mat color='#7d6a4a' /></Many></Part>
      <Part id='macroconidia' at={[-0.36, 0.45, 0.2]}>{macro.map((c, i) => <group key={i} position={c.at} rotation={c.rot}><mesh geometry={spindle}><Mat color={m.conidia} rough={0.8} shell /></mesh>{[-0.24, -0.14, -0.04, 0.06, 0.16, 0.25].map((y) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.12 * Math.sin(Math.PI * (y / 0.8 + 0.5)) ** 0.62, 0.009, 8, 32]} /><Mat color='#8a6238' /></mesh>)}<Many list={spherePoints(90).map((p) => ({ at: [p[0] * 0.115 * (1 - Math.abs(p[1]) * 0.55), p[1] * 0.36, p[2] * 0.115 * (1 - Math.abs(p[1]) * 0.55)] as V3 }))}><sphereGeometry args={[0.011, 6, 5]} /><Mat color='#b98d5c' shell /></Many></group>)}</Part>
      <Part id='microconidia' at={micro[8].at}><Many list={micro}><capsuleGeometry args={[0.024, 0.045, 4, 10]} /><Mat color='#cdb57e' /></Many></Part>
      <Part id='nucleus' inside at={plus(main[4], [0.1, 0, 0])}><Many list={main.slice(0, -1).map((p, i) => ({ at: mul(plus(p, main[i + 1]), 0.5) }))}><sphereGeometry args={[0.026, 12, 9]} /><Mat color='#5b46a0' /></Many></Part>
    </group>
  )
}
function Yeast({ at, r, m, id = 'yeast-cell', detail, oval = 1 }: { at: V3; r: number; m: FungusModel; id?: string; detail?: boolean; oval?: number }) {
  const open = useOpen()
  return (
    <group position={at}>
      {id === 'yeast-cell' ? <Part id='yeast-cell' at={detail ? [-r * 0.6, r * oval * 0.6, r * 0.5] : undefined}><Ball r={r * 0.94} scale={[1, oval, 1]} color='#efe2bf' shell seg={40} /></Part> : null}
      <Part id={id === 'yeast-cell' ? 'cell-wall' : id} at={detail || id === 'bud' ? [r * 0.7, r * oval * 0.5, r * 0.45] : undefined}><Ball r={r} scale={[1, oval, 1]} color={m.color} clearcoat={0.35} shell seg={44} /></Part>
      {open && <><Part id='nucleus' inside at={detail ? [-r * 0.25, r * 0.35, r * 0.2] : undefined}><Ball at={[-r * 0.25, r * 0.3, 0]} r={r * 0.27} color='#6a51b0' /></Part><Part id='vacuole' inside at={detail ? [r * 0.25, -r * 0.35, r * 0.2] : undefined}><Ball at={[r * 0.22, -r * 0.35, 0]} r={r * 0.36} color='#8fc7e2' opacity={0.6} /></Part></>}
    </group>
  )
}
function Candida({ m }: { m: FungusModel }) {
  const chain: { at: V3; rot: number; l: number }[] = [{ at: [0.25, -0.55, 0], rot: -1.15, l: 0.32 }, { at: [0.72, -0.7, 0], rot: -1.35, l: 0.32 }, { at: [1.18, -0.72, 0.02], rot: -1.6, l: 0.3 }]
  return (
    <group position={[-0.15, 0.12, 0]}>
      <Yeast at={[-0.3, 0.2, 0]} r={0.42} oval={1.18} m={m} detail />
      <Part id='bud'><Ball at={[0.1, 0.72, 0.05]} r={0.21} scale={[1, 1.15, 1]} color={m.color} shell seg={30} /></Part><Part id='bud' at={[0.18, 0.86, 0.15]}><Ball at={[0.1, 0.72, 0.05]} r={0.195} scale={[1, 1.15, 1]} color='#efe2bf' shell /></Part>
      <Part id='bud-scar' at={[-0.68, 0.32, 0.16]}>{([[-0.66, 0.3, 0.17], [-0.6, 0.0, 0.25]] as V3[]).map((p, i) => <mesh key={i} position={p} rotation={[0, -1.15 + i * 0.3, 0]}><torusGeometry args={[0.055, 0.014, 10, 28]} /><Mat color='#a78a58' /></mesh>)}</Part>
      <Part id='pseudohyphae' at={[0.72, -0.56, 0.1]}>{chain.map((c, i) => <mesh key={i} position={c.at} rotation={[0, 0, c.rot]}><capsuleGeometry args={[0.13, c.l, 12, 28]} /><Mat color={m.color} clearcoat={0.35} shell /></mesh>)}<Ball at={[0.5, -0.44, 0]} r={0.1} color={m.color} shell /><Ball at={[0.97, -0.55, 0]} r={0.1} color={m.color} shell /></Part>
      <Yeast at={[-0.98, -0.55, 0.1]} r={0.24} oval={1.2} m={m} /><Yeast at={[0.95, 0.42, -0.2]} r={0.27} oval={1.12} m={m} />
    </group>
  )
}
export function Fungus({ model: m }: { model: FungusModel }) {
  switch (m.kind) {
    case 'aspergillus': return <group position={[0, 0.06, 0]}><Aspergillus m={m} /></group>
    case 'penicillium': return <group position={[0, -0.02, 0]} scale={1.08}><Penicillium m={m} /></group>
    case 'rhizopus': case 'mucor': return <group position={[0, 0.1, 0]}><Zygomycete m={m} /></group>
    case 'dermatophyte': return <Dermatophyte m={m} />
    case 'cryptococcus': return (
      <group scale={0.95}>
        <Part id='capsule' at={[0.7, 0.55, 0.45]}><Ball r={0.98} color='#cfe3ea' opacity={0.22} rough={0.1} shell seg={56} /><Many list={spherePoints(420).map((p) => ({ at: mul(p, 0.74), dir: p }))} shell><cylinderGeometry args={[0.003, 0.004, 0.44, 4]} /><Mat color='#9fc3d2' opacity={0.4} shell /></Many></Part>
        <Yeast at={[-0.05, -0.05, 0]} r={0.48} m={m} id='cell-wall' detail /><Yeast at={[0.42, 0.42, 0.05]} r={0.21} m={m} id='bud' />
      </group>)
    default: return <Candida m={m} />
  }
}
