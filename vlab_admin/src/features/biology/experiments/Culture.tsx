/** Growth curve, culture media and colonies, and antibiotic disc diffusion. Virtual plates with synthetic isolates only. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as THREE from 'three'
import * as culture from '@biology/engines/cultureEngine.js'
import * as lab from '@biology/engines/diagnosticEngine.js'
import * as grow from '@biology/engines/microbialGrowthEngine.js'
import { axis, Button, Choice, Note, rows, Section, Slider, Stat } from '../components/ui'
import { seeded, Tag, useGeometry } from '../scene/parts'
import { bio, runtime } from '../store'
import { Dish, Flask, Table, useCanvas } from './glass'
import { discAt, DRUGS, paintAst, paintPlate, PLATE_MM, SINGLE, type Medium } from './plates'
import { mark, Runner, useLive, type LabModule } from './run'

const refresh = () => bio().set({ tick: bio().tick + 1 })
const power = (n: number) => { const e = Math.floor(Math.log10(Math.max(1, n))); return `${(n / 10 ** e).toFixed(1)} × 10${String(e).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])}` }

// ---- Growth curve ----
/** Cells from the flask, magnified. Their number follows the logarithm of the count. */
function CellField() {
  const ref = useRef<THREE.InstancedMesh>(null), N = 420, o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), [])
  const list = useMemo(() => { const r = seeded(41); return Array.from({ length: N }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * 0.82; return { x: Math.cos(a) * d, y: Math.sin(a) * d, z: r() * 0.12, a: r() * 6.28, p: r() * 6.28, k: r() } }) }, []), rod = useGeometry(() => new THREE.CapsuleGeometry(0.018, 0.05, 6, 12), [])
  useFrame(({ clock }) => {
    const s = runtime.sim
    if (!ref.current || !s?.live) return
    const live = Math.min(N, Math.max(2, ((Math.log10(s.live) - 3.4) / 6) ** 2.2 * N)), dead = Math.min(N - live, (live * s.dead) / Math.max(1, s.live) * 0.8), t = clock.elapsedTime
    list.forEach((q, i) => {
      const alive = i < live, on = i < live + dead, w = alive ? 0.015 : 0
      o.position.set(q.x + w * Math.sin(t * 2 + q.p), q.y + w * Math.cos(t * 1.7 + q.p), q.z); o.rotation.set(0, 0, q.a + (alive ? 0.3 * Math.sin(t + q.p) : 0))
      o.scale.set(1, on ? (alive ? 1 + 0.6 * ((t * 0.12 * Math.min(2, s.mu) + q.k) % 1) : 0.8) : 0, 1); if (!on) o.scale.setScalar(0); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); ref.current!.setColorAt(i, c.set(alive ? '#0d9488' : '#a8b0b6'))
    })
    ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  })
  return <group><mesh position={[0, 0, -0.04]}><circleGeometry args={[0.95, 72]} /><meshBasicMaterial color='#f8fbf6' /></mesh><mesh><torusGeometry args={[0.96, 0.045, 14, 90]} /><meshStandardMaterial color='#22313a' roughness={0.5} /></mesh><instancedMesh ref={ref} geometry={rod} args={[undefined, undefined, N]} frustumCulled={false}><meshStandardMaterial roughness={0.4} /></instancedMesh></group>
}
function GrowthScene() {
  const { sim } = useLive(), g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (g.current) { const k = runtime.sim?.started && bio().playing ? 1 : 0; g.current.position.x = -1.05 + k * 0.035 * Math.cos(clock.elapsedTime * 7); g.current.position.z = k * 0.035 * Math.sin(clock.elapsedTime * 7) } })
  if (!sim?.history) return null
  const od = Math.min(1, grow.opticalDensity(sim) / 2.4)
  return (
    <group>
      <Runner engine={grow as any} /><Table />
      <mesh position={[-1.05, -0.96, 0]}><cylinderGeometry args={[0.72, 0.78, 0.12, 48]} /><meshStandardMaterial color='#33434d' roughness={0.5} /></mesh>
      <group ref={g} position={[-1.05, -0.9, 0]} scale={1.2}><Flask color={`#${new THREE.Color('#ecd694').lerp(new THREE.Color('#e4d9b4'), od).getHexString()}`} opacity={0.35 + 0.62 * od} level={0.62} /></group>
      <group position={[1.05, 0.12, 0]}><CellField /></group>
      <Tag at={[1.05, 1.22, 0]}>Cells in the flask, magnified</Tag><Tag at={[-1.05, 1.02, 0]}>{sim.started ? sim.phase : 'Press Start'}</Tag>
    </group>
  )
}
function GrowthControls() {
  const { p, set, sim } = useLive(), s = grow.STRAINS[p.strain as keyof typeof grow.STRAINS], top = grow.maxRate(p), d = grow.doublingMinutes(top)
  return (
    <>
      <Choice label='Synthetic strain' value={p.strain} options={Object.entries(grow.STRAINS).map(([id, x]) => ({ id, name: x.name }))} onChange={(strain) => { const n = grow.STRAINS[strain as keyof typeof grow.STRAINS]; set({ strain, temperature: n.t[1], ph: n.ph[1] }); bio().addLog(`Strain: ${n.name}. Conditions set to its optimum.`) }} />
      <Slider label={`Temperature (best ${s.t[1]} °C)`} value={p.temperature} min={0} max={80} onChange={(temperature) => set({ temperature })} format={(v) => `${v} °C`} /><Slider label={`pH (best ${s.ph[1]})`} value={p.ph} min={1.5} max={10} step={0.1} onChange={(ph) => set({ ph })} format={(v) => v.toFixed(1)} />
      <Slider label='Nutrients at the start' value={p.nutrient} min={0.1} max={2} step={0.1} onChange={(nutrient) => set({ nutrient })} format={(v) => `${v.toFixed(1)} g/L`} /><Slider label='Salt' value={p.salt} min={0} max={8} step={0.1} onChange={(salt) => set({ salt })} format={(v) => `${v.toFixed(1)} %`} />
      <Choice label='Oxygen' value={p.oxygen ? 'yes' : 'no'} options={[{ id: 'yes', name: 'Air' }, { id: 'no', name: 'No oxygen' }]} onChange={(v) => set({ oxygen: v === 'yes' })} />
      <p className='text-xs text-slate-600'>Fastest growth here: {d ? `one division every ${d.toFixed(0)} minutes` : 'no growth under these conditions'}.</p>
      {!sim?.started ? <Button onClick={() => { runtime.sim.started = true; bio().set({ playing: true }); bio().addLog('Culture started with 10,000 cells per mL') }}>Start the culture</Button> : <Note>One hour passes each second. Reset to start again from 10,000 cells per mL.</Note>}
    </>
  )
}
function GrowthObserve() {
  const { sim } = useLive()
  if (!sim?.history) return null
  return (
    <>
      <div className='grid grid-cols-2 gap-2'><Stat label='Phase' value={sim.phase.replace(' phase', '')} /><Stat label='Time' value={sim.t.toFixed(1)} unit='h' /><Stat label='Living cells per mL' value={power(sim.live)} /><Stat label='Turbidity (OD600)' value={grow.opticalDensity(sim).toFixed(2)} /></div>
      <Section title='Cells per mL (logarithm)'><div className='h-44'><ResponsiveContainer><LineChart data={rows(sim.history as { t: number }[])} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='t' type='number' domain={[0, 'dataMax']} unit=' h' {...axis} /><YAxis domain={[3, 10]} ticks={[3, 5, 7, 9]} {...axis} /><Tooltip formatter={(v, n) => [`10^${v}`, n === 'live' ? 'Living' : 'Living and dead']} labelFormatter={(t) => `${t} h`} /><Line dataKey='total' stroke='#94a3b8' strokeWidth={2} strokeDasharray='4 3' dot={false} isAnimationActive={false} /><Line dataKey='live' stroke='#0f766e' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div><p className='text-[11px] text-slate-500'>Solid: living cells. Dashed: all cells.</p></Section>
    </>
  )
}
export const growthModule = (): LabModule => ({ engine: { ...grow, step: grow.step } as any, Scene: GrowthScene, Controls: GrowthControls, Observe: GrowthObserve, camera: { home: [0, 0.35, 5.6], target: [0, 0.02, 0] }, reading: () => { const s = runtime.sim; return s?.live ? { hours: s.t.toFixed(1), phase: s.phase, cells: power(s.live) } : ({} as Record<string, string>) } })

// ---- Culture media and colonies ----
export function cultureModule({ isolates, medium, focus }: { isolates: string[]; medium?: string; focus?: string }): LabModule {
  const first = { medium: medium ?? 'nutrient', isolate: isolates[0] }
  function Scene() {
    const { p, sim } = useLive(), growth = sim?.seen ? culture.growth(sim, p) : 0, step = Math.round(growth * 24)
    const paint = (z: number) => (c: CanvasRenderingContext2D, s: number) => paintPlate(c, s, { medium: p.medium, isolate: p.isolate, streaked: sim.streaked, growth: step / 24 }, z)
    const map = useCanvas(1024, paint(1), [p.medium, p.isolate, sim?.streaked, step]), close = useCanvas(512, paint(7), [p.medium, p.isolate, sim?.streaked, step, sim?.lens]), loop = useRef<THREE.Group>(null)
    useFrame(({ clock }) => { const s = runtime.sim; if (!loop.current || !s) return; const t = s.streak ? (performance.now() - s.streak) / 1000 : 9; loop.current.visible = t < 2.4; loop.current.position.set(-0.6 + t * 0.5, 0.12, -0.45 + 0.35 * Math.sin(clock.elapsedTime * 9) * 0.6 + t * 0.35) })
    if (!sim?.seen) return null
    return (
      <group>
        <Runner engine={culture as any} /><Table y={-0.32} w={5} d={3.2} />
        <group position={[sim.lens ? -0.85 : 0, -0.3, 0.1]}><Dish map={map} lid={sim.incubating ? 0 : 1} /><Tag at={[0, 0.25, -1.2]}>{culture.MEDIA[p.medium as Medium].name}</Tag><group ref={loop} visible={false}><group rotation={[0.4, 0, -0.9]}><mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.012, 0.012, 0.8, 10]} /><meshStandardMaterial color='#c9d2d8' metalness={0.9} roughness={0.25} /></mesh><mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}><torusGeometry args={[0.05, 0.008, 10, 30]} /><meshStandardMaterial color='#c9d2d8' metalness={0.9} roughness={0.25} /></mesh><mesh position={[0, 1.05, 0]}><cylinderGeometry args={[0.035, 0.035, 0.4, 16]} /><meshStandardMaterial color='#0f766e' /></mesh></group></group>
          {sim.lens && <mesh position={[SINGLE.x, 0.11, SINGLE.y]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.13, 0.15, 48]} /><meshBasicMaterial color='#0d9488' /></mesh>}</group>
        {sim.lens && <group position={[1.25, 0.35, 0]} rotation={[-0.62, 0, 0]}><mesh><circleGeometry args={[0.82, 72]} /><meshBasicMaterial map={close} toneMapped={false} /></mesh><mesh><torusGeometry args={[0.83, 0.045, 14, 80]} /><meshStandardMaterial color='#22313a' roughness={0.4} metalness={0.3} /></mesh><mesh position={[0.72, -0.72, -0.02]} rotation={[0, 0, 0.78]}><capsuleGeometry args={[0.055, 0.42, 8, 16]} /><meshStandardMaterial color='#22313a' roughness={0.5} /></mesh></group>}
      </group>
    )
  }
  const change = (more: object) => { const s = runtime.sim; Object.assign(s, { streaked: false, incubating: false, hours: 0, streak: 0 }); bio().setParam(more) }
  function Controls() {
    const { p, sim } = useLive(), m = culture.MEDIA[p.medium as Medium], target = culture.target(p)
    if (!sim?.seen) return null
    const done = sim.hours >= target, x = culture.colony(p.isolate, p.medium)
    return (
      <>
        <Choice label='Synthetic isolate' columns={1} value={p.isolate} options={isolates.map((i) => ({ id: i, name: culture.ISOLATES[i as keyof typeof culture.ISOLATES].name }))} onChange={(isolate) => change({ isolate })} />
        <Choice label='Medium' value={p.medium} options={Object.entries(culture.MEDIA).map(([id, v]) => ({ id, name: v.name }))} onChange={(v) => change({ medium: v })} />
        <p className='text-xs text-slate-700'><strong>{m.type}.</strong> {m.text}</p>
        <div className='flex flex-wrap gap-2'>
          <Button disabled={sim.streaked} onClick={() => { sim.streaked = true; sim.streak = performance.now(); mark('streaked'); bio().addLog('Plate streaked in four steps. Each step thins out the cells.'); refresh() }}>Streak</Button>
          <Button disabled={!sim.streaked || sim.incubating || done} onClick={() => { sim.incubating = true; bio().set({ playing: true }); bio().addLog(`Plate closed and incubated for ${target} hours`) }}>Incubate {target} h</Button>
          <Button tone='plain' onClick={() => { sim.lens = !sim.lens; if (sim.lens && done) mark('lens'); refresh() }}>{sim.lens ? 'Put lens away' : 'Magnify one colony'}</Button>
        </div>
        {done && <Note>{x ? `${x.text}.` : `No growth: ${m.name} does not support this isolate.`}</Note>}
      </>
    )
  }
  function Observe() {
    const { p, sim } = useLive()
    if (!sim?.seen) return null
    const keys = Object.keys(sim.seen), byMedium = focus === 'medium', seen = keys.map((k) => k.split('|')).filter(([i, m]) => (byMedium ? true : m === p.medium || i === p.isolate))
    return (
      <>
        <div className='grid grid-cols-2 gap-2'><Stat label='Incubation' value={sim.hours.toFixed(0)} unit='h' /><Stat label='Plates read' value={keys.length} /></div>
        <Section title='Growth table'>{seen.length ? <table className='w-full text-left text-xs'><thead className='text-slate-500'><tr><th className='py-1 pr-2 font-medium'>Isolate</th><th className='pr-2 font-medium'>Medium</th><th className='font-medium'>Growth</th></tr></thead><tbody>{seen.map(([i, m]) => { const x = culture.colony(i, m); return <tr key={i + m} className='border-t border-slate-100 align-top'><td className='py-1.5 pr-2'>{culture.ISOLATES[i as keyof typeof culture.ISOLATES].name.split(':')[0].replace('Isolate ', '')}</td><td className='pr-2'>{culture.MEDIA[m as Medium].name.replace(' agar', '')}</td><td className='py-1.5'>{x ? <span className='flex gap-1.5'><span className='mt-0.5 h-3 w-3 shrink-0 rounded-full ring-1 ring-slate-300' style={{ background: x.color }} />{x.text}</span> : 'None'}</td></tr> })}</tbody></table> : <p className='text-xs text-slate-500'>Each plate you incubate is added here.</p>}</Section>
      </>
    )
  }
  return { engine: { defaults: first, create: culture.create, step: culture.step as any }, Scene, Controls, Observe, camera: { home: [0, 2.7, 3.6], target: [0, -0.1, 0.05] }, reading: () => { const p = bio().run?.params, s = runtime.sim, x = p && culture.colony(p.isolate, p.medium); return p && s?.hours ? { isolate: p.isolate, medium: p.medium, growth: x ? x.text : 'none' } : ({} as Record<string, string>) } }
}

// ---- Antibiotic discs ----
export function astModule({ ready, strain }: { ready?: boolean; strain: string }): LabModule {
  const create = () => ({ ...lab.ast.create(), ...(ready ? { discs: [...DRUGS], hours: 18 } : {}) })
  const measure = (d: string) => {
    const s = runtime.sim, p = bio().run!.params, mm = lab.zone(p.strain, d as any, p as any), a = lab.ANTIBIOTICS[d as keyof typeof lab.ANTIBIOTICS]
    s.chosen = d; s.measured = { ...s.measured, [d]: mm }; mark('measured'); if (Object.keys(s.measured).length >= 6) mark('measured6')
    if (p.inoculum !== 1 || p.depth !== 4) mark('error')
    bio().addLog(`${a.name}: ${mm} mm, ${lab.WORD[lab.interpret(mm, d as any) as keyof typeof lab.WORD].toLowerCase()} (teaching breakpoints ${a.r} and ${a.s} mm)`); refresh()
  }
  const place = (d: string) => { const s = runtime.sim; if (s.hours > 0 || s.incubating || s.discs.includes(d)) return; s.discs = [...s.discs, d]; if (s.discs.length === 6) mark('discs'); bio().addLog(`${lab.ANTIBIOTICS[d as keyof typeof lab.ANTIBIOTICS].name} disc placed`); refresh() }
  function Scene() {
    const { p, sim } = useLive(), h = Math.round(sim?.hours ?? 0)
    const map = useCanvas(1024, (c, s) => paintAst(c, s, { strain: p.strain, inoculum: p.inoculum, depth: p.depth, discs: sim?.discs ?? [], hours: h, measured: sim?.measured ?? {}, chosen: sim?.chosen }), [p.strain, p.inoculum, p.depth, sim?.discs, h, sim?.measured, sim?.chosen])
    if (!sim?.discs) return null
    const at = (x: number, y: number) => { let best = 0, near = 9; DRUGS.forEach((_, i) => { const [a, b] = discAt(i), d = Math.hypot(a - x, b - y); if (d < near) { near = d; best = i } }); if (near < 0.32) { if (sim.hours >= 18 && sim.discs.includes(DRUGS[best])) measure(DRUGS[best]); else place(DRUGS[best]) } }
    return (
      <group>
        <Runner engine={lab.ast as any} /><Table y={-0.32} w={4.2} d={3.4} />
        <group position={[0, -0.3, 0]} scale={1.3}><Dish map={map} lid={sim.incubating ? 0 : 1.05} onPick={at} />
          {sim.hours === 0 && DRUGS.map((d, i) => { const [x, y] = discAt(i); return !sim.discs.includes(d) && <mesh key={d} position={[x, 0.1, y]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.05, 0.06, 32]} /><meshBasicMaterial color='#0d9488' /></mesh> })}</group>
      </group>
    )
  }
  function Controls() {
    const { p, set, sim } = useLive()
    if (!sim?.discs) return null
    const done = sim.hours >= 18, fresh = (more: object) => { if (Object.keys(sim.measured).length && 'strain' in more) mark('compared'); sim.measured = {}; sim.chosen = null; sim.guess = null; set(more); refresh() }
    return (
      <>
        <Choice label='Synthetic strain' columns={1} value={p.strain} options={Object.entries(lab.STRAINS).map(([id, s]) => ({ id, name: s.name }))} onChange={(s) => fresh({ strain: s })} />
        {!done && <Section title='Antibiotic discs' right={sim.discs.length < 6 ? <button type='button' className='text-xs font-semibold text-primary' onClick={() => DRUGS.forEach(place)}>Place all</button> : undefined}><div className='grid grid-cols-2 gap-1'>{DRUGS.map((d) => <button key={d} type='button' disabled={sim.discs.includes(d) || sim.incubating} onClick={() => place(d)} className='rounded-md border border-slate-200 px-2 py-1.5 text-left text-xs hover:border-primary/60 disabled:opacity-45'><strong>{lab.ANTIBIOTICS[d].code}</strong> {lab.ANTIBIOTICS[d].name}</button>)}</div></Section>}
        {!done && <Button disabled={!sim.discs.length || sim.incubating} onClick={() => { sim.incubating = true; bio().set({ playing: true }); bio().addLog('Plate incubated for 18 hours') }}>{sim.incubating ? `Incubating, ${Math.round(sim.hours)} h` : 'Incubate 18 h'}</Button>}
        {done && <Note>Click a disc on the plate to measure its clear zone.</Note>}
        <Section title='What if the test is done badly?'><Slider label='Amount of bacteria' value={Math.log2(p.inoculum)} min={-2} max={2} step={0.5} onChange={(v) => fresh({ inoculum: 2 ** v })} format={(v) => (v === 0 ? 'Standard' : v > 0 ? `${(2 ** v).toFixed(1)}× too many` : `${(2 ** -v).toFixed(1)}× too few`)} /><Slider label='Agar depth' value={p.depth} min={2} max={7} step={0.5} onChange={(depth) => fresh({ depth })} format={(v) => `${v} mm${v === 4 ? ' (standard)' : ''}`} /></Section>
      </>
    )
  }
  function Observe() {
    const { p, sim } = useLive()
    if (!sim?.discs) return null
    const read = DRUGS.filter((d) => sim.measured[d]), tone = { S: 'text-emerald-700', I: 'text-amber-700', R: 'text-rose-700' }, s = lab.STRAINS[p.strain as keyof typeof lab.STRAINS]
    return (
      <>
        <Section title='Zone table'><table className='w-full text-left text-xs'><thead className='text-slate-500'><tr><th className='py-1 font-medium'>Antibiotic</th><th className='text-right font-medium'>Zone</th><th className='pl-3 font-medium'>Reading</th></tr></thead><tbody>{DRUGS.map((d) => { const mm = sim.measured[d], k = mm && (lab.interpret(mm, d) as 'S' | 'I' | 'R'); return <tr key={d} className='border-t border-slate-100'><td className='py-1.5'>{lab.ANTIBIOTICS[d].name}<span className='block text-[11px] text-slate-500'>{lab.ANTIBIOTICS[d].cls}, {lab.ANTIBIOTICS[d].target.toLowerCase()}</span></td><td className='text-right tabular-nums'>{mm ? `${mm} mm` : '–'}</td><td className={`pl-3 font-semibold ${k ? tone[k as 'S'] : ''}`}>{k ? lab.WORD[k as 'S'] : ''}</td></tr> })}</tbody></table></Section>
        {read.length === 6 && <Section title='Name the pattern'><div className='space-y-1'>{([['wild', 'No acquired resistance'], ['esbl', 'Beta-lactamase that breaks penicillins and cephalosporins'], ['gyrase', 'Changed DNA gyrase'], ['multi', 'Resistance to most classes']] as const).map(([id, name]) => <button key={id} type='button' aria-pressed={sim.guess === id} onClick={() => { sim.guess = id; mark('pattern'); refresh() }} className={`w-full rounded-md border px-2.5 py-1.5 text-left text-xs ${sim.guess === id ? 'border-primary bg-red-50' : 'border-slate-200 hover:border-slate-300'}`}>{name}</button>)}</div>{sim.guess && <Note tone={sim.guess === p.strain ? 'info' : 'warn'}>{sim.guess === p.strain ? s.mechanism : 'This does not explain all six zones. Compare which classes fail and which still work.'}</Note>}</Section>}
        <p className='text-[11px] text-slate-500'>Breakpoints are invented for teaching on a {PLATE_MM * 2} mm plate. They are not clinical values.</p>
      </>
    )
  }
  return { engine: { defaults: { ...lab.ast.defaults, strain }, create, step: lab.ast.step as any }, Scene, Controls, Observe, camera: { home: [0, 3.3, 3.1], target: [0, -0.2, 0.05] }, reading: () => (runtime.sim?.measured && Object.keys(runtime.sim.measured).length ? { strain: bio().run!.params.strain, ...runtime.sim.measured } : ({} as Record<string, string>)) }
}
