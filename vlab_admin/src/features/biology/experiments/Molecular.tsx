/** Molecular biology: PCR, DNA extraction, gel electrophoresis, central dogma, lac operon and gene transfer. Concept models only. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as THREE from 'three'
import * as mol from '@biology/engines/molecularEngine.js'
import { axis, Button, Choice, Note, rows, Section, Slider, Stat } from '../components/ui'
import { lumpy, seeded, Tag, Tube, useGeometry } from '../scene/parts'
import { bio, runtime } from '../store'
import type { V3 } from '../types'
import { BASE, Dna, Glass, Liquid, Table, TestTube, Turned, useCanvas, type DnaState } from './glass'
import { mark, Runner, useLive, type LabModule } from './run'

const refresh = () => bio().set({ tick: bio().tick + 1 })
const play = () => bio().set({ playing: true })
const log = (t: string, k?: 'info' | 'good' | 'warn') => bio().addLog(t, k)
const sup = (n: number) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])
const power = (n: number) => { const e = Math.floor(Math.log10(Math.max(1, n))); return e < 4 ? Math.round(n).toLocaleString() : `${(n / 10 ** e).toFixed(1)} × 10${sup(e)}` }
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
function Steps({ list, at, progress, running }: { list: { id: string; title: string }[]; at: number; progress: number; running: boolean }) {
  return <ol className='space-y-1'>{list.map((s, i) => <li key={s.id} className={`flex justify-between gap-2 rounded px-1 py-0.5 text-xs ${i === at ? 'bg-red-50 font-semibold text-slate-900' : i < at ? 'text-slate-500' : 'text-slate-600'}`}><span>{i + 1}. {s.title}</span>{i < at ? <span className='text-emerald-700'>done</span> : i === at && running ? <span className='text-primary tabular-nums'>{Math.round(progress * 100)} %</span> : null}</li>)}</ol>
}

// ---- PCR ----
const PHASES: Record<string, string> = { ready: 'Ready', denature: 'Denaturation', anneal: 'Annealing', extend: 'Extension', done: 'Finished' }
function PcrScene() {
  const { p, sim } = useLive(), now = useRef<DnaState>({ split: 0, wind: 1, grow: 0 }), block = useRef<THREE.MeshStandardMaterial>(null), hot = useMemo(() => new THREE.Color(), [])
  useFrame((_, dt) => {
    const s = runtime.sim, d = now.current
    if (!s?.history) return
    const slow = s.cycle < 3 && s.phase !== 'done', f = slow ? s.t / 2.2 : 1, k = 1 - Math.exp(-dt * 5), n = 5 / 24
    if (s.phase === 'ready') Object.assign(d, { split: 0, wind: 1, grow: 0 })
    else if (s.phase === 'done' || !slow) { d.split += (1 - d.split) * k; d.wind += (1 - d.wind) * k; d.grow += (1 - d.grow) * k }
    else if (s.phase === 'denature') { if (f < 0.08) { d.grow = 0; d.wind = 1; d.split = 0 } d.split = smooth(f * 1.2); d.wind = 1 - smooth(f * 1.2) }
    else if (s.phase === 'anneal') { d.split = 1; d.wind = 0; d.grow = smooth(f * 1.4) * n * Math.min(1, mol.pcr.efficiency(p as any) * 1.3) }
    else { const g = smooth(f); d.split = 1; d.grow = Math.max(d.grow, n + (1 - n) * g * Math.min(1, mol.pcr.efficiency(p as any) * 1.1)); d.wind = smooth((f - 0.55) * 2.2) }
    const w = Math.max(0, Math.min(1, (s.temp - 25) / 70)); block.current?.color.copy(hot.set('#4b86b8').lerp(new THREE.Color('#e0522f'), w))
  })
  if (!sim?.history) return null
  return (
    <group>
      <Runner engine={mol.pcr as any} />
      <group position={[-0.55, 0.25, 0]}><Dna bases='ATGCCGTAAGCTTAGCGATCCTGA' gap={0.125} state={() => now.current} spin={false} /></group>
      {sim.phase === 'anneal' && sim.cycle < 3 && <><Tag at={[-1.75, 1.38, 0]}>Primer</Tag><Tag at={[0.7, -0.95, 0]}>Primer</Tag></>}
      <group position={[1.85, -0.75, 0]}><RoundedBox args={[0.85, 0.42, 0.85]} radius={0.05}><meshStandardMaterial ref={block} roughness={0.35} metalness={0.4} /></RoundedBox><RoundedBox args={[1.05, 0.3, 1.05]} radius={0.05} position={[0, -0.34, 0]}><meshStandardMaterial color='#eef2f4' roughness={0.5} /></RoundedBox><group position={[0, 0.02, 0]} scale={0.75}><TestTube color='#bfe3ee' cap='#e9eef0' height={0.8} level={0.55} opacity={0.75} /></group><Tag at={[0, 1.05, 0]} className='!text-sm tabular-nums'>{sim.temp.toFixed(0)} °C</Tag></group>
      <Tag at={[-0.55, 1.72, 0]}>{PHASES[sim.phase]}{sim.cycle < 3 || sim.phase === 'done' ? '' : ', fast cycles'}</Tag>
    </group>
  )
}
function PcrControls() {
  const { p, set, sim } = useLive()
  if (!sim?.history) return null
  const busy = sim.running || sim.cycle > 0
  return (
    <>
      <Button disabled={sim.running || sim.phase === 'done'} onClick={() => { sim.running = true; play(); log('Reaction started. The first three cycles are shown slowly.') }}>{sim.phase === 'done' ? 'Finished' : sim.running ? `Cycle ${sim.cycle + 1} of ${p.cycles}` : 'Start the reaction'}</Button>
      {busy && <Button tone='plain' onClick={() => { Object.assign(sim, { cycle: 0, phase: 'ready', t: 0, temp: 25, copies: null, history: [], running: false }); log('New tube prepared') }}>Prepare a new tube</Button>}
      <Slider label={`Annealing temperature (primer Tm ${p.primerTm} °C)`} value={p.anneal} min={42} max={74} onChange={(anneal) => set({ anneal })} format={(v) => `${v} °C`} /><Slider label='Number of cycles' value={p.cycles} min={10} max={40} onChange={(cycles) => set({ cycles })} />
      <Slider label='DNA copies at the start' value={Math.log10(p.copies)} min={0} max={6} step={1} onChange={(v) => set({ copies: 10 ** v })} format={(v) => (10 ** v).toLocaleString()} /><Slider label='Extension time' value={p.seconds} min={5} max={90} step={5} onChange={(seconds) => set({ seconds })} format={(v) => `${v} s`} /><Slider label='Length of the target' value={p.length} min={100} max={4000} step={100} onChange={(length) => set({ length })} format={(v) => `${v} base pairs`} />
      {mol.pcr.specificity(p as any) < 0.95 && <Note tone='warn'>The annealing temperature is low. Primers also bind to wrong places, so extra products appear.</Note>}
      {mol.pcr.efficiency(p as any) < 0.4 && <Note tone='warn'>Few strands are copied. {p.anneal > p.primerTm ? 'Primers fall off at this temperature.' : 'The extension time is too short for this length.'}</Note>}
    </>
  )
}
function PcrObserve() {
  const { p, sim } = useLive()
  if (!sim?.history) return null
  const ct = mol.pcr.ct(sim)
  return (
    <>
      <div className='grid grid-cols-2 gap-2'><Stat label='Cycle' value={`${sim.cycle}/${p.cycles}`} /><Stat label='Copies' value={power(sim.copies ?? p.copies)} /><Stat label='Copied per cycle' value={Math.round(100 * mol.pcr.efficiency(p as any, sim.copies ?? 0))} unit='%' /><Stat label='Threshold cycle (Ct)' value={ct ?? '–'} /></div>
      <Section title='Fluorescence signal'><div className='h-40'><ResponsiveContainer><LineChart data={rows(sim.history as { cycle: number }[])} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='cycle' type='number' domain={[0, p.cycles]} {...axis} /><YAxis domain={[0, 1]} {...axis} /><ReferenceLine y={0.02} stroke='#d97706' strokeDasharray='4 3' /><Tooltip labelFormatter={(c) => `Cycle ${c}`} formatter={(v) => [Number(v).toFixed(3), 'Signal']} /><Line dataKey='signal' stroke='#0f766e' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div><p className='text-[11px] text-slate-500'>Dashed line: detection threshold. More DNA at the start crosses it earlier.</p></Section>
    </>
  )
}
export const pcrModule = (): LabModule => ({ engine: mol.pcr as any, Scene: PcrScene, Controls: PcrControls, Observe: PcrObserve, camera: { home: [0.3, 0.3, 6], target: [0.2, 0.15, 0], wide: 2.2 }, reading: () => { const s = runtime.sim, p = bio().run?.params; return s?.cycle ? { cycles: s.cycle, copies: power(s.copies), annealing: `${p!.anneal} °C` } : ({} as Record<string, string>) } })

// ---- DNA extraction ----
const X = mol.EXTRACTION, amt = (id: string) => { const s = runtime.sim, i = X.findIndex((x) => x.id === id); return !s ? 0 : s.step > i ? 1 : s.step === i && s.running ? smooth(s.progress) : 0 }
function Bits({ kind, n, color, place }: { kind: 'cell' | 'ball'; n: number; color: string; place: (q: { a: number; b: number; c: number; d: number }, i: number, t: number, o: THREE.Object3D) => void }) {
  const ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []), g = useGeometry<THREE.BufferGeometry>(() => (kind === 'cell' ? new THREE.CapsuleGeometry(0.03, 0.06, 6, 12) : new THREE.IcosahedronGeometry(0.028, 2)), [])
  const list = useMemo(() => { const r = seeded(n * 13 + 7); return Array.from({ length: n }, () => ({ a: r(), b: r(), c: r(), d: r() })) }, [n])
  useFrame(({ clock }) => { list.forEach((q, i) => { o.scale.setScalar(1); o.rotation.set(q.a * 6, q.b * 6, q.c * 6); place(q, i, clock.elapsedTime, o); o.updateMatrix(); ref.current?.setMatrixAt(i, o.matrix) }); if (ref.current) ref.current.instanceMatrix.needsUpdate = true })
  return <instancedMesh ref={ref} geometry={g} args={[undefined, undefined, n]} frustumCulled={false}><meshStandardMaterial color={color} roughness={0.45} /></instancedMesh>
}
const inTube = (q: { a: number; b: number; c: number }, y0: number, h: number, r: number): V3 => { const a = q.a * 6.283, d = Math.sqrt(q.b) * r; return [Math.cos(a) * d, y0 + q.c * h, Math.sin(a) * d] }
function Threads() {
  const g = useRef<THREE.Group>(null), list = useMemo(() => { const r = seeded(23); return Array.from({ length: 16 }, () => { const s: V3 = [(r() - 0.5) * 0.34, (r() - 0.5) * 0.5, (r() - 0.5) * 0.34]; return { at: s, pts: Array.from({ length: 7 }, () => [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3] as V3), k: r() } }) }, [])
  useFrame(({ clock }) => g.current?.children.forEach((c, i) => {
    const q = list[i], ly = amt('lyse'), bi = amt('bind'), el = amt('elute'), t = clock.elapsedTime
    // Free in the left tube, then flat on the membrane of the column, then clean in the last tube.
    c.visible = ly > 0.15 + q.k * 0.6
    const free: V3 = [-1.55 + q.at[0], -0.45 + q.at[1] * 0.8, q.at[2]], disc: V3 = [q.at[0] * 0.95, 0.03, q.at[2] * 0.95], clean: V3 = [1.55 + q.at[0] * 0.8, -0.6 + q.at[1] * 0.35, q.at[2] * 0.8], mid = (a: V3, b: V3, f: number, h: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + h * Math.sin(f * Math.PI), a[2] + (b[2] - a[2]) * f]
    const at = el > 0 ? mid(disc, clean, el, 0.75) : bi > 0 ? mid(free, disc, bi, 1.1) : free
    c.position.set(at[0], at[1] + (el || bi ? 0 : 0.02 * Math.sin(t + q.k * 6)), at[2]); c.rotation.set(t * 0.2 * (1 - bi + el) + q.k * 6, q.k * 9, 0); c.scale.set(1, 1 - 0.75 * bi * (1 - el), 1)
  }))
  return <group ref={g}>{list.map((q, i) => <group key={i}><Tube pts={q.pts} r={0.009} color='#2563c9' segments={60} /></group>)}</group>
}
function ExtractionScene() {
  const { p, sim } = useLive(), wash = useRef<THREE.Group>(null)
  useFrame(({ clock }) => wash.current?.children.forEach((d, i) => { const f = (clock.elapsedTime * 1.1 + i / 9) % 1, on = runtime.sim?.running && ['bind', 'wash', 'elute'].includes(X[runtime.sim.step]?.id); d.visible = Boolean(on); d.position.set(0.2 * Math.sin(i * 2.4), 0.75 - f * 1.35, 0.2 * Math.cos(i * 2.4)) }))
  if (sim?.step === undefined) return null
  const id = X[sim.step]?.id
  return (
    <group>
      <Runner engine={{ ...mol.extraction, step: (s: any, q: any, dt: number) => { const d = mol.extraction.step(s, q, dt); if (d) log(`${d.title}: ${d.note}`, 'good') } } as any} /><Table w={5} />
      <group position={[-1.55, -1.0, 0]} scale={[2.4, 1.5, 2.4]}><TestTube color='#dfeee6' opacity={0.35} level={0.72} /></group>
      <group position={[0, -1.0, 0]}>
        <Turned pts={[[0, 0], [0.18, 0.03], [0.26, 0.12], [0.28, 0.75]]} renderOrder={3}><Glass o={0.3} /></Turned>{amt('bind') > 0 && <Turned pts={[[0, 0.03], [0.17, 0.05], [0.25, 0.13], [0.26, 0.13 + 0.25 * Math.min(1, amt('bind') * 0.6 + amt('wash') * 0.4)], [0, 0.13 + 0.25 * Math.min(1, amt('bind') * 0.6 + amt('wash') * 0.4)]]}><Liquid c='#e6d9a4' o={0.5} /></Turned>}
        <Turned pts={[[0.06, 0.72], [0.1, 0.85], [0.26, 0.95], [0.27, 1.75], [0.3, 1.77]]} renderOrder={3}><Glass o={0.34} c='#cfe3f3' /></Turned><mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.255, 0.25, 0.045, 40]} /><meshStandardMaterial color='#fbfbf7' roughness={0.95} /></mesh>
        <group ref={wash} position={[0, 0.85, 0]}>{Array.from({ length: 9 }, (_, i) => <mesh key={i} visible={false}><sphereGeometry args={[0.022, 12, 9]} /><Liquid c='#6fb8d6' o={0.9} /></mesh>)}</group>
        <Tag at={[0.62, 1.0, 0]}>Silica membrane</Tag>
      </group>
      <group position={[1.55, -1.0, 0]} scale={[2.2, 1.2, 2.2]}><TestTube color={amt('elute') > 0 ? '#d6eaf6' : null} opacity={0.5} level={0.12 + 0.4 * amt('elute')} /></group>
      <Bits kind='cell' n={90} color='#0d9488' place={(q, _i, t, o) => { const c = amt('collect'), l = amt('lyse'), a = inTube(q, -0.85, 0.9, 0.19), b = inTube(q, -0.92, 0.12, 0.13); o.position.set(-1.55 + a[0] + (b[0] - a[0]) * c + 0.01 * Math.sin(t + q.a * 9) * (1 - c), a[1] + (b[1] - a[1]) * c, a[2] + (b[2] - a[2]) * c); o.scale.setScalar(Math.max(0, 1 - l * 1.6)) }} />
      <Bits kind='ball' n={70} color='#e08b3e' place={(q, i, t, o) => { const l = amt('lyse'), b = amt('bind'), w = amt('wash'), a = inTube(q, -0.8, 0.85, 0.19), down = inTube(q, -0.88, 0.25, 0.2), stick = i / 70 < 0.45, stuck: V3 = [a[0] * 1.1, 0.05, a[2] * 1.1]; const go = (x: V3, y: V3, f: number, h: number) => o.position.set(x[0] + (y[0] - x[0]) * f, x[1] + (y[1] - x[1]) * f + h * Math.sin(f * Math.PI), x[2] + (y[2] - x[2]) * f); const free: V3 = [-1.55 + a[0], a[1] + 0.015 * Math.sin(t * 1.3 + i), a[2]]; const keep = stick && i / 70 < 0.45 * 0.38 ** p.washes; if (stick) { if (w > 0 && !keep) go(stuck, down, w, 0); else go(free, stuck, b, 1.1) } else go(free, down, b, 1.1); o.scale.setScalar(l > q.d * 0.8 ? 1 : 0) }} />
      <Threads />
      <Tag at={[-1.55, 0.72, 0]}>Sample</Tag><Tag at={[1.55, 0.42, 0]}>Clean DNA</Tag>
      {id && sim.running && <Tag at={[0, 1.25, 0]}>{X[sim.step].reagent}</Tag>}
      <group position={[2.0, 0.95, 0]}>{([['#0d9488', 'Cells'], ['#2563c9', 'DNA'], ['#e08b3e', 'Protein']] as const).map(([c, n], i) => <group key={n} position={[0, -i * 0.17, 0]}><mesh position={[-0.35, 0, 0]}><sphereGeometry args={[0.035, 14, 10]} /><meshStandardMaterial color={c} /></mesh><Tag at={[0, 0, 0]}>{n}</Tag></group>)}</group>
    </group>
  )
}
function ExtractionControls() {
  const { p, set, sim } = useLive()
  if (sim?.step === undefined) return null
  const next = X[sim.step]
  return (
    <>
      <Choice label='Harmless sample' columns={3} value={p.sample} options={[{ id: 'bacteria', name: 'Bacteria' }, { id: 'blood', name: 'Blood' }, { id: 'plant', name: 'Leaf' }]} onChange={(sample) => set({ sample })} />
      <Slider label='Number of washes' value={p.washes} min={0} max={5} onChange={(washes) => set({ washes })} />
      <Steps list={X} at={sim.step} progress={sim.progress} running={sim.running} />
      {next ? <><p className='text-xs text-slate-700'>{next.text}</p><Button disabled={sim.running} onClick={() => { mol.extraction.start(sim); play() }}>{next.title}</Button></> : <Note>Clean DNA is ready. Read its amount and purity below.</Note>}
    </>
  )
}
function ExtractionObserve() {
  const { p, sim } = useLive(), r = mol.extraction.result(p as any)
  if (!sim || sim.step < X.length) return null
  return <><div className='grid grid-cols-2 gap-2'><Stat label='DNA amount' value={r.yield} unit='ng/µL' /><Stat label='Purity (A260/A280)' value={r.purity} tone={r.purity > 1.7 ? 'good' : 'warn'} /></div><p className='text-xs text-slate-600'>{r.purity > 1.7 ? 'A value near 1.8 means pure DNA.' : 'Protein is still in the sample. Add washes and compare.'}</p></>
}
export const extractionModule = (): LabModule => ({ engine: { ...mol.extraction } as any, Scene: ExtractionScene, Controls: ExtractionControls, Observe: ExtractionObserve, camera: { home: [0, 0.5, 6.2], target: [0, 0.05, 0] }, reading: () => { const s = runtime.sim, r = mol.extraction.result(bio().run!.params as any); return s?.step >= X.length ? { yield: `${r.yield} ng/µL`, purity: r.purity } : ({} as Record<string, string>) } })

// ---- Gel electrophoresis ----
const GEL_CM = 10, LANES = 5
function paintGel(c: CanvasRenderingContext2D, s: number, p: any, sim: any) {
  const h = s * 1.25, cm = h / (GEL_CM + 0.6), w = s / (LANES + 0.4), on = sim.stained
  c.shadowBlur = 0; c.fillStyle = on ? '#101a3a' : '#dfe8ee'; c.fillRect(0, 0, s, h)
  for (let l = 0; l < LANES; l++) {
    const x = (l + 0.35) * w, bw = w * 0.7
    c.fillStyle = on ? '#050a1c' : '#b5c6d2'; c.fillRect(x, 0.35 * cm, bw, 0.22 * cm)
    if (!sim.loaded) continue
    const lane = l ? mol.SAMPLES[p.lanes[l - 1] as keyof typeof mol.SAMPLES] : { bands: mol.LADDER } as { bands: number[]; smear?: boolean }, width = mol.gel.width(sim, p) * cm
    if (!on) { const y = mol.gel.position(280, sim, p) * cm; c.fillStyle = 'rgba(37,70,190,.75)'; c.fillRect(x, y, bw, 0.28 * cm); c.fillStyle = 'rgba(60,150,190,.6)'; c.fillRect(x, mol.gel.position(3800, sim, p) * cm, bw, 0.26 * cm); continue }
    if ('smear' in lane && lane.smear) { const g = c.createLinearGradient(0, mol.gel.position(6000, sim, p) * cm, 0, mol.gel.position(150, sim, p) * cm); g.addColorStop(0, 'rgba(255,160,80,0)'); g.addColorStop(0.55, 'rgba(255,160,80,.7)'); g.addColorStop(1, 'rgba(255,160,80,0)'); c.fillStyle = g; c.fillRect(x, 0, bw, h); continue }
    for (const bp of lane.bands) { const y = mol.gel.position(bp, sim, p) * cm; if (y > h) continue; c.shadowColor = '#ff8f3a'; c.shadowBlur = width * 1.3; c.fillStyle = `rgba(255,186,110,${l ? 0.95 : 0.8})`; c.fillRect(x + 2, y - width / 2, bw - 4, width); c.shadowBlur = 0 }
  }
  if (sim.mark) { const x = (sim.mark.lane + 0.35) * w, y = sim.mark.cm * cm; c.strokeStyle = '#2dd4bf'; c.lineWidth = s / 260; c.beginPath(); c.moveTo(0.1 * w, y); c.lineTo(x + w * 0.8, y); c.stroke(); c.strokeRect(x - 2, y - 0.22 * cm, w * 0.7 + 4, 0.44 * cm) }
}
function GelScene() {
  const { p, sim } = useLive(), step = Math.round((sim?.minutes ?? 0) * 3), bubbles = useRef<THREE.Group>(null)
  const map = useCanvas(800, (c, s) => paintGel(c, s, p, sim ?? {}), [step, sim?.loaded, sim?.stained, sim?.mark, p.lanes, p.agarose, p.voltage], 1000)
  useFrame(({ clock }) => bubbles.current?.children.forEach((b, i) => { b.visible = Boolean(runtime.sim?.running); const f = (clock.elapsedTime * 1.6 + i * 0.17) % 1; b.position.set(-0.9 + (i % 12) * 0.16, -0.12 + f * 0.3, i < 12 ? -1.42 : 1.42) }))
  if (sim?.minutes === undefined) return null
  const measure = (u: number, v: number) => {
    if (!sim.stained) { log('Show the bands first.', 'warn'); return }
    const lane = Math.max(0, Math.min(LANES - 1, Math.floor(u * (LANES + 0.4) - 0.2))), cm = v * (GEL_CM + 0.6), bands = lane ? (mol.SAMPLES[p.lanes[lane - 1] as keyof typeof mol.SAMPLES] as { bands: number[] }).bands : mol.LADDER
    const near = bands.map((bp) => mol.gel.position(bp, sim, p as any)).sort((a, b) => Math.abs(a - cm) - Math.abs(b - cm))[0]
    if (near === undefined || Math.abs(near - cm) > 0.6) { log('Click directly on a band.', 'warn'); return }
    const bp = mol.gel.estimate(near, sim, p as any)
    sim.mark = { lane, cm: near }; sim.sizes = [...(sim.sizes ?? []).filter((x: any) => !(x.lane === lane && Math.abs(x.cm - near) < 0.05)), { lane, cm: near, bp }]; mark('measured'); log(`Lane ${lane + 1}: band at ${near.toFixed(1)} cm, about ${bp.toLocaleString()} base pairs`); refresh()
  }
  return (
    <group>
      <Runner engine={mol.gel as any} /><Table w={4.4} d={4} y={-0.3} />
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[2.7, 0.55, 3.3]} /><Glass o={0.2} /></mesh><mesh position={[0, -0.06, 0]}><boxGeometry args={[2.62, 0.3, 3.22]} /><Liquid c='#bcdcea' o={0.3} /></mesh>
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[2.0, 0.12, 2.5]} /><meshPhysicalMaterial color={sim.stained ? '#1a2750' : '#eef4f7'} transparent opacity={0.8} roughness={0.2} /></mesh>
      <mesh position={[0, 0.086, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={(e) => { if (e.delta > 4 || !e.uv) return; e.stopPropagation(); measure(e.uv.x, 1 - e.uv.y) }}><planeGeometry args={[2.0, 2.5]} /><meshStandardMaterial map={map} emissiveMap={map} emissive='#ffffff' emissiveIntensity={sim.stained ? 0.75 : 0.1} roughness={0.35} /></mesh>
      {[-1.45, 1.45].map((z, i) => <group key={z}><mesh position={[0, -0.12, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.014, 0.014, 2.4, 10]} /><meshStandardMaterial color='#d9dfe3' metalness={0.9} roughness={0.25} /></mesh><mesh position={[1.25, 0.32, z]}><cylinderGeometry args={[0.055, 0.055, 0.2, 20]} /><meshStandardMaterial color={i ? '#d2362d' : '#23292d'} /></mesh><Tag at={[1.55, 0.42, z]}>{i ? 'Plus pole' : 'Minus pole'}</Tag></group>)}
      <group ref={bubbles}>{Array.from({ length: 24 }, (_, i) => <mesh key={i} visible={false}><sphereGeometry args={[0.013, 8, 6]} /><meshStandardMaterial color='#ffffff' /></mesh>)}</group>
      {['Ladder', ...p.lanes.map((l: keyof typeof mol.SAMPLES) => mol.SAMPLES[l].name)].map((n, i) => <Tag key={i} at={[-1.0 + ((i + 0.7) / (LANES + 0.4)) * 2, 0.22, -1.32 - (i % 2) * 0.18]}>{n}</Tag>)}
    </group>
  )
}
function GelControls() {
  const { p, set, sim } = useLive()
  if (sim?.minutes === undefined) return null
  return (
    <>
      <Section title='Samples'>{p.lanes.map((l: string, i: number) => <label key={i} className='flex items-center gap-2 text-xs text-slate-600'><span className='w-12'>Lane {i + 2}</span><select disabled={sim.loaded} value={l} onChange={(e) => set({ lanes: p.lanes.map((x: string, j: number) => (j === i ? e.target.value : x)) })} className='flex-1 rounded-md border border-slate-300 bg-white p-1.5 text-xs text-slate-900 disabled:opacity-60'>{Object.entries(mol.SAMPLES).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}</select></label>)}</Section>
      <Slider label='Agarose' value={p.agarose} min={0.7} max={2.5} step={0.1} onChange={(agarose) => { if (!sim.loaded) set({ agarose }) }} format={(v) => `${v.toFixed(1)} %${sim.loaded ? ' (fixed)' : ''}`} /><Slider label='Voltage' value={p.voltage} min={40} max={200} step={10} onChange={(voltage) => { if (!sim.minutes) set({ voltage }) }} format={(v) => `${v} V`} />
      {p.voltage > 130 && <Note tone='warn'>High voltage heats the gel and blurs the bands.</Note>}
      <div className='flex flex-wrap gap-2'>
        <Button disabled={sim.loaded} onClick={() => { sim.loaded = true; mark('loaded'); log('DNA samples and ladder loaded into the wells'); refresh() }}>Load</Button>
        <Button disabled={!sim.loaded || sim.stained} onClick={() => { sim.running = !sim.running; play(); log(sim.running ? 'Current on. DNA is negative and moves to the plus pole.' : `Current off after ${Math.round(sim.minutes)} minutes`); refresh() }}>{sim.running ? 'Stop current' : 'Run current'}</Button>
        <Button disabled={sim.running || sim.minutes < 5 || sim.stained} onClick={() => { sim.stained = true; mark('stained'); log('Stain glows where DNA is', 'good'); refresh() }}>Show bands</Button>
        <Button tone='plain' onClick={() => { Object.assign(sim, { loaded: false, running: false, minutes: 0, stained: false, mark: null, sizes: [] }); log('New gel poured'); refresh() }}>New gel</Button>
      </div>
      {sim.stained && <Note>Click a band to compare it with the ladder.</Note>}
    </>
  )
}
function GelObserve() {
  const { p, sim } = useLive()
  if (sim?.minutes === undefined) return null
  return <><div className='grid grid-cols-2 gap-2'><Stat label='Running time' value={Math.round(sim.minutes)} unit='min' /><Stat label='Dye front' value={mol.gel.position(280, sim, p as any).toFixed(1)} unit='cm' /></div>{sim.sizes?.length > 0 && <Section title='Measured bands'><ul className='text-xs'>{sim.sizes.map((x: any, i: number) => <li key={i} className='flex justify-between border-t border-slate-100 py-1.5'><span>{x.lane ? mol.SAMPLES[p.lanes[x.lane - 1] as keyof typeof mol.SAMPLES].name : 'Ladder'}, {x.cm.toFixed(1)} cm</span><span className='font-semibold tabular-nums'>{x.bp.toLocaleString()} bp</span></li>)}</ul></Section>}</>
}
export const gelModule = (): LabModule => ({ engine: mol.gel as any, Scene: GelScene, Controls: GelControls, Observe: GelObserve, camera: { home: [0, 3.7, 3.3], target: [0, -0.05, 0.05], wide: 1.95 }, reading: () => { const s = runtime.sim; return s?.sizes?.length ? { minutes: Math.round(s.minutes), bands: s.sizes.map((x: any) => `${x.bp} bp`).join(' / ') } : ({} as Record<string, string>) } })

// ---- Central dogma ----
const AMINO_COLOR = ['#0d9488', '#e08b3e', '#7c5cc4', '#c9485b', '#3a6fc4', '#86a83a', '#d4a72c']
const aminoColor = (l: string) => AMINO_COLOR[l.charCodeAt(0) % 7]
function DogmaScene() {
  const { p, sim } = useLive(), n = p.dna.length, gap = Math.min(0.17, 4.4 / Math.max(1, n)), x = (i: number) => (i - (n - 1) / 2) * gap, poly = useGeometry(() => lumpy(0.42, 0.18, 4), []), small = useGeometry(() => lumpy(0.3, 0.14, 7), []), big = useGeometry(() => lumpy(0.44, 0.14, 9), [])
  if (!sim?.stage) return null
  const t = mol.translate(p.dna), rnaTo = sim.stage === 'transcribe' ? sim.at : sim.stage === 'dna' ? 0 : n, made = sim.stage === 'translate' ? Math.floor(sim.at) : 0, codonAt = t.start + Math.min(made, Math.max(0, t.protein.length - 1)) * 3 + 1
  return (
    <group>
      <Runner engine={mol.dogma as any} />
      <group position={[0, 0.95, 0]} scale={[1, 0.85, 0.85]}><Dna bases={p.dna || 'A'} gap={gap} state={() => ({ split: 0, wind: 1, grow: 0 })} spin={false} /></group><Tag at={[-2.55, 1.05, 0]}>DNA</Tag>
      {sim.stage === 'transcribe' && <group position={[x(sim.at), 0.95, 0]}><mesh geometry={poly}><meshPhysicalMaterial color='#7c5cc4' transparent opacity={0.55} roughness={0.35} depthWrite={false} /></mesh><Tag at={[0, 0.6, 0]}>RNA polymerase</Tag></group>}
      <group position={[0, -0.1, 0]}>{[...mol.transcribe(p.dna)].slice(0, Math.floor(rnaTo)).map((b, i) => <group key={i} position={[x(i), 0, 0]}><mesh><sphereGeometry args={[gap * 0.46, 14, 10]} /><meshStandardMaterial color='#64748b' roughness={0.4} /></mesh><mesh position={[0, 0.1, 0]}><cylinderGeometry args={[gap * 0.24, gap * 0.24, 0.17, 10]} /><meshStandardMaterial color={BASE[b]} roughness={0.45} /></mesh></group>)}</group>
      {rnaTo > 0 && <Tag at={[-2.55, -0.05, 0]}>mRNA</Tag>}
      {sim.stage === 'translate' && t.start >= 0 && <group position={[x(codonAt), -0.15, 0]}><mesh geometry={small} position={[0, -0.25, 0]} scale={[1.25, 0.7, 1]}><meshPhysicalMaterial color='#caa45a' transparent opacity={0.75} roughness={0.4} /></mesh><mesh geometry={big} position={[0, 0.28, -0.05]} scale={[1.05, 0.8, 0.9]}><meshPhysicalMaterial color='#e0c07a' transparent opacity={0.5} roughness={0.4} depthWrite={false} /></mesh><Tag at={[0.75, -0.42, 0]}>Ribosome</Tag></group>}
      <group>{t.protein.slice(0, made).filter((a) => a.letter !== '*').map((a, i, all) => { const k = all.length - 1 - i, px = x(codonAt) - 0.2 * k, y = -0.75 - 0.13 * Math.abs(((k + 1) % 4) - 2); return <group key={i} position={[px, y, 0.1]}><mesh><sphereGeometry args={[0.115, 22, 16]} /><meshPhysicalMaterial color={aminoColor(a.letter)} roughness={0.3} clearcoat={0.5} /></mesh><Tag at={[0, -0.2, 0]} className='!px-1 !text-[10px]'>{a.amino}</Tag></group> })}</group>
      {made > 0 && <Tag at={[-2.55, -0.85, 0]}>Protein</Tag>}
    </group>
  )
}
function DogmaControls() {
  const { p, set, sim } = useLive()
  if (!sim?.stage) return null
  const t = mol.translate(p.dna)
  const change = (dna: string) => { const d = mol.clean(dna); if (!d) return; Object.assign(sim, { stage: 'dna', at: 0, running: false }); if (d !== p.original) { mark(d.length === p.original.length ? 'mutated' : (d.length - p.original.length) % 3 ? 'frameshift' : 'mutated'); log(mol.mutationEffect(p.original, d), 'good') } set({ dna: d }) }
  return (
    <>
      <Section title='DNA sequence' right={p.dna !== p.original ? <button type='button' className='text-xs font-semibold text-primary' onClick={() => change(p.original)}>Original</button> : undefined}>
        <div className='flex flex-wrap gap-px'>{[...(p.dna as string)].map((b, i) => <button key={i} type='button' title='Click to change this base' aria-label={`Base ${i + 1}: ${b}. Change it`} onClick={() => change(p.dna.slice(0, i) + 'ACGT'['ACGT'.indexOf(b) + 1 > 3 ? 0 : 'ACGT'.indexOf(b) + 1] + p.dna.slice(i + 1))} className={`h-6 w-[18px] rounded-sm text-[11px] font-bold text-white ${p.original[i] !== b && p.dna.length === p.original.length ? 'ring-2 ring-slate-900' : ''}`} style={{ background: BASE[b] }}>{b}</button>)}</div>
        <p className='text-[11px] text-slate-500'>Click a base to change it.</p>
        <div className='flex flex-wrap gap-1.5'><Button tone='plain' onClick={() => change(`${p.dna.slice(0, 9)}C${p.dna.slice(9)}`)}>Insert one base</Button><Button tone='plain' onClick={() => change(p.dna.slice(0, 9) + p.dna.slice(10))}>Delete one base</Button></div>
      </Section>
      <div className='flex gap-2'><Button disabled={sim.running || sim.stage !== 'dna'} onClick={() => { Object.assign(sim, { stage: 'transcribe', at: 0, running: true }); play(); log('RNA polymerase copies the gene. RNA has U where DNA has T.') }}>Transcribe</Button><Button disabled={sim.running || !sim.stage || sim.stage === 'dna' || t.start < 0} onClick={() => { Object.assign(sim, { stage: 'translate', at: 0, running: true }); play(); log('The ribosome reads three bases at a time.') }}>Translate</Button></div>
      {t.start < 0 && <Note tone='warn'>There is no ATG start codon, so no protein is made.</Note>}
      {p.dna !== p.original && <Note>{mol.mutationEffect(p.original, p.dna)}.</Note>}
    </>
  )
}
function DogmaObserve() {
  const { p, sim } = useLive()
  if (!sim?.stage) return null
  const now = mol.translate(p.dna).protein, was = mol.translate(p.original).protein, made = sim.stage === 'translate' ? Math.floor(sim.at) : 0
  return <Section title='Codons and amino acids'><div className='flex flex-wrap gap-1'>{now.map((a, i) => <span key={i} className={`rounded border px-1.5 py-1 text-center text-[11px] leading-tight ${i < made ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 text-slate-500'} ${was[i]?.letter !== a.letter ? '!border-rose-400 !bg-rose-50 text-rose-900' : ''}`}><span className='block font-mono'>{a.codon}</span><strong>{a.amino}</strong></span>)}</div>{p.dna !== p.original && <p className='text-[11px] text-slate-500'>Red: different from the original protein.</p>}</Section>
}
export const dogmaModule = (): LabModule => ({ engine: mol.dogma as any, Scene: DogmaScene, Controls: DogmaControls, Observe: DogmaObserve, camera: { home: [0, 0.15, 5.6], target: [0, 0.12, 0], wide: 2.85 }, reading: () => { const p = bio().run!.params; return { protein: mol.translate(p.dna).protein.map((a) => a.amino).join('-') } as Record<string, string> } })

// ---- lac operon ----
const REGIONS: [string, number, number, string][] = [['CAP site', -2.3, 0.45, '#7c5cc4'], ['Promoter', -1.75, 0.5, '#d4a72c'], ['Operator', -1.2, 0.45, '#c9485b'], ['lacZ', -0.35, 1.05, '#0d9488'], ['lacY', 0.75, 0.95, '#2f9fa8'], ['lacA', 1.75, 0.85, '#3a86b8']]
function LacScene() {
  const { p, sim } = useLive(), rep = useRef<THREE.Group>(null), cap = useRef<THREE.Group>(null), pol = useRef<THREE.InstancedMesh>(null), enz = useRef<THREE.InstancedMesh>(null), sug = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), []), blob = useGeometry(() => lumpy(0.2, 0.2, 5, 3), []), tetra = useGeometry(() => lumpy(0.28, 0.24, 8, 3), []), lane = useRef<number[]>([0, 0.33, 0.66])
  const r = useMemo(() => { const q = seeded(19); return Array.from({ length: 60 }, () => [q(), q(), q()]) }, [])
  useFrame(({ clock }, dt) => {
    const s = runtime.sim, q = bio().run?.params, t = clock.elapsedTime
    if (!s || s.mrna === undefined || !q) return
    const a = mol.lac.activity(s, q as any), k = 1 - Math.exp(-dt * 3)
    if (rep.current) { const on = a.repressor > 0.5; rep.current.position.lerp(new THREE.Vector3(-1.2, on ? 0.18 : 1.05, on ? 0.1 : 0.25), k); rep.current.visible = q.mutation !== 'no-repressor' }
    if (cap.current) { const on = a.cap > 0.4; cap.current.position.lerp(new THREE.Vector3(-2.3, on ? 0.17 : 0.95, 0.1), k) }
    lane.current.forEach((x, i) => { const on = a.rate > 0.04 + i * 0.3; lane.current[i] = on ? (x + dt * 0.16) % 1 : x > 0.02 ? (x + dt * 0.16) % 1 : 0; const u = lane.current[i]; o.position.set(-1.75 + u * 3.9, 0.12, 0.12); o.rotation.set(0, u * 4, 0); o.scale.setScalar(on || u > 0.02 ? 1 : 0); o.updateMatrix(); pol.current?.setMatrixAt(i, o.matrix) })
    r.forEach((v, i) => {
      const n = s.enzyme * 60; o.position.set(-2.1 + v[0] * 4.2, -1.15 + v[1] * 0.75 + 0.03 * Math.sin(t + i), v[2] * 0.8 - 0.4); o.rotation.set(v[0] * 6, t * 0.2 + i, 0); o.scale.setScalar(i < n ? 0.34 : 0); o.updateMatrix(); enz.current?.setMatrixAt(i, o.matrix)
      const lac = i < 30, amount = lac ? q.lactose / 10 : q.glucose / 10; o.position.set(-2.2 + ((v[1] + t * 0.012) % 1) * 4.4, 1.3 + v[2] * 0.5 + 0.03 * Math.cos(t + i), v[0] * 0.8 - 0.4); o.scale.setScalar((i % 30) / 30 < amount ? 1 : 0); o.updateMatrix(); sug.current?.setMatrixAt(i, o.matrix); sug.current?.setColorAt(i, c.set(lac ? '#e08b3e' : '#3a6fc4'))
    })
    for (const m of [pol.current, enz.current, sug.current]) if (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
  })
  if (sim?.mrna === undefined) return null
  return (
    <group>
      <Runner engine={mol.lac as any} />
      <group position={[0, -0.12, 0]} scale={[1, 0.42, 0.42]}><Dna bases='ATGCCGTAAGCTTAGCGATCCTGATGCCGTAAGCTTAGCGATCCTGA' gap={0.104} state={() => ({ split: 0, wind: 1, grow: 0 })} spin={false} /></group>
      {REGIONS.map(([n, x, w, col]) => <group key={n} position={[x, -0.12, 0]}><RoundedBox args={[w - 0.05, 0.3, 0.3]} radius={0.05}><meshPhysicalMaterial color={col} transparent opacity={0.42} roughness={0.3} depthWrite={false} /></RoundedBox><Tag at={[0, -0.32, 0.1]} className='!text-[10px]'>{n}</Tag></group>)}
      <group ref={rep} position={[-1.2, 0.18, 0.1]}><mesh geometry={tetra}><meshPhysicalMaterial color='#c9485b' roughness={0.4} clearcoat={0.3} /></mesh><Tag at={[0, 0.42, 0]}>Repressor</Tag></group>
      <group ref={cap} position={[-2.3, 0.95, 0.1]}><mesh geometry={blob}><meshPhysicalMaterial color='#7c5cc4' roughness={0.4} clearcoat={0.3} /></mesh><Tag at={[0, 0.33, 0]}>CAP</Tag></group>
      <instancedMesh ref={pol} geometry={tetra} args={[undefined, undefined, 3]} frustumCulled={false}><meshPhysicalMaterial color='#94a3b8' roughness={0.4} transparent opacity={0.85} /></instancedMesh>
      <instancedMesh ref={enz} geometry={tetra} args={[undefined, undefined, 60]} frustumCulled={false}><meshPhysicalMaterial color='#0d9488' roughness={0.4} /></instancedMesh>
      <instancedMesh ref={sug} args={[undefined, undefined, 60]} frustumCulled={false}><dodecahedronGeometry args={[0.055, 0]} /><meshStandardMaterial roughness={0.4} /></instancedMesh>
      {p.lactose > 0 && <Tag at={[1.5, 1.9, 0]}>Orange: lactose</Tag>}{p.glucose > 0 && <Tag at={[-0.2, 1.9, 0]}>Blue: glucose</Tag>}{sim.enzyme > 0.1 && <Tag at={[1.9, -1.3, 0]}>Beta-galactosidase</Tag>}
    </group>
  )
}
function LacControls() {
  const { p, set } = useLive()
  return (
    <>
      <Slider label='Lactose' value={p.lactose} min={0} max={10} step={0.5} onChange={(lactose) => set({ lactose })} format={(v) => `${v} mM`} /><Slider label='Glucose' value={p.glucose} min={0} max={10} step={0.5} onChange={(glucose) => set({ glucose })} format={(v) => `${v} mM`} />
      <Choice label='IPTG (inducer that is not used up)' value={p.iptg ? 'on' : 'off'} options={[{ id: 'off', name: 'None' }, { id: 'on', name: 'Added' }]} onChange={(v) => set({ iptg: v === 'on' })} />
      <Choice label='Cell' columns={1} value={p.mutation} options={[{ id: 'none', name: 'Normal cell' }, { id: 'no-repressor', name: 'Mutant without repressor' }, { id: 'operator', name: 'Mutant operator: repressor cannot bind' }, { id: 'no-cap', name: 'Mutant without CAP' }]} onChange={(mutation) => { set({ mutation }); log(`Cell type: ${mutation === 'none' ? 'normal' : mutation.replace('-', ' ')}`) }} />
    </>
  )
}
function LacObserve() {
  const { p, sim } = useLive()
  if (sim?.mrna === undefined) return null
  const a = mol.lac.activity(sim, p as any)
  return (
    <>
      <div className='grid grid-cols-2 gap-2'><Stat label='Repressor on DNA' value={Math.round(a.repressor * 100)} unit='%' /><Stat label='CAP on DNA' value={Math.round(a.cap * 100)} unit='%' /><Stat label='Transcription' value={Math.round(a.rate * 100)} unit='%' /><Stat label='Enzyme' value={Math.round(sim.enzyme * 100)} unit='%' /></div>
      <Section title='Expression over time'><div className='h-40'><ResponsiveContainer><LineChart data={rows(sim.history as { t: number }[])} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='t' type='number' domain={['dataMin', 'dataMax']} unit=' min' {...axis} /><YAxis domain={[0, 100]} unit='%' {...axis} /><Tooltip labelFormatter={(t) => `${t} min`} /><Line name='mRNA' dataKey='mrna' stroke='#d97706' strokeWidth={2} dot={false} isAnimationActive={false} /><Line name='Enzyme' dataKey='enzyme' stroke='#0f766e' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div><p className='text-[11px] text-slate-500'>Orange: mRNA. Green: enzyme, which follows later.</p></Section>
    </>
  )
}
export const lacModule = (): LabModule => ({ engine: mol.lac as any, Scene: LacScene, Controls: LacControls, Observe: LacObserve, camera: { home: [0, 0.4, 6], target: [0, 0.2, 0], wide: 2.8 }, reading: () => { const s = runtime.sim, p = bio().run!.params; return s?.enzyme !== undefined ? { lactose: `${p.lactose} mM`, glucose: `${p.glucose} mM`, enzyme: `${Math.round(s.enzyme * 100)} %` } : ({} as Record<string, string>) } })

// ---- Gene transfer ----
const Cell = ({ at, color, plasmid, scale = 1 }: { at: V3; color: string; plasmid?: boolean; scale?: number }) => (
  <group position={at} scale={scale}><mesh rotation={[0, 0, Math.PI / 2]} renderOrder={2}><capsuleGeometry args={[0.36, 0.72, 16, 40]} /><meshPhysicalMaterial color={color} transparent opacity={0.36} roughness={0.2} clearcoat={0.6} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    <Tube pts={[[-0.42, 0.02, 0], [-0.2, 0.14, 0.08], [0, -0.1, -0.08], [0.18, 0.12, 0.06], [0.36, 0, 0], [0.2, -0.14, 0], [-0.05, 0.1, 0.1], [-0.3, -0.12, 0]]} closed r={0.018} color='#64748b' segments={120} />{plasmid && <mesh position={[0.28, 0.12, 0.16]}><torusGeometry args={[0.085, 0.02, 12, 40]} /><meshStandardMaterial color='#dc4a3d' roughness={0.35} /></mesh>}</group>
)
const Phage = () => <group><mesh position={[0, 0.34, 0]} scale={[1, 1.25, 1]}><icosahedronGeometry args={[0.13, 0]} /><meshPhysicalMaterial color='#7c5cc4' roughness={0.35} flatShading /></mesh><mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.028, 0.028, 0.2, 14]} /><meshStandardMaterial color='#a593d8' /></mesh>{[0, 1, 2, 3, 4, 5].map((i) => <group key={i} rotation={[0, (i / 6) * 6.283, 0]}><Tube pts={[[0.02, 0.03, 0], [0.12, 0.12, 0], [0.17, 0, 0]]} r={0.008} color='#a593d8' segments={16} /></group>)}</group>
function TransferScene() {
  const { p, sim } = useLive(), bead = useRef<THREE.Group>(null), pop = useRef<THREE.InstancedMesh>(null), got = useRef<THREE.Group>(null), pieces = useRef<THREE.Group>(null), phage = useRef<THREE.Group>(null), N = 260, o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), []), spots = useMemo(() => { const r = seeded(3); return Array.from({ length: N }, () => [r() * 4.6 - 2.3, r() * 0.62, r() * 3.14, r()]) }, []), rod = useGeometry(() => new THREE.CapsuleGeometry(0.03, 0.07, 6, 12), [])
  useFrame(({ clock }) => {
    const s = runtime.sim, q = bio().run?.params
    if (!s || s.donors === undefined || !q) return
    const cycle = s.running ? (clock.elapsedTime * 0.28) % 1 : 0, sum = s.donors + s.recipients + s.gained, shown = Math.min(N, 40 + (sum / 8000) * N)
    if (bead.current) { bead.current.visible = q.mode === 'conjugation' && s.running; bead.current.position.set(-0.75 + 1.5 * smooth(cycle * 1.3), 0.5, 0) }
    if (got.current) got.current.scale.setScalar(s.gained > 1 ? smooth(cycle > 0.6 || !s.running ? 1 : cycle * 1.2) : 0.001)
    pieces.current?.children.forEach((d, i) => { const f = (clock.elapsedTime * 0.12 + i / 7) % 1; d.visible = q.mode === 'transformation' && !(q.dnase && f > 0.35); d.position.set(-0.4 + f * 1.3 + 0.2 * Math.sin(i * 3), 1.15 - f * 0.65 + 0.12 * Math.cos(i * 5), 0.25 * Math.sin(i)); d.rotation.set(f * 5, i, f * 3); d.scale.setScalar(q.dnase ? 1 - f * 2 : 1) })
    if (phage.current) { phage.current.visible = q.mode === 'transduction'; const f = smooth(Math.min(1, cycle * 1.8)); phage.current.position.set(-1.1 + 2.2 * f, 0.88 + 0.5 * Math.sin(f * Math.PI), 0) }
    spots.forEach((v, i) => { const u = v[3] * sum, kind = u < s.donors ? '#0d9488' : u < s.donors + s.gained ? '#dc4a3d' : '#d4a72c'; o.position.set(v[0], -1.25 + v[1], 0.35); o.rotation.set(0, 0, v[2]); o.scale.setScalar(i < shown ? 1 : 0); o.updateMatrix(); pop.current?.setMatrixAt(i, o.matrix); pop.current?.setColorAt(i, c.set(kind)) })
    if (pop.current) { pop.current.instanceMatrix.needsUpdate = true; if (pop.current.instanceColor) pop.current.instanceColor.needsUpdate = true }
  })
  if (sim?.donors === undefined) return null
  return (
    <group>
      <Runner engine={mol.transfer as any} />
      <Cell at={[-1.15, 0.5, 0]} color='#0d9488' plasmid /><Cell at={[1.15, 0.5, 0]} color='#d4a72c' /><group ref={got} position={[1.43, 0.62, 0.16]}><mesh><torusGeometry args={[0.085, 0.02, 12, 40]} /><meshStandardMaterial color='#dc4a3d' roughness={0.35} /></mesh></group>
      <Tag at={[-1.15, 1.1, 0]}>Donor with the gene</Tag><Tag at={[1.35, 1.1, 0]}>Recipient</Tag>
      {p.mode === 'conjugation' && <Tube pts={[[-0.45, 0.5, 0], [0, 0.56, 0], [0.45, 0.5, 0]]} r={0.035} color='#0d9488' opacity={0.75} />}<group ref={bead} visible={false}><mesh><sphereGeometry args={[0.055, 18, 14]} /><meshStandardMaterial color='#dc4a3d' /></mesh></group>
      <group ref={pieces}>{Array.from({ length: 7 }, (_, i) => <group key={i} visible={false}><Tube pts={[[-0.12, 0, 0], [-0.04, 0.05, 0.03], [0.04, -0.04, 0], [0.12, 0.02, 0]]} r={0.016} color='#dc4a3d' segments={24} /></group>)}</group><group ref={phage} visible={false}><Phage /></group>
      <mesh position={[0, -0.94, 0.28]}><planeGeometry args={[4.9, 0.95]} /><meshStandardMaterial color='#f7fafb' roughness={0.9} /></mesh><instancedMesh ref={pop} geometry={rod} args={[undefined, undefined, N]} frustumCulled={false}><meshStandardMaterial roughness={0.4} /></instancedMesh><Tag at={[-1.7, -0.36, 0.4]}>The whole population</Tag>
    </group>
  )
}
function TransferControls() {
  const { p, set, sim } = useLive()
  if (sim?.donors === undefined) return null
  const text = { conjugation: 'A pilus joins two cells, and a copy of the plasmid moves across. The donor keeps its copy.', transformation: 'The recipient takes up free DNA from dead cells.', transduction: 'A bacteriophage carries bacterial DNA by mistake.' }[p.mode as string]
  return (
    <>
      <Choice label='Way of transfer' columns={1} value={p.mode} options={[{ id: 'conjugation', name: 'Conjugation: cell to cell' }, { id: 'transformation', name: 'Transformation: free DNA' }, { id: 'transduction', name: 'Transduction: by a phage' }]} onChange={(mode) => { if (sim.gained > 50) mark('compared'); const f = mol.transfer.create(); Object.assign(sim, { ...f, events: sim.events }); set({ mode }); log(`Way of transfer: ${mode}`) }} /><p className='text-xs text-slate-700'>{text}</p>
      <Button onClick={() => { sim.running = !sim.running; play(); refresh() }}>{sim.running ? 'Pause' : sim.t ? 'Continue' : 'Mix the harmless model cells'}</Button>
      <Slider label={p.mode === 'conjugation' ? 'Contact between cells' : p.mode === 'transformation' ? 'Free DNA' : 'Phages'} value={p.contact} min={0} max={1} step={0.05} onChange={(contact) => set({ contact })} format={(v) => `${Math.round(v * 100)} %`} />
      <Choice label='DNase (destroys free DNA)' value={p.dnase ? 'on' : 'off'} options={[{ id: 'off', name: 'None' }, { id: 'on', name: 'Added' }]} onChange={(v) => set({ dnase: v === 'on' })} /><Choice label='Selection (only cells with the gene survive)' value={p.selection ? 'on' : 'off'} options={[{ id: 'off', name: 'None' }, { id: 'on', name: 'Applied' }]} onChange={(v) => set({ selection: v === 'on' })} />
    </>
  )
}
function TransferObserve() {
  const { sim } = useLive()
  if (sim?.donors === undefined) return null
  return (
    <>
      <div className='grid grid-cols-2 gap-2'><Stat label='Recipients with the gene' value={Math.round((100 * sim.gained) / Math.max(1, sim.gained + sim.recipients))} unit='%' /><Stat label='Time' value={Math.round(sim.t)} unit='min' /></div>
      <Section title='Number of cells'><div className='h-40'><ResponsiveContainer><LineChart data={rows(sim.history as { t: number }[])} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='t' type='number' domain={[0, 'dataMax']} unit=' min' {...axis} /><YAxis {...axis} /><Tooltip labelFormatter={(t) => `${t} min`} /><Line name='Donors' dataKey='donors' stroke='#0d9488' strokeWidth={2} dot={false} isAnimationActive={false} /><Line name='Recipients' dataKey='recipients' stroke='#c99a1c' strokeWidth={2} dot={false} isAnimationActive={false} /><Line name='Gained the gene' dataKey='gained' stroke='#dc4a3d' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div><p className='text-[11px] text-slate-500'>Green: donors. Yellow: recipients. Red: recipients that gained the gene.</p></Section>
    </>
  )
}
export const transferModule = (): LabModule => ({ engine: mol.transfer as any, Scene: TransferScene, Controls: TransferControls, Observe: TransferObserve, camera: { home: [0, 0.2, 5.6], target: [0, 0, 0] }, reading: () => { const s = runtime.sim, p = bio().run!.params; return s?.t ? { mode: p.mode, minutes: Math.round(s.t), gained: Math.round(s.gained) } : ({} as Record<string, string>) } })
