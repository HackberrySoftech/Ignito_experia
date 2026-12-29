import { useMemo } from 'react'
import * as THREE from 'three'
import { Tool } from '../instruments/models'
import { useOrgan } from '../scene/assets'
import { OrganModel } from '../scene/OrganModel'
import { Tag, Tube } from '../scene/parts'
import type { V3 } from '../types'
import { amount, ease, Move, operation, OpField, useOp } from './run'

const OP = 'blood-sample', SOURCE = { type: 'body' as const, part: 'arm' as const }, a = (id: string) => ease(amount(OP, id))
/** The arm lies on a rest with the elbow crease facing up and towards the student. */
const POSE = new THREE.Matrix4().makeRotationX(-0.75).multiply(new THREE.Matrix4().makeRotationZ(1.12))
/** Lean of the arm's axis away from vertical in the model. */
const TILT = 0.45
/** Surface points: y runs down the arm (organ space), u goes across it as a share of its half width. */
function useSurvey() {
  const organ = useOrgan(SOURCE)
  return useMemo(() => {
    const { geometry, matrix } = organ.parts[0], pos = geometry.attributes.position, v = new THREE.Vector3(), mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster()
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix); mesh.matrixWorld.copy(matrix)
    const slice = (y: number) => { let lo = 9, hi = -9, a = 9, b = -9; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(matrix); if (Math.abs(v.y - y) < 0.05) { lo = Math.min(lo, v.x); hi = Math.max(hi, v.x); a = Math.min(a, v.z); b = Math.max(b, v.z) } } return { c: (lo + hi) / 2, r: (hi - lo) / 2, z: (a + b) / 2 } }
    const on = (y: number, u: number, lift = -0.004): V3 => {
      const s = slice(y), x = s.c + u * s.r
      ray.set(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1))
      const h = ray.intersectObject(mesh)[0]
      return new THREE.Vector3(x, y, (h?.point.z ?? 0) + lift).applyMatrix4(POSE).toArray() as V3
    }
    const line = (p: [number, number][]) => p.map(([y, u]) => on(y, u))
    return { on, slice, cephalic: line([[0.85, 0.45], [0.7, 0.5], [0.52, 0.5], [0.31, 0.5], [0, 0.55], [-0.36, 0.45]]), basilic: line([[0.8, -0.45], [0.7, -0.5], [0.52, -0.5], [0.31, -0.5], [0, -0.5], [-0.36, -0.35]]), cubital: line([[0.31, 0.5], [0.4, 0.2], [0.49, -0.12], [0.61, -0.5]]), site: on(0.445, 0.04, 0.01), arm: slice(0.78) }
  }, [organ])
}
function Scene() {
  const { a: now } = useOp(OP), s = useSurvey(), full = now('tourniquet') * (1 - now('release')), r = 0.012 + 0.014 * full
  const cuff = useMemo(() => ({ p: new THREE.Vector3(s.arm.c, 0.78, s.arm.z).applyMatrix4(POSE).toArray() as V3, end: (() => { const e = s.slice(0.9); return new THREE.Vector3(e.c - 0.05, 1.02, s.arm.z + 0.03).applyMatrix4(POSE).toArray() as V3 })(), r: s.arm.r * 1.0 }), [s])
  const inArm = now('puncture') > 0 && now('dress') < 0.3, drawn = now('puncture') * (1 - now('transfer')), syringe: V3 = now('dress') >= 0.3 ? [0.5, -0.42, 0.85] : [s.site[0], s.site[1] + 0.02, s.site[2]]
  const q = useMemo(() => new THREE.Quaternion().setFromRotationMatrix(POSE), [])
  return (
    <group>
      <mesh position={[0, -0.62, 0.1]}><boxGeometry args={[3.5, 0.12, 2.6]} /><meshStandardMaterial color='#2b7f86' roughness={0.95} /></mesh>
      <group quaternion={q}><OrganModel source={SOURCE} /></group>
      <group position={cuff.end} quaternion={q}><mesh rotation={[0, 0, TILT]}><cylinderGeometry args={[cuff.r * 1.32, cuff.r * 1.32, 0.36, 40]} /><meshStandardMaterial color='#e8eef0' roughness={0.95} /></mesh></group>
      {(['cephalic', 'basilic', 'cubital'] as const).map((k) => <Tube key={k} pts={s[k]} r={k === 'cubital' ? r * 1.15 : r} color='#7d93a8' rough={0.6} />)}
      {now('clean') > 0.05 && <mesh position={s.site} rotation={[-0.75, 0, 0]}><circleGeometry args={[0.17 * now('clean'), 40]} /><meshStandardMaterial color='#b9742c' transparent opacity={0.45 * (1 - 0.7 * now('dress'))} depthWrite={false} polygonOffset polygonOffsetFactor={-4} /></mesh>}
      {full > 0.02 && <group position={cuff.p} quaternion={q}><group rotation={[0, 0, TILT]}><mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 2.4]}><torusGeometry args={[cuff.r * (1.35 - 0.35 * full), 0.03, 14, 56]} /><meshStandardMaterial color='#1f6fd0' roughness={0.7} /></mesh></group></group>}
      {now('puncture') > 0 && <group position={syringe} rotation={inArm ? [0.5, 0, 1.0] : [Math.PI / 2, 0, 1.3]} scale={inArm ? 0.5 : 0.7}><Tool id='syringe' fill={drawn} /></group>}
      {now('dress') > 0.3 && <group position={s.site} rotation={[0.82, 0, 0.1]} scale={0.6}><Tool id='dressing' /></group>}
      {now('transfer') > 0 && <Move f={(g) => { g.position.set(1.05, -0.55, 0.55) }}><group scale={0.75}><Tool id='test-tube' fill={now('transfer')} /></group></Move>}
      <Tag at={[s.on(-0.72, 0)[0] + 0.1, s.on(-0.72, 0)[1] + 0.32, 0.2]}>Hand</Tag>
      <OpField op={OP} hideTool={['tourniquet', 'puncture', 'release', 'dress', 'transfer']} scale={0.6} targets={[{ name: 'Upper arm', at: s.on(0.78, 0, 0.03) }, { name: 'Median cubital vein', at: s.site }, { name: 'Cephalic vein', at: s.on(0.05, 0.54, 0.01) }, { name: 'Basilic vein', at: s.on(0.7, -0.5, 0.01) }, ...(now('dress') > 0.95 ? [{ name: 'Syringe', at: [0.5, -0.35, 0.85] as V3 }] : [])]} />
    </group>
  )
}
export const Blood = operation(OP, ['scalpel', 'forceps'], {
  aim: 'Collect a venous blood sample in the right order and from the right vein.', steps: ['Apply the tourniquet and compare the three veins.', 'Choose the vein used first for routine samples.', 'Release the tourniquet before the needle comes out.', 'Transfer the sample to the tube.'],
  theory: ['Veins are used because they are close to the surface and at low pressure.', 'The median cubital vein joins the cephalic and basilic veins at the elbow.', 'Leaving the tourniquet on while withdrawing the needle causes bruising.', 'Educational simulation only.'] },
  Scene, { camera: { home: [0, 1.75, 3.5], target: [0, -0.3, 0.15] } })
