/** Staining laboratory: a smear on a rack, reagent bottles, and the same cells seen through the microscope after every stage. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import * as engine from '@biology/engines/stainingEngine.js'
import { Button, Choice, Note, Section } from '../components/ui'
import { Problem, useContent } from '../content'
import type { FieldConfig, Look } from '../microscope/draw'
import { Eyepiece, FieldPicture, useSlides } from '../microscope/Eyepiece'
import { Tag, useGeometry } from '../scene/parts'
import { Stage } from '../scene/Stage'
import { bio, runtime } from '../store'
import { mark, PageClock, useLive, type LabModule } from './run'

interface Method { slug: string; name: string; description: string; scientificPrinciple: string; colourConfiguration: { specimens: string[] } | null; educationalNotes: string | null }
type Sim = ReturnType<typeof engine.create> & { seen?: string[] }
const mix = (a: string | null, b: string | null, t: number) => (!a || !b ? (t < 0.5 ? a : b) : `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`)
/** Colours between two stages while a reagent acts. */
const lookNow = (method: string, stage: number, progress: number) => (m: any): Look => { const t = engine.stainTraits(m), a = engine.appearance(method, stage, t) as Look, b = engine.appearance(method, Math.min(stage + 1, engine.stages(method).length - 1), t) as Look; return progress ? { cell: mix(a.cell, b.cell, progress)!, edge: mix(a.edge, b.edge, progress)!, spore: mix(a.spore, b.spore, progress), capsule: mix(a.capsule, b.capsule, progress), background: mix(a.background, b.background, progress)! } : a }
const apply = (id: string) => { const s = bio(), problem = engine.applyReagent(runtime.sim, s.run!.params as any, id); if (problem) s.addLog(problem, 'warn') }

function Bottle({ x, color, name, next, onClick }: { x: number; color: string; name: string; next: boolean; onClick: () => void }) {
  const glass = useGeometry(() => new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.18, 0.03], [0.18, 0.4], [0.07, 0.52], [0.07, 0.58]].map(([a, b]) => new THREE.Vector2(a, b)), 36), []), g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (g.current) g.current.position.y = next ? 0.03 + 0.03 * Math.sin(clock.elapsedTime * 3) : 0 })
  return (
    <group position={[x, 0, -0.62]} onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); onClick() }}>
      <group ref={g}><mesh geometry={glass}><meshPhysicalMaterial color='#e9f5f8' transparent opacity={0.35} roughness={0.05} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} /></mesh><mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.168, 0.165, 0.32, 36]} /><meshPhysicalMaterial color={color} roughness={0.15} clearcoat={0.6} /></mesh><mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.08, 0.085, 0.1, 24]} /><meshStandardMaterial color='#27333b' roughness={0.5} /></mesh><mesh position={[0, 0.77, 0]}><sphereGeometry args={[0.07, 20, 16]} /><meshStandardMaterial color='#8c3b34' roughness={0.7} /></mesh>{next && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}><ringGeometry args={[0.21, 0.24, 48]} /><meshBasicMaterial color='#be2126' /></mesh>}</group>
      <Tag at={[0, 0.98, 0]} className={next ? '!bg-primary' : ''}>{name}</Tag>
    </group>
  )
}
type Stage = { id: string; title: string; reagent?: string; [k: string]: any }
function Bench({ method, sim, cell, onReagent }: { method: string; sim: Sim; cell: string | null; onReagent: (id: string) => void }) {
  const stages = engine.stages(method), list = stages.filter((s: Stage) => s.reagent), now = sim.running ? stages[sim.stage + 1] : null, pool = useRef<THREE.Mesh>(null), drops = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { const q = runtime.sim as Sim, p = q?.progress ?? 0, on = q?.running; if (pool.current) { pool.current.visible = Boolean(on && p > 0.15); pool.current.scale.set(1, 1, 1).multiplyScalar(Math.min(1, p * 2.4) * (p > 0.86 ? 1 - (p - 0.86) * 5 : 1)) } drops.current?.children.forEach((d, i) => { const t = (clock.elapsedTime * 1.4 + i / 4) % 1; d.visible = Boolean(on && p < 0.5); d.position.y = 0.82 - t * t * 0.55 }) })
  return (
    <group position={[0, -0.45, 0]}>
      <RoundedBox args={[3.6, 0.1, 2.1]} radius={0.04} position={[0, -0.06, 0]}><meshStandardMaterial color='#e9eef1' roughness={0.6} /></RoundedBox>
      <RoundedBox args={[1.9, 0.09, 0.95]} radius={0.04} position={[0, 0.02, 0.4]}><meshStandardMaterial color='#b9c6cd' roughness={0.35} metalness={0.4} /></RoundedBox><mesh position={[0, 0.069, 0.4]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.76, 0.82]} /><meshStandardMaterial color='#7f929c' roughness={0.4} /></mesh>
      {[0.24, 0.56].map((z) => <mesh key={z} position={[0, 0.17, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 1.8, 16]} /><meshStandardMaterial color='#d5dde3' metalness={0.9} roughness={0.2} /></mesh>)}
      <RoundedBox args={[1.45, 0.022, 0.5]} radius={0.008} position={[0, 0.2, 0.4]}><meshPhysicalMaterial color='#def1f6' transparent opacity={0.55} roughness={0.04} clearcoat={1} /></RoundedBox><mesh position={[0.58, 0.213, 0.4]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.26, 0.49]} /><meshStandardMaterial color='#fbfcfc' /></mesh>
      {cell && <mesh position={[-0.12, 0.214, 0.4]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.7, 1, 1]}><circleGeometry args={[0.18, 48]} /><meshStandardMaterial color={cell} transparent opacity={0.72} roughness={0.8} /></mesh>}
      <mesh ref={pool} visible={false} position={[-0.12, 0.222, 0.4]}><sphereGeometry args={[0.36, 40, 12, 0, Math.PI * 2, 0, 0.62]} /><meshPhysicalMaterial color={now?.reagent ?? '#fff'} transparent opacity={0.8} roughness={0.06} clearcoat={1} /></mesh>
      <group ref={drops} position={[-0.12, 0, 0.4]}>{[0, 1, 2, 3].map((i) => <mesh key={i} visible={false}><sphereGeometry args={[0.024, 14, 10]} /><meshPhysicalMaterial color={now?.reagent ?? '#fff'} roughness={0.05} clearcoat={1} /></mesh>)}</group>
      {now && <group position={[-0.12, 0.84, 0.4]}><mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.03, 0.012, 0.32, 20]} /><meshPhysicalMaterial color='#e9f5f8' transparent opacity={0.55} roughness={0.05} /></mesh><mesh position={[0, 0.4, 0]}><sphereGeometry args={[0.07, 20, 16]} /><meshStandardMaterial color='#8c3b34' roughness={0.7} /></mesh></group>}
      {list.map((s: Stage, i: number) => <Bottle key={s.id} x={(i - (list.length - 1) / 2) * 0.82} color={s.reagent!} name={s.title} next={!sim.running && stages[sim.stage + 1]?.id === s.id} onClick={() => onReagent(s.id)} />)}
    </group>
  )
}

export function stainingModule(fixed?: string): LabModule {
  const useMethod = (slug: string) => { const q = useContent<{ methods: Method[] }>('/staining-methods'); return { ...q, method: q.data?.methods.find((m) => m.slug === slug) } }
  function View() {
    const { p, sim } = useLive<Sim>(), q = useSlides()
    const config = useMemo<FieldConfig | null>(() => (p.specimen ? { kind: 'bacteria', organism: p.specimen } : null), [p.specimen]), organism = p.specimen ? q.models(p.specimen) : undefined
    const other = useMemo<FieldConfig | null>(() => (p.compare ? { kind: 'bacteria', organism: p.compare } : null), [p.compare])
    if (q.error) return <Problem what='The staining laboratory' {...q} />
    const look = lookNow(p.method, sim.stage, sim.running ? sim.progress : 0), key = `${p.method}-${sim.stage}-${sim.running ? sim.progress.toFixed(2) : ''}`, cell = organism ? look(organism.metadata).cell : null, second = p.compare ? q.models(p.compare) : undefined
    return (
      <div className='flex h-full flex-col lg:flex-row'>
        <PageClock engine={engine as any} />
        <div className='relative h-[44%] min-w-0 lg:h-full lg:flex-1'><Stage id='staining' home={[0, 2.0, 3.9]} target={[0, 0.02, 0]} wide={1.85} min={1.6} max={7}><Bench method={p.method} sim={sim} cell={cell} onReagent={apply} /></Stage></div>
        <div className='flex min-h-0 flex-1 flex-col items-center justify-center gap-7 border-slate-200 bg-white/60 p-6 pb-16 [container-type:size] lg:flex-[0_0_42%] lg:border-l'>
          <div className={other ? 'flex gap-6' : ''}><div style={{ width: other ? 'min(42cqw, 70cqh)' : 'min(84cqw, 76cqh)' }}><Eyepiece config={config} models={q.models} x={40} y={60} um={p.um} look={look} lookKey={key} label={organism ? `${organism.scientificName}, ${engine.stages(p.method)[sim.stage].title}` : 'No smear yet'} />{other && <p className='mt-4 text-center text-xs font-semibold italic'>{organism?.scientificName}</p>}</div>
            {other && <div style={{ width: 'min(42cqw, 70cqh)' }}><Eyepiece config={other} models={q.models} x={40} y={60} um={p.um} look={look} lookKey={key} label={second?.scientificName ?? ''} /><p className='mt-4 text-center text-xs font-semibold italic'>{second?.scientificName}</p></div>}</div>
          <p className='text-center text-xs text-slate-600'>{organism ? <><strong className='text-slate-900'>{engine.stages(p.method)[sim.running ? sim.stage + 1 : sim.stage].title}.</strong> {engine.stages(p.method)[sim.running ? sim.stage + 1 : sim.stage].text}</> : 'Choose a smear in the panel.'}</p>
        </div>
      </div>
    )
  }
  function Controls() {
    const { p, set, sim } = useLive<Sim>(), q = useSlides(), methods = useContent<{ methods: Method[] }>('/staining-methods'), { method } = useMethod(p.method)
    if (sim?.stage === undefined) return null
    const stages = engine.stages(p.method), next = stages[sim.stage + 1], list = (method?.colourConfiguration?.specimens ?? []).map((s) => q.models(s)).filter((x) => x !== undefined)
    const restart = (more: object) => { Object.assign(sim, { stage: 0, progress: 0, running: false }); set(more) }
    return (
      <>
        {!fixed && <Choice label='Method' value={p.method} options={(methods.data?.methods ?? []).map((m) => ({ id: m.slug, name: m.name }))} onChange={(m) => { restart({ method: m, specimen: null, compare: null }); bio().addLog('Method changed. Choose a smear.') }} />}
        {method && <p className='text-xs leading-relaxed text-slate-700'>{method.scientificPrinciple}</p>}
        <Choice label='Smear' value={p.specimen} options={list.map((o) => ({ id: o.slug, name: o.scientificName }))} onChange={(specimen) => { restart({ specimen, compare: p.compare === specimen ? null : p.compare }); mark('smear'); const seen = (sim.seen = [...new Set([...(sim.seen ?? []), specimen])]); if (seen.length > 1) mark('second'); bio().addLog(`Smear of ${q.models(specimen)?.scientificName} on the rack`) }} />
        <Section title='Stages'><ol className='space-y-1'>{stages.map((s: Stage, i: number) => { const done = i <= sim.stage && Boolean(p.specimen), run = sim.running && i === sim.stage + 1; return <li key={s.id} className={`flex items-center gap-2 text-xs ${done || run ? 'text-slate-900' : 'text-slate-500'}`}><span className='h-4 w-4 shrink-0 rounded-full border border-slate-300' style={{ background: s.reagent ?? '#f8f7f2' }} /><span className={i === sim.stage + 1 ? 'font-semibold' : ''}>{s.title}</span>{done && i > 0 && <span className='ml-auto text-emerald-700'>done</span>}{run && <span className='ml-auto text-primary tabular-nums'>{Math.round(sim.progress * 100)} %</span>}</li> })}</ol></Section>
        {next && <Button disabled={!p.specimen || sim.running} onClick={() => apply(next.id)}>{sim.running ? 'Reagent is acting…' : `Add ${next.title.toLowerCase()}`}</Button>}
        {!next && p.specimen && <Note><strong>{engine.conclusion(p.method, engine.stainTraits(q.models(p.specimen)?.metadata))}.</strong> <button type='button' className='font-semibold underline' onClick={() => { mark('read'); bio().addLog(engine.conclusion(p.method, engine.stainTraits(q.models(p.specimen)?.metadata)), 'good') }}>Record this result</button></Note>}
        <label className='block text-xs text-slate-600'>Second smear, stained at the same time<select value={p.compare ?? ''} disabled={!p.specimen} onChange={(e) => { set({ compare: e.target.value || null }); if (e.target.value) mark('compared') }} className='mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900'><option value=''>None</option>{list.filter((o) => o.slug !== p.specimen).map((o) => <option key={o.slug} value={o.slug}>{o.scientificName}</option>)}</select></label>
        <Choice label='Field' columns={3} value={String(p.um)} options={[{ id: '80', name: '400×' }, { id: '32', name: '1000×' }, { id: '14', name: 'Zoomed' }]} onChange={(um) => set({ um: Number(um) })} />
        <Note>Simulated colours on synthetic smears. This explains the principle and is not a laboratory protocol.</Note>
      </>
    )
  }
  function Observe() {
    const { p, sim } = useLive<Sim>(), q = useSlides()
    if (sim?.stage === undefined || !p.specimen) return null
    const config: FieldConfig = { kind: 'bacteria', organism: p.specimen }
    return <Section title='Colour after each stage'><ul className='grid grid-cols-3 gap-2'>{engine.stages(p.method).slice(0, sim.stage + 1).map((s: Stage, i: number) => <li key={s.id} className='text-center'><FieldPicture config={config} models={q.models} um={22} look={lookNow(p.method, i, 0)} lookKey={`${p.method}${i}${p.specimen}`} className='aspect-square w-full rounded-full ring-1 ring-slate-300' /><span className='mt-1 block text-[10px] leading-tight text-slate-600'>{s.title}</span></li>)}</ul></Section>
  }
  return {
    engine: { defaults: { method: fixed ?? 'gram', specimen: null, compare: null, um: 32 }, create: engine.create, step: (s, p, dt) => { const done = engine.step(s, p, dt); if (done) bio().addLog(`${done.title}: ${done.text}`, 'good') } }, View, Controls, Observe,
    reading: () => { const p = bio().run?.params, s = runtime.sim; return p?.specimen && s ? { specimen: p.specimen, stage: engine.stages(p.method)[s.stage]?.title ?? '' } : ({} as Record<string, string>) },
    about: { aim: 'Follow the colour of bacterial cells through every stage of six stains.', steps: ['Choose a method and a smear.', 'Add the reagents in order: click the marked bottle or the button.', 'Watch the cells change in the eyepiece.', 'Read and record the result.', 'Stain a second organism at the same time and compare.'], theory: ['A differential stain separates cells by the structure of their wall.', 'The washing stage decides the result in Gram and acid-fast stains.', 'Negative stains colour the background, not the cell.'] },
  }
}
