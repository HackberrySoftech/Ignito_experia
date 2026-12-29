import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Stat } from '../components/ui'
import { OrganModel, type Dynamics } from '../scene/OrganModel'
import { Vessel } from '../scene/micro'
import { curveOf, Flow, Marker, Tag, Tube, useGeometry } from '../scene/parts'
import type { DiseaseFx, V3 } from '../types'
import { amount, ease, Move, operation, OpField, useOp } from './run'

const OP = 'coronary-stent', SOURCE = { type: 'glb' as const, file: 'heart.glb' }, a = (id: string) => ease(amount(OP, id))
const FX: DiseaseFx = { lesions: [{ at: [0.34, -0.2, 0.42], r: 0.13, color: '#e8c45a', strength: 1, bulge: 0.03, noise: 0.2 }, { at: [0.4, -0.6, 0.32], r: 0.5, color: '#cdb3b0', strength: 0.75, noise: 0.5 }] }
const PLAQUE = 0.85, LINE = curveOf([[-1.05, 0, 0.05], [-0.4, 0.05, 0.05], [0, 0.17, 0.05], [0.4, 0.05, 0.05], [1.05, 0, 0.05]])
export const lumen = () => { const s = a('inflate'); return Math.round((1 - 0.8 * (1 - 0.92 * s)) * 100) }

/** Metal mesh sleeve that widens as the balloon opens it. */
function Lattice() {
  const geo = useGeometry(() => { const p: number[] = [], n = 8, rings = 7; for (let r = 0; r < rings; r++) for (let i = 0; i < n * 2; i++) { const q = (k: number, z: number) => { const t = (k / (n * 2)) * Math.PI * 2; return [-0.42 + (z / (rings - 0.5)) * 0.84, Math.sin(t), Math.cos(t)] }; p.push(...q(i, r + (i % 2 ? 0.8 : 0)), ...q(i + 1, r + (i % 2 ? 0 : 0.8))); if (i % 4 === 1 && r < rings - 1) p.push(...q(i, r + 0.8), ...q(i, r + 1)) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g }, [])
  return <lineSegments geometry={geo}><lineBasicMaterial color='#eef4f8' /></lineSegments>
}
const inWire = () => a('wire') * (1 - a('withdraw')), inTube = () => a('position') * (1 - a('withdraw'))
function Scene() {
  const { a: now, step } = useOp(OP), dyn = useRef<Dynamics>({ beat: 0, atria: 0, breath: 0 }), open = now('inflate')
  useFrame(({ clock }) => { const b = (clock.elapsedTime * 1.15) % 1; dyn.current.beat = b < 0.35 ? Math.sin((b / 0.35) * Math.PI) : 0 })
  const severity = 1 - 0.95 * (0.4 * open + 0.6 * now('withdraw')), contrast = (step?.id === 'angiogram' && now('angiogram') > 0) || (step?.id === 'confirm' && now('confirm') > 0)
  const wire = useMemo(() => LINE.getPoints(8).map((p) => p.toArray() as V3), [])
  return (
    <group>
      <group position={[-1.45, 0.05, 0]} scale={0.95}><OrganModel source={SOURCE} fx={FX} severity={severity} dynamics={dyn} /><Marker at={[0.36, -0.2, 0.46]} label='Left anterior descending artery' tone='red' always /></group>
      <Tube pts={[[-1.05, -0.12, 0.45], [-0.6, -0.35, 0.4], [-0.32, -0.1, 0.3]]} r={0.006} color='#fda4af' />
      <group position={[0.95, 0, 0]}>
        <Tag at={[0, 1.0, 0]}>Blocked section, magnified</Tag>
        <Vessel kind='artery' plaque={PLAQUE} stent={open} speed={0.12 + 0.3 * open} />
        {contrast && <Flow curves={[LINE]} count={110} size={0.07} spread={0.16} shape='dot' speed={() => 0.25 + 0.45 * open} colorAt={() => '#0f2233'} visible={(_, t) => open > 0.9 || t < 0.52 || Math.floor(t * 90) % 5 === 0} />}
        <Move f={(g) => { const w = inWire(); g.visible = w > 0.01; g.scale.x = Math.max(0.001, w); g.position.x = -1.05 * (1 - w) }}><Tube pts={wire} r={0.014} color='#e5edf2' rough={0.2} /></Move>
        <Move f={(g) => { const p = inTube(); g.visible = p > 0.01; g.position.set(-1.35 * (1 - p), 0.16 * p, 0.05) }}>
          <Tube pts={[[-1.3, -0.12, 0], [-0.8, -0.1, 0], [-0.3, 0, 0]]} r={0.032} color='#7fc4dd' />
          <Move f={(g) => { const i = a('inflate'), d = a('withdraw'); g.scale.set(1, 1 + 4.4 * i * (1 - Math.min(1, d * 4)), 1 + 4.4 * i * (1 - Math.min(1, d * 4))); g.position.y = -0.13 * i }}><mesh scale={[0.42, 0.055, 0.055]}><sphereGeometry args={[1, 36, 24]} /><meshPhysicalMaterial color='#8fd3ec' transparent opacity={0.55} roughness={0.1} clearcoat={1} /></mesh></Move>
        </Move>
        <Move f={(g) => { const p = a('position'), i = a('inflate'), r = 0.07 + 0.29 * i; g.visible = p > 0.01; g.position.set(-1.35 * (1 - p), 0.16 * p - 0.13 * i, 0.05 * (1 - i)); g.scale.set(1, r, r) }}><Lattice /></Move>
        <OpField op={OP} targets={[{ name: 'Coronary ostium', at: [-1.05, 0, 0.12] }, { name: 'Blockage', at: [0, 0.12, 0.3] }, { name: 'Far end of the artery', at: [1.0, 0, 0.12] }]} tilt={[0, 0, 1.1]} scale={0.6} fill={(s, p) => (s.tool === 'contrast' ? 0.9 * (1 - p) : 0.8 * (1 - p))} />
      </group>
    </group>
  )
}
function Readings() {
  useOp(OP)
  const l = lumen()
  return <div className='grid grid-cols-2 gap-2'><Stat label='Artery open' value={l} unit='%' tone={l < 50 ? 'bad' : 'good'} /><Stat label='Flow to the heart wall' value={Math.round(100 * Math.min(1, (l / 75) ** 1.3))} unit='%' tone={l < 50 ? 'bad' : 'good'} /></div>
}
export const Stent = operation(OP, ['forceps', 'suture-needle'], {
  aim: 'Open a blocked coronary artery with a balloon and stent, and see blood flow return.', steps: ['Show the blockage with contrast.', 'Cross it with the guidewire before the balloon.', 'Inflate the balloon to open the stent.', 'Check the flow with contrast again.'],
  theory: ['The left anterior descending artery feeds the front wall of the left ventricle.', 'Flow through a tube depends strongly on its radius.', 'The guidewire is the rail for the balloon and stent.', 'The stent stays; the balloon and wire come out.', 'Educational simulation only.'] },
  Scene, { Readings, camera: { home: [0, 0.35, 6.2], target: [0, -0.05, 0] } })
