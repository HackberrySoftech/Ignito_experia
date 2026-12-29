import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import * as engine from '@biology/engines/cell.js'
import { Button, Choice, Note, Section, Slider, Stat } from '../components/ui'
import { lumpy, seeded, Tag, Tube, useGeometry } from '../scene/parts'
import { bio, runtime, useBio } from '../store'
import type { V3 } from '../types'
import { Runner, useLive, useParams, type LabModule } from './run'

type Part = { id: string; name: string; text: string; at: V3; plant?: V3; animal?: boolean }
export const PARTS: Part[] = [
  { id: 'membrane', name: 'Cell membrane', text: 'A phospholipid bilayer that controls what enters and leaves.', at: [0.62, 0.72, 0.1], plant: [0.7, 0.78, 0.42], animal: true },
  { id: 'nucleus', name: 'Nucleus', text: 'Holds the DNA and controls which proteins are made. The nucleolus inside makes ribosomes.', at: [0.05, 0.05, 0.15], plant: [0.52, 0.35, 0.18], animal: true },
  { id: 'mitochondria', name: 'Mitochondria', text: 'Release energy from glucose as ATP by aerobic respiration. The folded inner membrane gives a large surface.', at: [0.5, -0.38, 0.42], plant: [0.1, 0.62, 0.35], animal: true },
  { id: 'er', name: 'Endoplasmic reticulum', text: 'A membrane network. The rough part carries ribosomes and folds proteins; the smooth part makes lipids.', at: [-0.42, 0.2, 0.35], plant: [0.7, -0.05, 0.3], animal: true },
  { id: 'golgi', name: 'Golgi apparatus', text: 'Modifies, sorts and packs proteins for transport.', at: [-0.3, -0.48, 0.42], plant: [0.55, -0.55, 0.38], animal: true },
  { id: 'ribosomes', name: 'Ribosomes', text: 'Read messenger RNA and join amino acids into proteins.', at: [0.32, 0.5, 0.42], plant: [-0.4, 0.68, 0.4], animal: true },
  { id: 'lysosomes', name: 'Lysosomes', text: 'Contain enzymes that digest worn-out parts and microbes. Rare in plant cells.', at: [-0.62, -0.12, 0.42], animal: true },
  { id: 'centrioles', name: 'Centrioles', text: 'Organise the spindle in animal cells. Higher plant cells do not have them.', at: [0.52, 0.12, 0.52], animal: true },
  { id: 'cytoplasm', name: 'Cytoplasm', text: 'Gel-like fluid where many reactions take place.', at: [0.02, -0.72, 0.35], plant: [0.05, -0.72, 0.42], animal: true },
  { id: 'wall', name: 'Cell wall', text: 'Rigid cellulose layer that supports the plant cell. Animal cells have none.', at: [0, 0, 0], plant: [-0.92, 0.5, 0.42] },
  { id: 'chloroplasts', name: 'Chloroplasts', text: 'Capture light and make glucose by photosynthesis. Found only in plants and algae.', at: [0, 0, 0], plant: [-0.62, -0.62, 0.4] },
  { id: 'vacuole', name: 'Central vacuole', text: 'Stores water and salts. Its pressure keeps the plant firm.', at: [0, 0, 0], plant: [-0.25, 0.02, 0.45] },
]
const pickable = (id: string) => ({ onClick: (e: ThreeEvent<MouseEvent>) => { if (e.delta > 4) return; e.stopPropagation(); choose(id) }, onPointerOver: () => { document.body.style.cursor = 'pointer' }, onPointerOut: () => { document.body.style.cursor = '' } })
function choose(id: string | null) {
  const p = PARTS.find((x) => x.id === id)
  bio().setParam({ part: id })
  if (p) bio().addLog(`${p.name}: ${p.text}`)
}
const useOn = (id: string) => useParams().part === id
/** Material that glows when its organelle is selected. */
function Mat({ id, color, opacity = 1, rough = 0.45 }: { id: string; color: string; opacity?: number; rough?: number }) {
  const on = useOn(id)
  return <meshPhysicalMaterial color={color} roughness={rough} transparent={opacity < 1} opacity={opacity} depthWrite={opacity > 0.6} side={opacity < 1 ? THREE.DoubleSide : THREE.FrontSide} emissive={on ? '#2dd4bf' : '#000'} emissiveIntensity={on ? 0.5 : 0} />
}
function Mito({ at, rot, s = 1 }: { at: V3; rot: V3; s?: number }) {
  return (
    <group position={at} rotation={rot} scale={s} {...pickable('mitochondria')}>
      <mesh><capsuleGeometry args={[0.085, 0.2, 10, 24]} /><Mat id='mitochondria' color='#e07a4a' opacity={0.5} /></mesh>
      {[-0.11, -0.06, -0.01, 0.04, 0.09, 0.14].map((y, i) => <mesh key={y} position={[i % 2 ? 0.014 : -0.014, y - 0.015, 0]} scale={[1, 0.17, 0.8]}><sphereGeometry args={[0.062, 16, 10]} /><meshStandardMaterial color='#b5452a' /></mesh>)}
    </group>
  )
}
function Nucleus({ at, r = 0.33 }: { at: V3; r?: number }) {
  const chromatin = useMemo(() => { const q = seeded(3); return Array.from({ length: 5 }, () => Array.from({ length: 7 }, () => [(q() - 0.5) * r * 1.15, (q() - 0.5) * r * 1.15, (q() - 0.5) * r * 1.15] as V3)) }, [r])
  const pores = useMemo(() => Array.from({ length: 60 }, (_, i) => { const y = 1 - (i / 59) * 2, a = i * 2.4, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q * r, y * r, Math.sin(a) * q * r] as V3 }), [r])
  return (
    <group position={at} {...pickable('nucleus')}>
      <mesh><sphereGeometry args={[r, 40, 30]} /><Mat id='nucleus' color='#7c5cc4' opacity={0.45} /></mesh>
      <mesh position={[r * 0.25, r * 0.1, r * 0.2]}><sphereGeometry args={[r * 0.34, 24, 18]} /><meshStandardMaterial color='#43277e' /></mesh>
      {chromatin.map((c, i) => <Tube key={i} pts={c} r={0.012} color='#b79cf0' segments={50} />)}
      {pores.map((p, i) => <mesh key={i} position={p}><sphereGeometry args={[0.016, 8, 6]} /><meshStandardMaterial color='#4a3390' /></mesh>)}
    </group>
  )
}
function Er({ at, rot = [0, 0, 0], s = 1 }: { at: V3; rot?: V3; s?: number }) {
  const lines = useMemo(() => Array.from({ length: 5 }, (_, i) => Array.from({ length: 9 }, (_, k) => { const a = -1.1 + (k / 8) * 2.2, r = 0.42 + i * 0.075; return [-Math.cos(a) * r + 0.42, Math.sin(a) * r, Math.sin(k * 1.7 + i) * 0.03] as V3 })), [])
  return <group position={at} rotation={rot} scale={s} {...pickable('er')}>{lines.map((l, i) => <group key={i}>{[-0.07, 0, 0.07].map((z) => <group key={z} position={[0, 0, z]}><ErTube pts={l} /></group>)}{l.filter((_, k) => k % 2 === 0).map((p, k) => <mesh key={k} position={[p[0], p[1], p[2] + 0.11]}><sphereGeometry args={[0.016, 8, 6]} /><meshStandardMaterial color='#2b4a8a' /></mesh>)}</group>)}</group>
}
const ErTube = ({ pts }: { pts: V3[] }) => <Tube pts={pts} r={0.03} color={useOn('er') ? '#5eead4' : '#5a8fd6'} segments={40} />
function Golgi({ at, rot = [0, 0, 0] }: { at: V3; rot?: V3 }) {
  return <group position={at} rotation={rot} {...pickable('golgi')}>{[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[0, i * 0.05 - 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1 - Math.abs(i - 2) * 0.12, 0.6, 1]}><torusGeometry args={[0.16, 0.022, 10, 40, Math.PI * 1.25]} /><Mat id='golgi' color='#e8b04a' /></mesh>)}{([[0.2, 0.1, 0.05], [-0.18, 0.14, 0.08], [0.23, -0.05, 0.1], [-0.22, -0.02, 0.05]] as V3[]).map((p, i) => <mesh key={i} position={p}><sphereGeometry args={[0.03, 14, 10]} /><Mat id='golgi' color='#f0c878' /></mesh>)}</group>
}
function Ribosomes({ inside, seed }: { inside: (p: THREE.Vector3) => boolean; seed: number }) {
  const list = useMemo(() => { const r = seeded(seed), out: V3[] = [], v = new THREE.Vector3(); while (out.length < 120) { v.set(r() * 2 - 1, r() * 2 - 1, r() * 1.2 - 0.6); if (inside(v)) out.push(v.toArray() as V3) } return out }, [seed])
  return <group {...pickable('ribosomes')}>{list.map((p, i) => <mesh key={i} position={p}><sphereGeometry args={[0.014, 7, 5]} /><Mat id='ribosomes' color='#29497f' /></mesh>)}</group>
}
function Labels({ plant }: { plant?: boolean }) {
  const part = useParams().part, labels = useBio((s) => s.labels), p = PARTS.find((x) => x.id === part), at = plant ? p?.plant : p?.animal ? p.at : undefined
  return labels && p && at ? <Tag at={[at[0], at[1] + 0.14, at[2] + 0.25]}>{p.name}</Tag> : null
}
function Animal() {
  const membrane = useGeometry(() => { const g = new THREE.SphereGeometry(1, 72, 48, -Math.PI * 0.08, Math.PI * 1.16); g.rotateY(Math.PI); return g }, [])
  const blob = useGeometry(() => lumpy(0.085, 0.12, 2, 3), [])
  return (
    <group>
      <mesh geometry={membrane} {...pickable('membrane')}><Mat id='membrane' color='#ef9f8c' opacity={0.88} /></mesh>
      <mesh geometry={membrane} scale={0.955} {...pickable('cytoplasm')}><Mat id='cytoplasm' color='#fbe3d4' opacity={0.5} /></mesh>
      <Nucleus at={[0.05, 0.05, 0]} /><Er at={[-0.7, 0.12, 0.05]} s={0.75} /><Golgi at={[-0.3, -0.5, 0.25]} rot={[0.3, 0.4, 0.4]} />
      <Mito at={[0.5, -0.4, 0.3]} rot={[0, 0, 0.9]} /><Mito at={[0.1, -0.68, 0.15]} rot={[0.3, 0, 1.5]} s={0.85} /><Mito at={[-0.18, 0.7, 0.1]} rot={[0, 0, 1.2]} s={0.9} /><Mito at={[0.68, 0.32, 0.05]} rot={[0, 0.3, 0.1]} s={0.85} />
      <group {...pickable('lysosomes')}>{([[-0.62, -0.18, 0.32], [-0.52, -0.38, 0.1], [0.34, 0.68, 0.12], [0.74, -0.1, 0.15]] as V3[]).map((p, i) => <mesh key={i} geometry={blob} position={p}><Mat id='lysosomes' color='#5fae6e' /></mesh>)}</group>
      <group position={[0.52, 0.12, 0.38]} {...pickable('centrioles')}>{[0, 1].map((k) => <group key={k} position={[k * 0.1, 0, 0]} rotation={k ? [0, 0, Math.PI / 2] : [0.4, 0, 0]}>{Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[Math.cos((i / 9) * 6.283) * 0.036, 0, Math.sin((i / 9) * 6.283) * 0.036]}><cylinderGeometry args={[0.01, 0.01, 0.13, 8]} /><Mat id='centrioles' color='#d8578a' /></mesh>)}</group>)}</group>
      <Ribosomes seed={21} inside={(p) => p.length() < 0.85 && p.distanceTo(new THREE.Vector3(0.05, 0.05, 0)) > 0.4 && p.z > -0.3 && p.z < 0.4} />
      <Labels />
    </group>
  )
}
function Plant() {
  const box = (w: number, h: number, d: number, t: number) => { const s = new THREE.Shape(), r = 0.16; const rr = (o: THREE.Path, x: number, y: number) => { o.moveTo(-x + r, -y); o.lineTo(x - r, -y); o.quadraticCurveTo(x, -y, x, -y + r); o.lineTo(x, y - r); o.quadraticCurveTo(x, y, x - r, y); o.lineTo(-x + r, y); o.quadraticCurveTo(-x, y, -x, y - r); o.lineTo(-x, -y + r); o.quadraticCurveTo(-x, -y, -x + r, -y) }; rr(s, w, h); const q = new THREE.Path(); rr(q, w - t, h - t); s.holes.push(q); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }); g.translate(0, 0, -d / 2); return g }
  const wall = useGeometry(() => box(1, 0.95, 0.9, 0.075), []), membrane = useGeometry(() => box(0.92, 0.87, 0.86, 0.025), []), vac = useGeometry(() => lumpy(1, 0.05, 3, 5), [])
  return (
    <group>
      <mesh geometry={wall} {...pickable('wall')}><Mat id='wall' color='#7fae4d' rough={0.75} /></mesh><mesh geometry={membrane} {...pickable('membrane')}><Mat id='membrane' color='#d9e8a0' /></mesh>
      <mesh position={[0, 0, -0.42]} {...pickable('cytoplasm')}><boxGeometry args={[1.8, 1.7, 0.04]} /><Mat id='cytoplasm' color='#dcebbd' rough={0.8} /></mesh>
      <mesh geometry={vac} position={[-0.25, 0.02, 0]} scale={[0.52, 0.52, 0.36]} {...pickable('vacuole')}><Mat id='vacuole' color='#7fc7e6' opacity={0.5} rough={0.1} /></mesh>
      <Nucleus at={[0.52, 0.38, 0]} r={0.23} /><Er at={[0.5, -0.05, 0]} s={0.42} rot={[0, 0, 0.3]} /><Golgi at={[0.55, -0.55, 0.15]} />
      {([[-0.68, -0.64, 0.12, 0.4], [-0.2, -0.7, 0.15, 0], [0.18, -0.68, 0, 0.2], [-0.74, 0.62, 0.05, 0.9], [-0.1, 0.72, -0.1, 0], [0.76, -0.25, 0.1, 1.4]] as [number, number, number, number][]).map(([x, y, z, a], i) => <group key={i} position={[x, y, z]} rotation={[0.2, 0, a]} {...pickable('chloroplasts')}><mesh scale={[0.17, 0.1, 0.1]}><sphereGeometry args={[1, 28, 20]} /><Mat id='chloroplasts' color='#3f9a3a' opacity={0.55} /></mesh>{[-0.08, 0, 0.08].map((k) => <group key={k} position={[k, 0, 0]}>{[-0.03, 0, 0.03].map((h) => <mesh key={h} position={[0, h, 0]}><cylinderGeometry args={[0.032, 0.032, 0.02, 16]} /><meshStandardMaterial color='#1f6b22' /></mesh>)}</group>)}</group>)}
      <Mito at={[0.18, 0.62, 0.15]} rot={[0, 0, 1.4]} s={0.75} /><Mito at={[0.3, -0.42, 0.2]} rot={[0, 0, 0.5]} s={0.7} />
      <Ribosomes seed={43} inside={(p) => Math.abs(p.x) < 0.82 && Math.abs(p.y) < 0.78 && p.z < 0.38 && p.z > -0.35 && Math.hypot((p.x + 0.25) / 0.56, p.y / 0.56) > 1 && Math.hypot(p.x - 0.52, p.y - 0.38) > 0.27} />
      <Labels plant />
    </group>
  )
}
const HUES = ['#e0455f', '#3f7de0', '#e8993a', '#37a36b']
function Division() {
  const cell = useRef<THREE.Mesh>(null), chromo = useRef<THREE.Group>(null), nuclei = useRef<THREE.Group>(null), spindle = useRef<THREE.Group>(null), poles = useRef<THREE.Group>(null)
  const base = useMemo(() => new THREE.SphereGeometry(1, 72, 56), []), geo = useGeometry(() => base.clone(), []), last = useRef(-1)
  const home = useMemo(() => { const r = seeded(12); return HUES.map(() => ({ p: new THREE.Vector3((r() - 0.5) * 0.45, (r() - 0.5) * 0.45, (r() - 0.5) * 0.35), a: r() * 3 })) }, [])
  const fibres = useMemo(() => Array.from({ length: 9 }, (_, i) => { const y = -0.42 + i * 0.105; return [[-0.72, 0, 0], [-0.35, y * 0.85, 0], [0, y, 0], [0.35, y * 0.85, 0], [0.72, 0, 0]] as V3[] }), [])
  useFrame(() => {
    const m = engine.mitosis(runtime.sim?.t ?? 0)
    if (last.current !== m.cleavage) {
      last.current = m.cleavage
      const a = base.attributes.position, b = geo.attributes.position
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i), waist = 1 - m.cleavage * Math.exp(-((x / 0.36) ** 2)) * 0.985, stretch = 1 + 0.42 * m.cleavage + 0.12 * m.split
        b.setXYZ(i, x * stretch, a.getY(i) * waist * (1 - 0.1 * m.cleavage), a.getZ(i) * waist * (1 - 0.1 * m.cleavage))
      }
      b.needsUpdate = true; geo.computeVertexNormals()
    }
    const away = 0.1 + 0.62 * m.split + 0.12 * m.cleavage
    chromo.current?.children.forEach((c, i) => {
      const h = home[i >> 1], side = i % 2 ? 1 : -1, y = -0.33 + (i >> 1) * 0.22
      c.position.lerpVectors(h.p, new THREE.Vector3(0, y, 0), m.aligned)
      c.position.x += side * (0.035 + (away - 0.1) * 1)
      c.position.y *= 1 - 0.45 * m.split
      c.rotation.z = h.a * (1 - m.aligned)
      c.scale.setScalar(Math.max(0.001, m.condensed))
    })
    spindle.current?.scale.set(1 + 0.15 * m.split, 1, 1)
    spindle.current?.children.forEach((c) => { const mat = (c as THREE.Mesh).material as THREE.MeshStandardMaterial; mat.opacity = 0.75 * m.spindle })
    poles.current?.children.forEach((c, i) => { c.position.x = (i ? 1 : -1) * (0.3 + 0.42 * m.aligned + 0.1 * m.split); c.visible = m.spindle > 0.05 })
    nuclei.current?.children.forEach((c, i) => { const two = m.split > 0.5; c.position.x = two ? (i ? 1 : -1) * (away - 0.03) : 0; c.scale.setScalar((two ? 0.62 : 1) * (0.9 + 0.1 * m.envelope)); c.visible = m.envelope > 0.02 && (two || i === 0); ((c as THREE.Mesh).material as THREE.MeshPhysicalMaterial).opacity = 0.38 * m.envelope })
  })
  return (
    <group>
      <mesh ref={cell} geometry={geo} renderOrder={4}><meshPhysicalMaterial color='#f3b3a2' transparent opacity={0.26} roughness={0.15} clearcoat={0.5} depthWrite={false} /></mesh>
      <group ref={nuclei}>{[0, 1].map((i) => <mesh key={i} renderOrder={2}><sphereGeometry args={[0.46, 36, 26]} /><meshPhysicalMaterial color='#7c5cc4' transparent opacity={0.4} depthWrite={false} /></mesh>)}</group>
      <group ref={chromo}>{HUES.flatMap((c, i) => [0, 1].map((k) => <group key={`${i}${k}`}><Tube pts={[[k ? 0.09 : -0.09, 0.13, 0], [0, 0, 0], [k ? 0.09 : -0.09, -0.13, 0]]} r={0.032} color={c} segments={20} /><mesh><sphereGeometry args={[0.04, 14, 10]} /><meshStandardMaterial color='#fff3d6' /></mesh></group>))}</group>
      <group ref={spindle}>{fibres.map((f, i) => <Tube key={i} pts={f} r={0.006} color='#5eead4' opacity={0.59} segments={40} />)}</group>
      <group ref={poles}>{[0, 1].map((i) => <mesh key={i}><sphereGeometry args={[0.045, 16, 12]} /><meshStandardMaterial color='#d8578a' /></mesh>)}</group>
    </group>
  )
}
const Named = ({ x, name, children }: { x: number; name: string; children: ReactNode }) => <group position={[x, 0, 0]}>{children}<Tag at={[0, 1.2, 0]}>{name}</Tag></group>
function Scene() {
  const p = useParams()
  return (
    <group>
      <Runner engine={engine} />
      {p.mode === 'animal' && <group rotation={[0.05, -0.15, 0]} scale={1.15}><Animal /></group>}
      {p.mode === 'plant' && <group rotation={[0.08, -0.3, 0]} scale={1.15}><Plant /></group>}
      {p.mode === 'compare' && <group scale={0.74}><Named x={-1.2} name='Animal cell'><Animal /></Named><Named x={1.2} name='Plant cell'><Plant /></Named></group>}
      {p.mode === 'division' && <Division />}
    </group>
  )
}
function Controls() {
  const { p, set, sim } = useLive()
  const shown = PARTS.filter((x) => (p.mode === 'animal' ? x.animal : p.mode === 'plant' ? x.plant : true)), part = PARTS.find((x) => x.id === p.part)
  return (
    <>
      <Choice label='Specimen' value={p.mode} options={[{ id: 'animal', name: 'Animal cell' }, { id: 'plant', name: 'Plant cell' }, { id: 'compare', name: 'Compare both' }, { id: 'division', name: 'Cell division' }]} onChange={(mode) => { set({ mode, part: null, playing: mode === 'division' }); if (mode === 'division') runtime.sim.t = 0; bio().look({ preset: 'reset' }) }} />
      {p.mode === 'division' ? (
        <>
          <Slider label='Progress' value={sim?.t ?? 0} min={0} max={1} step={0.005} onChange={(t) => { runtime.sim.t = t; set({ playing: false, seek: t }) }} format={(v) => `${Math.round(v * 100)} %`} />
          <Button onClick={() => { if (runtime.sim.t >= 1) runtime.sim.t = 0; set({ playing: !p.playing || runtime.sim.t === 0 }) }}>{p.playing && sim?.t < 1 ? 'Pause division' : 'Play division'}</Button>
          <Choice label='Go to stage' value={engine.stageAt(sim?.t ?? 0)!.id} options={engine.STAGES.map((s) => ({ id: s.id, name: s.name }))} onChange={(id) => { const s = engine.STAGES.find((x) => x.id === id)!, i = engine.STAGES.indexOf(s), end = engine.STAGES[i + 1]?.from ?? 1; runtime.sim.t = s.from + (end - s.from) * 0.6; set({ playing: false, seek: runtime.sim.t }); bio().addLog(`${s.name}: ${s.text}`) }} />
        </>
      ) : (
        <>
          <Choice label='Structures (or click them on the model)' value={p.part} options={shown.map((x) => ({ id: x.id, name: x.name }))} onChange={(id) => { choose(id); const x = PARTS.find((q) => q.id === id)!; if (p.mode !== 'compare') { const at = p.mode === 'plant' ? x.plant! : x.at; bio().look({ focus: [at[0], at[1], Math.min(0.3, at[2])] }) } }} />
          {part && <Note><strong>{part.name}.</strong> {part.text}{p.mode === 'compare' && <> Found in: {[part.animal && 'animal', part.plant && 'plant'].filter(Boolean).join(' and ')} cells.</>}</Note>}
        </>
      )}
    </>
  )
}
function Observe() {
  const { p, sim } = useLive(), stage = engine.stageAt(sim?.t ?? 0)!
  if (p.mode === 'division') return <><div className='grid grid-cols-2 gap-2'><Stat label='Stage' value={stage.name} /><Stat label='Progress' value={Math.round((sim?.t ?? 0) * 100)} unit='%' /></div><Note>{stage.text}</Note></>
  return (
    <Section title='Animal and plant cells compared'>
      <table className='w-full text-left text-xs'><thead className='text-slate-500'><tr><th className='py-1 font-medium'>Structure</th><th className='text-center font-medium'>Animal</th><th className='text-center font-medium'>Plant</th></tr></thead><tbody>{PARTS.map((x) => <tr key={x.id} className={`border-t border-slate-100 ${p.part === x.id ? 'bg-red-50' : ''}`}><td className='py-1.5'>{x.name}</td><td className='text-center'>{x.animal ? 'Yes' : 'No'}</td><td className='text-center'>{x.plant ? 'Yes' : x.id === 'lysosomes' ? 'Rare' : 'No'}</td></tr>)}</tbody></table>
    </Section>
  )
}
export const Cell: LabModule = {
  engine, Scene, Controls, Observe, camera: { home: [0, 0.3, 5], target: [0, 0, 0] },
  about: { aim: 'Identify cell organelles, compare animal and plant cells and put the stages of mitosis in order.', steps: ['Click each organelle in the animal cell and read its function.', 'Open Compare both and find three structures only plants have.', 'Play cell division and pause at metaphase.', 'Use the stage buttons to test yourself on the order.'],
    theory: ['Organelles divide the work of the cell.', 'Mitosis produces two genetically identical cells.', 'Four chromosomes are drawn for clarity. Human cells have 46.', 'The cells are not to scale.'] },
}
