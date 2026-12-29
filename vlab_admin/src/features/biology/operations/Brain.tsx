import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { OrganModel } from '../scene/OrganModel'
import { lumpy, useGeometry } from '../scene/parts'
import type { DiseaseFx, V3 } from '../types'
import { amount, ease, Move, operation, OpField, useOp } from './run'

const OP = 'brain-surgery', SOURCE = { type: 'glb' as const, file: 'brain.glb' }, a = (id: string) => ease(amount(OP, id))
const LESION: V3 = [-0.54, 0.29, 0.6], R: V3 = [1.13, 0.98, 0.98], C: V3 = [0, 0.04, -0.03], HOLE = 0.5
const dir = new THREE.Vector3((LESION[0] - C[0]) / R[0], (LESION[1] - C[1]) / R[1], (LESION[2] - C[2]) / R[2]).normalize()
const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
/** Point on the skull at angle `t` from the flap centre. */
const on = (t: number, p: number, k = 1): V3 => { const v = new THREE.Vector3(Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)).applyQuaternion(turn); return [v.x * R[0] * k + C[0], v.y * R[1] * k + C[1], v.z * R[2] * k + C[2]] }
const SITE = on(0, 0, 1.07), OUT = new THREE.Vector3(SITE[0] - C[0], SITE[1] - C[1], SITE[2] - C[2]).normalize()
function Cap({ from, to, k, color, opacity = 1 }: { from: number; to: number; k: number; color: string; opacity?: number }) {
  const g = useGeometry(() => { const s = new THREE.SphereGeometry(1, 72, 40, 0, Math.PI * 2, from, to - from); s.applyQuaternion(turn); s.scale(R[0] * k, R[1] * k, R[2] * k); s.computeVertexNormals(); return s }, [from, to, k])
  return <mesh geometry={g} position={C} renderOrder={opacity < 1 ? 3 : 0}><meshStandardMaterial color={color} roughness={0.6} transparent={opacity < 1} opacity={opacity} depthWrite={opacity > 0.6} side={THREE.DoubleSide} /></mesh>
}
function Scene() {
  const { a: now } = useOp(OP), mass = useGeometry(() => lumpy(0.16, 0.13, 3), []), lump = useRef<THREE.Mesh>(null)
  const bleed = now('resect') * (1 - now('haemostasis'))
  const fx = useMemo<DiseaseFx>(() => ({ lesions: [{ at: LESION, r: 0.42, color: '#c9596a', noise: 0.5, strength: 0.55, bulge: 0.02 }, { at: LESION, r: 0.24, color: '#6d0d18', noise: 0.3, strength: 0.4 + 0.5 * Math.round(bleed * 10) / 10, bulge: now('resect') > 0.5 ? -0.08 : 0 }] }), [Math.round(bleed * 10), now('resect') > 0.5])
  useFrame(() => { lump.current?.scale.setScalar(Math.max(0.001, 1 - a('resect'))) })
  const holes = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2), cut = now('drill'), shut = now('close')
  return (
    <group>
      <OrganModel source={SOURCE} fx={fx} severity={1} />
      <mesh ref={lump} visible={now('flap') > 0.02} geometry={mass} position={LESION}><meshStandardMaterial color='#7d3f57' roughness={0.45} /></mesh>
      <Cap from={HOLE} to={Math.PI * 0.8} k={1} color='#e9dfc8' opacity={0.22} />
      <Cap from={HOLE} to={HOLE + 0.16} k={1.004} color='#e9dfc8' />
      <Move f={(g) => { const f = a('flap') * (1 - a('close')); g.position.copy(OUT).multiplyScalar(0.55 * f); g.position.y += 0.1 * f; g.position.x -= 0.85 * f }}><Cap from={0} to={HOLE - 0.008} k={1.004} color='#efe6d0' /></Move>
      {holes.map((p, i) => cut * 6 > i && now('close') < 0.6 && <mesh key={i} position={on(HOLE, p, 1.008)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...on(HOLE, p)).sub(new THREE.Vector3(...C)).normalize())}><circleGeometry args={[0.045, 24]} /><meshStandardMaterial color='#40201c' side={THREE.DoubleSide} /></mesh>)}
      {/* The scalp is folded down like a lid while the skull is open. */}
      <Move f={(g) => { const f = a('incise') * (1 - a('close')); g.position.copy(OUT).multiplyScalar(0.12 * f); g.position.y -= 0.72 * f; g.scale.setScalar(1 - 0.1 * f) }}><Cap from={0} to={HOLE + 0.22} k={1.05} color={now('prepare') > 0.5 && shut < 0.9 ? '#c98a5e' : '#dca588'} /></Move>
      <Cap from={HOLE + 0.22} to={HOLE + 0.42} k={1.05} color='#dca588' />
      {shut > 0.55 && Array.from({ length: 18 }, (_, i) => i / 18 < (shut - 0.55) / 0.4 && <mesh key={i} position={on(HOLE + 0.22, (i / 18) * Math.PI * 2, 1.056)}><sphereGeometry args={[0.022, 12, 10]} /><meshStandardMaterial color='#1d2b52' /></mesh>)}
      <OpField op={OP} targets={[{ name: 'Craniotomy site', at: now('flap') > 0.9 && shut < 0.1 ? on(HOLE + 0.08, 1.2, 1.03) : SITE }, ...(now('flap') > 0.95 && shut < 0.05 ? [{ name: 'Lesion', at: LESION }, { name: 'Healthy cortex', at: [-0.28, 0.42, 0.66] as V3 }] : [])]} tilt={[0.75, 0, 0.55]} />
    </group>
  )
}
export const Brain = operation(OP, ['stethoscope', 'scissors'], {
  aim: 'Follow the stages of a craniotomy and see why healthy tissue and bleeding are controlled so carefully.', steps: ['Prepare and open the scalp.', 'Free and lift the bone flap.', 'Inspect the lesion before you remove it.', 'Stop all bleeding before closing.'],
  theory: ['A craniotomy opens the skull through a bone flap that is put back at the end.', 'The skull cannot expand, so bleeding inside it raises pressure.', 'The lesion lies in the frontal lobe, near speech and motor areas.', 'No complete skull GLB was supplied. The skull and scalp are simplified shells round the real brain model.', 'Educational simulation only.'] },
  Scene, { camera: { home: [-2.2, 1.0, 4.4], target: [-0.1, -0.2, 0.1] } })
