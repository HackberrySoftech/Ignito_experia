/** Guided organ examinations. The organ, its disease and the step that removes it come from the shared procedure data. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { findModule } from '@biology/data/modules.js'
import { EXAMINATIONS } from '@biology/data/operations.js'
import * as cardiac from '@biology/engines/cardiac.js'
import { Stat } from '../components/ui'
import { findDisease } from '../diseases/catalogue'
import { EcgStrip, Inside } from '../experiments/Heart'
import type { LabModule } from '../experiments/run'
import type { FieldConfig } from '../microscope/draw'
import { Eyepiece } from '../microscope/Eyepiece'
import { findOrgan } from '../organs/catalogue'
import { Vessel } from '../scene/micro'
import { OrganModel, type Dynamics } from '../scene/OrganModel'
import { DiseaseProps, Tube, v3 } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { bio, runtime } from '../store'
import type { DiseaseFx, Lesion, V3 } from '../types'
import { amount, ease, operation, OpField, stepsOf, useOp } from './run'

interface Config { disease: string | null; cured?: string | null; section?: string; mole?: string; rhythm?: { before: string; from: string; then: string; cured: string } }
export const isExamination = (id: string) => id in EXAMINATIONS
const heartNow = () => runtime.sim?.cardiac ?? null

/** A mark on the skin: the wound after the cut, then stitches. */
function SkinMark({ at, normal, cut, sewn }: { at: V3; normal: V3; cut: number; sewn: number }) {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3(normal).normalize()), [normal.join()])
  if (cut <= 0) return null
  return <group position={v3(at).addScaledVector(v3(normal).normalize(), 0.012)} quaternion={q}><mesh scale={[0.2 * cut, 0.075 * cut * (1 - 0.85 * sewn), 0.012]}><sphereGeometry args={[1, 32, 16]} /><meshStandardMaterial color='#7d1a20' roughness={0.35} /></mesh>{[-0.15, -0.075, 0, 0.075, 0.15].map((x, i) => sewn * 5 > i + 0.4 && <Tube key={x} pts={[[x, -0.07, -0.02], [x, -0.04, 0.03], [x + 0.008, 0.04, 0.03], [x + 0.008, 0.07, -0.02]]} r={0.007} color='#1b2a4a' segments={18} />)}</group>
}
const LIVER: FieldConfig = { kind: 'tissue', pattern: 'liver-fatty' }

export function examinationModule(id: string): LabModule {
  const config = (EXAMINATIONS as Record<string, Config>)[id], m = findModule(id)!, organ = findOrgan(m.organ)!, disease = findDisease(config.disease), targets = organ.structures.filter((s) => s.at).map((s) => ({ name: s.name, at: s.at!, normal: s.normal })), steps = stepsOf(id), a = (s?: string | null) => (s ? ease(amount(id, s)) : 0)
  const used = new Set(steps.map((s) => s.target)), rhythmNow = () => { const r = config.rhythm; return !r ? 'sinus' : amount(id, r.from) < 1 ? r.before : amount(id, r.cured) < 0.5 ? r.then : 'sinus' }

  function Scene() {
    const { sim, a: at, step } = useOp(id), dyn = useRef<Dynamics>({ beat: 0, atria: 0, breath: 0 }), lamp = useRef<THREE.PointLight>(null), flash = useRef<THREE.PointLight>(null)
    const sick = disease ? 0.9 * (1 - (config.cured ? at(config.cured) : 0)) : 0, active = sim.running && step ? targets.find((t) => t.name === step.target) : undefined, p = Math.round((sim.running ? sim.progress : 0) * 25) / 25, src = organ.source
    useFrame(({ clock }, dt) => {
      const s = runtime.sim, t = clock.elapsedTime
      if (organ.id === 'lungs') dyn.current.breath = 0.5 - 0.5 * Math.cos(t * 1.5)
      if (config.rhythm && s?.step !== undefined) {
        const c = (s.cardiac ??= cardiac.create()), rhythm = rhythmNow()
        if (bio().playing) cardiac.step(c, { ...cardiac.defaults, rhythm }, Math.min(dt, 0.05))
        dyn.current.beat = rhythm === 'vfib' ? 0.18 + 0.1 * Math.sin(t * 47) : c.contraction; dyn.current.atria = c.atrial
      }
      if (lamp.current) lamp.current.intensity = s?.running && step?.tool === 'endoscope' ? 5 : 0
      if (flash.current) { const q = s?.running && step?.tool === 'defibrillator' ? s.progress : 0; flash.current.intensity = q > 0.4 && q < 0.6 ? 45 : 0 }
    })
    // Working marks join the disease on the organ's own surface: contrast spreads, antiseptic stains, a biopsy leaves a small wound.
    const fx = useMemo<DiseaseFx>(() => {
      const extra: Lesion[] = []
      if (active && step?.tool === 'contrast') extra.push({ at: active.at, r: 0.12 + 0.75 * p, color: '#1f4e79', strength: 0.75, noise: 0.35 })
      if (active && step?.tool === 'antiseptic') extra.push({ at: active.at, r: 0.15 + 0.3 * p, color: '#c98b35', strength: 0.6, noise: 0.3 })
      if (active && step?.tool === 'stethoscope') extra.push({ at: active.at, r: 0.34, color: '#5eead4', strength: 0.4, noise: 0.1, pulse: 1 })
      if (id === 'liver-examination' && amount(id, 'biopsy') > 0.5) extra.push({ at: targets.find((t) => t.name === 'Right lobe')!.at, r: 0.07, color: '#5a0f14', strength: 1, bulge: -0.03, noise: 0.2 })
      if (config.mole && amount(id, config.mole) < 0.6) extra.push({ at: targets.find((t) => t.name === 'Epidermis')!.at, r: 0.13, color: '#3a1f14', strength: 1, bulge: 0.035, noise: 0.65 }, { at: v3(targets.find((t) => t.name === 'Epidermis')!.at).add(new THREE.Vector3(0.05, 0.03, 0)).toArray() as V3, r: 0.07, color: '#7a4a2c', strength: 1, noise: 0.8 })
      const base = disease?.fx.lesions?.map((l) => ({ ...l, strength: (l.strength ?? 0.85) * (sick / 0.9) })) ?? []
      return { ...disease?.fx, props: undefined, lesions: [...extra, ...base].slice(0, 6), tint: disease?.fx.tint && { ...disease.fx.tint, amount: disease.fx.tint.amount * (sick / 0.9) }, swell: (disease?.fx.swell ?? 0) * (sick / 0.9), bump: (disease?.fx.bump ?? 0) * (sick / 0.9), opacity: disease?.fx.opacity }
    }, [active?.name, step?.id, p, sick, sim.step])
    // The chambers stay open until the next step begins.
    const k = config.section ? steps.findIndex((s) => s.id === config.section) : -1, inside = k < 0 || sim.step < k || sim.step > k + 1 ? 0 : sim.step === k ? at(config.section!) : sim.running ? Math.max(0, 1 - sim.progress * 4) : 1, open = config.cured === 'stent' ? at('stent') : 0, epi = targets.find((t) => t.name === 'Epidermis')
    return (
      <group>
        {src.type === 'micro' ? <Vessel kind='artery' plaque={0.8 * (1 - 0.92 * open)} stent={open} speed={0.12 + 0.24 * open} color={step?.tool === 'contrast' && sim.running ? '#1f4e79' : undefined} /> : src.type === 'glb' && <OrganModel source={src} fx={fx} severity={1} dynamics={dyn} opacity={1 - 0.75 * inside} />}
        {inside > 0.3 && <Inside sim={heartNow} marks={false} />}
        {disease && src.type !== 'micro' && <DiseaseProps list={disease.fx.props} severity={sick} />}
        {config.mole && epi && <SkinMark at={epi.at} normal={epi.normal ?? [0, 0, 1]} cut={at(config.mole)} sewn={at('close')} />}
        <pointLight ref={lamp} position={active ? v3(active.at).multiplyScalar(1.35) : [0, 0, 2]} color='#fff4d0' intensity={0} distance={3} /><pointLight ref={flash} position={[0.5, 0, 1.6]} color='#cfe8ff' intensity={0} />
        <OpField op={id} targets={targets.filter((t) => used.has(t.name) || targets.length <= 5)} fill={(s, q) => (s.tool === 'contrast' ? 0.9 * (1 - q) : s.tool === 'syringe' ? 0.3 * q : undefined)} />
        <Pedestal />
      </group>
    )
  }
  function Monitor() {
    const { sim } = useOp(id), rhythm = rhythmNow() as keyof typeof cardiac.RHYTHMS
    if (config.rhythm && amount(id, 'ecg') > 0.4 && sim.step !== undefined) return <div className='w-64 rounded-lg border border-slate-200 bg-white/95 p-2 shadow-sm'><p className={`mb-1 text-[11px] font-semibold ${rhythm === 'vfib' ? 'text-rose-700' : 'text-slate-800'}`}>ECG: {cardiac.RHYTHMS[rhythm].name}</p><EcgStrip height={64} get={() => heartNow()?.ecg} /></div>
    if (id === 'liver-examination' && amount(id, 'microscope') > 0.2) return <div className='w-56 p-3'><Eyepiece config={LIVER} models={() => undefined} x={40} y={60} um={260} label='Fatty liver tissue under the microscope' /></div>
    return null
  }
  function Readings() {
    const { a: at } = useOp(id)
    if (id === 'vessel-examination') { const o = Math.round((1 - 0.75 * (1 - 0.92 * at('stent'))) * 100); return <div className='grid grid-cols-2 gap-2'><Stat label='Open width' value={o} unit='%' tone={o < 50 ? 'bad' : 'good'} /><Stat label='Relative flow' value={Math.max(1, Math.round((o / 100) ** 4 * 100))} unit='%' /></div> }
    if (config.rhythm) { const r = rhythmNow(); return <div className='grid grid-cols-2 gap-2'><Stat label='Rhythm' value={r === 'vfib' ? 'Fibrillation' : 'Sinus'} tone={r === 'vfib' ? 'bad' : 'good'} /><Stat label='Heart rate' value={r === 'vfib' ? 'none' : 72} /></div> }
    if (!disease?.signs.length) return null
    const left = config.cured ? 1 - a(config.cured) : 1
    return <div className='grid grid-cols-2 gap-2'>{disease.signs.slice(0, 2).map(([n, x, y, u, d = 0]) => <Stat key={n} label={n} value={(x + (y - x) * 0.9 * left).toFixed(d)} unit={u} />)}</div>
  }
  return operation(id, ['scalpel', 'forceps', 'endoscope', 'contrast'], { aim: m.summary, steps: steps.map((s) => s.title), theory: [organ.fn, ...organ.facts.slice(0, 2), 'Educational simulation only. It does not teach clinical technique.'] }, Scene, { Readings, Monitor, camera: { home: [0, 0.3, 5.2], target: [0, 0, 0] } })
}
