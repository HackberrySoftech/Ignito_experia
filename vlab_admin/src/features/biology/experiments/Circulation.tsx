import { useMemo } from 'react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as engine from '@biology/engines/circulation.js'
import { axis, Choice, Note, Section, Slider, Stat } from '../components/ui'
import { BodyShell } from '../organs/BodyScene'
import { REGIONS } from '../organs/body'
import { useModel } from '../scene/assets'
import { DEOXY, OXY, Vessel } from '../scene/micro'
import { curveOf, Flow, Tag, Tube } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { bio, runtime } from '../store'
import type { V3 } from '../types'
import { Runner, useLive, useParams, type LabModule } from './run'

type VesselId = keyof typeof engine.VESSELS
const SHOW = ['brain', 'heart', 'lungs', 'kidneys', 'liver', 'small-intestine']
const mirror = (l: V3[]): V3[] => l.map(([x, y, z]) => [-x, y, z])
const ARM_OUT: V3[] = [[0.03, 0.56, 0.0], [0.13, 0.58, -0.02], [0.215, 0.5, -0.03], [0.31, 0.31, -0.03], [0.42, 0.11, 0.0]], ARM_IN: V3[] = [[0.43, 0.1, 0.012], [0.325, 0.3, -0.015], [0.225, 0.485, -0.012], [0.13, 0.56, 0.0], [-0.005, 0.53, 0.03]]
const LEG_OUT: V3[] = [[0.01, 0.21, -0.02], [0.06, 0.12, 0], [0.115, 0.0, 0.03], [0.135, -0.35, 0.0], [0.165, -0.78, -0.05]], LEG_IN: V3[] = [[0.18, -0.78, -0.045], [0.155, -0.35, 0.015], [0.135, 0.0, 0.035], [0.05, 0.13, 0.01], [-0.02, 0.22, -0.01]]
/** Each circuit is an artery path out and a vein path back, in body metres. `region` sets its flow. */
const CIRCUITS: { id: string; region: string; out: V3[]; back: V3[]; r: number; pulmonary?: boolean }[] = [
  { id: 'head', region: 'brain', r: 0.0055, out: [[0.025, 0.55, 0.01], [0.034, 0.63, 0.012], [0.036, 0.72, 0.01], [0.03, 0.82, 0.0]], back: [[-0.022, 0.83, -0.02], [-0.038, 0.72, 0.005], [-0.034, 0.63, 0.018], [-0.018, 0.53, 0.035]] },
  { id: 'armL', region: 'muscle', r: 0.005, out: ARM_OUT, back: ARM_IN }, { id: 'armR', region: 'muscle', r: 0.005, out: mirror(ARM_OUT), back: [...mirror(ARM_IN).slice(0, 4), [-0.02, 0.53, 0.03]] },
  { id: 'kidneyL', region: 'kidneys', r: 0.005, out: [[0.015, 0.34, -0.03], [0.04, 0.32, -0.028], [0.07, 0.31, -0.02]], back: [[0.07, 0.296, -0.016], [0.03, 0.3, -0.012], [-0.018, 0.31, -0.012]] }, { id: 'kidneyR', region: 'kidneys', r: 0.005, out: [[0.01, 0.33, -0.03], [-0.03, 0.31, -0.034], [-0.065, 0.3, -0.02]], back: [[-0.065, 0.287, -0.014], [-0.04, 0.292, -0.01], [-0.022, 0.3, -0.01]] },
  { id: 'gut', region: 'gut', r: 0.0055, out: [[0.012, 0.3, -0.02], [0.03, 0.27, 0.03], [0.02, 0.22, 0.06]], back: [[-0.0, 0.22, 0.065], [-0.02, 0.29, 0.05], [-0.05, 0.36, 0.035], [-0.02, 0.41, 0.01]] },
  { id: 'legL', region: 'muscle', r: 0.006, out: LEG_OUT, back: LEG_IN }, { id: 'legR', region: 'muscle', r: 0.006, out: [[0.0, 0.21, -0.02], ...mirror(LEG_OUT).slice(1)], back: [...mirror(LEG_IN).slice(0, 4), [-0.025, 0.22, -0.01]] },
  { id: 'lungL', region: 'lungs', r: 0.0065, pulmonary: true, out: [[0.02, 0.5, 0.05], [0.04, 0.535, 0.02], [0.09, 0.53, 0.0]], back: [[0.09, 0.48, -0.005], [0.05, 0.485, 0.0], [0.03, 0.48, 0.01]] }, { id: 'lungR', region: 'lungs', r: 0.0065, pulmonary: true, out: [[0.01, 0.5, 0.05], [-0.02, 0.535, 0.01], [-0.075, 0.53, 0.0]], back: [[-0.075, 0.48, -0.005], [-0.03, 0.485, 0.0], [0.01, 0.48, 0.01]] },
]
const AORTA: V3[] = [[0.02, 0.5, 0.035], [0.012, 0.565, 0.025], [0.026, 0.575, -0.01], [0.022, 0.5, -0.035], [0.014, 0.36, -0.035], [0.006, 0.2, -0.022]], CAVA: V3[] = [[-0.022, 0.2, -0.012], [-0.022, 0.36, -0.008], [-0.018, 0.44, 0.02]], SVC: V3[] = [[-0.018, 0.56, 0.025], [-0.016, 0.49, 0.035]]

function Organs() {
  const { scene } = useModel('body/male.glb')
  const list = useMemo(() => { scene.updateMatrixWorld(true); return SHOW.map((id) => ({ r: REGIONS.find((r) => r.id === id)!, m: scene.getObjectByName(`Region_${id}`) as THREE.Mesh })) }, [scene])
  const heart = useMemo(() => ({ current: null as THREE.Group | null }), [])
  const c = useMemo(() => new THREE.Box3().setFromObject(list[1].m).getCenter(new THREE.Vector3()), [list])
  useFrame(() => { const b = runtime.sim?.beat ?? 0; heart.current?.scale.setScalar(1 - 0.09 * (b < 0.35 ? Math.sin((b / 0.35) * Math.PI) : 0)) })
  return <>{list.map(({ r, m }) => { const mesh = <mesh geometry={m.geometry} matrix={r.id === 'heart' ? new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z).multiply(m.matrixWorld) : m.matrixWorld} matrixAutoUpdate={false} raycast={() => null} renderOrder={1}><meshStandardMaterial color={r.color} roughness={0.5} transparent={r.id !== 'heart'} opacity={r.id === 'heart' ? 1 : r.id === 'lungs' ? 0.22 : 0.5} depthWrite={r.id === 'heart'} /></mesh>
    return r.id === 'heart' ? <group key={r.id} position={c} ref={(g) => { heart.current = g }}>{mesh}</group> : <group key={r.id}>{mesh}</group> })}</>
}
function Scene() {
  const p = useParams(), { set } = useLive()
  const curves = useMemo(() => CIRCUITS.map((c) => curveOf([...c.out, ...c.back])), [])
  const cut = useMemo(() => CIRCUITS.map((c) => { const a = curveOf(c.out).getLength(); return a / (a + curveOf(c.back).getLength()) }), [])
  const inspect = (id: VesselId) => (e: ThreeEvent<MouseEvent>) => { if (e.delta > 4) return; e.stopPropagation(); set({ vessel: id }); bio().addLog(`${engine.VESSELS[id].name}: ${engine.VESSELS[id].text}`) }
  const speed = (lane: number) => {
    const s = runtime.sim
    if (!s) return 0
    const h = engine.haemodynamics(s.activity), c = CIRCUITS[lane], beat = 0.55 + 1.1 * Math.max(0, Math.sin(s.beat * Math.PI * 2))
    const f = h.flows.find((x) => x.id === c.region)
    const rel = c.pulmonary ? h.output / 5.5 : f ? (f.flow / f.rest) ** 0.6 : 1
    return ((0.2 * rel) / Math.max(0.25, curves[lane].getLength())) * beat
  }
  const seen = (_: number, t: number, lane: number) => { const a = t < cut[lane]; const oxy = CIRCUITS[lane].pulmonary ? !a : a; return p.show === 'both' || (p.show === 'oxygenated') === oxy }
  const v = p.vessel as VesselId | null
  return (
    <group>
      <Runner engine={engine} />
      <group position={[v ? -0.55 : 0, 0, 0]}>
        <BodyShell bones={false} strength={0.7}>
          <Organs />
          <group onClick={inspect('artery')}><Tube pts={AORTA} r={0.0105} color={OXY} opacity={0.5} />{CIRCUITS.map((c) => <Tube key={c.id} pts={c.out} r={c.r} color={c.pulmonary ? DEOXY : OXY} opacity={0.42} />)}</group>
          <group onClick={inspect('vein')}><Tube pts={CAVA} r={0.012} color={DEOXY} opacity={0.5} /><Tube pts={SVC} r={0.011} color={DEOXY} opacity={0.5} />{CIRCUITS.map((c) => <Tube key={c.id} pts={c.back} r={c.r * 1.25} color={c.pulmonary ? OXY : DEOXY} opacity={0.42} />)}</group>
          <Flow curves={curves} count={420} size={0.011} spread={0.0035} speed={speed} visible={seen} colorAt={(t, lane) => { const a = t < cut[lane]; return (CIRCUITS[lane].pulmonary ? !a : a) ? '#ff4a55' : '#8a6bff' }} />
        </BodyShell>
        <Pedestal y={-1.02} r={0.6} />
      </group>
      {v && <group position={[0.56, 0.15, 0.2]} scale={0.46}><Vessel kind={v} color={v === 'vein' ? DEOXY : OXY} speed={v === 'artery' ? 0.45 : v === 'vein' ? 0.18 : 0.07} /><Tag at={[0, 1.02, 0]} className='!text-sm'>{engine.VESSELS[v].name}, magnified</Tag></group>}
    </group>
  )
}
function Controls() {
  const { p, set } = useLive()
  const v = p.vessel as VesselId | null
  return (
    <>
      <Slider label='Physical activity' value={p.activity} min={0} max={1} step={0.05} onChange={(activity) => set({ activity })} format={(a) => (a === 0 ? 'Rest' : a < 0.35 ? 'Walking' : a < 0.7 ? 'Jogging' : a < 0.95 ? 'Running' : 'Maximal')} />
      <Choice label='Show blood' columns={3} value={p.show} options={[{ id: 'both', name: 'Both' }, { id: 'oxygenated', name: 'Oxygen-rich' }, { id: 'deoxygenated', name: 'Oxygen-poor' }]} onChange={(show) => set({ show })} />
      <Choice label='Inspect a vessel (or click one on the body)' columns={3} value={v} options={(Object.keys(engine.VESSELS) as VesselId[]).map((id) => ({ id, name: engine.VESSELS[id].name }))} onChange={(id) => { set({ vessel: id === v ? null : id }); if (id !== v) bio().addLog(`${engine.VESSELS[id].name}: ${engine.VESSELS[id].text}`) }} />
      {v && <><Note>{engine.VESSELS[v].text}</Note><div className='grid grid-cols-3 gap-1.5 text-center text-[11px] text-slate-600'>{[['Pressure', engine.VESSELS[v].pressure], ['Speed', engine.VESSELS[v].speed], ['O₂ saturation', engine.VESSELS[v].o2]].map(([a, b]) => <div key={a} className='rounded-md border border-slate-200 p-1.5'><p>{a}</p><p className='mt-0.5 font-semibold text-slate-900'>{b}</p></div>)}</div></>}
      <Note>No vessel GLBs were supplied for the body, so the vessels are drawn as simplified paths between the real organ positions.</Note>
    </>
  )
}
function Observe() {
  const { sim } = useLive()
  if (sim?.activity === undefined) return null
  const h = engine.haemodynamics(sim.activity)
  return (
    <>
      <div className='grid grid-cols-2 gap-2'><Stat label='Cardiac output' value={h.output.toFixed(1)} unit='L/min' /><Stat label='Heart rate' value={Math.round(h.hr)} unit='bpm' /><Stat label='Stroke volume' value={Math.round(h.sv)} unit='mL' /><Stat label='Mean pressure' value={Math.round(h.map)} unit='mmHg' /><Stat label='Oxygen used' value={h.vo2.toFixed(2)} unit='L/min' /><Stat label='Venous O₂ saturation' value={Math.round(h.venousSat)} unit='%' /></div>
      <Section title='Blood flow by organ (mL/min)'><div className='h-52'><ResponsiveContainer><BarChart data={h.flows.map((f) => ({ name: f.name, flow: Math.round(f.flow) }))} layout='vertical' margin={{ left: 18, right: 14, top: 0, bottom: 0 }}><XAxis type='number' {...axis} /><YAxis type='category' dataKey='name' width={84} {...axis} /><Tooltip formatter={(x) => [`${x} mL/min`, 'Flow']} /><Bar dataKey='flow' fill='#0f766e' radius={[0, 4, 4, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div></Section>
    </>
  )
}
export const Circulation: LabModule = {
  engine, Scene, Controls, Observe, camera: { home: [0, 0.15, 3.9], target: [0, 0, 0] },
  about: { aim: 'Follow blood through the pulmonary and systemic circuits and see how exercise redistributes it.', steps: ['Find the pulmonary circuit, where oxygen-poor blood leaves in an artery.', 'Show oxygen-rich blood only and trace it to the brain and legs.', 'Raise activity to maximal and compare the organ flows.', 'Click an artery and a vein and compare their walls.'],
    theory: ['Arteries carry blood away from the heart; veins carry it back.', 'In exercise, vessels in muscle widen while those of the gut and kidneys narrow.', 'Muscle extracts more oxygen during exercise, so venous saturation falls.'] },
}
