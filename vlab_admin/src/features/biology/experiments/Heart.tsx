import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import * as engine from '@biology/engines/cardiac.js'
import { Button, Choice, Note, Section, Slider, Stat } from '../components/ui'
import { findOrgan } from '../organs/catalogue'
import { DEOXY, OXY, Valve } from '../scene/micro'
import { OrganModel, type Dynamics } from '../scene/OrganModel'
import { curveOf, Flow, Marker } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { ToolField } from '../scene/tools'
import { bio, runtime, useBio } from '../store'
import type { V3 } from '../types'
import { Runner, useLive, useParams, type LabModule } from './run'

const SOURCE = { type: 'glb' as const, file: 'heart.glb' }
const heart = findOrgan('heart')!
type Rhythm = keyof typeof engine.RHYTHMS

const CHAMBERS: { name: string; at: V3; size: V3; color: string; atrium: boolean; text: string }[] = [
  { name: 'Right atrium', at: [-0.35, 0.12, 0.16], size: [0.22, 0.25, 0.22], color: DEOXY, atrium: true, text: 'Collects deoxygenated blood from the venae cavae.' },
  { name: 'Right ventricle', at: [-0.06, -0.3, 0.26], size: [0.27, 0.36, 0.2], color: DEOXY, atrium: false, text: 'Pumps to the lungs at about 25 mmHg.' },
  { name: 'Left atrium', at: [0.22, 0.18, -0.2], size: [0.24, 0.21, 0.2], color: OXY, atrium: true, text: 'Collects oxygenated blood from the pulmonary veins.' },
  { name: 'Left ventricle', at: [0.3, -0.42, 0], size: [0.24, 0.42, 0.24], color: OXY, atrium: false, text: 'Pumps to the body at about 120 mmHg.' },
]
const VALVES: { name: string; at: V3; dir: V3; av: boolean; text: string }[] = [
  { name: 'Tricuspid valve', at: [-0.22, -0.06, 0.22], dir: [0.4, -1, 0.1], av: true, text: 'Between right atrium and right ventricle.' },
  { name: 'Mitral valve', at: [0.26, -0.03, -0.1], dir: [0.1, -1, 0.3], av: true, text: 'Between left atrium and left ventricle.' },
  { name: 'Pulmonary valve', at: [0.14, 0.17, 0.32], dir: [0.35, 1, -0.2], av: false, text: 'Exit from the right ventricle.' },
  { name: 'Aortic valve', at: [0.05, 0.2, 0.06], dir: [-0.1, 1, 0], av: false, text: 'Exit from the left ventricle.' },
]
const RIGHT = curveOf([[-0.23, 1.02, 0.28], [-0.3, 0.55, 0.24], [-0.35, 0.14, 0.18], [-0.22, -0.06, 0.22], [-0.08, -0.5, 0.28], [0.08, -0.15, 0.32], [0.14, 0.17, 0.32], [0.27, 0.42, 0.1], [0.62, 0.52, 0.06]])
const LEFT = curveOf([[0.7, 0.26, -0.5], [0.3, 0.2, -0.24], [0.26, -0.03, -0.1], [0.32, -0.65, 0.05], [0.16, -0.12, 0.05], [0.05, 0.2, 0.06], [0.06, 0.6, 0.12], [0.16, 0.86, -0.02], [0.22, 0.62, -0.42], [0.2, 0.2, -0.6]])

export function Inside({ sim = () => runtime.sim, marks = true }: { sim?: () => any; marks?: boolean }) {
  const chambers = useRef<THREE.Group>(null), av = useRef(1), out = useRef(0)
  const structure = useBio((s) => s.structure), set = useBio((s) => s.set), labels = useBio((s) => s.labels)
  useFrame(() => {
    const s = sim()
    if (!s) return
    chambers.current?.children.forEach((c, i) => { const q = CHAMBERS[i], k = 1 - (q.atrium ? 0.16 * s.atrial : 0.3 * s.contraction); c.scale.set(q.size[0] * k, q.size[1] * (0.35 + 0.65 * k), q.size[2] * k) })
    out.current = s.contraction
    av.current = 1 - Math.min(1, s.contraction * 3)
  })
  const speed = () => { const s = sim() ?? runtime.sim, co = engine.cardiacOutput(s); return co < 0.1 ? 0 : (co / 5) * (0.05 + 0.32 * s.contraction) }
  return (
    <group>
      <group ref={chambers}>{CHAMBERS.map((c) => <mesh key={c.name} position={c.at} scale={c.size} renderOrder={1}><sphereGeometry args={[1, 36, 26]} /><meshPhysicalMaterial color={c.color} transparent opacity={structure === c.name ? 0.62 : 0.34} roughness={0.25} depthWrite={false} emissive={c.color} emissiveIntensity={structure === c.name ? 0.5 : 0.1} /></mesh>)}</group>
      {VALVES.map((v) => <group key={v.name} position={v.at} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...v.dir).normalize())} scale={0.12}><Valve open={v.av ? av : out} /></group>)}
      <Flow curves={[RIGHT, LEFT]} count={150} size={0.05} spread={0.06} speed={speed} colorAt={(_, lane) => (lane ? OXY : DEOXY)} />
      {marks && labels && [...CHAMBERS, ...VALVES].map((c) => <Marker key={c.name} at={c.at} label={c.name} active={structure === c.name} onClick={() => { set({ structure: c.name }); bio().addLog(`${c.name}: ${c.text}`) }} />)}
    </group>
  )
}

/** Two short tones at valve closure. Created only after the student switches sound on. */
function useHeartSound(on: boolean) {
  const ctx = useRef<AudioContext | null>(null), was = useRef({ s: 0, closed: true })
  useEffect(() => { if (on) ctx.current ??= new AudioContext(); return () => { ctx.current?.close(); ctx.current = null } }, [on])
  return (c: number) => {
    const a = ctx.current, w = was.current
    const beep = (f: number, len: number) => { if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.5, a.currentTime + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + len); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + len) }
    if (w.closed && c > 0.25) { w.closed = false; beep(52, 0.13) } else if (!w.closed && c < 0.12) { w.closed = true; beep(78, 0.09) }
  }
}
function use(tool: string, target: string) {
  const s = bio(), p = s.run!.params
  if (tool === 'defibrillator') { const r = engine.shock(runtime.sim, p); s.addLog(r.message, r.ok ? 'good' : 'warn'); if (r.ok) s.setParam({ rhythm: r.rhythm }) }
  else if (tool === 'stethoscope') { s.setParam({ sound: true }); s.addLog(`Stethoscope at the ${target.toLowerCase()}: “lub” is the AV valves closing, “dub” is the aortic and pulmonary valves closing.`, 'good') }
}
function Scene() {
  const p = useParams(), dyn = useRef<Dynamics>({ beat: 0, atria: 0, breath: 0 }), flash = useRef<THREE.PointLight>(null)
  const { structure, labels, set } = useBio(), sound = useHeartSound(p.sound)
  useFrame(({ clock }) => {
    const s = runtime.sim
    if (!s?.ecg) return
    const fib = p.rhythm === 'afib'
    dyn.current.beat = p.rhythm === 'vfib' && s.stun <= 0 ? 0.18 + 0.1 * Math.sin(clock.elapsedTime * 47) : s.contraction * (0.7 + 0.35 * p.contractility)
    dyn.current.atria = fib ? 0.35 + 0.3 * Math.sin(clock.elapsedTime * 38) : s.atrial
    if (flash.current) flash.current.intensity = s.stun > 1.1 ? 60 * (s.stun - 1.1) : 0
    sound(s.contraction)
  })
  const inside = p.view === 'inside', chosen = heart.structures.find((s) => s.name === structure)
  return (
    <group>
      <Runner engine={engine} />
      <OrganModel source={SOURCE} dynamics={dyn} opacity={inside ? 0.24 : 1} focus={!inside && chosen?.at ? { at: chosen.at, r: 0.2 } : null} />
      {inside ? <Inside /> : labels && heart.structures.map((s) => s.at && <Marker key={s.name} at={s.at} normal={s.normal} label={s.name} active={structure === s.name} onClick={() => { set({ structure: s.name }); bio().addLog(`${s.name}: ${s.text}`) }} />)}
      <pointLight ref={flash} position={[0.5, 0, 1.6]} color='#cfe8ff' intensity={0} />
      <ToolField targets={[{ name: 'Apex', at: [0.3, -0.8, 0.32] }]} onUse={use} />
      <Pedestal />
    </group>
  )
}
export function EcgStrip({ height = 88, get = () => runtime.sim?.ecg }: { height?: number; get?: () => number[] | undefined }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let id = 0
    const draw = () => {
      id = requestAnimationFrame(draw)
      const c = ref.current, ecg = get()
      if (!c || !ecg) return
      const w = (c.width = c.clientWidth * 2), h = (c.height = c.clientHeight * 2), g = c.getContext('2d')!
      g.strokeStyle = 'rgba(94,234,212,.12)'; g.lineWidth = 1
      for (let x = 0; x < w; x += w / 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
      for (let y = 0; y < h; y += h / 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
      const d = ecg.slice(-400)
      g.strokeStyle = '#5eead4'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath()
      d.forEach((v, i) => { const x = ((i + 400 - d.length) / 400) * w, y = h * 0.7 - v * h * 0.45; if (i) g.lineTo(x, y); else g.moveTo(x, y) })
      g.stroke()
    }
    draw()
    return () => cancelAnimationFrame(id)
  }, [])
  return <canvas ref={ref} role='img' aria-label='Live ECG trace' style={{ height }} className='w-full rounded-md bg-slate-950' />
}
function Monitor() {
  const { sim, p } = useLive()
  if (!sim?.ecg) return null
  return (
    <div className='w-72 rounded-lg border border-slate-200 bg-white/95 p-2 text-slate-700 shadow-sm'>
      <div className='mb-1 flex items-baseline justify-between text-[11px]'><span>ECG lead II · {engine.RHYTHMS[p.rhythm as Rhythm].name}</span><span className={`text-base font-semibold tabular-nums ${p.rhythm === 'vfib' ? 'text-rose-700' : 'text-emerald-700'}`}>{p.rhythm === 'vfib' ? '---' : Math.round(sim.hr)}<span className='ml-1 text-[10px] font-normal'>bpm</span></span></div>
      <EcgStrip height={64} />
    </div>
  )
}
function Controls() {
  const { p, set } = useLive()
  return (
    <>
      <Choice label='View' value={p.view} options={[{ id: 'outside', name: 'Surface' }, { id: 'inside', name: 'Chambers & valves' }]} onChange={(view) => { set({ view }); bio().look({ preset: 'reset' }) }} />
      <Choice label='Rhythm' columns={1} value={p.rhythm} options={(Object.keys(engine.RHYTHMS) as Rhythm[]).map((id) => ({ id, name: engine.RHYTHMS[id].name }))} onChange={(rhythm: Rhythm) => { set({ rhythm }); bio().addLog(`Rhythm: ${engine.RHYTHMS[rhythm].name}`, rhythm === 'sinus' ? 'info' : 'warn') }} />
      <Note tone={p.rhythm === 'vfib' ? 'warn' : 'info'}>{engine.RHYTHMS[p.rhythm as Rhythm].note}</Note>
      <Slider label='Rate' value={p.rate} min={0.6} max={1.8} step={0.05} onChange={(rate) => set({ rate })} format={(v) => `${Math.round(v * 100)} %`} />
      <Slider label='Contractility' value={p.contractility} min={0.4} max={1.3} step={0.05} onChange={(contractility) => set({ contractility })} format={(v) => `${Math.round(v * 100)} %`} />
      <div className='grid grid-cols-2 gap-2'><Button tone='danger' onClick={() => use('defibrillator', 'Apex')}>Deliver shock</Button><Button tone='plain' onClick={() => set({ sound: !p.sound })}>{p.sound ? 'Mute heart sounds' : 'Play heart sounds'}</Button></div>
    </>
  )
}
function Observe() {
  const { sim } = useLive()
  if (!sim?.ecg) return null
  const co = engine.cardiacOutput(sim), ef = sim.hr ? (sim.sv / sim.edv) * 100 : 0
  return (
    <>
      <EcgStrip />
      <div className='grid grid-cols-2 gap-2'>
        <Stat label='Heart rate' value={Math.round(sim.hr)} unit='bpm' tone={sim.hr < 50 || sim.hr > 100 ? 'warn' : 'good'} /><Stat label='Blood pressure' value={`${Math.round(sim.sys)}/${Math.round(sim.dia)}`} unit='mmHg' tone={sim.sys < 85 ? 'bad' : 'good'} />
        <Stat label='Stroke volume' value={Math.round(sim.sv)} unit='mL' /><Stat label='Cardiac output' value={co.toFixed(1)} unit='L/min' tone={co < 3 ? 'bad' : 'good'} />
        <Stat label='Ejection fraction' value={Math.round(ef)} unit='%' tone={ef < 45 ? 'warn' : 'good'} /><Stat label='LV volume now' value={Math.round(sim.lv)} unit='mL' />
      </div>
      <Note>Cardiac output = heart rate × stroke volume.</Note>
    </>
  )
}
export const Heart: LabModule = {
  engine, Scene, Controls, Observe, Monitor, tools: [{ id: 'stethoscope', name: 'Stethoscope' }, { id: 'defibrillator', name: 'Defibrillator' }],
  about: { aim: 'Relate the ECG to the mechanical heartbeat and see how rhythm disorders change cardiac output.', steps: ['Watch one normal beat: P wave, QRS complex, T wave.', 'Switch to Chambers & valves and follow the blood through both sides.', 'Raise the rate to its maximum and note stroke volume.', 'Try atrial fibrillation: find the missing P waves.', 'Choose ventricular fibrillation, then use the defibrillator on the apex.'],
    theory: ['P wave: atria depolarise. QRS: ventricles depolarise. T wave: ventricles repolarise.', 'AV valves close at the start of systole; aortic and pulmonary valves close at its end.', 'Shocks are used for ventricular fibrillation, not for a flat line.'] },
}
