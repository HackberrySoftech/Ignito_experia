/** Identification and diagnosis: biochemical panel, sequence comparison, ELISA, agglutination, cell counting, pathology and cases. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as THREE from 'three'
import { CASES } from '@biology/data/cases.js'
import * as blood from '@biology/engines/bloodCellEngine.js'
import * as lab from '@biology/engines/diagnosticEngine.js'
import * as ident from '@biology/engines/identificationEngine.js'
import { Thumb } from '../components/Thumb'
import { ViewerBar } from '../components/ViewerBar'
import { axis, Button, Choice, Note, Section, Slider } from '../components/ui'
import { findDisease } from '../diseases/catalogue'
import { drawRbc, drawWbc, finalLook, WBC_R, type FieldConfig } from '../microscope/draw'
import { Eyepiece, FieldPicture, useSlides } from '../microscope/Eyepiece'
import { useOrganisms } from '../organisms/list'
import { Turned } from '../organisms/Viewer'
import { findOrgan } from '../organs/catalogue'
import { OrganScene } from '../organs/OrganScene'
import { VIEW } from '../organs/Libraries'
import { lumpy, seeded, Tag, Tube, useGeometry } from '../scene/parts'
import { Stage } from '../scene/Stage'
import { bio, runtime, useBio } from '../store'
import { BASE, Liquid, Plate, Rack, Table, TestTube } from './glass'
import { DRUGS, paintAst, paintPlate } from './plates'
import { mark, Runner, useLive, type LabModule } from './run'

const refresh = () => bio().set({ tick: bio().tick + 1 }), play = () => bio().set({ playing: true })
const log = (t: string, k?: 'info' | 'good' | 'warn') => bio().addLog(t, k)
type Test = keyof typeof ident.TESTS
const TESTS = Object.keys(ident.TESTS) as Test[]

// ---- Biochemical panel ----
function PanelScene() {
  const { p, sim } = useLive(), bubbles = useRef<THREE.Group>(null)
  useFrame(({ clock }) => bubbles.current?.children.forEach((b, i) => { const f = (clock.elapsedTime * 0.9 + i * 0.13) % 1; b.position.set(0.05 * Math.sin(i * 2.6), 0.08 + f * 0.36, 0.05 * Math.cos(i * 2.6)) }))
  if (!sim?.done) return null
  const tube = (t: Test, i: number) => {
    const row = i < 6 ? 0 : 1, n = row ? 5 : 6, x = ((i - row * 6) - (n - 1) / 2) * 0.62, d = sim.done[t], run = sim.running === t, T = ident.TESTS[t], start = T.colors[1], goal = d ? T.colors[d === '+' ? 0 : 1] : run ? `#${new THREE.Color(start).lerp(new THREE.Color(T.colors[ident.result(p.isolate, t) === '+' ? 0 : 1]), sim.progress).getHexString()}` : null
    const ring = t === 'indole' && d
    return (
      <group key={t} position={[x, row ? -0.92 : -0.2, row ? 0.55 : -0.45]} onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); start_(t) }}>
        <group position={[0, 0.04, 0]}><TestTube color={ring ? '#efe6c0' : goal ?? '#eef0e6'} opacity={goal ? 0.92 : 0.45} level={0.48} height={0.85} />{ring && <mesh position={[0, 0.41, 0]}><cylinderGeometry args={[0.095, 0.095, 0.05, 32]} /><Liquid c={goal!} o={0.95} /></mesh>}</group>
        {t === 'catalase' && d === '+' && <group ref={bubbles}>{Array.from({ length: 9 }, (_, k) => <mesh key={k}><sphereGeometry args={[0.014, 10, 8]} /><meshStandardMaterial color='#ffffff' /></mesh>)}</group>}
        <Tag at={[0, 1.02, 0]} className={d ? (d === '+' ? '!bg-emerald-700' : '!bg-slate-600') : '!bg-white !text-slate-800 ring-1 ring-slate-300'}>{T.name}{d ? ` ${d === '+' ? '+' : '−'}` : ''}</Tag>
      </group>
    )
  }
  return <group><Runner engine={{ ...ident, step: (s: any, q: any, dt: number) => { const t = ident.step(s, q, dt) as Test | null; if (t) log(`${ident.TESTS[t].name}: ${s.done[t] === '+' ? ident.TESTS[t].pos : ident.TESTS[t].neg}. ${ident.TESTS[t].text}`, 'good') } } as any} /><Table w={4.6} /><group position={[0, -0.2, -0.45]}><Rack n={6} gap={0.62} /></group><group position={[0, -0.92, 0.55]}><Rack n={5} gap={0.62} /></group><RoundedBox args={[4.1, 0.62, 0.55]} radius={0.03} position={[0, -0.6, -0.45]}><meshStandardMaterial color='#dfe8ec' roughness={0.6} /></RoundedBox>{TESTS.map(tube)}</group>
}
const start_ = (t: Test) => { const e = ident.startTest(runtime.sim, t); if (e) log(e, 'warn'); else { play(); refresh() } }
const unknown = (i: string) => `Unknown isolate ${ident.UNKNOWN.indexOf(i) + 1}`
export const biochemicalModule = (): LabModule => ({
  engine: { defaults: ident.defaults, create: ident.create, step: ident.step as any }, Scene: PanelScene, camera: { home: [0, 0.7, 5.6], target: [0, -0.1, 0] },
  Controls: () => {
    const { p, set, sim } = useLive(), rank = useMemo(() => (sim?.done ? ident.match(sim.done) : []), [sim?.done]), n = Object.keys(sim?.done ?? {}).length
    if (!sim?.done) return null
    const good = rank.filter((r) => !r.conflicts.length), right = sim.answer === p.isolate, clash = rank.find((r) => r.id === sim.answer)?.conflicts as Test[] | undefined
    return (
      <>
        <label className='block text-xs text-slate-600'>Synthetic isolate<select value={p.isolate} onChange={(e) => { Object.assign(sim, { done: {}, running: null, progress: 0, answer: null }); set({ isolate: e.target.value }); log(`${unknown(e.target.value)} on the bench`) }} className='mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900'>{ident.UNKNOWN.map((i) => <option key={i} value={i}>{unknown(i)}</option>)}</select></label>
        <Section title='Run a test'><div className='grid grid-cols-2 gap-1'>{TESTS.map((t) => { const d = sim.done[t]; return <button key={t} type='button' title={ident.TESTS[t].text} disabled={Boolean(d) || Boolean(sim.running)} onClick={() => start_(t)} className={`rounded-md border px-2 py-1.5 text-left text-xs ${d ? 'border-slate-200 bg-slate-50' : 'border-slate-200 hover:border-primary/60 disabled:opacity-60'}`}><span className='block font-medium text-slate-900'>{ident.TESTS[t].name}</span><span className='text-[11px] text-slate-500'>{sim.running === t ? 'Reacting…' : d ? (d === '+' ? ident.TESTS[t].pos : ident.TESTS[t].neg) : 'Not done'}</span></button> })}</div></Section>
        {n > 0 && <Section title={`Species that fit all ${n} ${n === 1 ? 'result' : 'results'}: ${good.length}`}><div className='flex flex-wrap gap-1.5'>{rank.slice(0, Math.max(good.length, 4)).map((r) => <button key={r.id} type='button' aria-pressed={sim.answer === r.id} disabled={n < 3} title={n < 3 ? 'Run at least three tests first' : undefined} onClick={() => { sim.answer = r.id; if (r.id === p.isolate) mark('identified'); refresh() }} className={`rounded-full border px-2.5 py-1 text-xs italic ${sim.answer === r.id ? 'border-primary bg-red-50' : r.conflicts.length ? 'border-slate-200 text-slate-400' : 'border-slate-400 text-slate-900'} disabled:cursor-not-allowed`}>{r.name}</button>)}</div>
          {sim.answer && <Note tone={right ? 'info' : 'warn'}>{right ? (good.length === 1 ? 'Your results leave only this species.' : `This fits, but ${good.length - 1} other species fit too. Another test would separate them.`) : clash?.length ? `This does not fit: ${clash.map((t) => ident.TESTS[t].name.toLowerCase()).join(', ')}.` : 'This fits so far, but it is not certain yet. Run a test that separates the remaining species.'}</Note>}</Section>}
      </>
    )
  },
  Observe: () => null, reading: () => { const s = runtime.sim; return s?.done && Object.keys(s.done).length ? { isolate: unknown(bio().run!.params.isolate), ...s.done } : ({} as Record<string, string>) },
})

// ---- Sequence comparison ----
/** Four coloured traces as a sequencer would print them. */
function Trace({ seq, against, from, to }: { seq: string; against?: string; from: number; to: number }) {
  const n = to - from, W = n * 24, H = 92
  const path = (b: string) => { let d = `M0 ${H - 18}`; for (let x = 0; x <= W; x += 2) { let y = 0; for (let i = from; i < to; i++) if (seq[i] === b) { const c = (i - from + 0.5) * 24; y += Math.exp(-(((x - c) / 7) ** 2)) * (0.72 + 0.28 * Math.sin(i * 12.9)) } d += `L${x} ${(H - 18 - y * 62).toFixed(1)}` } return d }
  return <svg viewBox={`0 0 ${W} ${H + (against ? 20 : 0)}`} className='w-full' role='img' aria-label={`Bases ${from + 1} to ${to}: ${seq.slice(from, to)}`}>{against && [...seq.slice(from, to)].map((b, i) => b !== against[from + i] && <rect key={i} x={i * 24} y={0} width={24} height={H + 20} fill='#fde2e2' />)}{['A', 'C', 'G', 'T'].map((b) => <path key={b} d={path(b)} fill='none' stroke={BASE[b]} strokeWidth={2} />)}{[...seq.slice(from, to)].map((b, i) => <text key={i} x={i * 24 + 12} y={H - 2} textAnchor='middle' fontSize={14} fontWeight={700} fill={BASE[b]}>{b}</text>)}{against && [...against.slice(from, to)].map((b, i) => <text key={i} x={i * 24 + 12} y={H + 15} textAnchor='middle' fontSize={13} fill={b === seq[from + i] ? '#94a3b8' : '#b91c1c'} fontWeight={b === seq[from + i] ? 400 : 700}>{b}</text>)}</svg>
}
const S = ident.SAMPLES
export const sequenceModule = (): LabModule => {
  const pick = (sample: string) => { Object.assign(runtime.sim, { hits: null, open: null, answer: null }); bio().setParam({ sample }) }
  return {
    engine: { defaults: { sample: 's1' }, create: () => ({ hits: null, open: null, answer: null, events: {} }), step: () => undefined }, still: true,
    View: () => {
      const { p, sim } = useLive(), seq = S[p.sample as keyof typeof S].seq, ref = ident.REFERENCES.find((r) => r.id === sim.open)
      return <div className='h-full space-y-4 overflow-y-auto p-6 pb-20'><h2 className='text-sm font-semibold text-slate-900'>{S[p.sample as keyof typeof S].name}: 16S-style marker, 60 bases</h2>
        <div className='space-y-3 rounded-xl border border-slate-200 bg-white p-4'>{[0, 20, 40].map((f) => <Trace key={f} seq={seq} against={ref?.seq} from={f} to={f + 20} />)}</div>
        <p className='flex flex-wrap gap-4 text-xs text-slate-600'>{['A', 'C', 'G', 'T'].map((b) => <span key={b} className='flex items-center gap-1.5'><span className='h-2.5 w-2.5 rounded-sm' style={{ background: BASE[b] }} />{{ A: 'Adenine', C: 'Cytosine', G: 'Guanine', T: 'Thymine' }[b]}</span>)}{ref && <span>Lower row: {ref.name}. Differences have a red background.</span>}</p></div>
    },
    Controls: () => {
      const { p, sim } = useLive(), seq = S[p.sample as keyof typeof S].seq
      return (
        <>
          <Choice label='Synthetic sample' columns={3} value={p.sample} options={Object.entries(S).map(([id, s]) => ({ id, name: s.name }))} onChange={pick} />
          <Button disabled={Boolean(sim.hits)} onClick={() => { sim.hits = ident.search(seq); mark('searched'); log('Sequence compared with five synthetic references', 'good'); refresh() }}>Compare with the references</Button>
          {sim.hits && <Section title='Best matches'><ul className='space-y-1'>{sim.hits.map((h: any) => <li key={h.id}><button type='button' aria-pressed={sim.open === h.id} onClick={() => { sim.open = h.id; mark('aligned'); refresh() }} className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs ${sim.open === h.id ? 'border-primary bg-red-50' : 'border-slate-200 hover:border-slate-300'}`}><span className='italic'>{h.name.replace(' (synthetic reference)', '')}</span><span className='font-semibold tabular-nums'>{h.identity.toFixed(1)} %</span></button></li>)}</ul></Section>}
          {sim.open && <Button tone='plain' onClick={() => { sim.answer = sim.open; const best = sim.hits[0]; if (sim.open === best.id) { mark('identified'); log(`Best match: ${best.name}`, 'good') } refresh() }}>Name this as the best match</Button>}
          {sim.answer && <Note tone={sim.answer === sim.hits?.[0].id ? 'info' : 'warn'}>{sim.answer === sim.hits?.[0].id ? 'Yes: no other reference shares more bases with the sample. In practice about 98.7 % identity over the full 1,500 base gene supports the same species.' : 'Another reference shares more bases. Compare the percentages.'}</Note>}
          <p className='text-[11px] text-slate-500'>All sequences are synthetic and are not database entries.</p>
        </>
      )
    },
    Observe: () => null, reading: () => { const s = runtime.sim; return s?.hits ? { sample: bio().run!.params.sample, best: s.hits[0].name, identity: `${s.hits[0].identity.toFixed(1)} %` } : ({} as Record<string, string>) },
  }
}

// ---- ELISA ----
const E = lab.elisa, names = Object.keys(lab.ELISA_SAMPLES) as (keyof typeof lab.ELISA_SAMPLES)[]
/** Contents of the plate: columns 1-2 hold standards, 4-5 the samples. */
const contents = (r: number, c: number): { name: string; pg: number } | null => (c < 2 ? { name: `Standard ${lab.STANDARDS[r]} pg/mL`, pg: lab.STANDARDS[r] } : (c === 3 || c === 4) && r < 4 ? { name: `Sample ${names[r]}`, pg: lab.ELISA_SAMPLES[names[r]] } : null)
const Antibody = ({ at, color, flip, enzyme }: { at: [number, number, number]; color: string; flip?: boolean; enzyme?: boolean }) => <group position={at} rotation={[flip ? Math.PI : 0, 0, 0]}><Tube pts={[[0, 0, 0], [0, 0.16, 0]]} r={0.022} color={color} segments={8} />{[-1, 1].map((s) => <Tube key={s} pts={[[0, 0.15, 0], [s * 0.05, 0.22, 0], [s * 0.1, 0.32, 0]]} r={0.022} color={color} segments={12} />)}{enzyme && <mesh position={[0, -0.05, 0]}><sphereGeometry args={[0.055, 18, 14]} /><meshStandardMaterial color='#e0a800' /></mesh>}</group>
function ElisaScene() {
  const { p, sim } = useLive(), antigen = useGeometry(() => lumpy(0.075, 0.25, 6, 3), [])
  if (sim?.step === undefined) return null
  const at = (id: string) => { const i = lab.ELISA_STEPS.findIndex((s) => s.id === id); return sim.step > i ? 1 : sim.step === i && sim.running ? sim.progress : 0 }, colour = (pg: number) => `#${new THREE.Color('#f4f8fa').lerp(new THREE.Color(at('read') >= 1 ? '#e8a800' : '#f0c62e'), Math.min(1, (E.od(pg, p as any) / 2.4) * at('substrate'))).getHexString()}`
  const well = (r: number, c: number) => { const x = contents(r, c); return !x || !at('coat') ? null : at('substrate') ? colour(x.pg) : at('sample') ? '#e6eef2' : '#eff5f7' }, sel: [number, number] = sim.well ?? [7, 0], now = contents(sel[0], sel[1])!, bound = Math.round(7 * Math.min(1, (E.od(now.pg, p as any) - E.od(0, p as any)) / 2.0)), free = at('wash2') >= 1 ? Math.max(0, 3 - p.washes) : 0
  return (
    <group>
      <Runner engine={{ ...E, step: (s: any, q: any, dt: number) => { const d = E.step(s, q, dt); if (d) log(`${d.title}. ${d.text}`, 'good') } } as any} />
      <group position={[-1.1, -0.35, 0.35]} rotation={[0.35, 0.18, 0]} scale={0.88}><Plate well={well} selected={sel} pick={(r, c) => { if (contents(r, c)) { sim.well = [r, c]; refresh() } }} /><Tag at={[-1.2, 0.25, -1.25]}>Standards</Tag><Tag at={[-0.48, 0.25, -1.25]}>Samples</Tag></group>
      <group position={[1.65, -0.75, 0]}>
        <mesh position={[0, 0.75, -0.25]}><planeGeometry args={[1.75, 1.6]} /><meshStandardMaterial color={at('substrate') ? colour(now.pg) : '#f4f8fa'} roughness={0.9} /></mesh><RoundedBox args={[1.95, 0.12, 0.6]} radius={0.03} position={[0, -0.1, 0]}><meshStandardMaterial color='#b8c9d2' /></RoundedBox>{[-0.93, 0.93].map((x) => <RoundedBox key={x} args={[0.1, 1.75, 0.6]} radius={0.03} position={[x, 0.75, 0]}><meshStandardMaterial color='#cfdce3' /></RoundedBox>)}
        {Array.from({ length: 7 }, (_, i) => { const x = -0.72 + i * 0.24, has = i < bound && at('sample') > 0.5, drop = (id: string) => (1 - Math.min(1, at(id) * 1.4)) * 0.9; return <group key={i}>{at('coat') > 0 && <Antibody at={[x, -0.03 + drop('coat'), 0]} color='#3a6fc4' />}{has && <mesh geometry={antigen} position={[x, 0.37 + drop('sample'), 0]}><meshStandardMaterial color='#c9485b' roughness={0.4} /></mesh>}{has && at('detect') > 0 && <Antibody at={[x, 0.78 + drop('detect'), 0]} color='#0d9488' flip enzyme />}</group> })}
        {at('sample') > 0 && at('wash1') < 1 && [0, 1, 2, 3].map((i) => <mesh key={i} position={[-0.6 + i * 0.4, 0.95 + 0.12 * (i % 2) + at('wash1') * 1.2, 0]}><sphereGeometry args={[0.05, 14, 10]} /><meshStandardMaterial color='#94a3b8' /></mesh>)}
        {at('detect') > 0.5 && (at('wash2') < 1 ? 3 : free) > 0 && Array.from({ length: at('wash2') < 1 ? 3 : free }, (_, i) => <Antibody key={i} at={[-0.5 + i * 0.5, 1.15 + at('wash2') * (at('wash2') < 1 ? 1 : 0), 0.05]} color='#0d9488' enzyme />)}
        <Tag at={[0, 1.85, 0]}>One well, enlarged: {now.name}</Tag>
      </group>
    </group>
  )
}
export const elisaModule = (): LabModule => ({
  engine: E as any, Scene: ElisaScene, camera: { home: [0.2, 1.1, 5.8], target: [0.2, 0, 0], wide: 2.9 },
  Controls: () => {
    const { p, set, sim } = useLive()
    if (sim?.step === undefined) return null
    const next = lab.ELISA_STEPS[sim.step]
    return <><Slider label='Rounds of washing' value={p.washes} min={0} max={5} onChange={(washes) => set({ washes })} /><ol className='space-y-1'>{lab.ELISA_STEPS.map((s, i) => <li key={s.id} className={`flex justify-between rounded px-1 py-0.5 text-xs ${i === sim.step ? 'bg-red-50 font-semibold' : 'text-slate-600'}`}><span>{i + 1}. {s.title}</span>{i < sim.step && <span className='text-emerald-700'>done</span>}</li>)}</ol>{next ? <><p className='text-xs text-slate-700'>{next.text}</p><Button disabled={sim.running} onClick={() => { E.start(sim); play() }}>{sim.running ? 'Working…' : next.title}</Button></> : <Note>The plate is read. Click a well, or compare the samples with the curve.</Note>}</>
  },
  Observe: () => {
    const { p, set, sim } = useLive()
    if (!sim || sim.step < lab.ELISA_STEPS.length) return null
    const curve = lab.STANDARDS.map((c) => ({ c, od: +E.od(c, p as any).toFixed(3) }))
    return (
      <>
        <Section title='Standard curve'><div className='h-44'><ResponsiveContainer><LineChart data={curve} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='c' type='number' domain={[0, 1000]} {...axis} /><YAxis domain={[0, 3]} {...axis} /><Tooltip labelFormatter={(c) => `${c} pg/mL`} formatter={(v) => [v, 'Absorbance']} /><Line dataKey='od' type='monotone' stroke='#0f766e' strokeWidth={2} dot={{ r: 2.5 }} isAnimationActive={false} />{names.map((n) => <ReferenceDot key={n} x={lab.ELISA_SAMPLES[n]} y={E.od(lab.ELISA_SAMPLES[n], p as any)} r={4} fill='#d97706' stroke='#fff' label={{ value: n, fontSize: 10, position: 'top' }} />)}</LineChart></ResponsiveContainer></div><p className='text-[11px] text-slate-500'>Concentration in pg/mL against absorbance at 450 nm.</p></Section>
        <table className='w-full text-left text-xs'><thead className='text-slate-500'><tr><th className='py-1 font-medium'>Sample</th><th className='text-right font-medium'>Absorbance</th><th className='text-right font-medium'>pg/mL</th><th className='pl-3 font-medium'>Result</th></tr></thead><tbody>{names.map((n) => { const od = E.od(lab.ELISA_SAMPLES[n], p as any), c = E.concentration(od, p as any); return <tr key={n} className='border-t border-slate-100'><td className='py-1.5 font-semibold'>{n}</td><td className='text-right tabular-nums'>{od.toFixed(2)}</td><td className='text-right tabular-nums'>{c.toFixed(0)}</td><td className='pl-3'>{c >= p.cutoff ? 'Above cut-off' : 'Below cut-off'}</td></tr> })}</tbody></table>
        <Slider label='Cut-off' value={p.cutoff} min={10} max={400} step={10} onChange={(cutoff) => set({ cutoff })} format={(v) => `${v} pg/mL`} />
        {p.washes < 2 && <Note tone='warn'>With little washing, even the empty standard is coloured. Weak samples can no longer be told from background.</Note>}
      </>
    )
  },
  reading: () => { const s = runtime.sim, p = bio().run!.params; return s?.step >= lab.ELISA_STEPS.length ? { washes: p.washes, ...Object.fromEntries(names.map((n) => [n, `${E.concentration(E.od(lab.ELISA_SAMPLES[n], p as any), p as any).toFixed(0)} pg/mL`])) } : ({} as Record<string, string>) },
})

// ---- Blood group and antibody titre ----
const A = lab.agglutination, SERA = [{ id: 'A', name: 'Anti-A', color: '#4a7fd0' }, { id: 'B', name: 'Anti-B', color: '#e0bf33' }, { id: 'D', name: 'Anti-D', color: '#dfe5e8' }]
function Drop({ serum, x }: { serum: (typeof SERA)[number]; x: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), N = 240, o = useMemo(() => new THREE.Object3D(), []), list = useMemo(() => { const r = seeded(x * 10 + 41); return Array.from({ length: N }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * 0.42; return { x: Math.cos(a) * d, y: Math.sin(a) * d, c: Math.floor(r() * 9), a: r() * 6.283, d: Math.sqrt(r()) * 0.062, h: r() } }) }, [x]), clumps = useMemo(() => Array.from({ length: 9 }, (_, i) => [0.3 * Math.sqrt((i + 0.4) / 9) * 1.15 * Math.cos(i * 2.4), 0.3 * Math.sqrt((i + 0.4) / 9) * 1.15 * Math.sin(i * 2.4)]), [])
  const { p, sim } = useLive()
  useFrame(({ clock }) => { const s = runtime.sim, on = s?.drops?.[serum.id], f = A.reacts(serum.id, bio().run!.params as any) ? s.mixed : 0, w = s.mixed > 0 && s.mixed < 1 ? 0.03 : 0; list.forEach((q, i) => { const k = clumps[q.c]; o.position.set(q.x + (k[0] + Math.cos(q.a) * q.d - q.x) * f + w * Math.sin(clock.elapsedTime * 5 + i), 0.06 + q.h * 0.03 * (1 + f), q.y + (k[1] + Math.sin(q.a) * q.d - q.y) * f + w * Math.cos(clock.elapsedTime * 5 + i)); o.scale.set(1, 0.45, 1).multiplyScalar(on ? 1 : 0); o.updateMatrix(); ref.current?.setMatrixAt(i, o.matrix) }); if (ref.current) ref.current.instanceMatrix.needsUpdate = true })
  const done = sim.mixed >= 1, yes = A.reacts(serum.id, p as any)
  return <group position={[x, 0, 0]}><mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.5, 0.515, 60]} /><meshBasicMaterial color='#94a3b8' /></mesh>{sim.drops[serum.id] && <mesh position={[0, 0.03, 0]} scale={[1, 0.16, 1]}><sphereGeometry args={[0.47, 40, 16, 0, 6.3, 0, 1.57]} /><Liquid c={`#${new THREE.Color(serum.color).lerp(new THREE.Color('#c5303a'), yes ? 0.45 - 0.35 * sim.mixed : 0.62).getHexString()}`} o={0.62} /></mesh>}<instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}><sphereGeometry args={[0.022, 10, 8]} /><meshStandardMaterial color='#a31220' roughness={0.4} /></instancedMesh><Tag at={[0, 0.42, -0.55]}>{serum.name}{done ? (yes ? ': clumps' : ': smooth') : ''}</Tag></group>
}
function ImmunoScene() {
  const { p, sim } = useLive()
  if (!sim?.drops) return null
  return (
    <group>
      <Runner engine={A as any} /><Table w={5} d={3.4} y={-0.62} />
      <group position={[0, -0.6, -0.55]}><RoundedBox args={[3.7, 0.05, 1.35]} radius={0.02}><meshStandardMaterial color='#ffffff' roughness={0.5} /></RoundedBox>{SERA.map((s, i) => <Drop key={s.id} serum={s} x={(i - 1) * 1.2} />)}</group>
      <group position={[0, -0.6, 0.85]}><RoundedBox args={[4.1, 0.16, 0.72]} radius={0.05}><meshPhysicalMaterial color='#eaf3f6' transparent opacity={0.9} clearcoat={0.6} /></RoundedBox>{A.dilutions.map((d, i) => { const yes = A.positive(d, p as any), f = Math.max(0, Math.min(1, sim.tubes * 1.6 - i * 0.08)); return <group key={d} position={[(i - 3) * 0.56, 0.085, 0]}><mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.22, 40]} /><meshStandardMaterial color='#fbfdfd' /></mesh>{sim.tubes > 0 && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} scale={yes ? 1 : 1 - 0.62 * f}><circleGeometry args={[0.2, 40]} /><meshStandardMaterial color={yes ? '#d98a90' : '#a31220'} transparent opacity={yes ? 0.55 + 0.25 * f : 0.6 + 0.4 * f} roughness={0.9} /></mesh>}<Tag at={[0, 0.2, 0.42]}>1:{d}</Tag></group> })}</group>
      <Tag at={[-1.85, -0.2, 0.55]}>Antibody dilution row</Tag>
    </group>
  )
}
export const immunologyModule = (): LabModule => ({
  engine: { ...A } as any, Scene: ImmunoScene, camera: { home: [0, 3.0, 4.1], target: [0, -0.5, 0.1], wide: 2.5 },
  Controls: () => {
    const { p, set, sim } = useLive()
    if (!sim?.drops) return null
    const fresh = (more: object) => { if (sim.mixed >= 1 || sim.tubes >= 1) mark('compared'); Object.assign(sim, { drops: {}, mixed: 0, tubes: 0 }); set(more); refresh() }, left = SERA.filter((s) => !sim.drops[s.id])
    return (
      <>
        <Choice label='Synthetic blood sample' columns={3} value={`${p.group}${p.rh ? '+' : '-'}`} options={[['A', true], ['B', true], ['AB', true], ['O', true], ['A', false], ['O', false]].map(([g, r], i) => ({ id: `${g}${r ? '+' : '-'}`, name: `Sample ${i + 1}` }))} onChange={(v) => fresh({ group: v.slice(0, -1), rh: v.endsWith('+') })} />
        <Section title='1. Blood group'>{left.length ? <div className='flex flex-wrap gap-1.5'>{left.map((s) => <Button key={s.id} tone='plain' onClick={() => { sim.drops = { ...sim.drops, [s.id]: true }; log(`${s.name} added`); if (left.length === 1) { play(); log('The drops are mixed') } refresh() }}>Add {s.name}</Button>)}</div> : <Note>{sim.mixed < 1 ? 'Mixing…' : `Clumps with ${SERA.filter((s) => A.reacts(s.id, p as any)).map((s) => s.name.toLowerCase()).join(' and ') || 'none of the sera'}: group ${p.group}, Rh ${p.rh ? 'positive' : 'negative'}.`}</Note>}</Section>
        <Section title='2. Antibody titre'><Slider label='Antibody in the serum' value={Math.log2(p.titre / 20)} min={0} max={6} onChange={(v) => fresh({ titre: 20 * 2 ** v })} format={(v) => ['very low', 'low', 'low', 'medium', 'high', 'high', 'very high'][v]} /><Button disabled={sim.tubes > 0} onClick={() => { sim.tubes = 0.001; play(); log('Serum diluted step by step and mixed with test cells') }}>Run the dilution row</Button>{sim.tubes >= 1 && <Note>The last well with a spread layer is 1:{p.titre}. This is the titre. A small dark dot means no clumping.</Note>}</Section>
        <p className='text-[11px] text-slate-500'>A spread layer means that antibodies link the cells into a net.</p>
      </>
    )
  },
  Observe: () => null, reading: () => { const s = runtime.sim, p = bio().run!.params; return s?.mixed >= 1 ? { group: `${p.group} Rh ${p.rh ? 'positive' : 'negative'}`, ...(s.tubes >= 1 ? { titre: `1:${p.titre}` } : {}) } : ({} as Record<string, string>) },
})

// ---- White cell differential ----
const WBC_NAME: Record<string, string> = { neutrophil: 'Neutrophil', lymphocyte: 'Lymphocyte', monocyte: 'Monocyte', eosinophil: 'Eosinophil', basophil: 'Basophil' }
const WBC_SIGN: Record<string, string> = { neutrophil: 'Nucleus with three to five lobes, fine pale granules', lymphocyte: 'Round dark nucleus that almost fills the cell', monocyte: 'Largest cell, folded nucleus, grey-blue plasma', eosinophil: 'Two lobes, large orange granules', basophil: 'Dark violet granules that hide the nucleus' }
function CellPicture({ type, seed, className, field = 26 }: { type: string; seed: number; className: string; field?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current?.getContext('2d'); if (!c) return
    const s = 560, k = s / field, r = seeded(seed * 31 + 7)
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fdf8f1'; c.fillRect(0, 0, s, s); c.setTransform(k, 0, 0, k, s / 2, s / 2)
    if (field > 20) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + r() * 0.3, d = 11.5 + r() * 5; c.save(); drawRbc(c, Math.cos(a) * d, Math.sin(a) * d, 'disc', 3.6, true); c.restore() }
    c.save(); c.rotate(r() * 6.283); drawWbc(c, type, seed, true); c.restore()
  }, [type, seed, field])
  return <canvas ref={ref} width={560} height={560} className={className} role='img' aria-label='Stained white blood cell between red cells' />
}
export function differentialModule({ samples, goal }: { samples: string[]; goal: number }): LabModule {
  return {
    engine: { defaults: { sample: samples[0], goal }, create: blood.create, step: () => undefined }, still: true,
    View: () => {
      const { p, sim } = useLive(), type = blood.cellAt(p.sample as keyof typeof blood.SMEARS, sim.index)
      return (
        <div className='flex h-full flex-col items-center justify-center gap-4 overflow-y-auto p-5 pb-16'>
          <div className='relative overflow-hidden rounded-full shadow-[0_0_0_10px_#1f2a31]' style={{ width: 'min(58vh, 90%)' }}><CellPicture type={type} seed={sim.index + 11} className='aspect-square h-auto w-full' /><div className='pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_46px_14px_rgba(12,24,32,.45)]' /></div>
          <p className='mt-2 text-sm font-medium text-slate-900'>Which white cell is this?</p>
          <div className='flex flex-wrap justify-center gap-2'>{blood.WBC.map((w) => <Button key={w} tone='plain' onClick={() => { const r = blood.classify(sim, p as any, w); log(r.ok ? `${WBC_NAME[w]}: ${WBC_SIGN[w].toLowerCase()}` : `Look again. A ${w} has: ${WBC_SIGN[w].toLowerCase()}.`, r.ok ? 'good' : 'warn'); refresh() }}>{WBC_NAME[w]}</Button>)}</div>
        </div>
      )
    },
    Controls: () => {
      const { p, set, sim } = useLive()
      return (
        <>
          <Choice label='Synthetic smear' columns={1} value={p.sample} options={samples.map((s, i) => ({ id: s, name: `Smear ${i + 1}` }))} onChange={(sample) => { Object.assign(sim, blood.create(), { events: sim.events, ticked: sim.ticked }); set({ sample }) }} />
          <Section title='Reference cells'><ul className='space-y-1.5'>{blood.WBC.map((w) => <li key={w} className='flex items-center gap-2.5'><CellPicture type={w} seed={3} field={WBC_R[w] * 2.4} className='h-12 w-12 shrink-0 rounded-full ring-1 ring-slate-300' /><span className='text-xs'><strong className='block text-slate-900'>{WBC_NAME[w]}</strong><span className='text-slate-600'>{WBC_SIGN[w]}</span></span></li>)}</ul></Section>
        </>
      )
    },
    Observe: () => {
      const { p, sim } = useLive(), n = blood.total(sim), pct = blood.percentages(sim) as Record<string, number>, s = blood.SMEARS[p.sample as keyof typeof blood.SMEARS]
      return (
        <Section title={`Differential count: ${n} of ${p.goal}`}>
          <div className='h-1 overflow-hidden rounded bg-slate-100'><div className='h-full bg-primary' style={{ width: `${Math.min(100, (100 * n) / p.goal)}%` }} /></div>
          <table className='w-full text-left text-xs'><thead className='text-slate-500'><tr><th className='py-1 font-medium'>Cell</th><th className='text-right font-medium'>Count</th><th className='text-right font-medium'>Share</th><th className='text-right font-medium'>Reference</th></tr></thead><tbody>{blood.WBC.map((w) => { const f = n >= p.goal ? blood.flag(w as keyof typeof blood.RANGES, pct[w]) : 'normal', r = blood.RANGES[w as keyof typeof blood.RANGES]; return <tr key={w} className='border-t border-slate-100'><td className='py-1.5'>{WBC_NAME[w]}</td><td className='text-right tabular-nums'>{sim.counts[w]}</td><td className={`text-right font-semibold tabular-nums ${f === 'normal' ? '' : 'text-rose-700'}`}>{pct[w].toFixed(0)} %{f !== 'normal' && ` ${f}`}</td><td className='text-right text-slate-500 tabular-nums'>{r[0]}–{r[1]} %</td></tr> })}</tbody></table>
          {n >= p.goal && <Note>{s.name}. {s.note} A count of {p.goal} cells has a wide margin of error; laboratories count at least 100.</Note>}
        </Section>
      )
    },
    reading: () => { const s = runtime.sim, n = s?.counts ? blood.total(s) : 0; return n ? { cells: n, ...Object.fromEntries(Object.entries(blood.percentages(s) as Record<string, number>).map(([k, v]) => [k, `${v.toFixed(0)} %`])) } : ({} as Record<string, string>) },
  }
}

// ---- Organ pathology ----
export function pathologyModule({ diseases, slides = {} }: { diseases: string[]; slides?: Record<string, string[]> }): LabModule {
  const list = diseases.filter((d) => findDisease(d))
  return {
    engine: { defaults: { disease: list[0] }, create: () => ({ events: {}, seen: [] }), step: () => undefined }, still: true,
    View: () => {
      const { p } = useLive(), d = findDisease(p.disease)!, { severity, compare } = useBio(), q = useSlides(), pair = slides[p.disease], first = useRef(severity)
      useEffect(() => { bio().set({ compare: 'normal' }); first.current = bio().severity }, [])
      useEffect(() => { if (compare !== 'normal') { mark('disease'); const s = runtime.sim; s.seen = [...new Set([...s.seen, p.disease])]; if (s.seen.length > 1) mark('compared') } }, [compare, p.disease])
      useEffect(() => { if (Math.abs(severity - first.current) > 0.05) mark('severity') }, [severity])
      return (
        <div className='flex h-full flex-col'>
          <div className='relative min-h-0 flex-1'><Stage id={`path-${p.disease}-${compare === 'both' ? 'both' : 'one'}`} home={compare === 'both' ? [0, 0.4, 7.8] : [0, 0.4, 6]} target={[0, 0.16, 0]}><Turned onTurn={() => mark('rotated')} /><OrganScene organ={findOrgan(d.organ)!} diseaseId={p.disease} /></Stage><div className='pointer-events-none absolute top-3 right-3'><ViewerBar tools fullscreen={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.() }} /></div></div>
          {pair && q.slides && <div className='flex justify-center gap-6 border-t border-slate-200 bg-white/80 p-3 pb-16'>{pair.map((s) => { const x = q.slides!.find((y) => y.slug === s); return x && <button key={s} type='button' onClick={() => { sessionStorage.setItem('biology-slide', s); bio().go('microscope') }} className='flex items-center gap-3 text-left text-xs'><FieldPicture config={x.specimenConfig} models={q.models} um={380} className='h-24 w-24 rounded-full ring-4 ring-slate-800' /><span className='max-w-32'><strong className='block text-slate-900'>{x.name}</strong><span className='text-primary'>Open in the microscope</span></span></button> })}</div>}
        </div>
      )
    },
    Controls: () => {
      const { p, set } = useLive(), d = findDisease(p.disease)!, { severity, compare, set: put } = useBio()
      return (
        <>
          <Choice label='Pathology model' value={p.disease} options={list.map((x) => ({ id: x, name: findDisease(x)!.name }))} onChange={(disease) => { set({ disease }); put({ structure: null }) }} />
          <Choice label='Show' columns={3} value={compare} options={[{ id: 'normal', name: 'Healthy' }, { id: 'affected', name: 'Affected' }, { id: 'both', name: 'Side by side' }]} onChange={(v) => put({ compare: v })} />
          <Slider label='Severity' value={severity} min={0} max={1} step={0.02} onChange={(v) => put({ severity: v, ...(compare === 'normal' ? { compare: 'affected' as const } : {}) })} format={(v) => `${Math.round(v * 100)} %`} />
          <Section title='What changes'><p className='text-xs leading-relaxed text-slate-700'>{d.visible}</p></Section>
          {d.signs.length > 0 && <table className='w-full text-xs'><thead className='text-left text-slate-500'><tr><th className='py-1 font-medium'>Reading</th><th className='text-right font-medium'>Healthy</th><th className='text-right font-medium'>Now</th></tr></thead><tbody>{d.signs.map(([n, a, b, u, dec = 0]) => <tr key={n} className='border-t border-slate-100'><td className='py-1.5'>{n}</td><td className='text-right text-slate-500 tabular-nums'>{a.toFixed(dec)} {u}</td><td className='text-right font-semibold tabular-nums'>{(compare === 'normal' ? a : a + (b - a) * severity).toFixed(dec)} {u}</td></tr>)}</tbody></table>}
        </>
      )
    },
    Observe: () => null, reading: () => ({ disease: bio().run!.params.disease, severity: `${Math.round(bio().severity * 100)} %` }),
  }
}

// ---- Case studies ----
/** Drawn chest image: ribs, lungs and the shadow of the case. */
function ChestImage({ cavity }: { cavity: boolean }) {
  return (
    <svg viewBox='0 0 200 200' className='h-full w-full rounded-lg bg-slate-950' role='img' aria-label={cavity ? 'Synthetic chest image with a cavity in the upper lobe' : 'Synthetic chest image with one white lobe'}>
      <defs><radialGradient id='lung'><stop offset='0' stopColor='#0c1116' /><stop offset='1' stopColor='#343d45' /></radialGradient><filter id='soft'><feGaussianBlur stdDeviation='3.4' /></filter><filter id='soft2'><feGaussianBlur stdDeviation='1.2' /></filter></defs>
      <path d='M30 60Q100 5 170 60L186 200H14Z' fill='#8e989f' filter='url(#soft)' /><path d='M92 38Q50 34 38 100Q30 158 48 166Q84 160 90 120Z' fill='url(#lung)' /><path d='M108 38Q150 34 162 100Q170 158 152 166Q122 158 118 126Z' fill='url(#lung)' />
      <path d='M96 90Q140 96 144 150Q120 172 90 158Z' fill='#c3cbd0' opacity='.9' filter='url(#soft)' /><rect x='92' y='20' width='16' height='170' rx='7' fill='#c9d0d5' opacity='.55' filter='url(#soft2)' />
      {[0, 1, 2, 3, 4, 5].map((i) => <g key={i} fill='none' stroke='#dbe1e5' strokeWidth='4' opacity='.3' filter='url(#soft2)'><path d={`M95 ${40 + i * 20}Q50 ${34 + i * 20} 32 ${70 + i * 20}`} /><path d={`M105 ${40 + i * 20}Q150 ${34 + i * 20} 168 ${70 + i * 20}`} /></g>)}
      {cavity ? <g filter='url(#soft2)'><circle cx='64' cy='66' r='15' fill='#d5dbdf' /><circle cx='64' cy='66' r='8' fill='#0c1116' /></g> : <path d='M42 118Q66 104 89 118Q88 154 50 164Q40 146 42 118Z' fill='#eef2f4' opacity='.88' filter='url(#soft)' />}
    </svg>
  )
}
function PlateImage({ paint }: { paint: (c: CanvasRenderingContext2D, s: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const c = ref.current?.getContext('2d'); if (c) paint(c, 420) }, [])
  return <canvas ref={ref} width={420} height={420} className='h-full rounded-full ring-4 ring-slate-300' />
}
type Case = (typeof CASES)[number]; type Evidence = Case['evidence'][number]
function Visual({ e, c }: { e: Evidence; c: Case }): ReactNode {
  const q = useSlides(); useOrganisms()
  const [kind, a, b] = e.kind.split(':'), round = 'h-full aspect-square', eye = (config: FieldConfig | null, um: number, look?: any) => <div className={`${round} max-w-full p-2.5`}><Eyepiece config={config} models={q.models} x={40} y={60} um={um} look={look} lookKey={a} label={`${e.name}: ${e.finding}`} /></div>
  if (kind === 'image') return <div className={round}><ChestImage cavity={c.answer === 'Tuberculosis'} /></div>
  if (kind === 'stain') return eye({ kind: 'bacteria', organism: b, pus: e.finding.includes('neutrophil') ? 2 : 0 } as FieldConfig, 46, (m: any) => finalLook(a, m))
  if (kind === 'blood') return eye({ kind: 'blood', smear: a } as FieldConfig, 90)
  if (kind === 'slide') { const s = q.slides?.find((x) => x.slug === a); return s ? eye(s.specimenConfig, 80) : null }
  if (kind === 'culture') return <PlateImage paint={(x, s) => (a ? paintPlate(x, s, { medium: b, isolate: a, streaked: true, growth: 1 }) : roughPlate(x, s))} />
  if (kind === 'ast') return <PlateImage paint={(x, s) => paintAst(x, s, { strain: a, inoculum: 1, depth: 4, discs: [...DRUGS], hours: 18, measured: {} })} />
  if (kind === 'biochem') return <div className='flex h-full items-end justify-center gap-2'>{TESTS.map((t) => { const r = ident.result(a, t); return <div key={t} className='flex w-11 flex-col items-center gap-1'><span className='relative h-28 w-5 overflow-hidden rounded-b-full border-2 border-t-0 border-slate-300 bg-white'><span className='absolute inset-x-0 bottom-0 h-3/5' style={{ background: ident.TESTS[t].colors[r === '+' ? 0 : 1] }} /></span><span className='text-center text-[10px] leading-tight text-slate-700'>{ident.TESTS[t].name.split(' ')[0]} {r === '+' ? '+' : '−'}</span></div> })}</div>
  if (kind === 'organ' || kind === 'organism') return <Thumb k={kind === 'organ' ? `disease:${a}` : `org:${a}`} alt={e.finding} className={`h-full w-72 rounded-lg ${VIEW}`} />
  return null
}
/** Rough, dry colonies of the slow-growing tubercle bacillus. */
function roughPlate(c: CanvasRenderingContext2D, s: number) {
  c.fillStyle = '#7fae8a'; c.fillRect(0, 0, s, s); const r = seeded(8)
  for (let i = 0; i < 34; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * s * 0.4, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d, q = 5 + r() * 11; for (let k = 0; k < 22; k++) { c.fillStyle = k % 3 ? '#e9dcae' : '#cdbb82'; c.beginPath(); c.arc(x + (r() - 0.5) * q * 1.7, y + (r() - 0.5) * q * 1.7, q * (0.2 + r() * 0.25), 0, 6.3); c.fill() } }
}
export function caseModule({ set: group }: { set: string }): LabModule {
  // The malaria case belongs to an infection, and blood cases are shown in the Human Biology lab only.
  const list = CASES.filter((c) => c.set === group && c.id !== 'traveller'), find = (id: string) => list.find((c) => c.id === id) ?? list[0]
  const open = (c: Case, e: Evidence) => { const s = runtime.sim; s.shown = e.id; s.seen = [...new Set([...(s.seen ?? []), e.id])]; mark('evidence'); if (s.seen.length >= c.evidence.length) mark('evidence-all'); log(`${e.name}: ${e.finding}`); refresh() }
  return {
    engine: { defaults: { case: list[0]?.id }, create: () => ({ events: {}, seen: [], shown: null, answer: null }), step: () => undefined }, still: true,
    View: () => {
      const { p, sim } = useLive(), c = find(p.case), e = c.evidence.find((x: any) => x.id === sim.shown)
      useEffect(() => { const t = setTimeout(() => mark('opened'), 1200); return () => clearTimeout(t) }, [c.id])
      return (
        <div className='h-full space-y-4 overflow-y-auto p-6 pb-20'>
          <div><h2 className='text-lg font-semibold text-slate-900'>{c.title}</h2><p className='mt-1 text-sm leading-relaxed text-slate-700'>{c.story}</p></div>
          <ul className='flex flex-wrap gap-2'>{c.evidence.map((x: any) => <li key={x.id}><button type='button' aria-pressed={sim.shown === x.id} onClick={() => open(c, x)} className={`rounded-lg border px-3 py-2 text-xs font-medium ${sim.shown === x.id ? 'border-primary bg-primary text-white' : sim.seen.includes(x.id) ? 'border-slate-400 bg-slate-100 text-slate-900' : 'border-slate-200 bg-white text-slate-800 hover:border-primary/60'}`}>{x.name}</button></li>)}</ul>
          <div className='rounded-xl border border-slate-200 bg-white p-5'>{e ? <><h3 className='text-sm font-semibold text-slate-900'>{e.name}</h3>{e.kind !== 'talk' && <div key={c.id + e.id} className='my-4 flex h-72 justify-center'><Visual e={e} c={c} /></div>}<p className='mt-1 text-sm text-slate-700'>{e.finding}</p></> : <p className='text-sm text-slate-600'>Choose which evidence you want to see first.</p>}</div>
          <p className='text-[11px] text-slate-500'>Invented case for teaching. It uses no patient data and gives no medical advice.</p>
        </div>
      )
    },
    Controls: () => {
      const { p, set, sim } = useLive(), c = find(p.case), options = useMemo(() => [c.answer, ...Object.keys(c.options)].sort(), [c]), ready = sim.seen.length >= 2
      return (
        <>
          <Choice label='Case' columns={1} value={c.id} options={list.map((x) => ({ id: x.id, name: x.title }))} onChange={(id) => { Object.assign(sim, { seen: [], shown: null, answer: null }); set({ case: id }) }} />
          <Section title='Evidence collected' right={<span className='text-[11px] text-slate-500'>{sim.seen.length} of {c.evidence.length}</span>}>{sim.seen.length ? <ul className='space-y-1 text-xs text-slate-700'>{c.evidence.filter((e: any) => sim.seen.includes(e.id)).map((e: any) => <li key={e.id}><strong>{e.name}:</strong> {e.finding}</li>)}</ul> : <p className='text-xs text-slate-500'>None yet.</p>}</Section>
          <Section title='Which conclusion fits?'><div className='space-y-1'>{options.map((o) => <button key={o} type='button' disabled={!ready} aria-pressed={sim.answer === o} onClick={() => { sim.answer = o; if (o === c.answer) mark('conclusion'); refresh() }} className={`w-full rounded-md border px-2.5 py-1.5 text-left text-xs disabled:opacity-50 ${sim.answer === o ? 'border-primary bg-red-50' : 'border-slate-200 hover:border-slate-300'}`}>{o}</button>)}</div>{!ready && <p className='text-[11px] text-slate-500'>Look at two pieces of evidence first.</p>}
            {sim.answer && (sim.answer === c.answer ? <Note><strong>This fits.</strong> {c.explanation}</Note> : <Note tone='warn'>{(c.options as Record<string, string>)[sim.answer]} Compare the evidence again.</Note>)}</Section>
        </>
      )
    },
    Observe: () => null, reading: () => { const s = runtime.sim; return { case: find(bio().run!.params.case).title, evidence: s?.seen?.length ?? 0, ...(s?.answer ? { conclusion: s.answer } : {}) } },
  }
}
