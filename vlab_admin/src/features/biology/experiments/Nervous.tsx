import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as THREE from 'three'
import * as engine from '@biology/engines/neuron.js'
import { axis, rows, Button, Choice, Note, Section, Slider, Stat } from '../components/ui'
import { findOrgan } from '../organs/catalogue'
import { Neuron } from '../scene/micro'
import { OrganModel } from '../scene/OrganModel'
import { curveOf, Flow, lumpy, Marker, seeded, Tag, Tube, useGeometry } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { bio, runtime, useBio } from '../store'
import type { DiseaseFx, V3 } from '../types'
import { Runner, useLive, useParams, type LabModule } from './run'

const SOURCE = { type: 'glb' as const, file: 'brain.glb' }, brain = findOrgan('brain')!
const LOBES: { id: string; color: string; at: V3; r: number }[] = [
  { id: 'Frontal lobe', color: '#3b82f6', at: [-0.62, 0.32, 0.35], r: 0.72 }, { id: 'Parietal lobe', color: '#f59e0b', at: [0.42, 0.62, 0.3], r: 0.56 }, { id: 'Temporal lobe', color: '#22c55e', at: [0.3, -0.12, 0.68], r: 0.46 },
  { id: 'Occipital lobe', color: '#e0457b', at: [0.98, 0.02, 0.05], r: 0.46 }, { id: 'Cerebellum', color: '#a855f7', at: [0.55, -0.55, 0.25], r: 0.42 }, { id: 'Brainstem', color: '#14b8a6', at: [0.24, -0.72, 0.08], r: 0.24 },
]
const LOBE_FX: DiseaseFx = { lesions: LOBES.map((l) => ({ at: l.at, r: l.r, color: l.color, strength: 0.62, noise: 0.15 })) }
function fire() {
  const p = bio().run!.params, before = runtime.sim.spikes
  engine.stimulate(runtime.sim)
  bio().addLog(`Stimulus of ${p.stimulus} µA/cm² delivered`)
  setTimeout(() => { if (runtime.sim?.spikes === before) bio().addLog(p.drug === 'ttx' ? 'No action potential: sodium channels are blocked.' : 'Below threshold: no action potential. The response is all or nothing.', 'warn'); else bio().addLog('Threshold reached: an action potential travels along the axon.', 'good') }, 1100)
}
const NET: V3[] = [[-0.7, 0.55, 0.2], [-0.35, 0.25, 0.6], [0, 0.5, 0.5], [0.4, 0.3, 0.45], [0.3, -0.1, 0.5], [0.75, 0.1, 0.1], [0.5, 0.6, 0.1], [-0.55, 0.15, 0.35], [0.1, 0.1, 0.2], [0.5, -0.45, 0.15], [0.22, -0.6, 0.05]]
function Network() {
  const curves = useMemo(() => { const r = seeded(6), out: THREE.CatmullRomCurve3[] = []; for (let i = 0; i < NET.length; i++) for (let j = i + 1; j < NET.length; j++) { const a = NET[i], b = NET[j]; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.66) out.push(curveOf([a, [(a[0] + b[0]) / 2 + (r() - 0.5) * 0.15, (a[1] + b[1]) / 2 + (r() - 0.5) * 0.15, (a[2] + b[2]) / 2], b])) } return out }, [])
  return <group>{NET.map((p, i) => <mesh key={i} position={p}><sphereGeometry args={[0.03, 16, 12]} /><meshStandardMaterial color='#c4b5fd' emissive='#a78bfa' emissiveIntensity={0.9} /></mesh>)}{curves.map((c, i) => <Tube key={i} pts={c.getPoints(6).map((v) => v.toArray() as V3)} r={0.007} color='#c4b5fd' emissive='#8b5cf6' segments={20} />)}<Flow curves={curves} count={60} size={0.03} spread={0} shape='dot' speed={() => 0.7} colorAt={() => '#fff27a'} /></group>
}
const RELEASE = Array.from({ length: 14 }, (_, i) => { const r = seeded(i + 40), x = -0.42 + r() * 0.84; return curveOf([[x, 0.12, r() * 0.4 - 0.2], [x + (r() - 0.5) * 0.15, -0.05, r() * 0.4 - 0.2], [x + (r() - 0.5) * 0.2, -0.2, r() * 0.4 - 0.2]]) })
const smooth = (p: number[][]) => new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40).map((q) => q.setX(Math.max(0, q.x)))
function Synapse() {
  const bulb = useGeometry(() => { const g = new THREE.LatheGeometry(smooth([[0, 0.14], [0.4, 0.15], [0.56, 0.24], [0.58, 0.42], [0.42, 0.64], [0.2, 0.78], [0.14, 1.0], [0.13, 1.4]]), 48); return g }, [])
  const post = useGeometry(() => { const g = new THREE.LatheGeometry(smooth([[0, -0.2], [0.5, -0.22], [0.72, -0.34], [0.8, -0.6], [0.7, -0.95], [0.5, -1.15]]), 48); return g }, [])
  const vesicles = useMemo(() => { const r = seeded(15); return Array.from({ length: 22 }, () => { const a = r() * 6.28, q = r() * 0.42; return [Math.cos(a) * q, 0.24 + r() * 0.34, Math.sin(a) * q] as V3 }) }, [])
  const ves = useRef<THREE.Group>(null), rec = useRef<THREE.Group>(null), spark = useRef<THREE.Mesh>(null), sac = useGeometry(() => lumpy(0.045, 0.05, 2, 2), [])
  useFrame(() => {
    const s = runtime.sim, f = s?.release ?? 0
    ves.current?.children.forEach((c, i) => { const v = vesicles[i]; c.position.set(v[0], i % 2 ? v[1] : v[1] + (0.17 - v[1]) * Math.min(1, Math.sin(f * Math.PI) * 1.3), v[2]) })
    rec.current?.children.forEach((c) => { ((c.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = (s?.epsp ?? 0) * 1.5 })
    const im = s?.impulses?.at(0)
    if (spark.current) { spark.current.visible = im !== undefined && im > 0.6; spark.current.position.y = 1.4 - ((im ?? 0) - 0.6) * 2.4 }
  })
  return (
    <group position={[0, -0.05, 0]}>
      <mesh geometry={bulb} renderOrder={3}><meshPhysicalMaterial color='#9d94ea' transparent opacity={0.36} depthWrite={false} side={THREE.DoubleSide} roughness={0.2} /></mesh>
      <mesh geometry={post} renderOrder={3}><meshPhysicalMaterial color='#e79a86' transparent opacity={0.55} side={THREE.DoubleSide} roughness={0.3} /></mesh>
      <group ref={ves}>{vesicles.map((v, i) => <mesh key={i} geometry={sac} position={v}><meshStandardMaterial color='#f0a24a' /></mesh>)}</group>
      <group ref={rec}>{Array.from({ length: 9 }, (_, i) => <group key={i} position={[-0.44 + i * 0.11, -0.21, 0.1 * ((i % 3) - 1)]}><mesh><cylinderGeometry args={[0.03, 0.022, 0.09, 14]} /><meshStandardMaterial color='#3fb58c' emissive='#5eead4' emissiveIntensity={0} /></mesh></group>)}</group>
      <Flow curves={RELEASE} count={90} size={0.026} spread={0.02} shape='dot' speed={() => 1.1} colorAt={() => '#ffcf6b'} visible={(i) => i < 90 * Math.min(1, (runtime.sim?.release ?? 0) * 1.6)} />
      <mesh ref={spark} visible={false}><sphereGeometry args={[0.13, 20, 16]} /><meshBasicMaterial color='#f59e0b' transparent opacity={0.75} depthWrite={false} /></mesh>
      <Tag at={[0.98, 0.42, 0]}>Synaptic vesicles</Tag><Tag at={[0.98, -0.03, 0]}>Synaptic cleft</Tag><Tag at={[1.05, -0.3, 0]}>Receptors</Tag>
    </group>
  )
}
function Scene() {
  const p = useParams(), impulses = useRef<number[]>([]), release = useRef(0), { structure, labels, set } = useBio()
  useFrame(() => { impulses.current = runtime.sim?.impulses ?? []; release.current = runtime.sim?.release ?? 0 })
  const at = brain.structures.find((s) => s.name === structure)
  return (
    <group>
      <Runner engine={engine} />
      {p.view === 'neuron' && <group scale={1.25} position={[0, 0.05, 0]}><Neuron impulses={impulses} release={release} myelin={p.myelin} />
        <Tube pts={[[-1.12, 0.62, 0], [-0.95, 0.42, 0], [-0.76, 0.12, 0.05]]} r={0.012} color='#d5dde3' /><Tag at={[-1.12, 0.72, 0]}>Stimulating electrode</Tag></group>}
      {p.view === 'synapse' && <Synapse />}
      {(p.view === 'lobes' || p.view === 'network') && <><OrganModel source={SOURCE} fx={LOBE_FX} severity={p.view === 'lobes' ? 1 : 0} opacity={p.view === 'network' ? 0.28 : 1} focus={p.view === 'lobes' && at?.at ? { at: at.at, r: 0.26 } : null} />{p.view === 'network' && <Network />}
        {labels && p.view === 'lobes' && brain.structures.map((s) => s.at && <Marker key={s.name} at={s.at} normal={s.normal} label={s.name} active={structure === s.name} onClick={() => { set({ structure: s.name }); bio().addLog(`${s.name}: ${s.text}`) }} />)}<Pedestal /></>}
    </group>
  )
}
function Controls() {
  const { p, set } = useLive(), structure = useBio((s) => s.structure), wire = p.view === 'neuron' || p.view === 'synapse', chosen = brain.structures.find((s) => s.name === structure)
  return (
    <>
      <Choice label='View' value={p.view} options={[{ id: 'lobes', name: 'Brain lobes' }, { id: 'network', name: 'Neuron network' }, { id: 'neuron', name: 'One neuron' }, { id: 'synapse', name: 'Synapse' }]} onChange={(view) => { set({ view }); bio().look({ preset: 'reset' }) }} />
      {p.view === 'lobes' && <><Choice label='Regions' value={structure} options={brain.structures.map((s) => ({ id: s.name, name: s.name }))} onChange={(name) => { const s = brain.structures.find((x) => x.name === name)!; useBio.setState({ structure: name }); if (s.at) bio().look({ focus: s.at }); bio().addLog(`${name}: ${s.text}`) }} />{chosen && <Note><strong>{chosen.name}.</strong> {chosen.text}</Note>}</>}
      {p.view === 'network' && <Note>Pulses run between brain regions along bundles of axons. The paths are drawn to show the idea, not real tracts.</Note>}
      {wire && <>
        <Slider label='Stimulus strength' value={p.stimulus} min={0} max={30} onChange={(stimulus) => set({ stimulus })} format={(v) => `${v} µA/cm²`} />
        <div className='grid grid-cols-2 gap-2'><Button onClick={fire}>Stimulate once</Button><Button tone='plain' onClick={() => set({ continuous: !p.continuous })}>{p.continuous ? 'Stop train' : 'Stimulate steadily'}</Button></div>
        <Choice label='Axon' value={p.myelin ? 'yes' : 'no'} options={[{ id: 'yes', name: 'Myelinated' }, { id: 'no', name: 'Unmyelinated' }]} onChange={(m) => set({ myelin: m === 'yes' })} />
        <Choice label='Channel blocker' columns={1} value={p.drug} options={(Object.keys(engine.DRUGS) as (keyof typeof engine.DRUGS)[]).map((id) => ({ id, name: engine.DRUGS[id].name }))} onChange={(drug: keyof typeof engine.DRUGS) => { set({ drug }); if (engine.DRUGS[drug].note) bio().addLog(engine.DRUGS[drug].note, 'warn') }} />
      </>}
    </>
  )
}
function Observe() {
  const { p, sim } = useLive()
  if (sim?.v === undefined) return null
  return (
    <>
      <div className='grid grid-cols-2 gap-2'><Stat label='Membrane potential' value={sim.v.toFixed(0)} unit='mV' /><Stat label='Action potentials' value={sim.spikes} /><Stat label='Conduction speed' value={engine.conductionVelocity(p.myelin)} unit='m/s' /><Stat label='Transmitter release' value={Math.round(sim.release * 100)} unit='%' /></div>
      <Section title='Membrane potential (mV)'><div className='h-44'><ResponsiveContainer><LineChart data={rows(sim.history)} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='t' type='number' domain={['dataMin', 'dataMax']} tickFormatter={(v) => Number(v).toFixed(0)} unit=' ms' {...axis} /><YAxis domain={[-90, 60]} ticks={[-90, -55, 0, 50]} {...axis} /><ReferenceLine y={-55} stroke='#e11d48' strokeDasharray='4 4' /><Tooltip formatter={(v) => [`${v} mV`, 'Potential']} labelFormatter={(t) => `${t} ms`} /><Line dataKey='v' stroke='#0f766e' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div><p className='text-[11px] text-slate-500'>Dashed line: approximate threshold (−55 mV).</p></Section>
      <Section title='Open channels'><div className='space-y-1.5 text-xs text-slate-600'>{[['Na⁺ channels', sim.m ** 3 * sim.h, '#d97706'], ['K⁺ channels', sim.n ** 4, '#0f766e']].map(([n, v, c]) => <div key={String(n)} className='flex items-center gap-2'><span className='w-20'>{n}</span><span className='h-2 flex-1 overflow-hidden rounded bg-slate-100'><span className='block h-full' style={{ width: `${Math.min(100, Number(v) * 260)}%`, background: String(c) }} /></span></div>)}</div></Section>
    </>
  )
}
export const Nervous: LabModule = {
  engine, Scene, Controls, Observe, camera: { home: [0, 0.25, 4.9], target: [0, 0, 0] },
  about: { aim: 'Locate the lobes of the brain and find out how a neuron fires and passes a signal on.', steps: ['Name each brain region and its function.', 'Open One neuron and stimulate it at 2, then at 12 µA/cm².', 'Remove the myelin and compare the speed.', 'Open Synapse, stimulate, and follow the transmitter.', 'Block sodium channels and stimulate again.'],
    theory: ['At rest the inside of a neuron is about −65 mV.', 'Sodium entry causes the upstroke; potassium exit restores the resting potential.', 'An action potential is all or nothing.', 'The membrane follows the Hodgkin–Huxley equations. One second here is 4 ms.'] },
}
