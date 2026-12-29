/** Instrument bench: inspect one instrument, or use the tray on a specimen and see its effect. */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { create } from 'zustand'
import { findTool, INSTRUMENTS } from '@biology/data/instruments.js'
import { Bullets, Button, Choice, Note, Section } from '../components/ui'
import { findOrgan } from '../organs/catalogue'
import { Micro } from '../scene/micro'
import { OrganModel, type Dynamics } from '../scene/OrganModel'
import { Tube, v3 } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { ToolField } from '../scene/tools'
import { useInstruments, useLab } from '../lab'
import { bio, useBio } from '../store'
import type { DiseaseFx, Lesion, V3 } from '../types'
import { Tool } from './models'

type Demo = (typeof INSTRUMENTS)[number]['demo']
interface Use { tool: string; target: string; effect: string; start: number }
export const useBench = create<{ mode: 'inspect' | 'try'; organ: string; use: Use | null }>(() => ({ mode: 'inspect', organ: 'skin', use: null }))
export const instrument = (id?: string) => INSTRUMENTS.find((i) => i.id === id)
const SECONDS = 2.6
const sound = () => { try { const a = new AudioContext(); [0, 0.32, 0.95, 1.27].forEach((t, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = i % 2 ? 78 : 52; g.gain.setValueAtTime(0.0001, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.5, a.currentTime + t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.13); o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.15) }); setTimeout(() => void a.close(), 2200) } catch { /* no audio device */ } }

export function applyInstrument(tool: string, target: string) {
  const s = bio(), organ = findOrgan(useBench.getState().organ)!, i = instrument(tool)
  if (!i) return
  const d: Demo = i.demo
  if (d.organ !== organ.id) { s.addLog(`${i.name} has no use on this specimen. Try it on the ${findOrgan(d.organ)!.name.toLowerCase()}.`, 'warn'); return }
  if (d.target !== target) { s.addLog(`Right specimen, wrong structure. Use the ${i.name.toLowerCase()} on: ${d.target}.`, 'warn'); return }
  useBench.setState({ use: { tool, target, effect: d.effect, start: performance.now() } })
  if (d.effect === 'listen') sound()
  s.addLog(d.result, 'good')
}
/** Surface change left by an instrument, drawn by the same shader as disease. */
const LESION: Record<string, Omit<Lesion, 'at'>> = {
  blanch: { r: 0.6, color: '#eadfd3', strength: 0.9, noise: 0.4 }, inject: { r: 0.3, color: '#f6e6cf', strength: 0.6, bulge: 0.1, noise: 0.1 }, wet: { r: 0.36, color: '#a9dcf0', strength: 0.55, bulge: 0.015, noise: 0.1 },
  press: { r: 0.42, color: '#5a1d16', strength: 0.5, bulge: -0.12, noise: 0.1 }, shock: { r: 1.2, color: '#ffe9a8', strength: 0.5, noise: 0.2 }, light: { r: 0.45, color: '#fff3c9', strength: 0.45, noise: 0.1 }, listen: { r: 0.4, color: '#5eead4', strength: 0.35, noise: 0.1, pulse: 1 }, measure: { r: 0.22, color: '#8fd0c4', strength: 0.4, noise: 0.1 }, collect: { r: 0.2, color: '#5a0f14', strength: 0.75, bulge: -0.03, noise: 0.3 },
}
const BLOODY: Lesion = { at: [0.25, -0.12, 0.72], r: 0.55, color: '#8f0f18', noise: 0.8, strength: 0.95 }

/** A mark laid on the surface: a cut, a drill hole or a stitch. */
function Mark({ kind, at, normal }: { kind: string; at: V3; normal: V3 }) {
  const g = useRef<THREE.Group>(null), q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3(normal).normalize()), [normal.join()])
  useFrame(() => { const u = useBench.getState().use; if (g.current && u) { const k = Math.min(1, (performance.now() - u.start) / 1800); g.current.scale.set(kind === 'incise' ? Math.max(0.02, k) : 1, 1, 1); g.current.children.forEach((c, i, a) => { c.visible = kind !== 'stitch' || i <= k * a.length }) } })
  return (
    <group position={v3(at).addScaledVector(v3(normal).normalize(), 0.012)} quaternion={q}><group ref={g}>
      {kind === 'incise' && <><mesh scale={[0.3, 0.035, 0.012]}><sphereGeometry args={[1, 28, 14]} /><meshStandardMaterial color='#5a0a12' roughness={0.3} /></mesh><mesh scale={[0.33, 0.055, 0.008]}><sphereGeometry args={[1, 28, 14]} /><meshStandardMaterial color='#c9545a' roughness={0.4} /></mesh></>}
      {kind === 'bore' && <><mesh><circleGeometry args={[0.062, 32]} /><meshStandardMaterial color='#2b1512' /></mesh><mesh><torusGeometry args={[0.066, 0.012, 10, 32]} /><meshStandardMaterial color='#f4ead2' /></mesh></>}
      {kind === 'stitch' && [-0.2, -0.1, 0, 0.1, 0.2].map((x) => <group key={x}><Tube pts={[[x, -0.07, -0.02], [x, -0.04, 0.03], [x + 0.01, 0.04, 0.03], [x + 0.01, 0.07, -0.02]]} r={0.008} color='#1b2a4a' segments={20} /></group>)}
    </group></group>
  )
}
function Specimen() {
  const { organ: id, use } = useBench(), organ = findOrgan(id)!, src = organ.source, dyn = useRef<Dynamics>({ beat: 0, atria: 0, breath: 0 }), lamp = useRef<THREE.PointLight>(null)
  const targets = organ.structures.filter((s) => s.at).map((s) => ({ name: s.name, at: s.at!, normal: s.normal }))
  const at = targets.find((t) => t.name === use?.target), offsets = useRef<Record<string, THREE.Vector3>>({})
  const tick = useBio((s) => s.tick), set = useBio((s) => s.set), age = use ? (performance.now() - use.start) / 1000 : 9, busy = age < SECONDS
  const fx = useMemo<DiseaseFx>(() => { const l: Lesion[] = []; if (id === 'brain') l.push(BLOODY); if (at && use && LESION[use.effect]) l.push({ ...LESION[use.effect], at: at.at }); return { lesions: l } }, [id, use, at?.name])
  // The film on the brain is there until suction clears it; other effects grow in, and passing ones fade out.
  const fades = use && ['shock', 'press', 'listen', 'light'].includes(use.effect)
  const grow = use?.effect === 'clear' ? Math.max(0, 1 - age / 2) : id === 'brain' ? 1 : use ? (fades ? Math.max(0, 1 - Math.max(0, age - 1.4) / 1.6) : Math.min(1, age / 1.6)) : 0
  const wait = useRef(0)
  useFrame(({ clock }, dt) => {
    wait.current += dt
    if (use && (performance.now() - use.start) / 1000 < 4 && wait.current > 0.06) { wait.current = 0; set({ tick: tick + 1 }) }
    const t = use ? (performance.now() - use.start) / 1000 : 9
    if (id === 'heart') { const b = (clock.elapsedTime * 1.2) % 1; dyn.current.beat = use?.effect === 'shock' && t < 1.6 ? (t < 0.25 ? 1 : 0) : b < 0.35 ? Math.sin((b / 0.35) * Math.PI) : 0 }
    if (lamp.current) lamp.current.intensity = use?.effect === 'shock' && t < 0.3 ? 40 : use?.effect === 'light' && t < 3 ? 5 : 0
    if (use?.effect === 'grasp') (offsets.current.VermiformAppendix ??= new THREE.Vector3()).set(0, 0.16 * Math.sin(Math.min(1, t / SECONDS) * Math.PI), 0.1 * Math.sin(Math.min(1, t / SECONDS) * Math.PI))
  })
  return (
    <group>
      {src.type === 'micro' ? <Micro model={src.model} /> : src.type !== 'missing' && <OrganModel source={src} fx={fx} severity={grow} dynamics={dyn} offsets={offsets} />}
      {use && at?.normal && ['incise', 'bore', 'stitch'].includes(use.effect) && <Mark kind={use.effect} at={at.at} normal={at.normal} />}
      <pointLight ref={lamp} position={at ? v3(at.at).multiplyScalar(1.35) : [0, 0, 2]} color='#fff4d0' intensity={0} distance={3} />
      <ToolField targets={targets} enabled={!busy} onUse={applyInstrument} working={use && busy && at ? { tool: use.tool, at: at.at, motion: use.effect === 'bore' ? 'turn' : use.effect === 'incise' || use.effect === 'clear' ? 'saw' : 'press', fill: ['collect', 'inject'].includes(use.effect) ? (use.effect === 'inject' ? 1 - age / SECONDS : age / SECONDS) : undefined } : null} />
      <Pedestal />
    </group>
  )
}
export function BenchScene({ id }: { id: string }) {
  const mode = useBench((s) => s.mode)
  useEffect(() => { bio().addLog(`${instrument(id)!.name} on the bench`) }, [id])
  if (mode === 'try') return <Specimen />
  return <group><group position={[0, -0.95, 0]} scale={1.75}><Tool id={id} /></group><Pedestal y={-1.1} r={1} /></group>
}
export function openBench(id: string, mode: 'inspect' | 'try') {
  useBench.setState({ mode, organ: instrument(id)!.demo.organ, use: null })
  bio().set({ tool: mode === 'try' ? id : null })
  bio().look({ preset: 'reset' })
}
export function BenchPanel({ id }: { id: string }) {
  const mode = useBench((s) => s.mode), organ = useBench((s) => s.organ), i = instrument(id)!, human = useLab() === 'human', same = useInstruments().filter((x) => x.demo.organ === organ)
  return (
    <>
      <div><h2 className='text-base font-semibold text-slate-900'>{i.name}</h2><p className='text-xs text-slate-500'>{i.group}</p></div>
      <Section title='Purpose'><p className='text-sm text-slate-700'>{i.purpose}</p></Section>
      <Section title='Parts'><Bullets items={i.components} /></Section>
      <Section title='Handling'><p className='text-sm text-slate-700'>{i.handling}</p></Section>
      {/* The bench specimens are human organs. */}
      {human && <Choice label='Bench' value={mode} options={[{ id: 'inspect', name: 'Inspect' }, { id: 'try', name: 'Use on specimen' }]} onChange={(m) => openBench(id, m)} />}
      {mode === 'try' && <>
        <Note>Use the {i.name.toLowerCase()} on: <strong>{i.demo.target}</strong> ({findOrgan(i.demo.organ)!.name}).</Note>
        <Section title='Works on this specimen'><Bullets items={same.map((x) => `${x.name}: ${x.demo.target}`)} /></Section>
        <Button tone='plain' onClick={() => { useBench.setState({ use: null }); bio().addLog('Specimen reset') }}>Reset specimen</Button>
      </>}
    </>
  )
}
export const toolName = (id: string) => findTool(id)?.name ?? id
