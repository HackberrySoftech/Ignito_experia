import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as THREE from 'three'
import * as engine from '@biology/engines/renal.js'
import { axis, rows, Choice, Note, Section, Slider, Stat } from '../components/ui'
import { findOrgan } from '../organs/catalogue'
import { DEOXY, OXY } from '../scene/micro'
import { OrganModel } from '../scene/OrganModel'
import { curveOf, Flow, Marker, seeded, Tag, Tube } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { bio, runtime, useBio } from '../store'
import type { DiseaseFx, V3 } from '../types'
import { Runner, useLive, useParams, type LabModule } from './run'

const SOURCE = { type: 'glb' as const, file: 'kidneys.glb' }, kidneys = findOrgan('kidneys')!
const DAMAGE: DiseaseFx = { lesions: [{ at: [-0.8, 0.05, 0.15], r: 0.8, color: '#9c0f1c', noise: 1, strength: 0.9 }, { at: [0.76, 0.05, 0.15], r: 0.8, color: '#9c0f1c', noise: 1, strength: 0.9 }] }

// ---- nephron path: Bowman's capsule → proximal tubule → loop of Henle → distal tubule → collecting duct
const G: V3 = [-0.85, 0.72, 0]
const TUBULE: V3[] = [[-0.62, 0.7, 0], [-0.48, 0.86, 0.06], [-0.34, 0.7, -0.05], [-0.42, 0.52, 0.05], [-0.25, 0.42, 0.06], [-0.14, 0.62, -0.05], [-0.1, 0.35, 0], [-0.1, -0.1, 0], [-0.1, -0.62, 0], [-0.02, -0.76, 0], [0.06, -0.62, 0], [0.06, -0.1, 0], [0.06, 0.4, 0], [0.16, 0.68, 0.05], [0.3, 0.55, -0.05], [0.36, 0.78, 0.04], [0.52, 0.72, 0], [0.62, 0.5, 0], [0.62, -0.1, 0], [0.62, -0.72, 0], [0.62, -0.95, 0]]
const PATH = curveOf(TUBULE)
const PARTS: { name: string; at: V3; text: string; from: number; to: number; color: string }[] = [
  { name: 'Proximal tubule', at: [-0.34, 0.8, 0.1], from: 0, to: 0.31, color: '#e0a05a', text: 'Returns about two thirds of the water and salt, and normally all glucose.' },
  { name: 'Loop of Henle', at: [-0.02, -0.78, 0.08], from: 0.31, to: 0.655, color: '#d9b877', text: 'Builds the salt gradient of the medulla that lets urine be concentrated.' },
  { name: 'Distal tubule', at: [0.33, 0.72, 0.08], from: 0.655, to: 0.8, color: '#c98f6a', text: 'Adjusts sodium, potassium and acid under the control of aldosterone.' },
  { name: 'Collecting duct', at: [0.62, -0.2, 0.08], from: 0.8, to: 1, color: '#cfa94a', text: 'ADH opens water channels here. With no ADH the water stays in the urine.' },
]
const GLOM = (() => { const r = seeded(9), p: V3[] = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - (i / 25) * 2, q = Math.sqrt(1 - y * y); p.push([G[0] + Math.cos(a) * q * 0.14 + (r() - 0.5) * 0.05, G[1] + y * 0.14, G[2] + Math.sin(a) * q * 0.14]) } return [[-1.35, 0.95, 0], [-1.05, 0.88, 0], ...p, [-1.02, 0.56, 0], [-1.0, 0.35, 0.06]] as V3[] })()
const CAPILLARY: V3[] = [[-1.0, 0.35, 0.06], [-0.6, 0.28, 0.14], [-0.32, 0.28, 0.16], [-0.22, -0.1, 0.13], [-0.22, -0.7, 0.12], [-0.02, -0.92, 0.12], [0.18, -0.65, 0.12], [0.18, 0, 0.13], [0.32, 0.36, 0.16], [0.45, 0.2, 0.15], [0.45, -0.4, 0.13], [0.95, -0.5, 0.1], [1.3, -0.45, 0]]
const BLOOD = curveOf(GLOM), PERI = curveOf(CAPILLARY)

type Solute = 'water' | 'sodium' | 'glucose' | 'urea' | 'protein'
const SOLUTES: Record<Solute, { name: string; color: string; count: number; size: number }> = {
  water: { name: 'Water', color: '#4cc3ff', count: 130, size: 0.03 }, sodium: { name: 'Salt', color: '#fde047', count: 50, size: 0.026 }, glucose: { name: 'Glucose', color: '#86efac', count: 40, size: 0.032 }, urea: { name: 'Urea', color: '#fb923c', count: 40, size: 0.032 }, protein: { name: 'Protein', color: '#f472b6', count: 24, size: 0.06 },
}
/** Share of what was filtered that is still in the tubule at position t. */
function remaining(kind: Solute, t: number, p: any) {
  const f = engine.filtration(p), ramp = (a: number, b: number, from: number, to: number) => from + (to - from) * Math.min(1, Math.max(0, (t - a) / (b - a)))
  if (!f.gfr) return 0
  switch (kind) {
    case 'water': return t < 0.31 ? ramp(0, 0.31, 1, 0.35) : t < 0.48 ? ramp(0.31, 0.48, 0.35, 0.2) : t < 0.8 ? 0.2 : ramp(0.8, 1, 0.2, Math.max(0.03, Math.min(0.2, (f.flow / f.gfr) * 3.2)))
    case 'sodium': return t < 0.31 ? ramp(0, 0.31, 1, 0.35) : t < 0.48 ? 0.35 : ramp(0.48, 0.9, 0.35, 0.04)
    case 'glucose': return ramp(0, 0.24, 1, f.glucoseFiltered ? f.glucoseLost / f.glucoseFiltered : 0)
    case 'urea': return ramp(0, 0.31, 1, 0.55)
    default: return p.damage
  }
}
const back = (at: number, z = 0.13) => { const a = PATH.getPointAt(at), b = a.clone().add(new THREE.Vector3(a.x < -0.2 ? 0.02 : a.x > 0.5 ? -0.15 : a.x < 0 ? -0.12 : 0.12, a.x < -0.2 ? -0.14 : 0, z)); return curveOf([a.toArray(), b.toArray()]) }
const WATER_BACK = [0.04, 0.1, 0.16, 0.22, 0.28, 0.36, 0.42].map((t) => back(t)), ADH_BACK = [0.84, 0.88, 0.92, 0.96].map((t) => back(t))

function Beaker() {
  const fluid = useRef<THREE.Mesh>(null)
  useFrame(() => { const h = Math.min(1, (runtime.sim?.urine ?? 0) / 500); if (fluid.current) { fluid.current.scale.y = Math.max(0.001, h); fluid.current.position.y = -1.52 + h * 0.2 } })
  return <group position={[0.62, 0, 0]}><mesh position={[0, -1.3, 0]}><cylinderGeometry args={[0.22, 0.2, 0.46, 40, 1, true]} /><meshPhysicalMaterial color='#dff3f8' transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} /></mesh><mesh ref={fluid} position={[0, -1.52, 0]}><cylinderGeometry args={[0.2, 0.19, 0.4, 40]} /><meshStandardMaterial color='#eec53a' transparent opacity={0.85} roughness={0.15} /></mesh><Tag at={[0.45, -1.3, 0]}>Urine</Tag></group>
}
function Nephron() {
  const p = useParams(), { structure, set, labels } = useBio(), f = engine.filtration(p as any)
  const flow = () => (runtime.sim && bio().playing ? Math.min(1.6, f.gfr / 125) * 0.075 : 0)
  const pieces = useMemo(() => PARTS.map((q) => Array.from({ length: 26 }, (_, i) => PATH.getPointAt(q.from + ((q.to - q.from) * i) / 25).toArray() as V3)), [])
  const say = (name: string, text: string) => { set({ structure: name }); bio().addLog(`${name}: ${text}`) }
  return (
    <group position={[0, 0.18, 0]}>
      <mesh position={[-0.05, 0.62, -0.32]}><planeGeometry args={[2.9, 0.95]} /><meshStandardMaterial color='#7a2f2b' transparent opacity={0.28} /></mesh><mesh position={[-0.05, -0.48, -0.32]}><planeGeometry args={[2.9, 1.25]} /><meshStandardMaterial color='#a85a3f' transparent opacity={0.28} /></mesh>
      <Tag at={[-1.25, 0.18, -0.3]}>Cortex</Tag><Tag at={[-1.25, -0.02, -0.3]}>Medulla</Tag>
      <Tube pts={GLOM} r={0.034} color={p.damage > 0.3 ? '#8c1420' : '#d2303a'} segments={320} />
      <mesh position={G}><sphereGeometry args={[0.25, 40, 28]} /><meshPhysicalMaterial color='#f0c9a0' transparent opacity={0.28} roughness={0.2} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      {pieces.map((pts, i) => <Tube key={i} pts={pts} r={0.058} color={structure === PARTS[i].name ? '#5eead4' : PARTS[i].color} opacity={0.4} segments={90} />)}
      <Tube pts={CAPILLARY} r={0.03} color='#a04a78' opacity={0.45} segments={160} />
      <Flow curves={[BLOOD]} count={60} size={0.05} spread={0.012} speed={() => 0.13} colorAt={() => OXY} />
      <Flow curves={[PERI]} count={60} size={0.045} spread={0.01} speed={() => 0.12} colorAt={(t) => (t < 0.45 ? OXY : DEOXY)} />
      {(Object.keys(SOLUTES) as Solute[]).map((k) => { const s = SOLUTES[k]; return <Flow key={k} curves={[PATH]} count={s.count} size={s.size} spread={0.036} shape='dot' speed={flow} colorAt={() => s.color} visible={(i, t) => (i + 0.5) / s.count < remaining(k, t, p)} /> })}
      {f.gfr > 0 && <Flow curves={WATER_BACK} count={34} size={0.026} spread={0.015} shape='dot' speed={() => 0.6} colorAt={(_, l) => (l % 3 ? SOLUTES.water.color : SOLUTES.glucose.color)} />}
      {f.gfr > 0 && <Flow curves={ADH_BACK} count={30} size={0.026} spread={0.015} shape='dot' speed={() => 0.6} colorAt={() => SOLUTES.water.color} visible={(i) => i < 30 * p.adh} />}
      <Beaker />
      {labels && <><Marker at={[G[0], G[1] + 0.05, 0.26]} label='Glomerulus' active={structure === 'Glomerulus'} onClick={() => say('Glomerulus', 'A knot of capillaries. Blood pressure pushes water and small solutes through its wall.')} />{PARTS.map((q) => <Marker key={q.name} at={q.at} label={q.name} active={structure === q.name} onClick={() => say(q.name, q.text)} />)}</>}
    </group>
  )
}
/** Pyramids and pelvis inside the see-through right kidney. */
function Inside() {
  const labels = useBio((s) => s.labels), c: V3 = [-0.7, 0.08, 0.02]
  const cones = useMemo(() => Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (0.52 + (i / 6) * 0.96); const d = new THREE.Vector3(Math.cos(a) * 0.62, Math.sin(a), 0).normalize(); return { at: [c[0] + 0.05 + Math.cos(a) * 0.15, c[1] + Math.sin(a) * 0.36, c[2]] as V3, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d) } }), [])
  return (
    <group>
      {cones.map((k, i) => <group key={i}><mesh position={k.at} quaternion={k.q}><coneGeometry args={[0.095, 0.2, 24]} /><meshStandardMaterial color='#8c2a2a' roughness={0.6} /></mesh><Tube pts={[k.at, [(k.at[0] + -0.5) / 2, (k.at[1] + 0.06) / 2 + 0.02, 0.04], [-0.48, 0.06, 0.06]]} r={0.022} color='#ecc271' /></group>)}
      <mesh position={[-0.47, 0.05, 0.06]} scale={[0.1, 0.13, 0.06]}><sphereGeometry args={[1, 24, 18]} /><meshStandardMaterial color='#ecc271' /></mesh>
      {labels && <><Tag at={[-1.18, 0.42, 0]}>Cortex</Tag><Tag at={[-1.12, 0.1, 0.1]}>Medullary pyramids</Tag></>}
    </group>
  )
}
const URINE = [curveOf([[-0.46, 0.05, 0.12], [-0.34, -0.05, 0.16], [-0.3, -0.35, 0.17], [-0.32, -0.75, 0.16]]), curveOf([[0.42, 0.05, 0.12], [0.3, -0.05, 0.14], [0.25, -0.35, 0.13], [0.26, -0.75, 0.12]])]
const VESSELS = [curveOf([[0, 0.11, 0.15], [-0.2, 0.12, 0.17], [-0.45, 0.15, 0.1], [-0.72, 0.3, 0.02]]), curveOf([[0, 0.11, 0.15], [0.2, 0.12, 0.15], [0.42, 0.15, 0.1], [0.7, 0.3, 0.02]])]
function Scene() {
  const p = useParams(), { structure, labels, set } = useBio(), chosen = kidneys.structures.find((s) => s.name === structure)
  if (p.view === 'nephron') return <><Runner engine={engine} /><Nephron /></>
  const f = engine.filtration(p as any)
  return (
    <group>
      <Runner engine={engine} />
      <OrganModel source={SOURCE} fx={DAMAGE} severity={p.damage} opacity={0.42} focus={chosen?.at ? { at: chosen.at, r: 0.2 } : null} />
      <Inside />
      <Flow curves={VESSELS} count={50} size={0.045} spread={0.02} speed={() => 0.25} colorAt={() => OXY} />
      <Flow curves={URINE} count={40} size={0.035} spread={0.015} shape='dot' speed={() => 0.12 + f.flow * 0.08} colorAt={() => '#facc15'} visible={() => f.flow > 0} />
      {labels && kidneys.structures.map((s) => s.at && <Marker key={s.name} at={s.at} normal={s.normal} label={s.name} active={structure === s.name} onClick={() => { set({ structure: s.name }); bio().addLog(`${s.name}: ${s.text}`) }} />)}
      <Pedestal y={-1.05} />
    </group>
  )
}
function Controls() {
  const { p, set } = useLive()
  return (
    <>
      <Choice label='View' value={p.view} options={[{ id: 'nephron', name: 'One nephron' }, { id: 'kidney', name: 'Whole kidneys' }]} onChange={(view) => { set({ view }); bio().look({ preset: 'reset' }) }} />
      <Slider label='Mean blood pressure' value={p.map} min={40} max={200} onChange={(map) => set({ map })} format={(v) => `${v} mmHg`} />
      <Slider label='ADH (water-saving hormone)' value={p.adh} min={0} max={1} step={0.05} onChange={(adh) => set({ adh })} format={(v) => (v < 0.15 ? 'Very low' : v < 0.4 ? 'Low' : v < 0.65 ? 'Normal' : 'High')} />
      <Slider label='Blood glucose' value={p.glucose} min={60} max={500} step={5} onChange={(glucose) => set({ glucose })} format={(v) => `${v} mg/dL`} />
      <Slider label='Glomerular damage (nephritis)' value={p.damage} min={0} max={1} step={0.05} onChange={(damage) => set({ damage })} format={(v) => `${Math.round(v * 100)} %`} />
      {p.view === 'nephron' && <ul className='flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600'>{Object.values(SOLUTES).map((s) => <li key={s.name} className='flex items-center gap-1'><span className='h-2.5 w-2.5 rounded-full ring-1 ring-black/10' style={{ background: s.color }} />{s.name}</li>)}</ul>}
    </>
  )
}
function Observe() {
  const { p, sim } = useLive(), f = engine.filtration(p as any)
  if (sim?.urine === undefined) return null
  return (
    <>
      <div className='grid grid-cols-2 gap-2'>
        <Stat label='Filtration rate (GFR)' value={f.gfr.toFixed(0)} unit='mL/min' tone={f.gfr < 30 ? 'bad' : f.gfr < 90 ? 'warn' : 'good'} /><Stat label='Urine flow' value={f.flow.toFixed(2)} unit='mL/min' />
        <Stat label='Water returned to blood' value={f.waterBack.toFixed(1)} unit='%' /><Stat label='Urine concentration' value={f.osmolality.toFixed(0)} unit='mOsm/kg' />
        <Stat label='Glucose in urine' value={f.glucoseLost.toFixed(0)} unit='mg/min' tone={f.glucoseLost > 0 ? 'warn' : 'good'} /><Stat label='Protein in urine' value={f.protein.toFixed(1)} unit='mg/min' tone={f.protein > 0.2 ? 'warn' : 'good'} />
        <Stat label='Plasma filtered' value={sim.filtered.toFixed(1)} unit='L' /><Stat label='Urine collected' value={sim.urine.toFixed(0)} unit='mL' />
      </div>
      <Note>Net filtration pressure: {f.pgc.toFixed(0)} − 15 − 30 = {f.net.toFixed(0)} mmHg (glomerular − capsule − osmotic).</Note>
      <Section title='Urine flow (mL/min)'><div className='h-36'><ResponsiveContainer><LineChart data={rows(sim.history)} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='t' type='number' domain={['dataMin', 'dataMax']} unit=' min' {...axis} /><YAxis {...axis} /><Tooltip /><Line dataKey='flow' name='Urine flow' stroke='#b45309' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div></Section>
    </>
  )
}
export const Kidney: LabModule = {
  engine, Scene, Controls, Observe, camera: { home: [0, 0.1, 5.1], target: [0, -0.1, 0] },
  about: { aim: 'Follow filtered blood through a nephron and find what controls the amount and content of urine.', steps: ['Follow water and glucose through the proximal tubule.', 'Set ADH very low, then high. Compare urine flow and concentration.', 'Lower blood pressure step by step and find where filtration stops.', 'Raise glucose until it appears in the urine.', 'Add glomerular damage and look for protein.'],
    theory: ['Filtration depends on the balance of pressures across the glomerular wall.', 'Kidneys hold GFR steady between about 80 and 160 mmHg (autoregulation).', 'Glucose spills into urine once its transporters are saturated, above roughly 200 to 300 mg/dL.', 'One second here represents one minute.'] },
}
