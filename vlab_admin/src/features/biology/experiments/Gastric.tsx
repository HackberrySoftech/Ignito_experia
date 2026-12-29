import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as engine from '@biology/engines/gastric.js'
import { axis, rows, Choice, Note, Section, Stat } from '../components/ui'
import { Tool } from '../instruments/models'
import { useOrgan } from '../scene/assets'
import { OrganModel } from '../scene/OrganModel'
import { curveOf, Flow, seeded, Tag, Tube } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { ToolField } from '../scene/tools'
import { bio, runtime } from '../store'
import type { DiseaseFx, V3 } from '../types'
import { Runner, useLive, type LabModule } from './run'

type Id = keyof typeof engine.MATERIALS
const SOURCE = { type: 'glb' as const, file: 'stomach.glb' }
const IRRITATION: DiseaseFx = { lesions: [{ at: [-0.3, -0.5, 0.6], r: 0.7, color: '#c0101c', noise: 0.6, strength: 0.9, pulse: 0.6 }, { at: [0.5, -0.1, 0.5], r: 0.8, color: '#c0101c', noise: 0.7, strength: 0.85 }, { at: [0.2, 0.1, -0.6], r: 0.8, color: '#c0101c', noise: 0.7, strength: 0.8 }], tint: { color: '#d0564c', amount: 0.45, mottle: 0.3 } }
const MOUTH: V3 = [-0.52, 1.28, -0.12]
const PIPE: V3[] = [MOUTH, [-0.5, 0.95, -0.14], [-0.44, 0.65, -0.14], [-0.32, 0.42, -0.1]]
const WHITE = new THREE.Color('#ffffff')
const FULL = 1.32 // litres that would fill the drawn stomach

/** The inside of the stomach mesh: horizontal sections, volume below each level, and columns for bubbles. */
function measure(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4) {
  const g = new THREE.BufferGeometry()
  const src = geometry.attributes.position, nrm = geometry.attributes.normal, p: number[] = [], v = new THREE.Vector3(), n = new THREE.Vector3()
  for (let i = 0; i < src.count; i++) { v.fromBufferAttribute(src, i).applyMatrix4(matrix); n.fromBufferAttribute(nrm, i).normalize(); v.addScaledVector(n, -0.035); p.push(v.x, v.y, v.z) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(Array.from(geometry.index!.array))
  const inner = mergeVertices(g, 1e-4)
  inner.computeVertexNormals(); inner.computeBoundingBox()
  const pos = inner.attributes.position, idx = inner.index!
  const loops = (y: number): THREE.Vector2[][] => {
    const next = new Map<string, { to: string; at: THREE.Vector2 }>()
    for (let i = 0; i < idx.count; i += 3) {
      let from: { k: string; at: THREE.Vector2 } | null = null, to: { k: string; at: THREE.Vector2 } | null = null
      for (let e = 0; e < 3; e++) {
        const a = idx.getX(i + e), b = idx.getX(i + ((e + 1) % 3)), ya = pos.getY(a), yb = pos.getY(b)
        if (ya < y === yb < y) continue
        const t = (y - ya) / (yb - ya), at = new THREE.Vector2(pos.getX(a) + (pos.getX(b) - pos.getX(a)) * t, pos.getZ(a) + (pos.getZ(b) - pos.getZ(a)) * t)
        const hit = { k: a < b ? `${a}_${b}` : `${b}_${a}`, at }
        if (ya < y) from = hit; else to = hit
      }
      if (from && to) next.set(from.k, { to: to.k, at: from.at })
    }
    const out: THREE.Vector2[][] = []
    while (next.size) {
      const loop: THREE.Vector2[] = []
      let k: string | undefined = next.keys().next().value
      while (k !== undefined && next.has(k)) { const s: { to: string; at: THREE.Vector2 } = next.get(k)!; next.delete(k); loop.push(s.at); k = s.to }
      if (loop.length > 2) out.push(loop)
    }
    return out
  }
  const { min, max } = inner.boundingBox!, N = 60, below = [0]
  for (let i = 1; i <= N; i++) below.push(below[i - 1] + loops(min.y + ((i - 0.5) / N) * (max.y - min.y)).reduce((a, l) => a + Math.abs(THREE.ShapeUtils.area(l)), 0))
  const level = (fraction: number) => { const want = Math.min(0.97, fraction) * below[N]; let i = 1; while (i < N && below[i] < want) i++; return min.y + ((i - 1 + (want - below[i - 1]) / Math.max(1e-6, below[i] - below[i - 1])) / N) * (max.y - min.y) }
  const mesh = new THREE.Mesh(inner, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), r = seeded(5), columns: { x: number; z: number; lo: number; hi: number; a: number }[] = []
  mesh.updateMatrixWorld()
  for (let i = 0; i < 700 && columns.length < 260; i++) {
    const x = min.x + r() * (max.x - min.x), z = min.z + r() * (max.z - min.z)
    ray.set(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0))
    const h = ray.intersectObject(mesh)
    if (h.length >= 2 && h[0].point.y - h[1].point.y > 0.2) columns.push({ x, z, hi: h[0].point.y - 0.03, lo: h[1].point.y + 0.03, a: r() })
  }
  return { inner, loops, level, columns }
}

function Fluid() {
  const organ = useOrgan(SOURCE)
  const m = useMemo(() => measure(organ.parts[0].geometry, organ.parts[0].matrix), [organ])
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), [])
  const body = useMemo(() => new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.72, roughness: 0.12, clearcoat: 0.6, side: THREE.DoubleSide, clippingPlanes: [plane], depthWrite: false }), [plane])
  const top = useMemo(() => new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.88, roughness: 0.08, clearcoat: 1, side: THREE.DoubleSide }), [])
  const surface = useRef<THREE.Mesh>(null), bubbles = useRef<THREE.InstancedMesh>(null), foam = useRef<THREE.InstancedMesh>(null)
  const st = useRef({ y: 0, drawn: 99, gas: 0, foam: 0 }), o = useMemo(() => new THREE.Object3D(), [])
  useEffect(() => () => { body.dispose(); top.dispose(); m.inner.dispose() }, [])
  useFrame(({ clock }, dt) => {
    const s = runtime.sim
    if (!s?.doses) return
    const c = st.current, y = m.level(s.volume / FULL)
    c.y = c.drawn === 99 ? y : c.y + (y - c.y) * Math.min(1, dt * 5)
    plane.constant = c.y
    const [r, g, b] = engine.phColor(s.ph)
    body.color.setRGB(r, g, b, THREE.SRGBColorSpace)
    // Undissolved hydroxide and milk make the fluid cloudy and white.
    const cloud = Math.min(0.75, s.solid * 28 + s.milk * 110)
    body.color.lerp(WHITE, cloud); body.opacity = 0.72 + 0.22 * cloud
    top.color.setRGB(r, g, b, THREE.SRGBColorSpace).lerp(WHITE, 0.12 + 0.8 * cloud)
    if (Math.abs(c.y - c.drawn) > 0.004 && surface.current) {
      c.drawn = c.y
      const v: number[] = [], ix: number[] = []
      for (const l of m.loops(c.y)) { const base = v.length / 3; l.forEach((q) => v.push(q.x, 0, q.y)); THREE.ShapeUtils.triangulateShape(l, []).forEach((t) => ix.push(...t.map((k) => k + base))) }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setIndex(ix)
      surface.current.geometry.dispose(); surface.current.geometry = geo
    }
    surface.current?.position.set(0, c.y, 0)
    c.gas += (Math.min(1, s.co2Rate / 90) - c.gas) * Math.min(1, dt * 3)
    c.foam += (Math.min(1, s.co2Rate / 60) - c.foam) * Math.min(1, dt * (s.co2Rate / 60 > c.foam ? 2.5 : 0.35))
    m.columns.forEach((q, i) => {
      const hi = Math.min(q.hi, c.y), on = i < m.columns.length * c.gas && hi > q.lo + 0.05
      const f = (clock.elapsedTime * (0.5 + q.a * 0.7) + q.a * 9) % 1
      o.position.set(q.x + 0.02 * Math.sin(clock.elapsedTime * 6 + q.a * 20), q.lo + (hi - q.lo) * f, q.z)
      o.scale.setScalar(on ? 0.012 + 0.022 * f * (0.5 + q.a) : 0); o.updateMatrix(); bubbles.current?.setMatrixAt(i, o.matrix)
      const at = q.lo < c.y && q.hi > c.y + 0.03, h = c.foam * 0.3 * ((q.a * 7) % 1)
      o.position.set(q.x, Math.min(q.hi - 0.02, c.y + h), q.z)
      o.scale.setScalar(at && c.foam > 0.03 ? (0.03 + 0.045 * ((q.a * 13) % 1)) * Math.min(1, c.foam * 2) : 0); o.updateMatrix(); foam.current?.setMatrixAt(i, o.matrix)
    })
    for (const k of [bubbles, foam]) if (k.current) k.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <mesh geometry={m.inner} material={body} renderOrder={1} />
      <mesh ref={surface} material={top} renderOrder={1} />
      <instancedMesh ref={bubbles} args={[undefined, undefined, m.columns.length]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshPhysicalMaterial color='#ffffff' roughness={0.05} clearcoat={1} emissive='#ffffff' emissiveIntensity={0.25} /></instancedMesh>
      <instancedMesh ref={foam} args={[undefined, undefined, m.columns.length]} frustumCulled={false}><sphereGeometry args={[1, 12, 9]} /><meshStandardMaterial color='#fffaf0' roughness={0.6} /></instancedMesh>
    </group>
  )
}
const POUR = curveOf([[-0.3, 1.62, -0.05], [-0.48, 1.5, -0.1], ...PIPE, [-0.05, 0.1, 0], [0.15, -0.2, 0.05]])
const STREAM: Record<string, string> = { eno: '#ffffff', antacid: '#f4b3c6', milk: '#fdfaf0', water: '#8fd3ee', magnesium: '#ffffff', trigger: '#d3271f', ppi: '#7c5cc4' }

function Scene() {
  const { sim } = useLive()
  if (!sim?.doses) return null
  const pour = sim.pour?.id as Id | undefined
  return (
    <group>
      <Runner engine={engine} />
      <Fluid />
      <OrganModel source={SOURCE} fx={IRRITATION} severity={sim.irritation} opacity={0.36} />
      <Tube pts={PIPE} r={0.095} color='#dd9a88' opacity={0.42} />
      <mesh position={[MOUTH[0], MOUTH[1] + 0.05, MOUTH[2]]}><cylinderGeometry args={[0.2, 0.095, 0.16, 36, 1, true]} /><meshPhysicalMaterial color='#dff3f8' transparent opacity={0.45} side={THREE.DoubleSide} roughness={0.1} /></mesh>
      {pour && <><group position={[-0.12, 1.55, 0]} rotation={[0, 0, 1.95]} scale={0.62}><group position={[0, -0.5, 0]}><Tool id={pour} /></group></group>
        <Flow curves={[POUR]} count={70} size={0.045} spread={0.018} shape='dot' speed={() => 0.75} colorAt={() => STREAM[pour]} /></>}
      <ToolField targets={[{ name: 'Esophagus opening', at: MOUTH }]} enabled={!pour} onUse={(id) => addMaterial(id as Id)} />
      <Tag at={[1.05, -0.62, 0.4]} className='!text-sm tabular-nums'>pH {sim.ph.toFixed(2)}</Tag>
      <Pedestal />
    </group>
  )
}
export function addMaterial(id: Id) {
  const m = engine.MATERIALS[id]
  if (!m) return
  const problem = engine.add(runtime.sim, id)
  if (problem) bio().addLog(problem, 'warn')
  else bio().addLog(`Added ${m.name}, ${m.dose}. ${m.note}`, 'good')
}
function Controls() {
  const { p, set, sim } = useLive()
  return (
    <>
      <Section title='Add to the stomach'>
        <div className='space-y-1.5'>{(Object.keys(engine.MATERIALS) as Id[]).map((id) => { const m = engine.MATERIALS[id]; return (
          <button key={id} type='button' disabled={Boolean(sim?.pour)} onClick={() => addMaterial(id)} className='flex w-full items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:border-primary/60 disabled:opacity-50'><span><span className='block font-semibold text-slate-900'>{m.name}</span><span className='text-slate-500'>{m.dose}</span></span><span className='text-slate-500'>{sim?.doses[id] || 0} added</span></button>) })}</div>
      </Section>
      <Choice label='Acid secretion' columns={3} value={p.secretion} options={[{ id: 'off', name: 'Off' }, { id: 'normal', name: 'Normal' }, { id: 'high', name: 'High' }]} onChange={(secretion) => { set({ secretion }); bio().addLog(`Acid secretion set to ${secretion}`) }} />
      <Note>Reactions run in real time. Secretion is sped up: one second here is about one minute in the body. Doses belong to this simulation and are not medical advice.</Note>
    </>
  )
}
/** What is happening in the fluid now. */
function status(s: any): string {
  if (s.pour) return `Adding ${engine.MATERIALS[s.pour.id as Id].name.toLowerCase()}`
  if (s.co2Rate > 2) return 'Acid and bicarbonate react, gas forms'
  if (s.solid > 0.0008 && s.ph < 4.6) return 'Hydroxide dissolves and takes up acid'
  if (s.stimulus > 0.15) return 'Pumps release extra acid'
  if (s.block > 0.15) return `Acid pumps blocked, ${Math.round(s.block * 100)} %`
  return s.last ? 'No visible reaction' : 'Resting stomach'
}
function Observe() {
  const { sim } = useLive()
  if (!sim?.doses) return null
  const [r, g, b] = engine.phColor(sim.ph)
  return (
    <>
      <div className='grid grid-cols-2 gap-2'>
        <div className='col-span-2 flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3'><span className='h-10 w-10 rounded-full ring-1 ring-black/10' style={{ background: `rgb(${r * 255} ${g * 255} ${b * 255})` }} /><div><p className='text-2xl font-semibold tabular-nums'>pH {sim.ph.toFixed(2)}</p><p className='text-xs text-slate-500'>{sim.ph < 2 ? 'Strongly acidic' : sim.ph < 3.5 ? 'Acidic: normal for digestion' : sim.ph < 6 ? 'Weakly acidic: neutralising' : sim.ph < 7.5 ? 'Close to neutral' : 'Alkaline'}</p></div></div>
        <div className='col-span-2' role='meter' aria-label='pH scale' aria-valuemin={1} aria-valuemax={9} aria-valuenow={+sim.ph.toFixed(1)}><div className='relative h-3 rounded-full' style={{ background: `linear-gradient(90deg, ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => `rgb(${engine.phColor(v).map((k) => Math.round(k * 255)).join(' ')})`).join(', ')})` }}><span className='absolute -top-1 h-5 w-1 -translate-x-1/2 rounded bg-slate-900 ring-2 ring-white' style={{ left: `${Math.min(100, Math.max(0, ((sim.ph - 1) / 8) * 100))}%` }} /></div><div className='mt-1 flex justify-between text-[10px] text-slate-500'>{[1, 3, 5, 7, 9].map((v) => <span key={v}>{v}</span>)}</div></div>
        <div className='col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs'><p className='font-semibold text-slate-900'>{status(sim)}</p>{sim.last && <p className='mt-0.5 text-slate-700'>{engine.EQUATIONS[sim.last as Id]}</p>}</div>
        <Stat label='Acid concentration' value={sim.ph < 5 ? (1000 * 10 ** -sim.ph).toFixed(sim.ph < 3 ? 1 : 3) : '< 0.01'} unit='mmol/L' /><Stat label='Acid pumps blocked' value={Math.round((sim.block ?? 0) * 100)} unit='%' />
        <Stat label='Mucosal irritation' value={Math.round(sim.irritation * 100)} unit='%' tone={sim.irritation > 0.6 ? 'bad' : sim.irritation > 0.3 ? 'warn' : 'good'} /><Stat label='CO₂ released' value={sim.co2.toFixed(0)} unit='mL' />
        <Stat label='CO₂ rate' value={sim.co2Rate.toFixed(0)} unit='mL/s' /><Stat label='Fluid volume' value={(sim.volume * 1000).toFixed(0)} unit='mL' />
      </div>
      <Section title='pH over time'>
        <div className='h-44'><ResponsiveContainer><LineChart data={rows(sim.history)} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><ReferenceArea y1={1.5} y2={3.5} fill='#fecaca' fillOpacity={0.35} /><XAxis dataKey='t' type='number' domain={['dataMin', 'dataMax']} unit=' s' {...axis} /><YAxis domain={[0, 9]} ticks={[1, 3, 5, 7, 9]} {...axis} /><Tooltip formatter={(v) => [v, 'pH']} labelFormatter={(t) => `${t} s`} /><Line dataKey='ph' stroke='#0f766e' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
        <p className='text-[11px] text-slate-500'>Shaded band: normal fasting gastric pH (1.5 to 3.5).</p>
      </Section>
      <Section title='Irritation over time'><div className='h-28'><ResponsiveContainer><LineChart data={rows(sim.history)} margin={{ top: 6, right: 8, left: -22, bottom: 0 }}><CartesianGrid stroke='#e2e8f0' vertical={false} /><XAxis dataKey='t' type='number' domain={['dataMin', 'dataMax']} unit=' s' {...axis} /><YAxis domain={[0, 100]} {...axis} /><Tooltip formatter={(v) => [`${v} %`, 'Irritation']} labelFormatter={(t) => `${t} s`} /><Line dataKey='irritation' stroke='#be123c' strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div></Section>
    </>
  )
}
export const Gastric: LabModule = {
  engine, Scene, Controls, Observe, camera: { home: [0.2, 0.55, 5.7], target: [0, 0.2, 0] },
  tools: (Object.keys(engine.MATERIALS) as Id[]).map((id) => ({ id, name: engine.MATERIALS[id].name })), toolHint: 'Drag a remedy to the opening of the esophagus.',
  reading: () => { const s = runtime.sim; return s?.doses ? { pH: s.ph.toFixed(2), volume: `${Math.round(s.volume * 1000)} mL`, irritation: `${Math.round(s.irritation * 100)} %` } : ({} as Record<string, string>) },
  about: { aim: 'Compare how common remedies change the pH of gastric fluid and why they differ.', steps: ['Read the starting pH and irritation.', 'Add ENO and watch the foam, CO₂ and pH graph.', 'Reset, then add the antacid. Note that no gas forms.', 'Reset, then try milk and wait one minute for acid rebound.', 'Set secretion to High and find how long each remedy lasts.'],
    theory: ['Gastric juice is hydrochloric acid at pH 1.5 to 3.5.', 'ENO: HCO₃⁻ + H⁺ → H₂O + CO₂', 'Antacid: Mg(OH)₂ + 2H⁺ → Mg²⁺ + 2H₂O', 'pH is a logarithmic scale: a rise of 1 means ten times less H⁺.'] },
}
