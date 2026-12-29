import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as THREE from 'three'
import * as engine from '@biology/engines/respiratory.js'
import { axis, rows, Choice, Note, Section, Slider, Stat } from '../components/ui'
import { findDisease } from '../diseases/catalogue'
import { findOrgan } from '../organs/catalogue'
import { Alveolus } from '../scene/micro'
import { OrganModel, type Dynamics } from '../scene/OrganModel'
import { curveOf, DiseaseProps, Flow, Marker, Tag } from '../scene/parts'
import { bio, runtime, useBio } from '../store'
import type { DiseaseFx } from '../types'
import { Runner, useLive, useParams, type LabModule } from './run'

type Condition = keyof typeof engine.CONDITIONS
const SOURCE = { type: 'glb' as const, file: 'lungs.glb' }
const DISEASE: Record<string, string> = { asthma: 'asthma', copd: 'copd', pneumonia: 'pneumonia', tuberculosis: 'tuberculosis', fibrosis: 'pulmonary-fibrosis' }
const plain: DiseaseFx = {}
const lungs = findOrgan('lungs')!
const AIR = [
  curveOf([[0, 1.35, 0.1], [0, 0.9, 0.05], [0, 0.35, 0.02], [-0.12, 0.13, 0.03], [-0.4, 0.2, 0.05], [-0.5, 0.45, 0.05]]), curveOf([[0, 1.35, 0.1], [0, 0.9, 0.05], [0, 0.35, 0.02], [-0.14, 0.12, 0.03], [-0.42, -0.15, 0.05], [-0.62, -0.6, 0.05]]),
  curveOf([[0, 1.35, 0.1], [0, 0.9, 0.05], [0, 0.35, 0.02], [0.12, 0.13, 0.03], [0.4, 0.2, 0.05], [0.48, 0.45, 0.05]]), curveOf([[0, 1.35, 0.1], [0, 0.9, 0.05], [0, 0.35, 0.02], [0.14, 0.12, 0.03], [0.42, -0.15, 0.05], [0.65, -0.6, 0.05]]),
]
function Diaphragm() {
  const ref = useRef<THREE.Mesh>(null)
  const g = useMemo(() => { const s = new THREE.SphereGeometry(1, 56, 20, 0, Math.PI * 2, 0, Math.PI / 2.1); s.scale(1.02, 0.42, 0.66); return s }, [])
  useFrame(() => { const v = runtime.sim?.volume ?? 0; if (ref.current) { ref.current.scale.y = Math.max(0.35, 1 - v * 0.75); ref.current.position.y = -1.27 - v * 0.05 } })
  return <mesh ref={ref} geometry={g} position={[0, -1.27, 0]}><meshStandardMaterial color='#a8443f' roughness={0.6} side={THREE.DoubleSide} /></mesh>
}
const GAS_IN = [curveOf([[0.1, -0.15, 0.4], [0.06, 0.1, 0.52]]), curveOf([[-0.24, -0.28, 0.3], [-0.3, -0.05, 0.52]]), curveOf([[0.1, -0.15, 0.42], [0.12, -0.42, 0.62]]), curveOf([[0, 0.25, 0.12], [0, 0.45, 0.35]])]
const GAS_OUT = GAS_IN.map((c) => curveOf([c.getPoint(1).add(new THREE.Vector3(0.06, 0, 0)).toArray(), c.getPoint(0).add(new THREE.Vector3(0.08, 0.04, 0)).toArray()]))
function Scene() {
  const p = useParams(), { sim } = useLive(), dyn = useRef<Dynamics>({ beat: 0, atria: 0, breath: 0 }), breath = useRef(0.4), { labels, structure, set } = useBio()
  const disease = findDisease(DISEASE[p.condition])
  useFrame(() => { const v = runtime.sim?.volume ?? 0; dyn.current.breath = v / 0.75; breath.current = Math.min(1.3, v / 0.6) })
  if (sim?.palv === undefined) return null
  const alveolar = p.view === 'alveolus', chosen = lungs.structures.find((s) => s.name === structure)
  return (
    <group>
      <Runner engine={engine} />
      {alveolar ? (
        <group position={[0, 0.05, 0]} scale={1.08}>
          <Alveolus breath={breath} fluid={p.condition === 'pneumonia' ? 0.8 : 0} merge={p.condition === 'copd' ? 0.9 : 0} thick={p.condition === 'fibrosis' ? 0.9 : p.condition === 'tuberculosis' ? 0.4 : 0} saturation={sim.spo2 / 100} />
          <Flow curves={GAS_IN} count={44} size={0.035} spread={0.05} shape='dot' speed={() => 0.5 * Math.min(1.2, sim.palv / 100)} colorAt={() => '#67e8f9'} />
          <Flow curves={GAS_OUT} count={34} size={0.035} spread={0.05} shape='dot' speed={() => 0.45} colorAt={() => '#fb923c'} />
          <Tag at={[1.0, 0.72, 0.2]}><span className='text-cyan-300'>●</span> O₂ into blood</Tag><Tag at={[1.0, 0.56, 0.2]}><span className='text-orange-400'>●</span> CO₂ out to air</Tag><Tag at={[-1.05, -0.02, 0.35]}>Blood in</Tag><Tag at={[1.12, -0.05, 0.2]}>Blood out</Tag>
        </group>
      ) : (
        <group>
          <OrganModel source={SOURCE} fx={disease?.fx ?? plain} severity={disease ? 0.8 : 0} dynamics={dyn} opacity={0.62} focus={chosen?.at ? { at: chosen.at, r: 0.22 } : null} />
          {disease && <DiseaseProps list={disease.fx.props} severity={0.8} />}
          <Diaphragm />
          <Flow curves={AIR} count={90} size={0.032} spread={0.045} shape='dot' speed={() => (runtime.sim?.flow ?? 0) * 0.7} colorAt={() => ((runtime.sim?.flow ?? 0) >= 0 ? '#67e8f9' : '#fdba74')} />
          {labels && lungs.structures.map((s) => s.at && <Marker key={s.name} at={s.at} normal={s.normal} label={s.name} active={structure === s.name} onClick={() => { set({ structure: s.name }); bio().addLog(`${s.name}: ${s.text}`) }} />)}
          <Tag at={[0, -1.02, 0.66]}>Diaphragm</Tag>
        </group>
      )}
    </group>
  )
}
function Controls() {
  const { p, set } = useLive()
  return (
    <>
      <Choice label='View' value={p.view} options={[{ id: 'lungs', name: 'Lungs & diaphragm' }, { id: 'alveolus', name: 'Alveoli, magnified' }]} onChange={(view) => { set({ view }); bio().look({ preset: 'reset' }) }} />
      <Choice label='Lung condition' value={p.condition} options={(Object.keys(engine.CONDITIONS) as Condition[]).map((id) => ({ id, name: engine.CONDITIONS[id].name }))} onChange={(condition: Condition) => { set({ condition }); bio().addLog(`Condition: ${engine.CONDITIONS[condition].name}`, condition === 'normal' ? 'info' : 'warn') }} />
      <Note>{engine.CONDITIONS[p.condition as Condition].note}</Note>
      <Slider label='Breathing rate' value={p.rate} min={6} max={36} onChange={(rate) => set({ rate })} format={(v) => `${v} /min`} />
      <Slider label='Effort of the diaphragm' value={p.effort} min={2} max={14} step={0.5} onChange={(effort) => set({ effort })} format={(v) => `${v} cmH₂O`} />
      <Slider label='Oxygen in inhaled air' value={p.fio2} min={15} max={100} onChange={(fio2) => set({ fio2 })} format={(v) => `${v} %`} />
    </>
  )
}
function Observe() {
  const { sim, p } = useLive()
  if (sim?.palv === undefined) return null
  return (
    <>
      <div className='grid grid-cols-2 gap-2'>
        <Stat label='Oxygen saturation' value={sim.spo2.toFixed(0)} unit='%' tone={sim.spo2 < 90 ? 'bad' : sim.spo2 < 94 ? 'warn' : 'good'} /><Stat label='Arterial O₂' value={sim.pao2.toFixed(0)} unit='mmHg' />
        <Stat label='Arterial CO₂' value={sim.paco2.toFixed(0)} unit='mmHg' tone={sim.paco2 > 48 || sim.paco2 < 33 ? 'warn' : 'good'} /><Stat label='Tidal volume' value={(sim.tv * 1000).toFixed(0)} unit='mL' />
        <Stat label='Minute ventilation' value={(sim.tv * p.rate).toFixed(1)} unit='L/min' /><Stat label='Air trapped' value={(sim.trapped * 1000).toFixed(0)} unit='mL' tone={sim.trapped > 0.03 ? 'warn' : 'good'} />
      </div>
      <Section title='Lung volume above rest'>
        <div className='h-40'><ResponsiveContainer><LineChart data={rows(sim.history)} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='t' type='number' domain={['dataMin', 'dataMax']} tickFormatter={(v) => Number(v).toFixed(0)} unit=' s' {...axis} /><YAxis domain={[0, (m: number) => Math.max(0.8, Math.ceil(m * 5) / 5)]} unit=' L' {...axis} /><Tooltip formatter={(v) => [`${v} L`, 'Volume']} labelFormatter={(t) => `${t} s`} /><Line dataKey='volume' stroke='#0f766e' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
      </Section>
    </>
  )
}
export const Lungs: LabModule = {
  engine, Scene, Controls, Observe, camera: { home: [0, 0.15, 5.6], target: [0, -0.08, 0] },
  about: { aim: 'Show how breathing mechanics set gas exchange, and how lung disease disturbs it.', steps: ['Watch the diaphragm flatten as the lungs fill.', 'Open the alveoli view and follow O₂ and CO₂.', 'Slow the breathing rate and watch arterial CO₂ rise.', 'Choose asthma, then raise the rate and look for trapped air.', 'Give 100 % oxygen in pneumonia and in fibrosis. Compare the results.'],
    theory: ['Inhalation: the diaphragm contracts and moves down, pressure falls and air flows in.', 'Gases diffuse from high to low partial pressure across a membrane under 1 µm thick.', 'Shunted blood never meets air, so extra oxygen helps little in pneumonia.'] },
}
